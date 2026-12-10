# NexusFlow: Visual IoT Telemetry & Rule Engine

**Internship Project — Infotact Solutions**  
- **Intern:** Manisha Choudhary (`manishajivraj99@gmail.com`)  
- **Role / Domain:** Associate L1 Intern — Web Development  
- **Reference No.:** `ITS/WEB/1901`  
- **Duration:** 10/11/2026 – 10/12/2026  

---

## Overview

**NexusFlow** is a full-stack web application for real-time IoT device telemetry ingestion, statistical anomaly detection, and visual no-code rule automation. Operators can stream live sensor telemetry over WebSockets and REST APIs, design DAG-based automation workflows on an interactive drag-and-drop canvas, inject simulated hardware faults to test rule resilience, triage alerts, and run reproducible engine benchmarks.

## Key Features

- **Real-Time Telemetry Dashboard:** Live SVG multi-metric streaming charts (Temperature, Voltage, Power Draw, EWMA Anomaly Score) with threshold overlays and anomaly markers updated over WebSockets (`/ws`).
- **Interactive Visual Rule Engine:** Drag-and-drop DAG workflow builder supporting Trigger nodes (`telemetry_threshold`, `anomaly_spike`, `rate_of_change`), Logic Gates (`and_gate`, `or_gate`, `not_gate`, `consecutive_count` debounce), and Action nodes (`create_alert`, `device_command`, `webhook_dispatch`), complete with a live Dry-Run Payload Tester.
- **Persistent SQLite Storage (`node:sqlite`):** Zero-native-dependency WAL-mode SQLite persistence for devices, rolling telemetry history, rule workflows, alerts, and execution traces.
- **IoT Fleet Simulator & Fault Injection:** Multi-profile industrial simulator (HVAC, Server Rack, Grid Inverter, Cleanroom, Freezer, Conveyor) with one-click fault injection (`overheat`, `voltage_spike`, `vibration_surge`, `offline`).
- **Model & Engine Evaluation Suite:** Automated confusion-matrix evaluation (Precision, Recall, F1, Accuracy) of the rolling Z-score anomaly detector plus p50/p95/p99 latency and throughput benchmarking.

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Lucide Icons, Custom SVG Charts & Drag-and-Drop Canvas
- **Backend:** Node.js 22, Express 4, `ws` WebSocket Server, `node:sqlite`
- **Testing & Tooling:** `node:test` + `tsx`, TypeScript strict mode, `pptxgenjs` for presentation generation

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Run in development mode (API on :4000, Vite UI on :5173)
npm run dev

# 3. Or build and run unified production server on :4000
npm run build
npm start
```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start backend + Vite frontend concurrently |
| `npm run build` | Build production frontend (`dist/`) and server (`dist-server/`) |
| `npm start` | Serve production build on `http://localhost:4000` |
| `npm run typecheck` | Run strict TypeScript checks across client & server |
| `npm test` | Execute unit & REST integration tests |
| `npm run evaluate` | Run anomaly & latency benchmark and save `deliverables/evaluation_results.json` |
| `npm run ppt` | Generate `deliverables/NexusFlow_Presentation.pptx` |

## Deliverables

- `src/` & `server/` — Complete full-stack source code
- `docs/PROJECT_REPORT.md` — Formal Internship Project Report
- `docs/ARCHITECTURE.md` — System Architecture & Database Design
- `docs/API_REFERENCE.md` — REST & WebSocket API Documentation
- `docs/MODEL_EVALUATION_RESULTS.md` — Benchmark & Model Evaluation Results
- `docs/DEMO_GUIDE.md` — Step-by-step Demonstration Walkthrough
- `deliverables/NexusFlow_Presentation.pptx` — Executive Internship Presentation Deck
