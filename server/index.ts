import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { NexusDatabase } from './db.js';
import { createApiRouter, processTelemetryIngestion, type BroadcastEvent } from './routes.js';
import { VisualRuleEngine } from './ruleEngine.js';
import { generateSimulatedTelemetry } from './simulator.js';

export function createNexusServer(options?: {
  dbPath?: string;
  enableSimulator?: boolean;
  serveStatic?: boolean;
}) {
  const dbPath =
    options?.dbPath ?? path.resolve(process.cwd(), 'data', 'nexusflow.db');
  const db = new NexusDatabase(dbPath);
  const engine = new VisualRuleEngine();

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  const broadcast = (event: BroadcastEvent) => {
    const encoded = JSON.stringify(event);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(encoded);
      }
    }
  };

  wss.on('connection', (socket) => {
    socket.send(
      JSON.stringify({
        type: 'connected',
        payload: { message: 'NexusFlow live telemetry stream connected' },
      })
    );
  });

  const simulatorState = {
    running: options?.enableSimulator ?? true,
    intervalMs: 2000,
  };

  app.use('/api', createApiRouter(db, engine, simulatorState, broadcast));

  // Serve built frontend in production
  const distDir = path.resolve(process.cwd(), 'dist');
  if (options?.serveStatic !== false && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/ws')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  let tick = 0;
  let timer: NodeJS.Timeout | null = null;

  const seedInitialHistory = () => {
    const existing = db.getTelemetry(undefined, 10);
    if (existing.length > 0) return;

    const devices = db.listDevices();
    const now = Date.now();
    for (let step = 20; step >= 1; step--) {
      for (const dev of devices) {
        const sample = generateSimulatedTelemetry(dev, step);
        if (!sample) continue;
        sample.timestamp = new Date(now - step * 2500).toISOString();
        processTelemetryIngestion(db, engine, sample);
      }
    }
  };

  if (options?.enableSimulator !== false) {
    seedInitialHistory();
    const scheduleNext = () => {
      timer = setTimeout(() => {
        if (simulatorState.running) {
          tick += 1;
          const devices = db.listDevices();
          for (const device of devices) {
            const sample = generateSimulatedTelemetry(device, tick);
            if (sample) {
              processTelemetryIngestion(db, engine, sample, broadcast);
            }
          }
        }
        scheduleNext();
      }, simulatorState.intervalMs);
    };
    scheduleNext();
  }

  const shutdown = () => {
    if (timer) clearTimeout(timer);
    wss.close();
    db.close();
  };

  return { app, server, wss, db, engine, shutdown };
}

// Start standalone server when executed directly
const isDirectEntry =
  process.argv[1] &&
  path.resolve(process.argv[1]).toLowerCase() ===
    path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')).toLowerCase();

if (isDirectEntry) {
  const port = Number(process.env.PORT ?? 4000);
  const { server, shutdown } = createNexusServer({
    enableSimulator: true,
    serveStatic: true,
  });

  server.listen(port, () => {
    console.log(`NexusFlow server listening on http://localhost:${port}`);
  });

  process.on('SIGINT', () => {
    shutdown();
    process.exit(0);
  });
}
