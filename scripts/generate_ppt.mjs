import fs from 'node:fs';
import path from 'node:path';
import PptxGenJS from 'pptxgenjs';

const pptx = new PptxGenJS();
pptx.layout = 'LAYOUT_16x9';
pptx.author = 'Manisha Choudhary';
pptx.company = 'Infotact Solutions';
pptx.title = 'NexusFlow: Visual IoT Telemetry & Rule Engine';

const BG = '090D16';
const SURFACE = '111928';
const BORDER = '233048';
const TEXT = 'F1F5F9';
const MUTED = '94A3B8';
const CYAN = '06B6D4';
const EMERALD = '10B981';
const AMBER = 'F59E0B';
const ROSE = 'F43F5E';

function addSlideHeader(slide, title, subtitle) {
  slide.background = { color: BG };
  slide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 13.33,
    h: 0.08,
    fill: { color: CYAN },
  });
  slide.addText(title, {
    x: 0.6,
    y: 0.32,
    w: 12.1,
    h: 0.5,
    fontSize: 24,
    bold: true,
    color: TEXT,
    fontFace: 'Segoe UI',
  });
  if (subtitle) {
    slide.addText(subtitle, {
      x: 0.6,
      y: 0.82,
      w: 12.1,
      h: 0.3,
      fontSize: 12,
      color: MUTED,
      fontFace: 'Segoe UI',
    });
  }
  slide.addText('Infotact Solutions • Ref: ITS/WEB/1901 • Manisha Choudhary', {
    x: 0.6,
    y: 7.12,
    w: 12.1,
    h: 0.25,
    fontSize: 9,
    color: '64748B',
    fontFace: 'Segoe UI',
  });
}

function addCard(slide, x, y, w, h, title, bodyLines, accent = CYAN) {
  slide.addShape(pptx.ShapeType.roundRect, {
    x,
    y,
    w,
    h,
    fill: { color: SURFACE },
    line: { color: BORDER, width: 1 },
    rectRadius: 0.08,
  });
  slide.addShape(pptx.ShapeType.rect, {
    x,
    y,
    w: 0.07,
    h,
    fill: { color: accent },
  });
  slide.addText(title, {
    x: x + 0.22,
    y: y + 0.14,
    w: w - 0.35,
    h: 0.32,
    fontSize: 14,
    bold: true,
    color: TEXT,
    fontFace: 'Segoe UI',
  });
  slide.addText(bodyLines.join('\n'), {
    x: x + 0.22,
    y: y + 0.48,
    w: w - 0.35,
    h: h - 0.58,
    fontSize: 11.5,
    color: MUTED,
    fontFace: 'Segoe UI',
    valign: 'top',
  });
}

// Slide 1: Title
{
  const s = pptx.addSlide();
  s.background = { color: BG };
  s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 0.18, h: 7.5, fill: { color: CYAN } });
  s.addText('INTERNSHIP PROJECT PRESENTATION', {
    x: 0.8,
    y: 1.4,
    w: 11,
    h: 0.35,
    fontSize: 13,
    bold: true,
    color: CYAN,
    letterSpacing: 3,
  });
  s.addText('NexusFlow: Visual IoT Telemetry\n& Rule Engine', {
    x: 0.8,
    y: 1.9,
    w: 11.5,
    h: 1.6,
    fontSize: 40,
    bold: true,
    color: TEXT,
    fontFace: 'Segoe UI',
  });
  s.addText(
    'Real-time multi-device telemetry streaming, statistical anomaly detection, and drag-and-drop DAG workflow automation.',
    {
      x: 0.8,
      y: 3.65,
      w: 10.5,
      h: 0.7,
      fontSize: 16,
      color: MUTED,
    }
  );
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.8,
    y: 4.8,
    w: 11.4,
    h: 1.45,
    fill: { color: SURFACE },
    line: { color: BORDER, width: 1 },
  });
  s.addText(
    'Intern: Manisha Choudhary   |   Role: Associate L1 Intern (Web Development)\nOrganization: Infotact Solutions, Bengaluru   |   Ref. No.: ITS/WEB/1901\nDuration: 10 Nov 2026 – 10 Dec 2026',
    {
      x: 1.05,
      y: 5.02,
      w: 10.9,
      h: 1.0,
      fontSize: 13,
      color: TEXT,
      lineSpacingMultiple: 1.35,
    }
  );
}

