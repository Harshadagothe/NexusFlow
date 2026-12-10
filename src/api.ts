import type {
  AlertRecord,
  AlertStatus,
  Device,
  EvaluationReport,
  FaultMode,
  OverviewStats,
  RuleExecutionLog,
  RuleExecutionResult,
  RuleWorkflow,
  TelemetryPoint,
} from './types';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getOverview: () =>
    request<{
      stats: OverviewStats;
      simulator: { running: boolean; intervalMs: number };
    }>('/api/overview'),

  getDevices: () => request<{ devices: Device[] }>('/api/devices'),

  createDevice: (input: {
    name: string;
    type: Device['type'];
    location: string;
  }) =>
    request<{ device: Device }>('/api/devices', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateDeviceFault: (id: string, faultMode: FaultMode) =>
    request<{ device: Device }>(`/api/devices/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ faultMode }),
    }),

  deleteDevice: (id: string) =>
    request<{ deleted: boolean }>(`/api/devices/${id}`, {
      method: 'DELETE',
    }),

  getTelemetry: (deviceId = 'all', limit = 80) =>
    request<{ telemetry: TelemetryPoint[] }>(
      `/api/telemetry?deviceId=${encodeURIComponent(deviceId)}&limit=${limit}`
    ),

  ingestTelemetry: (payload: {
    deviceId: string;
    temperature: number;
    humidity: number;
    voltage: number;
    vibration: number;
    powerKw: number;
  }) =>
    request<{ point: TelemetryPoint }>('/api/telemetry/ingest', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  setSimulator: (running: boolean, intervalMs?: number) =>
    request<{ simulator: { running: boolean; intervalMs: number } }>(
      '/api/simulator',
      {
        method: 'POST',
        body: JSON.stringify({ running, intervalMs }),
      }
    ),

  getRules: () => request<{ rules: RuleWorkflow[] }>('/api/rules'),

  saveRule: (rule: Partial<RuleWorkflow> & { name: string }) =>
    request<{ rule: RuleWorkflow }>('/api/rules', {
      method: 'POST',
      body: JSON.stringify(rule),
    }),

  toggleRule: (id: string, enabled: boolean) =>
    request<{ rule: RuleWorkflow }>(`/api/rules/${id}/toggle`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled }),
    }),

  deleteRule: (id: string) =>
    request<{ deleted: boolean }>(`/api/rules/${id}`, {
      method: 'DELETE',
    }),

  dryRunRule: (input: {
    rule: Partial<RuleWorkflow>;
    deviceId?: string;
    telemetry?: Record<string, number>;
  }) =>
    request<{
      result: RuleExecutionResult;
      device: Device;
      point: TelemetryPoint;
    }>('/api/rules/dry-run', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  getAlerts: (status = 'all') =>
    request<{ alerts: AlertRecord[] }>(
      `/api/alerts?status=${encodeURIComponent(status)}`
    ),

  updateAlertStatus: (id: string, status: AlertStatus) =>
    request<{ alert: AlertRecord }>(`/api/alerts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  getExecutions: (limit = 40) =>
    request<{ executions: RuleExecutionLog[] }>(
      `/api/executions?limit=${limit}`
    ),

  runEvaluation: () =>
    request<EvaluationReport>('/api/evaluate', { method: 'POST' }),
};
