export type DeviceType =
  | 'hvac'
  | 'server_rack'
  | 'inverter'
  | 'cleanroom'
  | 'freezer'
  | 'conveyor'
  | 'custom';

export type DeviceStatus = 'online' | 'warning' | 'critical' | 'offline';
export type FaultMode =
  | 'none'
  | 'overheat'
  | 'voltage_spike'
  | 'vibration_surge'
  | 'offline';

export type MetricKey =
  | 'temperature'
  | 'humidity'
  | 'voltage'
  | 'vibration'
  | 'powerKw'
  | 'anomalyScore';

export interface Device {
  id: string;
  name: string;
  type: DeviceType;
  location: string;
  status: DeviceStatus;
  apiKey: string;
  faultMode: FaultMode;
  metadata: Record<string, string | number | boolean>;
  lastSeen: string;
  createdAt: string;
}

export interface TelemetryPoint {
  id: number;
  deviceId: string;
  timestamp: string;
  temperature: number;
  humidity: number;
  voltage: number;
  vibration: number;
  powerKw: number;
  anomalyScore: number;
  isAnomaly: boolean;
}

export type NodeKind =
  | 'telemetry_threshold'
  | 'anomaly_spike'
  | 'rate_of_change'
  | 'and_gate'
  | 'or_gate'
  | 'not_gate'
  | 'consecutive_count'
  | 'create_alert'
  | 'webhook_dispatch'
  | 'device_command';

export type NodeCategory = 'trigger' | 'logic' | 'action';

export interface RuleNodeConfig {
  deviceId?: string;
  metric?: MetricKey;
  operator?: '>' | '>=' | '<' | '<=' | '==' | '!=';
  value?: number;
  minScore?: number;
  deltaThreshold?: number;
  windowSamples?: number;
  count?: number;
  severity?: 'info' | 'warning' | 'critical';
  title?: string;
  messageTemplate?: string;
  url?: string;
  command?: string;
  targetStatus?: DeviceStatus;
}

export interface RuleNode {
  id: string;
  kind: NodeKind;
  category: NodeCategory;
  label: string;
  x: number;
  y: number;
  config: RuleNodeConfig;
}

export interface RuleEdge {
  id: string;
  source: string;
  target: string;
}

export interface RuleWorkflow {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  nodes: RuleNode[];
  edges: RuleEdge[];
  triggerCount: number;
  lastTriggeredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type AlertSeverity = 'info' | 'warning' | 'critical';
export type AlertStatus = 'open' | 'acknowledged' | 'resolved';

export interface AlertRecord {
  id: string;
  ruleId: string;
  ruleName: string;
  deviceId: string;
  deviceName: string;
  severity: AlertSeverity;
  title: string;
  message: string;
  metricSnapshot: Record<string, number>;
  status: AlertStatus;
  createdAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
}

export interface NodeEvaluationTrace {
  nodeId: string;
  kind: NodeKind;
  label: string;
  result: boolean;
  detail: string;
}

export interface RuleExecutionResult {
  ruleId: string;
  ruleName: string;
  deviceId: string;
  triggered: boolean;
  executionMs: number;
  nodeResults: NodeEvaluationTrace[];
  actionsFired: Array<{
    nodeId: string;
    kind: NodeKind;
    summary: string;
  }>;
}

export interface RuleExecutionLog {
  id: number;
  ruleId: string;
  ruleName: string;
  deviceId: string;
  triggered: boolean;
  executionMs: number;
  trace: NodeEvaluationTrace[];
  createdAt: string;
}

export interface OverviewStats {
  totalDevices: number;
  onlineDevices: number;
  warningOrCriticalDevices: number;
  openAlerts: number;
  activeRules: number;
  totalTelemetryPoints: number;
  avgRuleLatencyMs: number;
}

export interface EvaluationReport {
  evaluatedAt: string;
  datasetSize: number;
  warmupSamples: number;
  confusionMatrix: { tp: number; fp: number; tn: number; fn: number };
  anomalyMetrics: {
    precision: number;
    recall: number;
    f1Score: number;
    accuracy: number;
  };
  ruleEngineLatency: {
    avgMs: number;
    p50Ms: number;
    p95Ms: number;
    p99Ms: number;
    throughputEvaluationsPerSec: number;
  };
}
