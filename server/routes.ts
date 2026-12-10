import express from 'express';
import type { NexusDatabase } from './db.js';
import { computeAnomalyScore, VisualRuleEngine } from './ruleEngine.js';
import type {
  AlertStatus,
  Device,
  DeviceStatus,
  FaultMode,
  RuleWorkflow,
  TelemetryPayload,
  TelemetryPoint,
} from './types.js';

export interface BroadcastEvent {
  type: 'telemetry' | 'alert' | 'rule_execution' | 'device_update';
  payload: unknown;
}

export interface IngestionResult {
  point: TelemetryPoint;
  device: Device;
  executions: ReturnType<VisualRuleEngine['evaluateRule']>[];
  alertsCreated: number;
}

export function processTelemetryIngestion(
  db: NexusDatabase,
  engine: VisualRuleEngine,
  payload: TelemetryPayload,
  broadcast?: (event: BroadcastEvent) => void
): IngestionResult {
  const device = db.getDevice(payload.deviceId);
  if (!device) {
    throw new Error(`Unknown deviceId: ${payload.deviceId}`);
  }

  const history = db.getTelemetry(device.id, 30);
  const timestamp = payload.timestamp ?? new Date().toISOString();
  const { anomalyScore, isAnomaly } = computeAnomalyScore(
    {
      deviceId: device.id,
      timestamp,
      temperature: Number(payload.temperature),
      humidity: Number(payload.humidity),
      voltage: Number(payload.voltage),
      vibration: Number(payload.vibration),
      powerKw: Number(payload.powerKw),
    },
    history
  );

  const point = db.insertTelemetry({
    deviceId: device.id,
    timestamp,
    temperature: Number(payload.temperature),
    humidity: Number(payload.humidity),
    voltage: Number(payload.voltage),
    vibration: Number(payload.vibration),
    powerKw: Number(payload.powerKw),
    anomalyScore,
    isAnomaly,
  });

  let nextStatus: DeviceStatus =
    device.faultMode === 'offline' ? 'offline' : 'online';
  if (isAnomaly && nextStatus === 'online') {
    nextStatus = 'warning';
  }

  const rules = db.listRules().filter((r) => r.enabled);
  const executions: ReturnType<VisualRuleEngine['evaluateRule']>[] = [];
  let alertsCreated = 0;

  for (const rule of rules) {
    const res = engine.evaluateRule(rule, device, point, history);
    executions.push(res);

    if (res.triggered) {
      db.recordRuleTrigger(rule.id);
      db.logExecution({
        ruleId: rule.id,
        ruleName: rule.name,
        deviceId: device.id,
        triggered: true,
        executionMs: res.executionMs,
        trace: res.nodeResults,
      });

      for (const action of res.actionsFired) {
        if (action.kind === 'create_alert') {
          if (action.severity === 'critical') {
            nextStatus = 'critical';
          } else if (action.severity === 'warning' && nextStatus === 'online') {
            nextStatus = 'warning';
          }
          const created = db.createAlert({
            ruleId: rule.id,
            ruleName: rule.name,
            deviceId: device.id,
            deviceName: device.name,
            severity: action.severity ?? 'warning',
            title: action.title ?? `${rule.name} triggered`,
            message: action.message ?? '',
            metricSnapshot: {
              temperature: point.temperature,
              humidity: point.humidity,
              voltage: point.voltage,
              vibration: point.vibration,
              powerKw: point.powerKw,
              anomalyScore: point.anomalyScore,
            },
          });
          if (created) {
            alertsCreated += 1;
            broadcast?.({ type: 'alert', payload: created });
          }
        } else if (action.kind === 'device_command' && action.targetStatus) {
          nextStatus = action.targetStatus;
        }
      }

      broadcast?.({ type: 'rule_execution', payload: res });
    }
  }

  const updatedDevice = db.updateDevice(device.id, {
    lastSeen: timestamp,
    status: nextStatus,
  })!;

  broadcast?.({ type: 'telemetry', payload: point });
  if (updatedDevice.status !== device.status) {
    broadcast?.({ type: 'device_update', payload: updatedDevice });
  }

  return { point, device: updatedDevice, executions, alertsCreated };
}

