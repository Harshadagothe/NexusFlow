# NexusFlow Final Project Demonstration Guide

## 1. Launch the Application

```bash
cd C:\Users\Lenovo\.gemini\antigravity\scratch\nexusflow
npm run build
npm start
```
Open `http://localhost:4000` in your browser.

## 2. Live Demonstration Script (5 Minutes)

1. **Live Telemetry Overview (Minute 1):**
   - Point out the green `WS Live` badge and active 2-second simulator feeding 6 industrial IoT nodes.
   - Select **HVAC Chiller Alpha** in the dropdown and show real-time streaming SVG charts for Temperature, Line Voltage, Power Consumption, and Statistical Anomaly Score.

2. **Fault Injection & Closed-Loop Automation (Minute 2):**
   - Click **Inject Overheat** on the dashboard (or switch to **IoT Fleet & Sim** to trigger `Volt Spike` or `Vibration`).
   - Watch the temperature and power curves climb above the dashed red limits (`38°C` and `11 kW`), red anomaly dots appear, and the **Thermal Runaway Guard** rule fire automatically after 2 consecutive breaches (debounce).
   - Observe the open alert badge increment and the device transition to `CRITICAL`.

3. **Visual Rule Engine Builder (Minute 3):**
   - Open the **Visual Rule Engine** tab.
   - Click **Thermal Runaway Guard** to show the 6-node DAG (`Temp > 38°C` + `Power > 11 kW` -> `AND Gate` -> `Debounce 2x` -> `Critical Alert` + `Throttle Device`).
   - Drag nodes around the canvas, inspect node thresholds on the right panel, and click **Dry-Run Test** with synthetic values to watch nodes light up green with `TRUE • ...` traces.
   - Click **New Rule**, add a Trigger + Logic + Action node, wire ports together, and click **Save Rule**.

4. **Alert Triage & External Ingestion (Minute 4):**
   - Open **Alerts & Audit Log**, click **Ack** and **Resolve** on the generated alert, inspect the **Rule Engine Execution Audit Log**, and export CSV.
   - In **IoT Fleet & Sim**, click **Copy Ingest cURL** to demonstrate how any external ESP32/Raspberry Pi or script can push telemetry via HTTP REST.

5. **Model Evaluation & Automated Tests (Minute 5):**
   - Open **Model Evaluation** and click **Re-Run Evaluation** to display live confusion matrix metrics (Precision, Recall, F1-Score, Accuracy) and sub-millisecond DAG p50/p95/p99 latency.