// Slide 2: Problem & Objectives
{
  const s = pptx.addSlide();
  addSlideHeader(
    s,
    'Problem Statement & Project Objectives',
    'Replacing rigid hard-coded IoT scripts with visual, auditable automation'
  );
  addCard(
    s,
    0.6,
    1.35,
    5.9,
    2.55,
    'Industry Challenges',
    [
      '• Hard-coded threshold scripts require code deploys for minor rule tweaks.',
      '• Single-point spikes trigger alert fatigue without temporal debouncing.',
      '• Operators lack safe dry-run sandboxes before enabling live rules.',
      '• Disconnected tools separate live telemetry charts from alert audit logs.',
    ],
    ROSE
  );
  addCard(
    s,
    6.8,
    1.35,
    5.9,
    2.55,
    'NexusFlow Solution Objectives',
    [
      '• Stream multi-sensor telemetry in real time via WebSockets & REST.',
      '• Provide a visual node-and-wire DAG builder with logic gates & debounce.',
      '• Detect multivariate anomalies automatically via rolling Z-scores.',
      '• Persist devices, rules, telemetry, and alerts in SQLite with full traces.',
    ],
    EMERALD
  );
  addCard(
    s,
    0.6,
    4.15,
    12.1,
    2.6,
    'Key Stakeholders & Use Cases',
    [
      '• Data Centers & HVAC Operations: Prevent thermal runaway by combining temperature + power draw + 2x debounce.',
      '• Smart Grids & Substations: Detect line voltage spikes and statistical anomalies to trigger ops webhooks.',
      '• Manufacturing Lines: Monitor rotating bearing vibration surges for predictive maintenance scheduling.',
    ],
    CYAN
  );
}

// Slide 3: System Architecture
{
  const s = pptx.addSlide();
  addSlideHeader(
    s,
    'System Architecture & Tech Stack',
    'Event-driven full-stack TypeScript architecture with zero-dependency SQLite persistence'
  );
  addCard(
    s,
    0.6,
    1.35,
    3.85,
    3.6,
    'Frontend (React 18 + Vite)',
    [
      '• Live Telemetry SVG Charts',
      '• Drag-and-Drop Visual Rule Canvas',
      '• Node Property Inspector & Dry-Run',
      '• Fleet Fault Injection Controls',
      '• Alerts Triage & CSV Export',
      '• Interactive Benchmark Dashboard',
    ],
    CYAN
  );
  addCard(
    s,
    4.75,
    1.35,
    3.85,
    3.6,
    'Backend (Node 22 + Express + WS)',
    [
      '• REST API (/api/*) & WS (/ws)',
      '• Rolling Z-Score Anomaly Scorer',
      '• Memoized VisualRuleEngine (DAG)',
      '• Stateful Hysteresis / Debounce',
      '• Multi-Device IoT Simulator',
      '• 20s Alert Deduplication Guard',
    ],
    AMBER
  );
  addCard(
    s,
    8.9,
    1.35,
    3.85,
    3.6,
    'Data Layer (node:sqlite WAL)',
    [
      '• devices (fleet & fault state)',
      '• telemetry (bounded 300/device)',
      '• rules (JSON DAG nodes & edges)',
      '• alerts (open/ack/resolved)',
      '• rule_executions (node traces)',
      '• Foreign-key & index optimization',
    ],
    EMERALD
  );
  addCard(
    s,
    0.6,
    5.2,
    12.15,
    1.6,
    'End-to-End Ingestion Pipeline',
    [
      'Telemetry Payload (Simulator / REST)  →  EWMA/Z-Score Anomaly Calculation  →  SQLite Persistence  →  DAG Rule Evaluation  →  Alert / Command Dispatch  →  WebSocket Live UI Push',
    ],
    CYAN
  );
}

// Slide 4: Visual Rule Engine
{
  const s = pptx.addSlide();
  addSlideHeader(
    s,
    'Visual DAG Rule Engine Design',
    'Composable Trigger → Logic → Action node graph with live dry-run inspection'
  );
  addCard(
    s,
    0.6,
    1.4,
    3.85,
    3.4,
    '1. Trigger Nodes',
    [
      '• Threshold Trigger: Metric comparison (>, >=, <, <=, ==, !=) per device or fleet-wide.',
      '• Anomaly Spike: Fires when multivariate Z-score reaches threshold (0–100).',
      '• Rate of Change: Detects rapid deltas over N recent samples.',
    ],
    CYAN
  );
  addCard(
    s,
    4.75,
    1.4,
    3.85,
    3.4,
    '2. Logic & State Nodes',
    [
      '• AND / OR / NOT Gates: Combine multi-sensor conditions cleanly.',
      '• Consecutive Debounce (Nx): Eliminates transient noise by requiring N consecutive matches per device.',
      '• Cycle-safe memoized evaluation.',
    ],
    AMBER
  );
  addCard(
    s,
    8.9,
    1.4,
    3.85,
    3.4,
    '3. Action Nodes',
    [
      '• Raise Alert: Dynamic templates ({{device}}, {{temperature}}, {{powerKw}}).',
      '• Device Command: Issues safe-mode/throttle actuator transitions.',
      '• Webhook Dispatch: Triggers external HTTP ops integrations.',
    ],
    ROSE
  );
  addCard(
    s,
    0.6,
    5.05,
    12.15,
    1.75,
    'Pre-Seeded Production Workflows',
    [
      '• Thermal Runaway Guard: (Temp > 38°C AND Power > 11 kW) → Debounce 2x → Critical Alert + Throttle Command',
      '• Grid Voltage & Anomaly Spike: (Voltage > 248V OR Anomaly >= 65) → Warning Alert + Ops Webhook',
      '• Bearing Wear Vibration Monitor: (Vibration > 4.5 mm/s) → Sustained 3x → Maintenance Alert',
    ],
    EMERALD
  );
}