export function createApiRouter(
  db: NexusDatabase,
  engine: VisualRuleEngine,
  simulatorState: { running: boolean; intervalMs: number },
  broadcast?: (event: BroadcastEvent) => void
): express.Router {
  const router = express.Router();

  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'nexusflow-engine',
      timestamp: new Date().toISOString(),
      simulator: simulatorState,
    });
  });

  router.get('/overview', (_req, res) => {
    res.json({
      stats: db.getOverviewStats(),
      simulator: simulatorState,
    });
  });

  // Devices
  router.get('/devices', (_req, res) => {
    res.json({ devices: db.listDevices() });
  });

  router.post('/devices', (req, res) => {
    const { id, name, type, location, metadata } = req.body ?? {};
    if (!name || !type || !location) {
      res.status(400).json({ error: 'name, type, and location are required' });
      return;
    }
    try {
      const device = db.createDevice({ id, name, type, location, metadata });
      broadcast?.({ type: 'device_update', payload: device });
      res.status(201).json({ device });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  router.patch('/devices/:id', (req, res) => {
    const { name, location, status, faultMode } = req.body ?? {};
    const patch: Partial<{
      name: string;
      location: string;
      status: DeviceStatus;
      faultMode: FaultMode;
    }> = {};
    if (name !== undefined) patch.name = name;
    if (location !== undefined) patch.location = location;
    if (status !== undefined) patch.status = status;
    if (faultMode !== undefined) {
      patch.faultMode = faultMode;
      if (faultMode === 'offline') {
        patch.status = 'offline';
      } else if (faultMode === 'none') {
        patch.status = 'online';
      }
    }
    const updated = db.updateDevice(req.params.id, patch);
    if (!updated) {
      res.status(404).json({ error: 'Device not found' });
      return;
    }
    broadcast?.({ type: 'device_update', payload: updated });
    res.json({ device: updated });
  });

  router.delete('/devices/:id', (req, res) => {
    const deleted = db.deleteDevice(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Device not found' });
      return;
    }
    res.json({ deleted: true });
  });

  // Telemetry
  router.get('/telemetry', (req, res) => {
    const deviceId =
      typeof req.query.deviceId === 'string' && req.query.deviceId !== 'all'
        ? req.query.deviceId
        : undefined;
    const limit = Number(req.query.limit ?? 80);
    res.json({ telemetry: db.getTelemetry(deviceId, Number.isFinite(limit) ? limit : 80) });
  });

  router.post('/telemetry/ingest', (req, res) => {
    const body = req.body ?? {};
    const required = ['deviceId', 'temperature', 'humidity', 'voltage', 'vibration', 'powerKw'];
    for (const field of required) {
      if (body[field] === undefined || body[field] === null) {
        res.status(400).json({ error: `Missing required field: ${field}` });
        return;
      }
    }
    try {
      const result = processTelemetryIngestion(db, engine, body, broadcast);
      res.status(201).json(result);
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  // Simulator controls
  router.post('/simulator', (req, res) => {
    const { running, intervalMs } = req.body ?? {};
    if (typeof running === 'boolean') simulatorState.running = running;
    if (typeof intervalMs === 'number' && intervalMs >= 500 && intervalMs <= 10000) {
      simulatorState.intervalMs = intervalMs;
    }
    res.json({ simulator: simulatorState });
  });

  // Rules
  router.get('/rules', (_req, res) => {
    res.json({ rules: db.listRules() });
  });

  router.post('/rules', (req, res) => {
    const { id, name, description, enabled, nodes, edges } = req.body ?? {};
    if (!name || !Array.isArray(nodes) || !Array.isArray(edges)) {
      res.status(400).json({ error: 'name, nodes[], and edges[] are required' });
      return;
    }
    const rule = db.saveRule({
      id,
      name,
      description: description ?? '',
      enabled: enabled ?? true,
      nodes,
      edges,
    });
    res.status(201).json({ rule });
  });

  router.patch('/rules/:id/toggle', (req, res) => {
    const enabled = Boolean(req.body?.enabled);
    const updated = db.toggleRule(req.params.id, enabled);
    if (!updated) {
      res.status(404).json({ error: 'Rule not found' });
      return;
    }
    res.json({ rule: updated });
  });

  router.delete('/rules/:id', (req, res) => {
    const deleted = db.deleteRule(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Rule not found' });
      return;
    }
    res.json({ deleted: true });
  });

  router.post('/rules/dry-run', (req, res) => {
    const { rule, deviceId, telemetry } = req.body ?? {};
    if (!rule || !Array.isArray(rule.nodes) || !Array.isArray(rule.edges)) {
      res.status(400).json({ error: 'rule with nodes[] and edges[] is required' });
      return;
    }
    const devices = db.listDevices();
    const targetDevice =
      devices.find((d) => d.id === deviceId) ?? devices[0];
    if (!targetDevice) {
      res.status(400).json({ error: 'No device available for dry-run' });
      return;
    }

    const dryEngine = new VisualRuleEngine();
    const history = db.getTelemetry(targetDevice.id, 30);
    const latest = history[history.length - 1];
    const syntheticPoint: TelemetryPoint = {
      id: 0,
      deviceId: targetDevice.id,
      timestamp: new Date().toISOString(),
      temperature: Number(telemetry?.temperature ?? latest?.temperature ?? 25),
      humidity: Number(telemetry?.humidity ?? latest?.humidity ?? 45),
      voltage: Number(telemetry?.voltage ?? latest?.voltage ?? 230),
      vibration: Number(telemetry?.vibration ?? latest?.vibration ?? 1.2),
      powerKw: Number(telemetry?.powerKw ?? latest?.powerKw ?? 6.0),
      anomalyScore: Number(telemetry?.anomalyScore ?? latest?.anomalyScore ?? 15),
      isAnomaly: Number(telemetry?.anomalyScore ?? 15) >= 62,
    };

    const workflow: RuleWorkflow = {
      id: rule.id ?? 'dry-run',
      name: rule.name ?? 'Dry Run Rule',
      description: rule.description ?? '',
      enabled: true,
      nodes: rule.nodes,
      edges: rule.edges,
      triggerCount: 0,
      lastTriggeredAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const result = dryEngine.evaluateRule(workflow, targetDevice, syntheticPoint, history);
    res.json({ result, device: targetDevice, point: syntheticPoint });
  });

  // Alerts
  router.get('/alerts', (req, res) => {
    const status =
      typeof req.query.status === 'string' && req.query.status !== 'all'
        ? (req.query.status as AlertStatus)
        : undefined;
    res.json({ alerts: db.listAlerts(status, 150) });
  });

  router.patch('/alerts/:id', (req, res) => {
    const status = req.body?.status as AlertStatus | undefined;
    if (!status || !['open', 'acknowledged', 'resolved'].includes(status)) {
      res.status(400).json({ error: 'Valid status (open|acknowledged|resolved) required' });
      return;
    }
    const updated = db.updateAlertStatus(req.params.id, status);
    if (!updated) {
      res.status(404).json({ error: 'Alert not found' });
      return;
    }
    broadcast?.({ type: 'alert', payload: updated });
    res.json({ alert: updated });
  });

  // Executions
  router.get('/executions', (req, res) => {
    const limit = Number(req.query.limit ?? 50);
    res.json({ executions: db.listExecutions(Number.isFinite(limit) ? limit : 50) });
  });

  // Live Anomaly & Rule Engine Evaluation Benchmark
  router.post('/evaluate', (_req, res) => {
    const benchmark = runEngineEvaluation();
    res.json(benchmark);
  });

  return router;
}

/**
 * Runs an automated synthetic benchmark evaluating:
 * 1. Statistical EWMA/Z-Score Anomaly Detector (Precision, Recall, F1, Accuracy)
 * 2. Visual DAG Rule Engine Throughput & Latency (p50, p95, p99, ops/sec)
 */
export function runEngineEvaluation() {
  const engine = new VisualRuleEngine();
  const sampleDevice: Device = {
    id: 'eval-dev-01',
    name: 'Evaluation Sensor Node',
    type: 'server_rack',
    location: 'Test Bench',
    status: 'online',
    apiKey: 'nxf_eval',
    faultMode: 'none',
    metadata: {},
    lastSeen: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };

  const history: TelemetryPoint[] = [];
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;

  // Deterministic pseudo-random generator for reproducible evaluation
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const totalSamples = 600;
  const latenciesMs: number[] = [];

  const testRule: RuleWorkflow = {
    id: 'eval-rule',
    name: 'Eval Composite Rule',
    description: 'Benchmark rule',
    enabled: true,
    triggerCount: 0,
    lastTriggeredAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    nodes: [
      {
        id: 't1',
        kind: 'telemetry_threshold',
        category: 'trigger',
        label: 'Temp > 36',
        x: 0,
        y: 0,
        config: { deviceId: 'any', metric: 'temperature', operator: '>', value: 36 },
      },
      {
        id: 't2',
        kind: 'anomaly_spike',
        category: 'trigger',
        label: 'Anomaly >= 62',
        x: 0,
        y: 100,
        config: { deviceId: 'any', minScore: 62 },
      },
      {
        id: 'g1',
        kind: 'or_gate',
        category: 'logic',
        label: 'OR',
        x: 200,
        y: 50,
        config: {},
      },
      {
        id: 'a1',
        kind: 'create_alert',
        category: 'action',
        label: 'Alert',
        x: 400,
        y: 50,
        config: { severity: 'warning', title: 'Eval Alert', messageTemplate: 'Eval' },
      },
    ],
    edges: [
      { id: 'e1', source: 't1', target: 'g1' },
      { id: 'e2', source: 't2', target: 'g1' },
      { id: 'e3', source: 'g1', target: 'a1' },
    ],
  };

  for (let i = 0; i < totalSamples; i++) {
    // Inject ground-truth anomalies in ~15% of post-warmup samples
    const isWarmup = i < 20;
    const groundTruthAnomaly = !isWarmup && i % 7 === 0;

    const baseTemp = 26 + Math.sin(i / 8) * 1.1 + (rand() - 0.5) * 1.2;
    const baseHum = 44 + (rand() - 0.5) * 2.0;
    const baseVolt = 230 + (rand() - 0.5) * 2.4;
    const baseVib = 0.8 + (rand() - 0.5) * 0.2;
    const basePow = 7.2 + (rand() - 0.5) * 0.6;

    const payload = {
      deviceId: sampleDevice.id,
      timestamp: new Date(Date.now() + i * 1000).toISOString(),
      temperature: groundTruthAnomaly ? baseTemp + 14.5 : baseTemp,
      humidity: baseHum,
      voltage: groundTruthAnomaly && i % 14 === 0 ? baseVolt + 24 : baseVolt,
      vibration: groundTruthAnomaly && i % 21 === 0 ? baseVib + 3.8 : baseVib,
      powerKw: groundTruthAnomaly ? basePow + 4.1 : basePow,
    };

    const { anomalyScore, isAnomaly } = computeAnomalyScore(payload, history.slice(-30));
    const point: TelemetryPoint = {
      ...payload,
      id: i + 1,
      anomalyScore,
      isAnomaly,
    };

    const execResult = engine.evaluateRule(testRule, sampleDevice, point, history.slice(-30));
    latenciesMs.push(execResult.executionMs);

    if (!isWarmup) {
      if (groundTruthAnomaly && isAnomaly) tp++;
      else if (!groundTruthAnomaly && isAnomaly) fp++;
      else if (!groundTruthAnomaly && !isAnomaly) tn++;
      else fn++;
    }

    // Only append normal baseline points or bounded history so window stays calibrated
    if (!groundTruthAnomaly) {
      history.push(point);
    }
  }

  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const accuracy = (tp + tn) / Math.max(1, tp + fp + tn + fn);

  const sortedLatencies = [...latenciesMs].sort((a, b) => a - b);
  const percentile = (p: number) =>
    sortedLatencies[Math.min(sortedLatencies.length - 1, Math.floor(sortedLatencies.length * p))] ?? 0;
  const avgMs = latenciesMs.reduce((a, b) => a + b, 0) / latenciesMs.length;

  return {
    evaluatedAt: new Date().toISOString(),
    datasetSize: totalSamples,
    warmupSamples: 20,
    confusionMatrix: { tp, fp, tn, fn },
    anomalyMetrics: {
      precision: Math.round(precision * 10000) / 100,
      recall: Math.round(recall * 10000) / 100,
      f1Score: Math.round(f1 * 10000) / 100,
      accuracy: Math.round(accuracy * 10000) / 100,
    },
    ruleEngineLatency: {
      avgMs: Math.round(avgMs * 1000) / 1000,
      p50Ms: Math.round(percentile(0.5) * 1000) / 1000,
      p95Ms: Math.round(percentile(0.95) * 1000) / 1000,
      p99Ms: Math.round(percentile(0.99) * 1000) / 1000,
      throughputEvaluationsPerSec: Math.round(1000 / Math.max(avgMs, 0.001)),
    },
  };
}
