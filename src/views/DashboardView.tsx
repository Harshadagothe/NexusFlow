import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Cpu,
  Flame,
  GitBranch,
  Zap,
} from 'lucide-react';
import { MetricCard } from '../components/MetricCard';
import { TelemetryChart } from '../components/TelemetryChart';
import type {
  AlertRecord,
  Device,
  FaultMode,
  OverviewStats,
  RuleExecutionResult,
  TelemetryPoint,
} from '../types';

interface DashboardViewProps {
  stats: OverviewStats;
  devices: Device[];
  telemetry: TelemetryPoint[];
  alerts: AlertRecord[];
  recentExecutions: RuleExecutionResult[];
  onSetFault: (deviceId: string, faultMode: FaultMode) => void;
  onNavigateAlerts: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  stats,
  devices,
  telemetry,
  alerts,
  recentExecutions,
  onSetFault,
  onNavigateAlerts,
}) => {
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(
    devices[0]?.id ?? 'dev-hvac-01'
  );

  const activeDevice =
    devices.find((d) => d.id === selectedDeviceId) ?? devices[0];

  const deviceTelemetry = useMemo(() => {
    const id = activeDevice?.id;
    if (!id) return [];
    return telemetry.filter((t) => t.deviceId === id).slice(-45);
  }, [telemetry, activeDevice?.id]);

  const latestByDevice = useMemo(() => {
    const map = new Map<string, TelemetryPoint>();
    for (const pt of telemetry) {
      map.set(pt.deviceId, pt);
    }
    return map;
  }, [telemetry]);

  const openAlerts = alerts.filter((a) => a.status === 'open').slice(0, 5);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* KPI Row */}
      <div className="kpi-grid">
        <MetricCard
          label="Fleet Online"
          value={`${stats.onlineDevices}/${stats.totalDevices}`}
          sublabel={`${stats.warningOrCriticalDevices} devices in warning/critical`}
          accent="emerald"
          icon={<Cpu size={19} />}
        />
        <MetricCard
          label="Open Alerts"
          value={stats.openAlerts}
          sublabel="Click Alerts tab to triage"
          accent={stats.openAlerts > 0 ? 'rose' : 'cyan'}
          icon={<AlertTriangle size={19} />}
        />
        <MetricCard
          label="Active Visual Rules"
          value={stats.activeRules}
          sublabel="DAG workflows armed"
          accent="violet"
          icon={<GitBranch size={19} />}
        />
        <MetricCard
          label="Avg Rule Latency"
          value={`${stats.avgRuleLatencyMs.toFixed(3)} ms`}
          sublabel={`${stats.totalTelemetryPoints} points stored in SQLite`}
          accent="amber"
          icon={<Zap size={19} />}
        />
      </div>

      {/* Telemetry Chart Section */}
      <div className="card" style={{ padding: 16 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            marginBottom: 14,
          }}
        >
          <div>
            <div style={{ fontSize: 15, fontWeight: 600 }}>
              Real-Time Telemetry Stream
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Red dots mark EWMA Z-score statistical anomalies detected in real time
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <select
              className="select"
              style={{ width: 250 }}
              value={activeDevice?.id ?? ''}
              onChange={(e) => setSelectedDeviceId(e.target.value)}
            >
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.status.toUpperCase()})
                </option>
              ))}
            </select>
            {activeDevice && (
              <button
                className={`btn btn-sm ${
                  activeDevice.faultMode === 'overheat' ? 'btn-danger' : ''
                }`}
                onClick={() =>
                  onSetFault(
                    activeDevice.id,
                    activeDevice.faultMode === 'overheat' ? 'none' : 'overheat'
                  )
                }
              >
                <Flame size={14} />
                {activeDevice.faultMode === 'overheat'
                  ? 'Clear Fault'
                  : 'Inject Overheat'}
              </button>
            )}
          </div>
        </div>

        <div className="grid-2">
          <TelemetryChart
            points={deviceTelemetry}
            metric="temperature"
            title="Temperature"
            unit="°C"
            color="#06b6d4"
            threshold={38}
          />
          <TelemetryChart
            points={deviceTelemetry}
            metric="voltage"
            title="Line Voltage"
            unit="V"
            color="#3b82f6"
            threshold={248}
          />
          <TelemetryChart
            points={deviceTelemetry}
            metric="powerKw"
            title="Power Consumption"
            unit="kW"
            color="#10b981"
            threshold={11}
          />
          <TelemetryChart
            points={deviceTelemetry}
            metric="anomalyScore"
            title="Statistical Anomaly Score"
            unit="pts"
            color="#f59e0b"
            threshold={65}
          />
        </div>
      </div>

      {/* Fleet Health & Live Triggers */}
      <div className="grid-2">
        <div className="card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 12,
            }}
          >
            <div style={{ fontSize: 14, fontWeight: 600 }}>Fleet Snapshot</div>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Click row to inspect chart
            </span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Device</th>
                  <th>Status</th>
                  <th>Temp</th>
                  <th>Volt</th>
                  <th>Anomaly</th>
                </tr>
              </thead>
              <tbody>
                {devices.map((dev) => {
                  const pt = latestByDevice.get(dev.id);
                  return (
                    <tr
                      key={dev.id}
                      onClick={() => setSelectedDeviceId(dev.id)}
                      style={{
                        cursor: 'pointer',
                        background:
                          activeDevice?.id === dev.id
                            ? 'rgba(6, 182, 212, 0.08)'
                            : undefined,
                      }}
                    >
                      <td>
                        <div style={{ fontWeight: 600 }}>{dev.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {dev.location}
                        </div>
                      </td>
                      <td>
                        <span className={`badge badge-${dev.status}`}>
                          {dev.status}
                        </span>
                      </td>
                      <td className="mono">
                        {pt ? `${pt.temperature.toFixed(1)}°C` : '—'}
                      </td>
                      <td className="mono">
                        {pt ? `${pt.voltage.toFixed(1)}V` : '—'}
                      </td>
                      <td className="mono">
                        {pt ? `${pt.anomalyScore.toFixed(0)}/100` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ fontSize: 14, fontWeight: 600 }}>
              Recent Alerts & Rule Triggers
            </div>
            <button className="btn btn-sm" onClick={onNavigateAlerts}>
              View All
            </button>
          </div>

          {openAlerts.length === 0 && recentExecutions.length === 0 ? (
            <div
              style={{
                padding: 24,
                textAlign: 'center',
                color: 'var(--text-muted)',
                fontSize: 13,
              }}
            >
              All systems nominal. Click <strong>Inject Overheat</strong> above to
              watch rules trigger in real time.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {openAlerts.map((alert) => (
                <div
                  key={alert.id}
                  style={{
                    padding: 10,
                    borderRadius: 8,
                    background: 'var(--bg-app)',
                    border: '1px solid var(--border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className={`badge badge-${alert.severity}`}>
                        {alert.severity}
                      </span>
                      <span style={{ fontSize: 13, fontWeight: 600 }}>
                        {alert.title}
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                        marginTop: 4,
                      }}
                    >
                      {alert.message}
                    </div>
                  </div>
                  <div
                    className="mono"
                    style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}
                  >
                    {new Date(alert.createdAt).toLocaleTimeString()}
                  </div>
                </div>
              ))}

              {recentExecutions.slice(0, 3).map((ex, i) => (
                <div
                  key={`${ex.ruleId}-${i}`}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'rgba(139, 92, 246, 0.08)',
                    border: '1px solid rgba(139, 92, 246, 0.25)',
                    fontSize: 12,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Activity size={13} color="#a78bfa" />
                    <strong>{ex.ruleName}</strong> fired on{' '}
                    <span className="mono">{ex.deviceId}</span>
                  </span>
                  <span className="mono" style={{ color: 'var(--text-muted)' }}>
                    {ex.executionMs.toFixed(2)} ms
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