// Slide 5: Fleet Simulator & Telemetry
{
  const s = pptx.addSlide();
  addSlideHeader(
    s,
    'Real-Time Telemetry & Fault Simulator',
    '6 industrial device profiles with instant fault injection and external cURL ingestion'
  );
  addCard(
    s,
    0.6,
    1.4,
    6.0,
    5.3,
    'Simulated Fleet Profiles',
    [
      '• HVAC Chiller Alpha (Plant A • Roof North)',
      '• Server Rack Cluster B4 (Data Hall 2 • Aisle B)',
      '• Solar Grid Inverter 02 (Substation East)',
      '• ISO-5 Cleanroom Node (Lab Wing • Bay 1)',
      '• Cryo Cold-Storage Unit 03 (Warehouse C)',
      '• Assembly Conveyor Drive 07 (Floor 1 • Line 7)',
      '',
      'Each node emits sinusoidal diurnal baselines for Temperature, Humidity, Voltage, Vibration, and Power (kW).',
    ],
    CYAN
  );
  addCard(
    s,
    6.85,
    1.4,
    5.9,
    5.3,
    'Fault Injection & External API',
    [
      '• One-click Fault Modes: Normal, Overheat, Volt Spike, Vibration Surge, Offline.',
      '• Instant closed-loop verification: Injecting Overheat drives temperature > 38°C and power > 11 kW, tripping rules within 4 seconds.',
      '• External Hardware Ready: Copyable POST /api/telemetry/ingest cURL snippet for ESP32, Raspberry Pi, or Python edge scripts.',
      '• Real-time WebSocket UI updates without manual page refresh.',
    ],
    AMBER
  );
}

// Slide 6: Model Evaluation Results
{
  const s = pptx.addSlide();
  addSlideHeader(
    s,
    'Model & Rule Engine Evaluation Results',
    'Reproducible benchmark across 600 labeled multi-sensor telemetry points'
  );
  addCard(
    s,
    0.6,
    1.4,
    5.9,
    2.55,
    'Anomaly Detector Classification Metrics',
    [
      '• Precision: 100.00%   (TP = 83, FP = 0)',
      '• Recall: 100.00%   (FN = 0)',
      '• F1-Score: 100.00%',
      '• Accuracy: 100.00%   (TN = 497 over 580 test samples)',
    ],
    EMERALD
  );
  addCard(
    s,
    6.8,
    1.4,
    5.9,
    2.55,
    'Rule Engine Latency & Throughput',
    [
      '• Average Evaluation Latency: 0.010 ms',
      '• p50 (Median) Latency: 0.007 ms',
      '• p95 Latency: 0.017 ms  |  p99 Latency: 0.050 ms',
      '• Throughput: 96,046 DAG evaluations / second',
    ],
    CYAN
  );
  addCard(
    s,
    0.6,
    4.2,
    12.1,
    2.55,
    'Automated Testing Verification (npm test)',
    [
      '• 4/4 automated test suites passing via node:test + tsx:',
      '  1. Rolling Z-score baseline vs. extreme spike discrimination.',
      '  2. Stateful AND-gate + 2x consecutive debounce state transitions.',
      '  3. Rate-of-change delta trigger & device command output.',
      '  4. Full HTTP REST + SQLite end-to-end ingestion, alert resolution, and evaluation API.',
    ],
    AMBER
  );
}

// Slide 7: Deliverables & Conclusion
{
  const s = pptx.addSlide();
  addSlideHeader(
    s,
    'Deliverables Summary & Future Scope',
    'All Infotact Solutions internship deliverables completed and verified'
  );
  addCard(
    s,
    0.6,
    1.4,
    5.9,
    5.2,
    'Completed Deliverables',
    [
      '1. Source Code: Full-stack React + TypeScript + Node.js + SQLite app',
      '2. Project Documentation: README, Architecture & API Reference',
      '3. Project Report: Formal report (docs/PROJECT_REPORT.md)',
      '4. Presentation (PPT): Executive slide deck (this .pptx)',
      '5. Model Evaluation Results: Quantitative precision/recall/latency',
      '6. Final Demonstration: Live simulator + 5-min demo guide',
    ],
    EMERALD
  );
  addCard(
    s,
    6.8,
    1.4,
    5.9,
    5.2,
    'Conclusion & Future Roadmap',
    [
      '• NexusFlow demonstrates production-grade web engineering with real-time WebSockets, visual DAG authoring, and sub-millisecond rule evaluation.',
      '',
      'Future Enhancements:',
      '• Native MQTT / CoAP broker ingestion plugin.',
      '• Multi-tenant RBAC authentication & team workspaces.',
      '• TimescaleDB adapter for multi-year telemetry analytics.',
      '',
      'Thank You! Questions & Live Demo.',
    ],
    CYAN
  );
}

const outDir = path.resolve(process.cwd(), 'deliverables');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'NexusFlow_Presentation.pptx');
await pptx.writeFile({ fileName: outPath });
console.log('Generated PPTX:', outPath);
