# NexusFlow REST & WebSocket API Reference

Base URL (local): `http://localhost:4000`

## REST Endpoints

### Health & Overview
- `GET /api/health` — Returns service health and simulator state.
- `GET /api/overview` — Returns fleet KPI counts (`totalDevices`, `onlineDevices`, `warningOrCriticalDevices`, `openAlerts`, `activeRules`, `totalTelemetryPoints`, `avgRuleLatencyMs`).

### Devices
- `GET /api/devices` — List all registered IoT devices.
- `POST /api/devices` — Register a new device (`{ name, type, location, metadata? }`).
- `PATCH /api/devices/:id` — Update device details or inject/clear a fault (`{ faultMode: "none" | "overheat" | "voltage_spike" | "vibration_surge" | "offline" }`).
- `DELETE /api/devices/:id` — Delete a device and cascade its telemetry.

### Telemetry & Simulator
- `GET /api/telemetry?deviceId=<id|all>&limit=<n>` — Retrieve recent telemetry points.
- `POST /api/telemetry/ingest` — Ingest a telemetry payload, score anomalies, evaluate all active rules, and broadcast live updates.
  ```json
  {
    "deviceId": "dev-hvac-01",
    "temperature": 41.2,
    "humidity": 44.0,
    "voltage": 231.0,
    "vibration": 1.3,
    "powerKw": 12.1
  }
  ```
- `POST /api/simulator` — Start/pause simulator or change interval (`{ running: boolean, intervalMs?: number }`).

### Visual Rules
- `GET /api/rules` — List all visual DAG rule workflows.
- `POST /api/rules` — Create or update a rule (`{ id?, name, description, enabled, nodes, edges }`).
- `PATCH /api/rules/:id/toggle` — Enable or disable a rule (`{ enabled: boolean }`).
- `DELETE /api/rules/:id` — Delete a rule.
- `POST /api/rules/dry-run` — Evaluate an unsaved or existing rule graph against synthetic telemetry without persisting alerts.

### Alerts, Executions & Evaluation
- `GET /api/alerts?status=<all|open|acknowledged|resolved>` — Query alerts.
- `PATCH /api/alerts/:id` — Transition alert status (`{ status: "acknowledged" | "resolved" }`).
- `GET /api/executions?limit=<n>` — Retrieve recent rule engine evaluation traces.
- `POST /api/evaluate` — Execute the 600-sample anomaly detection & rule engine latency benchmark.

## WebSocket Stream (`/ws`)

Events emitted as JSON `{ "type": "<event>", "payload": ... }`:
- `connected`: Handshake confirmation.
- `telemetry`: Newly ingested `TelemetryPoint`.
- `device_update`: Device status or fault mode transition.
- `alert`: Newly created or updated `AlertRecord`.
- `rule_execution`: Triggered `RuleExecutionResult` with node-by-node trace.
