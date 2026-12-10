import type {
  Device,
  MetricKey,
  NodeEvaluationTrace,
  RuleExecutionResult,
  RuleNode,
  RuleWorkflow,
  TelemetryPoint,
} from './types.js';

const METRIC_KEYS: Array<
  'temperature' | 'humidity' | 'voltage' | 'vibration' | 'powerKw'
> = [
  'temperature',
  'humidity',
  'voltage',
  'vibration',
  'powerKw',
];

/**
 * Computes a rolling statistical anomaly score using EWMA + Z-score across
 * recent device telemetry points. Returns normalized score in [0, 100] and
 * whether the point exceeds the anomaly threshold.
 */
export function computeAnomalyScore(
  current: Omit<TelemetryPoint, 'id' | 'anomalyScore' | 'isAnomaly'>,
  history: TelemetryPoint[]
): { anomalyScore: number; isAnomaly: boolean } {
  if (history.length < 5) {
    return { anomalyScore: 0, isAnomaly: false };
  }

  let maxZ = 0;
  for (const key of METRIC_KEYS) {
    const values = history.map((p) => p[key]);
    const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
    const variance =
      values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / values.length;
    const std = Math.sqrt(variance);
    // Floor std to avoid false positives on ultra-stable sensors
    const effectiveStd = Math.max(std, key === 'vibration' ? 0.15 : 0.8);
    const z = Math.abs(current[key] - mean) / effectiveStd;
    if (z > maxZ) {
      maxZ = z;
    }
  }

  // Map max Z-score smoothly into [0, 100] where z >= 3.0 gives >= 65
  const score = Math.min(100, Math.round((maxZ / 4.5) * 1000) / 10);
  return {
    anomalyScore: score,
    isAnomaly: score >= 62,
  };
}

function compareValues(
  actual: number,
  operator: NonNullable<RuleNode['config']['operator']>,
  expected: number
): boolean {
  switch (operator) {
    case '>':
      return actual > expected;
    case '>=':
      return actual >= expected;
    case '<':
      return actual < expected;
    case '<=':
      return actual <= expected;
    case '==':
      return Math.abs(actual - expected) < 1e-6;
    case '!=':
      return Math.abs(actual - expected) >= 1e-6;
  }
}

function interpolateTemplate(
  template: string,
  device: Device,
  point: TelemetryPoint
): string {
  return template
    .replaceAll('{{device}}', device.name)
    .replaceAll('{{deviceId}}', device.id)
    .replaceAll('{{location}}', device.location)
    .replaceAll('{{temperature}}', point.temperature.toFixed(1))
    .replaceAll('{{humidity}}', point.humidity.toFixed(1))
    .replaceAll('{{voltage}}', point.voltage.toFixed(1))
    .replaceAll('{{vibration}}', point.vibration.toFixed(2))
    .replaceAll('{{powerKw}}', point.powerKw.toFixed(2))
    .replaceAll('{{anomalyScore}}', point.anomalyScore.toFixed(1));
}

/**
 * Stateful evaluator for DAG-based visual IoT rules.
 * Maintains per-(rule, node, device) consecutive-match counters for hysteresis/debounce.
 */
export class VisualRuleEngine {
  private consecutiveCounters = new Map<string, number>();

  public resetState(): void {
    this.consecutiveCounters.clear();
  }

