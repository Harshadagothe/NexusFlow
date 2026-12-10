import React from 'react';
import type { Device, MetricKey, RuleNode } from '../types';

interface NodeInspectorProps {
  node: RuleNode | null;
  devices: Device[];
  onChangeNode: (updated: RuleNode) => void;
}

const METRICS: Array<{ value: MetricKey; label: string }> = [
  { value: 'temperature', label: 'Temperature (°C)' },
  { value: 'humidity', label: 'Humidity (%)' },
  { value: 'voltage', label: 'Voltage (V)' },
  { value: 'vibration', label: 'Vibration (mm/s)' },
  { value: 'powerKw', label: 'Power Draw (kW)' },
  { value: 'anomalyScore', label: 'Anomaly Score (0-100)' },
];

export const NodeInspector: React.FC<NodeInspectorProps> = ({
  node,
  devices,
  onChangeNode,
}) => {
  if (!node) {
    return (
      <div className="card" style={{ height: '100%' }}>
        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>
          Node Inspector
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>
          Click any node on the visual canvas to inspect or edit its thresholds,
          target device, debounce window, or alert payload.
        </p>
      </div>
    );
  }

  const updateConfig = (patch: Partial<RuleNode['config']>) => {
    onChangeNode({
      ...node,
      config: { ...node.config, ...patch },
    });
  };

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div>
        <div style={{ fontSize: 14, fontWeight: 600 }}>Node Properties</div>
        <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
          {node.kind} • {node.id}
        </div>
      </div>

      <div>
        <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
          Display Label
        </label>
        <input
          className="input"
          value={node.label}
          onChange={(e) => onChangeNode({ ...node, label: e.target.value })}
        />
      </div>

      {node.category === 'trigger' && (
        <div>
          <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
            Target Device
          </label>
          <select
            className="select"
            value={node.config.deviceId ?? 'any'}
            onChange={(e) => updateConfig({ deviceId: e.target.value })}
          >
            <option value="any">Any Fleet Device</option>
            {devices.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.id})
              </option>
            ))}
          </select>
        </div>
      )}

      {node.kind === 'telemetry_threshold' && (
        <>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
              Metric
            </label>
            <select
              className="select"
              value={node.config.metric ?? 'temperature'}
              onChange={(e) => updateConfig({ metric: e.target.value as MetricKey })}
            >
              {METRICS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '90px 1fr', gap: 8 }}>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                Op
              </label>
              <select
                className="select"
                value={node.config.operator ?? '>'}
                onChange={(e) =>
                  updateConfig({
                    operator: e.target.value as RuleNode['config']['operator'],
                  })
                }
              >
                <option value=">">&gt;</option>
                <option value=">=">&gt;=</option>
                <option value="<">&lt;</option>
                <option value="<=">&lt;=</option>
                <option value="==">==</option>
                <option value="!=">!=</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                Threshold
              </label>
              <input
                type="number"
                step="0.1"
                className="input"
                value={node.config.value ?? 0}
                onChange={(e) => updateConfig({ value: Number(e.target.value) })}
              />
            </div>
          </div>
        </>
      )}

      {node.kind === 'anomaly_spike' && (
        <div>
          <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
            Minimum Anomaly Score (0–100)
          </label>
          <input
            type="number"
            min={0}
            max={100}
            className="input"
            value={node.config.minScore ?? 65}
            onChange={(e) => updateConfig({ minScore: Number(e.target.value) })}
          />
        </div>
      )}

      {node.kind === 'rate_of_change' && (
        <>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
              Metric
            </label>
            <select
              className="select"
              value={node.config.metric ?? 'temperature'}
              onChange={(e) => updateConfig({ metric: e.target.value as MetricKey })}
            >
              {METRICS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                Min Delta
              </label>
              <input
                type="number"
                step="0.5"
                className="input"
                value={node.config.deltaThreshold ?? 5}
                onChange={(e) => updateConfig({ deltaThreshold: Number(e.target.value) })}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                Window Samples
              </label>
              <input
                type="number"
                min={1}
                className="input"
                value={node.config.windowSamples ?? 3}
                onChange={(e) => updateConfig({ windowSamples: Number(e.target.value) })}
              />
            </div>
          </div>
        </>
      )}

      {node.kind === 'consecutive_count' && (
        <div>
          <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
            Consecutive Matches Required
          </label>
          <input
            type="number"
            min={1}
            max={20}
            className="input"
            value={node.config.count ?? 2}
            onChange={(e) => updateConfig({ count: Number(e.target.value) })}
          />
        </div>
      )}

      {node.kind === 'create_alert' && (
        <>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
              Severity
            </label>
            <select
              className="select"
              value={node.config.severity ?? 'warning'}
              onChange={(e) =>
                updateConfig({
                  severity: e.target.value as 'info' | 'warning' | 'critical',
                })
              }
            >
              <option value="info">Info</option>
              <option value="warning">Warning</option>
              <option value="critical">Critical</option>
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
              Alert Title Template
            </label>
            <input
              className="input"
              value={node.config.title ?? ''}
              onChange={(e) => updateConfig({ title: e.target.value })}
            />
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
              Message Template (supports {'{{device}}'}, {'{{temperature}}'}, etc.)
            </label>
            <textarea
              className="textarea"
              rows={3}
              value={node.config.messageTemplate ?? ''}
              onChange={(e) => updateConfig({ messageTemplate: e.target.value })}
            />
          </div>
        </>
      )}

      {node.kind === 'device_command' && (
        <>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
              Actuator Command
            </label>
            <input
              className="input"
              value={node.config.command ?? 'ENGAGE_SAFE_MODE'}
              onChange={(e) => updateConfig({ command: e.target.value })}
            />
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
              Update Device Status
            </label>
            <select
              className="select"
              value={node.config.targetStatus ?? 'warning'}
              onChange={(e) =>
                updateConfig({
                  targetStatus: e.target.value as Device['status'],
                })
              }
            >
              <option value="online">Online</option>
              <option value="warning">Warning</option>
              <option value="critical">Critical</option>
            </select>
          </div>
        </>
      )}

      {node.kind === 'webhook_dispatch' && (
        <div>
          <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
            Webhook URL
          </label>
          <input
            className="input"
            value={node.config.url ?? ''}
            onChange={(e) => updateConfig({ url: e.target.value })}
          />
        </div>
      )}
    </div>
  );
};
