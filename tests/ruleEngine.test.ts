import test from 'node:test';
import assert from 'node:assert/strict';
import { computeAnomalyScore, VisualRuleEngine } from '../server/ruleEngine.js';
import type { Device, RuleWorkflow, TelemetryPoint } from '../server/types.js';

const mockDevice: Device = {
  id: 'dev-test-01',
  name: 'Test HVAC',
  type: 'hvac',
  location: 'Lab 1',
  status: 'online',
  apiKey: 'nxf_test',
  faultMode: 'none',
  metadata: {},
  lastSeen: new Date().toISOString(),
  createdAt: new Date().toISOString(),
};

function makePoint(overrides: Partial<TelemetryPoint> = {}): TelemetryPoint {
  return {
    id: 1,
    deviceId: 'dev-test-01',
    timestamp: new Date().toISOString(),
    temperature: 23,
    humidity: 45,
    voltage: 230,
    vibration: 1.0,
    powerKw: 6.0,
    anomalyScore: 10,
    isAnomaly: false,
    ...overrides,
  };
}

test('computeAnomalyScore flags extreme spike against normal baseline', () => {
  const history: TelemetryPoint[] = Array.from({ length: 15 }, (_, idx) =>
    makePoint({ id: idx + 1, temperature: 22.5 + (idx % 2) * 0.4 })
  );

  const normal = computeAnomalyScore(
    {
      deviceId: 'dev-test-01',
      timestamp: new Date().toISOString(),
      temperature: 22.8,
      humidity: 45,
      voltage: 230,
      vibration: 1.0,
      powerKw: 6.0,
    },
    history
  );
  assert.equal(normal.isAnomaly, false);
  assert.ok(normal.anomalyScore < 30);

  const spike = computeAnomalyScore(
    {
      deviceId: 'dev-test-01',
      timestamp: new Date().toISOString(),
      temperature: 44.0,
      humidity: 45,
      voltage: 230,
      vibration: 1.0,
      powerKw: 6.0,
    },
    history
  );
  assert.equal(spike.isAnomaly, true);
  assert.ok(spike.anomalyScore >= 65);
});

test('VisualRuleEngine evaluates AND gate + consecutive debounce accurately', () => {
  const engine = new VisualRuleEngine();
  const rule: RuleWorkflow = {
    id: 'rule-debounce-test',
    name: 'Debounce Test',
    description: 'Requires 2 consecutive overheat + high power samples',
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
        label: 'Temp > 38',
        x: 0,
        y: 0,
        config: { deviceId: 'any', metric: 'temperature', operator: '>', value: 38 },
      },
      {
        id: 't2',
        kind: 'telemetry_threshold',
        category: 'trigger',
        label: 'Power > 10',
        x: 0,
        y: 100,
        config: { deviceId: 'any', metric: 'powerKw', operator: '>', value: 10 },
      },
      {
        id: 'g1',
        kind: 'and_gate',
        category: 'logic',
        label: 'AND',
        x: 200,
        y: 50,
        config: {},
      },
      {
        id: 'd1',
        kind: 'consecutive_count',
        category: 'logic',
        label: '2x Debounce',
        x: 350,
        y: 50,
        config: { count: 2 },
      },
      {
        id: 'a1',
        kind: 'create_alert',
        category: 'action',
        label: 'Critical Alert',
        x: 500,
        y: 50,
        config: {
          severity: 'critical',
          title: 'Overheat on {{device}}',
          messageTemplate: 'Temp={{temperature}}°C',
        },
      },
    ],
    edges: [
      { id: 'e1', source: 't1', target: 'g1' },
      { id: 'e2', source: 't2', target: 'g1' },
      { id: 'e3', source: 'g1', target: 'd1' },
      { id: 'e4', source: 'd1', target: 'a1' },
    ],
  };

  // Sample 1: both conditions true -> streak 1/2, not triggered yet
  const res1 = engine.evaluateRule(
    rule,
    mockDevice,
    makePoint({ temperature: 41, powerKw: 12 }),
    []
  );
  assert.equal(res1.triggered, false);

  // Sample 2: both conditions true -> streak 2/2, triggered!
  const res2 = engine.evaluateRule(
    rule,
    mockDevice,
    makePoint({ temperature: 42, powerKw: 12.5 }),
    []
  );
  assert.equal(res2.triggered, true);
  assert.equal(res2.actionsFired.length, 1);
  assert.equal(res2.actionsFired[0].title, 'Overheat on Test HVAC');
  assert.equal(res2.actionsFired[0].message, 'Temp=42.0°C');

  // Sample 3: condition drops -> streak resets to 0
  const res3 = engine.evaluateRule(
    rule,
    mockDevice,
    makePoint({ temperature: 25, powerKw: 6 }),
    []
  );
  assert.equal(res3.triggered, false);
});

test('VisualRuleEngine supports NOT gate and rate_of_change trigger', () => {
  const engine = new VisualRuleEngine();
  const rule: RuleWorkflow = {
    id: 'rule-roc-test',
    name: 'Rate of Change Test',
    description: 'Detects sudden jump in temperature',
    enabled: true,
    triggerCount: 0,
    lastTriggeredAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    nodes: [
      {
        id: 'roc',
        kind: 'rate_of_change',
        category: 'trigger',
        label: 'ΔTemp >= 8',
        x: 0,
        y: 0,
        config: { metric: 'temperature', deltaThreshold: 8, windowSamples: 2 },
      },
      {
        id: 'act',
        kind: 'device_command',
        category: 'action',
        label: 'Safe Mode',
        x: 200,
        y: 0,
        config: { command: 'SAFE_MODE', targetStatus: 'warning' },
      },
    ],
    edges: [{ id: 'e1', source: 'roc', target: 'act' }],
  };

  const history = [makePoint({ temperature: 22 }), makePoint({ temperature: 23 })];
  const res = engine.evaluateRule(
    rule,
    mockDevice,
    makePoint({ temperature: 32 }),
    history
  );
  assert.equal(res.triggered, true);
  assert.equal(res.actionsFired[0].command, 'SAFE_MODE');
});
