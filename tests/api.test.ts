import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { createNexusServer } from '../server/index.js';

test('REST API end-to-end: devices, telemetry ingestion, rules, alerts, evaluation', async () => {
  const { server, shutdown } = createNexusServer({
    dbPath: ':memory:',
    enableSimulator: false,
    serveStatic: false,
  });

  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Health check
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as { status: string };
    assert.equal(health.status, 'ok');

    // 2. Register a new device
    const devRes = await fetch(`${baseUrl}/api/devices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Integration Test Sensor',
        type: 'server_rack',
        location: 'QA Rack 9',
      }),
    });
    assert.equal(devRes.status, 201);
    const { device } = (await devRes.json()) as { device: { id: string } };

    // 3. Push 2 overheat samples to trigger seeded "Thermal Runaway Guard" (debounce 2x)
    const payload = {
      deviceId: device.id,
      temperature: 43.5,
      humidity: 35,
      voltage: 232,
      vibration: 1.1,
      powerKw: 13.4,
    };

    const ing1 = await fetch(`${baseUrl}/api/telemetry/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    assert.equal(ing1.status, 201);

    const ing2 = await fetch(`${baseUrl}/api/telemetry/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    assert.equal(ing2.status, 201);
    const ing2Json = (await ing2.json()) as { alertsCreated: number };
    assert.ok(ing2Json.alertsCreated >= 1);

    // 4. Verify open alert exists and resolve it
    const alertsRes = await fetch(`${baseUrl}/api/alerts?status=open`);
    const { alerts } = (await alertsRes.json()) as {
      alerts: Array<{ id: string; deviceId: string }>;
    };
    const match = alerts.find((a) => a.deviceId === device.id);
    assert.ok(match);

    const resolveRes = await fetch(`${baseUrl}/api/alerts/${match.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'resolved' }),
    });
    assert.equal(resolveRes.status, 200);

    // 5. Run evaluation benchmark endpoint
    const evalRes = await fetch(`${baseUrl}/api/evaluate`, { method: 'POST' });
    assert.equal(evalRes.status, 200);
    const evalData = (await evalRes.json()) as {
      anomalyMetrics: { f1Score: number };
    };
    assert.ok(evalData.anomalyMetrics.f1Score > 80);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    shutdown();
  }
});
