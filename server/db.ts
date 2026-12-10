import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type {
  AlertRecord,
  AlertSeverity,
  AlertStatus,
  Device,
  DeviceStatus,
  FaultMode,
  RuleExecutionLog,
  RuleWorkflow,
  TelemetryPoint,
} from './types.js';

export class NexusDatabase {
  private db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.initSchema();
    this.seedDefaults();
  }

  public close(): void {
    this.db.close();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS devices (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        location TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'online',
        api_key TEXT NOT NULL,
        fault_mode TEXT NOT NULL DEFAULT 'none',
        metadata_json TEXT NOT NULL DEFAULT '{}',
        last_seen TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS telemetry (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        device_id TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        temperature REAL NOT NULL,
        humidity REAL NOT NULL,
        voltage REAL NOT NULL,
        vibration REAL NOT NULL,
        power_kw REAL NOT NULL,
        anomaly_score REAL NOT NULL DEFAULT 0,
        is_anomaly INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_telemetry_device_time
        ON telemetry (device_id, id DESC);

      CREATE TABLE IF NOT EXISTS rules (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        nodes_json TEXT NOT NULL,
        edges_json TEXT NOT NULL,
        trigger_count INTEGER NOT NULL DEFAULT 0,
        last_triggered_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS alerts (
        id TEXT PRIMARY KEY,
        rule_id TEXT NOT NULL,
        rule_name TEXT NOT NULL,
        device_id TEXT NOT NULL,
        device_name TEXT NOT NULL,
        severity TEXT NOT NULL,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        metric_snapshot_json TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open',
        created_at TEXT NOT NULL,
        acknowledged_at TEXT,
        resolved_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_alerts_status_time
        ON alerts (status, created_at DESC);

      CREATE TABLE IF NOT EXISTS rule_executions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        rule_id TEXT NOT NULL,
        rule_name TEXT NOT NULL,
        device_id TEXT NOT NULL,
        triggered INTEGER NOT NULL,
        execution_ms REAL NOT NULL,
        trace_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_exec_time
        ON rule_executions (id DESC);
    `);
  }

  private seedDefaults(): void {
    const deviceCountRow = this.db
      .prepare('SELECT COUNT(*) as cnt FROM devices')
      .get() as { cnt: number };

    if (deviceCountRow.cnt === 0) {
      const now = new Date().toISOString();
      const seedDevices: Array<Omit<Device, 'apiKey' | 'lastSeen' | 'createdAt'>> = [
        {
          id: 'dev-hvac-01',
          name: 'HVAC Chiller Alpha',
          type: 'hvac',
          location: 'Plant A • Roof North',
          status: 'online',
          faultMode: 'none',
          metadata: { firmware: 'v2.4.1', protocol: 'MQTT/WS', targetTemp: 22.5 },
        },
        {
          id: 'dev-rack-04',
          name: 'Server Rack Cluster B4',
          type: 'server_rack',
          location: 'Data Hall 2 • Aisle B',
          status: 'online',
          faultMode: 'none',
          metadata: { firmware: 'v3.1.0', protocol: 'REST/TLS', rackUnits: 42 },
        },
        {
          id: 'dev-inv-02',
          name: 'Solar Grid Inverter 02',
          type: 'inverter',
          location: 'Substation East',
          status: 'online',
          faultMode: 'none',
          metadata: { firmware: 'v1.9.8', protocol: 'Modbus-TCP', phases: 3 },
        },
        {
          id: 'dev-cln-01',
          name: 'ISO-5 Cleanroom Node',
          type: 'cleanroom',
          location: 'Lab Wing • Bay 1',
          status: 'online',
          faultMode: 'none',
          metadata: { firmware: 'v2.0.3', protocol: 'MQTT/WS', class: 'ISO-5' },
        },
        {
          id: 'dev-frz-03',
          name: 'Cryo Cold-Storage Unit 03',
          type: 'freezer',
          location: 'Warehouse C • Cold Zone',
          status: 'online',
          faultMode: 'none',
          metadata: { firmware: 'v2.2.0', protocol: 'BLE-Gateway', targetTemp: -18 },
        },
        {
          id: 'dev-cnv-07',
          name: 'Assembly Conveyor Drive 07',
          type: 'conveyor',
          location: 'Floor 1 • Line 7',
          status: 'online',
          faultMode: 'none',
          metadata: { firmware: 'v4.0.1', protocol: 'OPC-UA', rpm: 1450 },
        },
      ];

      const insertDevice = this.db.prepare(`
        INSERT INTO devices (id, name, type, location, status, api_key, fault_mode, metadata_json, last_seen, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const dev of seedDevices) {
        insertDevice.run(
          dev.id,
          dev.name,
          dev.type,
          dev.location,
          dev.status,
          `nxf_${crypto.randomBytes(12).toString('hex')}`,
          dev.faultMode,
          JSON.stringify(dev.metadata),
          now,
          now
        );
      }
    }

    const ruleCountRow = this.db
      .prepare('SELECT COUNT(*) as cnt FROM rules')
      .get() as { cnt: number };

    if (ruleCountRow.cnt === 0) {
      const now = new Date().toISOString();
      const seedRules: Omit<RuleWorkflow, 'triggerCount' | 'lastTriggeredAt' | 'createdAt' | 'updatedAt'>[] = [
        {
          id: 'rule-thermal-runaway',
          name: 'Thermal Runaway Guard',
          description:
            'Triggers a critical alert and safe-throttle command when temperature exceeds 38°C AND power draw exceeds 11 kW for 2 consecutive samples.',
          enabled: true,
          nodes: [
            {
              id: 'n1',
              kind: 'telemetry_threshold',
              category: 'trigger',
              label: 'Temp > 38°C',
              x: 60,
              y: 80,
              config: { deviceId: 'any', metric: 'temperature', operator: '>', value: 38 },
            },
            {
              id: 'n2',
              kind: 'telemetry_threshold',
              category: 'trigger',
              label: 'Power > 11 kW',
              x: 60,
              y: 240,
              config: { deviceId: 'any', metric: 'powerKw', operator: '>', value: 11 },
            },
            {
              id: 'n3',
              kind: 'and_gate',
              category: 'logic',
              label: 'AND Gate',
              x: 340,
              y: 160,
              config: {},
            },
            {
              id: 'n4',
              kind: 'consecutive_count',
              category: 'logic',
              label: 'Debounce (2x)',
              x: 560,
              y: 160,
              config: { count: 2 },
            },
            {
              id: 'n5',
              kind: 'create_alert',
              category: 'action',
              label: 'Critical Thermal Alert',
              x: 800,
              y: 90,
              config: {
                severity: 'critical',
                title: 'Thermal Runaway Detected on {{device}}',
                messageTemplate:
                  '{{device}} ({{location}}) hit {{temperature}}°C at {{powerKw}} kW. Auto-throttling initiated.',
              },
            },
            {
              id: 'n6',
              kind: 'device_command',
              category: 'action',
              label: 'Throttle Device',
              x: 800,
              y: 230,
              config: { command: 'ENGAGE_COOLING_THROTTLE', targetStatus: 'critical' },
            },
          ],
          edges: [
            { id: 'e1', source: 'n1', target: 'n3' },
            { id: 'e2', source: 'n2', target: 'n3' },
            { id: 'e3', source: 'n3', target: 'n4' },
            { id: 'e4', source: 'n4', target: 'n5' },
            { id: 'e5', source: 'n4', target: 'n6' },
          ],
        },
        {
          id: 'rule-voltage-anomaly',
          name: 'Grid Voltage & Anomaly Spike',
          description:
            'Fires a warning alert and webhook notification if voltage exceeds 248V OR statistical anomaly score reaches 65+.',
          enabled: true,
          nodes: [
            {
              id: 'v1',
              kind: 'telemetry_threshold',
              category: 'trigger',
              label: 'Voltage > 248V',
              x: 70,
              y: 80,
              config: { deviceId: 'any', metric: 'voltage', operator: '>', value: 248 },
            },
            {
              id: 'v2',
              kind: 'anomaly_spike',
              category: 'trigger',
              label: 'Anomaly >= 65',
              x: 70,
              y: 240,
              config: { deviceId: 'any', minScore: 65 },
            },
            {
              id: 'v3',
              kind: 'or_gate',
              category: 'logic',
              label: 'OR Gate',
              x: 360,
              y: 160,
              config: {},
            },
            {
              id: 'v4',
              kind: 'create_alert',
              category: 'action',
              label: 'Power Anomaly Warning',
              x: 660,
              y: 90,
              config: {
                severity: 'warning',
                title: 'Electrical / Telemetry Anomaly on {{device}}',
                messageTemplate:
                  '{{device}} reported voltage={{voltage}}V with EWMA anomaly score={{anomalyScore}}.',
              },
            },
            {
              id: 'v5',
              kind: 'webhook_dispatch',
              category: 'action',
              label: 'Notify Ops Webhook',
              x: 660,
              y: 230,
              config: { url: 'https://hooks.nexusflow.local/grid-ops' },
            },
          ],
          edges: [
            { id: 've1', source: 'v1', target: 'v3' },
            { id: 've2', source: 'v2', target: 'v3' },
            { id: 've3', source: 'v3', target: 'v4' },
            { id: 've4', source: 'v3', target: 'v5' },
          ],
        },
        {
          id: 'rule-vibration-bearing',
          name: 'Bearing Wear Vibration Monitor',
          description:
            'Detects sustained mechanical vibration (> 4.5 mm/s) on rotating machinery and flags predictive maintenance.',
          enabled: true,
          nodes: [
            {
              id: 'b1',
              kind: 'telemetry_threshold',
              category: 'trigger',
              label: 'Vibration > 4.5',
              x: 80,
              y: 140,
              config: { deviceId: 'any', metric: 'vibration', operator: '>', value: 4.5 },
            },
            {
              id: 'b2',
              kind: 'consecutive_count',
              category: 'logic',
              label: 'Sustained (3x)',
              x: 370,
              y: 140,
              config: { count: 3 },
            },
            {
              id: 'b3',
              kind: 'create_alert',
              category: 'action',
              label: 'Maintenance Alert',
              x: 670,
              y: 140,
              config: {
                severity: 'warning',
                title: 'Mechanical Vibration Surge on {{device}}',
                messageTemplate:
                  'Sustained vibration of {{vibration}} mm/s detected at {{location}}. Schedule bearing inspection.',
              },
            },
          ],
          edges: [
            { id: 'be1', source: 'b1', target: 'b2' },
            { id: 'be2', source: 'b2', target: 'b3' },
          ],
        },
      ];

      const insertRule = this.db.prepare(`
        INSERT INTO rules (id, name, description, enabled, nodes_json, edges_json, trigger_count, last_triggered_at, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 0, NULL, ?, ?)
      `);

      for (const r of seedRules) {
        insertRule.run(
          r.id,
          r.name,
          r.description,
          r.enabled ? 1 : 0,
          JSON.stringify(r.nodes),
          JSON.stringify(r.edges),
          now,
          now
        );
      }
    }
  }

  public listDevices(): Device[] {
    const rows = this.db
      .prepare('SELECT * FROM devices ORDER BY created_at ASC')
      .all() as Array<Record<string, unknown>>;
    return rows.map((r) => this.mapDevice(r));
  }

  public getDevice(id: string): Device | null {
    const row = this.db
      .prepare('SELECT * FROM devices WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;
    return row ? this.mapDevice(row) : null;
  }

  public createDevice(input: {
    id?: string;
    name: string;
    type: Device['type'];
    location: string;
    metadata?: Record<string, string | number | boolean>;
  }): Device {
    const now = new Date().toISOString();
    const id =
      input.id?.trim() ||
      `dev-${input.type.slice(0, 3)}-${crypto.randomBytes(3).toString('hex')}`;
    const apiKey = `nxf_${crypto.randomBytes(12).toString('hex')}`;
    this.db
      .prepare(
        `INSERT INTO devices (id, name, type, location, status, api_key, fault_mode, metadata_json, last_seen, created_at)
         VALUES (?, ?, ?, ?, 'online', ?, 'none', ?, ?, ?)`
      )
      .run(
        id,
        input.name,
        input.type,
        input.location,
        apiKey,
        JSON.stringify(input.metadata ?? {}),
        now,
        now
      );
    return this.getDevice(id)!;
  }

  public updateDevice(
    id: string,
    patch: Partial<{
      name: string;
      location: string;
      status: DeviceStatus;
      faultMode: FaultMode;
      lastSeen: string;
    }>
  ): Device | null {
    const current = this.getDevice(id);
    if (!current) return null;
    this.db
      .prepare(
        `UPDATE devices SET name = ?, location = ?, status = ?, fault_mode = ?, last_seen = ? WHERE id = ?`
      )
      .run(
        patch.name ?? current.name,
        patch.location ?? current.location,
        patch.status ?? current.status,
        patch.faultMode ?? current.faultMode,
        patch.lastSeen ?? current.lastSeen,
        id
      );
    return this.getDevice(id);
  }

  public deleteDevice(id: string): boolean {
    const res = this.db.prepare('DELETE FROM devices WHERE id = ?').run(id);
    return Number(res.changes) > 0;
  }

  public insertTelemetry(
    point: Omit<TelemetryPoint, 'id'>
  ): TelemetryPoint {
    const res = this.db
      .prepare(
        `INSERT INTO telemetry (device_id, timestamp, temperature, humidity, voltage, vibration, power_kw, anomaly_score, is_anomaly)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        point.deviceId,
        point.timestamp,
        point.temperature,
        point.humidity,
        point.voltage,
        point.vibration,
        point.powerKw,
        point.anomalyScore,
        point.isAnomaly ? 1 : 0
      );

    // Keep telemetry table bounded to recent 300 points per device for snappy performance
    this.db
      .prepare(
        `DELETE FROM telemetry WHERE device_id = ? AND id NOT IN (
          SELECT id FROM telemetry WHERE device_id = ? ORDER BY id DESC LIMIT 300
        )`
      )
      .run(point.deviceId, point.deviceId);

    return {
      ...point,
      id: Number(res.lastInsertRowid),
    };
  }

  public getTelemetry(deviceId?: string, limit = 80): TelemetryPoint[] {
    const safeLimit = Math.min(Math.max(1, limit), 500);
    const rows = deviceId
      ? (this.db
          .prepare(
            `SELECT * FROM telemetry WHERE device_id = ? ORDER BY id DESC LIMIT ?`
          )
          .all(deviceId, safeLimit) as Array<Record<string, unknown>>)
      : (this.db
          .prepare(`SELECT * FROM telemetry ORDER BY id DESC LIMIT ?`)
          .all(safeLimit) as Array<Record<string, unknown>>);

    return rows.reverse().map((r) => this.mapTelemetry(r));
  }

  public listRules(): RuleWorkflow[] {
    const rows = this.db
      .prepare('SELECT * FROM rules ORDER BY created_at ASC')
      .all() as Array<Record<string, unknown>>;
    return rows.map((r) => this.mapRule(r));
  }

  public getRule(id: string): RuleWorkflow | null {
    const row = this.db
      .prepare('SELECT * FROM rules WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;
    return row ? this.mapRule(row) : null;
  }

  public saveRule(
    input: Omit<RuleWorkflow, 'triggerCount' | 'lastTriggeredAt' | 'createdAt' | 'updatedAt'> & {
      id?: string;
    }
  ): RuleWorkflow {
    const now = new Date().toISOString();
    const id = input.id?.trim() || `rule-${crypto.randomBytes(4).toString('hex')}`;
    const existing = this.getRule(id);
    if (existing) {
      this.db
        .prepare(
          `UPDATE rules SET name = ?, description = ?, enabled = ?, nodes_json = ?, edges_json = ?, updated_at = ? WHERE id = ?`
        )
        .run(
          input.name,
          input.description,
          input.enabled ? 1 : 0,
          JSON.stringify(input.nodes),
          JSON.stringify(input.edges),
          now,
          id
        );
    } else {
      this.db
        .prepare(
          `INSERT INTO rules (id, name, description, enabled, nodes_json, edges_json, trigger_count, last_triggered_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 0, NULL, ?, ?)`
        )
        .run(
          id,
          input.name,
          input.description,
          input.enabled ? 1 : 0,
          JSON.stringify(input.nodes),
          JSON.stringify(input.edges),
          now,
          now
        );
    }
    return this.getRule(id)!;
  }

  public toggleRule(id: string, enabled: boolean): RuleWorkflow | null {
    const now = new Date().toISOString();
    const res = this.db
      .prepare('UPDATE rules SET enabled = ?, updated_at = ? WHERE id = ?')
      .run(enabled ? 1 : 0, now, id);
    if (Number(res.changes) === 0) return null;
    return this.getRule(id);
  }

  public recordRuleTrigger(id: string): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        'UPDATE rules SET trigger_count = trigger_count + 1, last_triggered_at = ? WHERE id = ?'
      )
      .run(now, id);
  }

  public deleteRule(id: string): boolean {
    const res = this.db.prepare('DELETE FROM rules WHERE id = ?').run(id);
    return Number(res.changes) > 0;
  }

  public createAlert(input: {
    ruleId: string;
    ruleName: string;
    deviceId: string;
    deviceName: string;
    severity: AlertSeverity;
    title: string;
    message: string;
    metricSnapshot: Record<string, number>;
  }): AlertRecord | null {
    // Deduplicate identical open alerts within 20 seconds so dashboards aren't flooded
    const recent = this.db
      .prepare(
        `SELECT id, created_at FROM alerts
         WHERE rule_id = ? AND device_id = ? AND status = 'open'
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(input.ruleId, input.deviceId) as { id: string; created_at: string } | undefined;

    if (recent) {
      const ageMs = Date.now() - new Date(recent.created_at).getTime();
      if (ageMs < 20_000) {
        return null;
      }
    }

    const id = `alt-${crypto.randomBytes(5).toString('hex')}`;
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO alerts (id, rule_id, rule_name, device_id, device_name, severity, title, message, metric_snapshot_json, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`
      )
      .run(
        id,
        input.ruleId,
        input.ruleName,
        input.deviceId,
        input.deviceName,
        input.severity,
        input.title,
        input.message,
        JSON.stringify(input.metricSnapshot),
        now
      );

    return this.getAlert(id);
  }

  public getAlert(id: string): AlertRecord | null {
    const row = this.db
      .prepare('SELECT * FROM alerts WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;
    return row ? this.mapAlert(row) : null;
  }

  public listAlerts(status?: AlertStatus, limit = 100): AlertRecord[] {
    const safeLimit = Math.min(Math.max(1, limit), 300);
    const rows = status
      ? (this.db
          .prepare(
            `SELECT * FROM alerts WHERE status = ? ORDER BY created_at DESC LIMIT ?`
          )
          .all(status, safeLimit) as Array<Record<string, unknown>>)
      : (this.db
          .prepare(`SELECT * FROM alerts ORDER BY created_at DESC LIMIT ?`)
          .all(safeLimit) as Array<Record<string, unknown>>);
    return rows.map((r) => this.mapAlert(r));
  }

  public updateAlertStatus(id: string, status: AlertStatus): AlertRecord | null {
    const now = new Date().toISOString();
    if (status === 'acknowledged') {
      this.db
        .prepare('UPDATE alerts SET status = ?, acknowledged_at = ? WHERE id = ?')
        .run(status, now, id);
    } else if (status === 'resolved') {
      this.db
        .prepare('UPDATE alerts SET status = ?, resolved_at = ? WHERE id = ?')
        .run(status, now, id);
    } else {
      this.db
        .prepare('UPDATE alerts SET status = ? WHERE id = ?')
        .run(status, id);
    }
    return this.getAlert(id);
  }

  public logExecution(entry: Omit<RuleExecutionLog, 'id' | 'createdAt'>): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO rule_executions (rule_id, rule_name, device_id, triggered, execution_ms, trace_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        entry.ruleId,
        entry.ruleName,
        entry.deviceId,
        entry.triggered ? 1 : 0,
        entry.executionMs,
        JSON.stringify(entry.trace),
        now
      );

    // Keep latest 500 execution logs
    this.db.exec(`
      DELETE FROM rule_executions WHERE id NOT IN (
        SELECT id FROM rule_executions ORDER BY id DESC LIMIT 500
      );
    `);
  }

  public listExecutions(limit = 50): RuleExecutionLog[] {
    const safeLimit = Math.min(Math.max(1, limit), 200);
    const rows = this.db
      .prepare('SELECT * FROM rule_executions ORDER BY id DESC LIMIT ?')
      .all(safeLimit) as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: Number(r.id),
      ruleId: String(r.rule_id),
      ruleName: String(r.rule_name),
      deviceId: String(r.device_id),
      triggered: Boolean(r.triggered),
      executionMs: Number(r.execution_ms),
      trace: JSON.parse(String(r.trace_json)),
      createdAt: String(r.created_at),
    }));
  }

  public getOverviewStats(): {
    totalDevices: number;
    onlineDevices: number;
    warningOrCriticalDevices: number;
    openAlerts: number;
    activeRules: number;
    totalTelemetryPoints: number;
    avgRuleLatencyMs: number;
  } {
    const devices = this.listDevices();
    const openAlerts = (
      this.db
        .prepare("SELECT COUNT(*) as cnt FROM alerts WHERE status = 'open'")
        .get() as { cnt: number }
    ).cnt;
    const activeRules = (
      this.db
        .prepare('SELECT COUNT(*) as cnt FROM rules WHERE enabled = 1')
        .get() as { cnt: number }
    ).cnt;
    const totalTelemetryPoints = (
      this.db.prepare('SELECT COUNT(*) as cnt FROM telemetry').get() as {
        cnt: number;
      }
    ).cnt;
    const avgLatencyRow = this.db
      .prepare('SELECT AVG(execution_ms) as avg_ms FROM rule_executions')
      .get() as { avg_ms: number | null };

    return {
      totalDevices: devices.length,
      onlineDevices: devices.filter((d) => d.status !== 'offline').length,
      warningOrCriticalDevices: devices.filter(
        (d) => d.status === 'warning' || d.status === 'critical'
      ).length,
      openAlerts,
      activeRules,
      totalTelemetryPoints,
      avgRuleLatencyMs: Math.round((avgLatencyRow.avg_ms ?? 0) * 1000) / 1000,
    };
  }

  private mapDevice(r: Record<string, unknown>): Device {
    return {
      id: String(r.id),
      name: String(r.name),
      type: r.type as Device['type'],
      location: String(r.location),
      status: r.status as DeviceStatus,
      apiKey: String(r.api_key),
      faultMode: r.fault_mode as FaultMode,
      metadata: JSON.parse(String(r.metadata_json || '{}')),
      lastSeen: String(r.last_seen),
      createdAt: String(r.created_at),
    };
  }

  private mapTelemetry(r: Record<string, unknown>): TelemetryPoint {
    return {
      id: Number(r.id),
      deviceId: String(r.device_id),
      timestamp: String(r.timestamp),
      temperature: Number(r.temperature),
      humidity: Number(r.humidity),
      voltage: Number(r.voltage),
      vibration: Number(r.vibration),
      powerKw: Number(r.power_kw),
      anomalyScore: Number(r.anomaly_score),
      isAnomaly: Boolean(r.is_anomaly),
    };
  }

  private mapRule(r: Record<string, unknown>): RuleWorkflow {
    return {
      id: String(r.id),
      name: String(r.name),
      description: String(r.description),
      enabled: Boolean(r.enabled),
      nodes: JSON.parse(String(r.nodes_json)),
      edges: JSON.parse(String(r.edges_json)),
      triggerCount: Number(r.trigger_count),
      lastTriggeredAt: r.last_triggered_at ? String(r.last_triggered_at) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }

  private mapAlert(r: Record<string, unknown>): AlertRecord {
    return {
      id: String(r.id),
      ruleId: String(r.rule_id),
      ruleName: String(r.rule_name),
      deviceId: String(r.device_id),
      deviceName: String(r.device_name),
      severity: r.severity as AlertSeverity,
      title: String(r.title),
      message: String(r.message),
      metricSnapshot: JSON.parse(String(r.metric_snapshot_json || '{}')),
      status: r.status as AlertStatus,
      createdAt: String(r.created_at),
      acknowledgedAt: r.acknowledged_at ? String(r.acknowledged_at) : null,
      resolvedAt: r.resolved_at ? String(r.resolved_at) : null,
    };
  }
}