  public evaluateRule(
    rule: RuleWorkflow,
    device: Device,
    point: TelemetryPoint,
    recentHistory: TelemetryPoint[]
  ): RuleExecutionResult {
    const startNs = process.hrtime.bigint();
    const nodeMap = new Map<string, RuleNode>();
    for (const node of rule.nodes) {
      nodeMap.set(node.id, node);
    }

    // Build incoming adjacency list
    const incoming = new Map<string, string[]>();
    for (const node of rule.nodes) {
      incoming.set(node.id, []);
    }
    for (const edge of rule.edges) {
      if (nodeMap.has(edge.source) && nodeMap.has(edge.target)) {
        incoming.get(edge.target)!.push(edge.source);
      }
    }

    // Topological evaluation with cycle guard
    const memo = new Map<string, boolean>();
    const visiting = new Set<string>();
    const traceMap = new Map<string, NodeEvaluationTrace>();

    const evalNode = (nodeId: string): boolean => {
      if (memo.has(nodeId)) return memo.get(nodeId)!;
      if (visiting.has(nodeId)) return false;

      const node = nodeMap.get(nodeId);
      if (!node) return false;

      visiting.add(nodeId);
      const parents = incoming.get(nodeId) ?? [];
      const parentValues = parents.map((pid) => evalNode(pid));

      let result = false;
      let detail = '';

      switch (node.kind) {
        case 'telemetry_threshold': {
          const targetDevice = node.config.deviceId;
          if (targetDevice && targetDevice !== 'any' && targetDevice !== device.id) {
            result = false;
            detail = `Skipped (bound to ${targetDevice})`;
          } else {
            const metric = node.config.metric ?? 'temperature';
            const op = node.config.operator ?? '>';
            const threshold = node.config.value ?? 0;
            const actual = point[metric];
            result = compareValues(actual, op, threshold);
            detail = `${metric}=${actual.toFixed(2)} ${op} ${threshold}`;
          }
          break;
        }
        case 'anomaly_spike': {
          const targetDevice = node.config.deviceId;
          if (targetDevice && targetDevice !== 'any' && targetDevice !== device.id) {
            result = false;
            detail = `Skipped (bound to ${targetDevice})`;
          } else {
            const minScore = node.config.minScore ?? 65;
            result = point.anomalyScore >= minScore;
            detail = `score=${point.anomalyScore.toFixed(1)} >= ${minScore}`;
          }
          break;
        }
        case 'rate_of_change': {
          const targetDevice = node.config.deviceId;
          if (targetDevice && targetDevice !== 'any' && targetDevice !== device.id) {
            result = false;
            detail = `Skipped (bound to ${targetDevice})`;
          } else {
            const metric = node.config.metric ?? 'temperature';
            const windowSamples = Math.max(1, node.config.windowSamples ?? 3);
            const deltaThreshold = node.config.deltaThreshold ?? 5;
            const baselineIdx = Math.max(0, recentHistory.length - windowSamples);
            const baseline = recentHistory[baselineIdx];
            if (!baseline) {
              result = false;
              detail = 'Insufficient history';
            } else {
              const delta = Math.abs(point[metric] - baseline[metric]);
              result = delta >= deltaThreshold;
              detail = `Δ${metric}=${delta.toFixed(2)} >= ${deltaThreshold}`;
            }
          }
          break;
        }
        case 'and_gate': {
          result = parentValues.length > 0 && parentValues.every(Boolean);
          detail = `AND(${parentValues.filter(Boolean).length}/${parentValues.length})`;
          break;
        }
        case 'or_gate': {
          result = parentValues.some(Boolean);
          detail = `OR(${parentValues.filter(Boolean).length}/${parentValues.length})`;
          break;
        }
        case 'not_gate': {
          result = parentValues.length > 0 ? !parentValues[0] : false;
          detail = `NOT(${parentValues[0] ?? 'none'})`;
          break;
        }
        case 'consecutive_count': {
          const required = Math.max(1, node.config.count ?? 3);
          const inputActive = parentValues.length > 0 && parentValues.every(Boolean);
          const counterKey = `${rule.id}:${node.id}:${device.id}`;
          const nextCount = inputActive
            ? (this.consecutiveCounters.get(counterKey) ?? 0) + 1
            : 0;
          this.consecutiveCounters.set(counterKey, nextCount);
          result = nextCount >= required;
          detail = `streak ${nextCount}/${required}`;
          break;
        }
        case 'create_alert':
        case 'webhook_dispatch':
        case 'device_command': {
          result = parentValues.length > 0 && parentValues.every(Boolean);
          detail = result ? 'Action armed' : 'Waiting on condition';
          break;
        }
      }

      visiting.delete(nodeId);
      memo.set(nodeId, result);
      traceMap.set(nodeId, {
        nodeId: node.id,
        kind: node.kind,
        label: node.label,
        result,
        detail,
      });
      return result;
    };

    for (const node of rule.nodes) {
      evalNode(node.id);
    }

    const actionsFired: RuleExecutionResult['actionsFired'] = [];
    for (const node of rule.nodes) {
      if (node.category !== 'action') continue;
      if (!memo.get(node.id)) continue;

      if (node.kind === 'create_alert') {
        const severity = node.config.severity ?? 'warning';
        const title = interpolateTemplate(
          node.config.title ?? `${rule.name} triggered`,
          device,
          point
        );
        const message = interpolateTemplate(
          node.config.messageTemplate ??
            `{{device}} exceeded rule threshold (Temp: {{temperature}}°C, Voltage: {{voltage}}V, Score: {{anomalyScore}})`,
          device,
          point
        );
        actionsFired.push({
          nodeId: node.id,
          kind: node.kind,
          severity,
          title,
          message,
          summary: `[${severity.toUpperCase()}] ${title}`,
        });
      } else if (node.kind === 'device_command') {
        const command = node.config.command ?? 'THROTTLE_SAFE_MODE';
        const targetStatus = node.config.targetStatus;
        actionsFired.push({
          nodeId: node.id,
          kind: node.kind,
          command,
          targetStatus,
          summary: `Command ${command} -> ${device.name}`,
        });
      } else if (node.kind === 'webhook_dispatch') {
        const webhookUrl =
          node.config.url ?? 'https://hooks.nexusflow.local/iot-events';
        actionsFired.push({
          nodeId: node.id,
          kind: node.kind,
          webhookUrl,
          summary: `Webhook POST -> ${webhookUrl}`,
        });
      }
    }

    const endNs = process.hrtime.bigint();
    const executionMs = Number(endNs - startNs) / 1_000_000;

    return {
      ruleId: rule.id,
      ruleName: rule.name,
      deviceId: device.id,
      triggered: actionsFired.length > 0,
      executionMs: Math.round(executionMs * 1000) / 1000,
      nodeResults: rule.nodes
        .map((n) => traceMap.get(n.id))
        .filter((t): t is NodeEvaluationTrace => Boolean(t)),
      actionsFired,
    };
  }
}
