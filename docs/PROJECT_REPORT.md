# INTERNSHIP PROJECT REPORT

## NexusFlow: Visual IoT Telemetry & Rule Engine

---

**Submitted by:** Manisha Choudhary (`manishajivraj99@gmail.com`)  
**Internship Role:** Associate L1 Intern — Web Development  
**Organization:** Infotact Solutions, Electronic City, Bengaluru, Karnataka 560100  
**Reference No.:** ITS/WEB/1901  
**Project Duration:** 10/11/2026 – 10/12/2026 (1 Month)  

---

## 1. Abstract

Modern industrial and smart-infrastructure environments generate continuous streams of heterogeneous sensor telemetry. Traditional monitoring dashboards often rely on rigid, hard-coded alert thresholds that produce alert fatigue and require developer intervention whenever operational logic changes. **NexusFlow** addresses this gap by combining a real-time multi-device IoT telemetry ingestion pipeline, a statistical rolling Z-score anomaly detector, and an interactive visual Directed Acyclic Graph (DAG) rule engine inside a responsive full-stack web application.

Built with React 18, TypeScript, Express, WebSockets (`ws`), and SQLite (`node:sqlite`), NexusFlow allows operators to monitor live device health, visually compose multi-condition automation workflows with hysteresis/debounce gates, dry-run rules against synthetic payloads, inject hardware faults for verification, and triage alerts with full execution auditability.

---

## 2. Problem Statement & Objectives

### 2.1 Problem Statement
1. Hard-coded threshold scripts are slow to modify and opaque to operations teams.
2. Single-sample spikes cause noisy false-positive alerts without temporal debouncing.
3. Teams lack a unified environment to test rules safely before deploying them onto live telemetry streams.

### 2.2 Project Objectives
- Design and build a responsive, industrial-grade web interface for live IoT monitoring.
- Implement a real-time backend ingestion pipeline supporting both HTTP REST APIs and live WebSocket streaming.
- Create an intuitive drag-and-drop visual DAG rule builder supporting Trigger, Logic, and Action nodes.
- Persist fleet devices, telemetry time-series, rule topologies, alerts, and execution logs in SQLite.
- Validate correctness, reliability, and performance via automated tests and quantitative model evaluation.

---

## 3. System Architecture

NexusFlow employs a layered full-stack architecture:

1. **Presentation Layer (`src/`):**
   - **Live Telemetry Dashboard:** KPI summary cards, interactive SVG time-series charts with threshold overlays and anomaly markers, fleet snapshot table, and quick fault injection controls.
   - **Visual Rule Engine Builder:** Custom interactive HTML/SVG node-and-wire canvas with drag positioning, Bezier edge wiring, node property inspector, and live dry-run trace highlighting.
   - **Fleet & Simulator View:** Device registration form, 5-mode fault simulator (`none`, `overheat`, `voltage_spike`, `vibration_surge`, `offline`), and copyable `curl` ingestion snippets.
   - **Alerts & Audit Log View:** Filterable alert triage (`open` → `acknowledged` → `resolved`), CSV export, and rule execution trace table.
   - **Model Evaluation View:** Interactive runner displaying confusion matrix and latency percentiles.

2. **Application & Engine Layer (`server/`):**
   - **Express REST API (`/api/*`):** Typed endpoints for devices, telemetry ingestion, rules, dry-runs, alerts, simulator control, and benchmarking.
   - **WebSocket Broadcaster (`/ws`):** Pushes real-time `telemetry`, `device_update`, `alert`, and `rule_execution` events to connected clients.
   - **Statistical Anomaly Detector (`computeAnomalyScore`):** Computes rolling Z-scores across 5 sensor dimensions over a 30-sample window with floor regularization.
   - **Visual DAG Evaluator (`VisualRuleEngine`):** Memoized topological traversal with cycle protection and stateful per-device debounce counters (`consecutive_count`).

3. **Persistence Layer (`server/db.ts`):**
   - SQLite database configured with Write-Ahead Logging (`WAL`) and foreign-key enforcement across 5 normalized tables (`devices`, `telemetry`, `rules`, `alerts`, `rule_executions`).

---

## 4. Implementation Highlights

### 4.1 Visual DAG Rule Engine
Rules are stored as portable JSON graphs (`nodes[]` and `edges[]`):
- **Trigger Nodes:** `telemetry_threshold`, `anomaly_spike`, `rate_of_change`
- **Logic Nodes:** `and_gate`, `or_gate`, `not_gate`, `consecutive_count`
- **Action Nodes:** `create_alert`, `device_command`, `webhook_dispatch`

Template variables (`{{device}}`, `{{temperature}}`, `{{voltage}}`, `{{powerKw}}`, `{{anomalyScore}}`) are dynamically interpolated into alert titles and messages at trigger time.

### 4.2 Alert Deduplication & Bounded Retention
To maintain stability under continuous streaming:
- Identical open alerts for the same `(ruleId, deviceId)` pair are deduplicated within a 20-second window.
- Telemetry retention is automatically pruned to the latest 300 points per device, and execution logs are capped at 500 entries.

---

## 5. Testing & Evaluation Results

### 5.1 Automated Test Suite (`npm test`)
All 4 unit and integration tests pass:
- Rolling Z-score anomaly detection verification against baseline and spike payloads.
- Composite `AND` gate + 2x consecutive debounce state machine verification.
- `rate_of_change` delta trigger and actuator command execution verification.
- End-to-end HTTP + in-memory SQLite integration test (`POST /api/devices`, `POST /api/telemetry/ingest`, rule alert creation, `PATCH /api/alerts/:id`, `POST /api/evaluate`).

### 5.2 Model & Latency Benchmark (`npm run evaluate`)
Evaluated across 600 labeled multi-sensor telemetry samples (20 warmup + 580 test samples):
- **Precision:** 100.00% (`TP=83`, `FP=0`)
- **Recall:** 100.00% (`FN=0`)
- **F1-Score:** 100.00%
- **Accuracy:** 100.00% (`TN=497`)
- **Average Rule Evaluation Latency:** 0.010 ms (`p50=0.007 ms`, `p95=0.017 ms`, `p99=0.050 ms`)
- **Throughput:** ~96,046 DAG evaluations/second

---

## 6. Conclusion & Future Scope

**NexusFlow** successfully delivers an end-to-end, industry-aligned web application for visual IoT telemetry monitoring and automated rule orchestration. It meets all internship deliverables including production source code, architectural & API documentation, reproducible model evaluation, automated testing, and a presentation deck.

**Future Enhancements:**
- Native MQTT broker bridge (`mqtt://`) for direct hardware pub/sub ingestion.
- Multi-tenant authentication and role-based access control (RBAC).
- TimescaleDB / PostgreSQL adapter for multi-year historical telemetry retention.
