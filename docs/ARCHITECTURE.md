# NexusFlow Architecture & Design Documentation

## 1. High-Level System Architecture

NexusFlow follows a decoupled client-server event-driven architecture:

```
+-----------------------+       HTTP/REST + WS        +----------------------------------+
|   React 18 + Vite UI  | <=========================> |   Express + WebSocket Server     |
|  - Live Telemetry     |                             |   - /api/* REST Endpoints        |
|  - Visual Rule Canvas |                             |   - /ws Live Event Broadcaster   |
|  - Fleet & Fault Sim  |                             +----------------+-----------------+
|  - Alerts & Analytics |                                              |
+-----------------------+                                              v
                                                      +----------------------------------+
+-----------------------+   POST /api/telemetry/ingest|  Ingestion & Rule Pipeline       |
|  IoT Simulator /      | --------------------------> |  1. Rolling Z-Score Anomaly Calc |
|  External Edge Nodes  |                             |  2. VisualRuleEngine (DAG Eval)  |
+-----------------------+                             |  3. Alert Deduplication & Dispatch|
                                                      +----------------+-----------------+
                                                                       |
                                                                       v
                                                      +----------------------------------+
                                                      |   SQLite (node:sqlite WAL Mode)  |
                                                      |   devices, telemetry, rules,     |
                                                      |   alerts, rule_executions        |
                                                      +----------------------------------+
```

## 2. Backend Modules (`server/`)

- `server/index.ts`: Bootstraps Express, HTTP server, WebSocket server (`/ws`), static asset hosting for production (`dist/`), and the configurable IoT simulator loop.
- `server/db.ts`: Manages SQLite schema initialization, WAL mode, default seed fleet & rules, bounded time-series retention (300 samples/device), alert deduplication (20-second cooldown per `(ruleId, deviceId)`), and typed CRUD helpers.
- `server/ruleEngine.ts`:
  - `computeAnomalyScore()`: Calculates rolling Z-scores across 5 telemetry dimensions (`temperature`, `humidity`, `voltage`, `vibration`, `powerKw`) over the most recent 30 samples with metric-specific noise floors, normalized onto `[0, 100]`.
  - `VisualRuleEngine`: Memoized topological DAG evaluator with cycle detection, supporting triggers (`telemetry_threshold`, `anomaly_spike`, `rate_of_change`), logic gates (`and_gate`, `or_gate`, `not_gate`, `consecutive_count` stateful hysteresis), and actions (`create_alert`, `device_command`, `webhook_dispatch`).
- `server/simulator.ts`: Generates diurnal sinusoidal waveforms with Gaussian-like jitter for 6 distinct industrial device profiles (`hvac`, `server_rack`, `inverter`, `cleanroom`, `freezer`, `conveyor`) and supports runtime fault injection (`overheat`, `voltage_spike`, `vibration_surge`, `offline`).
- `server/routes.ts`: Exposes REST endpoints and the reproducible benchmark runner (`runEngineEvaluation`).

## 3. Database Schema (SQLite)

1. `devices`: `id` (PK), `name`, `type`, `location`, `status`, `api_key`, `fault_mode`, `metadata_json`, `last_seen`, `created_at`
2. `telemetry`: `id` (PK), `device_id` (FK), `timestamp`, `temperature`, `humidity`, `voltage`, `vibration`, `power_kw`, `anomaly_score`, `is_anomaly`
3. `rules`: `id` (PK), `name`, `description`, `enabled`, `nodes_json`, `edges_json`, `trigger_count`, `last_triggered_at`, `created_at`, `updated_at`
4. `alerts`: `id` (PK), `rule_id`, `rule_name`, `device_id`, `device_name`, `severity`, `title`, `message`, `metric_snapshot_json`, `status`, `created_at`, `acknowledged_at`, `resolved_at`
5. `rule_executions`: `id` (PK), `rule_id`, `rule_name`, `device_id`, `triggered`, `execution_ms`, `trace_json`, `created_at`
