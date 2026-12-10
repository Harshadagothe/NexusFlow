import React, { useState } from 'react';
import { Check, CheckCheck, Download } from 'lucide-react';
import { api } from '../api';
import type { AlertRecord, AlertStatus, RuleExecutionLog } from '../types';

interface AlertsViewProps {
  alerts: AlertRecord[];
  executions: RuleExecutionLog[];
  onRefresh: () => Promise<void>;
}

export const AlertsView: React.FC<AlertsViewProps> = ({
  alerts,
  executions,
  onRefresh,
}) => {
  const [filter, setFilter] = useState<'all' | AlertStatus>('all');

  const filtered =
    filter === 'all' ? alerts : alerts.filter((a) => a.status === filter);

  const handleStatus = async (id: string, status: AlertStatus) => {
    await api.updateAlertStatus(id, status);
    await onRefresh();
  };

  const exportCsv = () => {
    const header = [
      'id',
      'createdAt',
      'severity',
      'status',
      'ruleName',
      'deviceName',
      'title',
      'message',
    ];
    const rows = filtered.map((a) =>
      [
        a.id,
        a.createdAt,
        a.severity,
        a.status,
        a.ruleName,
        a.deviceName,
        a.title,
        a.message,
      ]
        .map((v) => `"${String(v).replaceAll('"', '""')}"`)
        .join(',')
    );
    const blob = new Blob([[header.join(','), ...rows].join('\n')], {
      type: 'text/csv',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nexusflow-alerts-${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Alerts Table */}
      <div className="card">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            marginBottom: 14,
          }}
        >
          <div style={{ display: 'flex', gap: 6 }}>
            {(['all', 'open', 'acknowledged', 'resolved'] as const).map((st) => (
              <button
                key={st}
                className={`btn btn-sm ${filter === st ? 'btn-primary' : ''}`}
                onClick={() => setFilter(st)}
              >
                {st.toUpperCase()}
              </button>
            ))}
          </div>
          <button className="btn btn-sm" onClick={exportCsv}>
            <Download size={14} /> Export CSV
          </button>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Severity</th>
                <th>Device</th>
                <th>Alert & Rule</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 24 }}>
                    No alerts match this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((a) => (
                  <tr key={a.id}>
                    <td className="mono" style={{ whiteSpace: 'nowrap', fontSize: 12 }}>
                      {new Date(a.createdAt).toLocaleTimeString()}
                    </td>
                    <td>
                      <span className={`badge badge-${a.severity}`}>
                        {a.severity}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{a.deviceName}</div>
                      <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {a.deviceId}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{a.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {a.message}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                        Rule: {a.ruleName}
                      </div>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          a.status === 'resolved'
                            ? 'badge-online'
                            : a.status === 'acknowledged'
                              ? 'badge-info'
                              : 'badge-critical'
                        }`}
                      >
                        {a.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {a.status === 'open' && (
                          <button
                            className="btn btn-sm"
                            onClick={() => handleStatus(a.id, 'acknowledged')}
                          >
                            <Check size={13} /> Ack
                          </button>
                        )}
                        {a.status !== 'resolved' && (
                          <button
                            className="btn btn-sm btn-emerald"
                            onClick={() => handleStatus(a.id, 'resolved')}
                          >
                            <CheckCheck size={13} /> Resolve
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Rule Execution Audit Log */}
      <div className="card">
        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 10 }}>
          Rule Engine Execution Audit Log
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Rule</th>
                <th>Device</th>
                <th>Latency</th>
                <th>Node Trace</th>
              </tr>
            </thead>
            <tbody>
              {executions.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 20 }}>
                    No rule triggers logged yet.
                  </td>
                </tr>
              ) : (
                executions.map((ex) => (
                  <tr key={ex.id}>
                    <td className="mono" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                      {new Date(ex.createdAt).toLocaleTimeString()}
                    </td>
                    <td style={{ fontWeight: 600 }}>{ex.ruleName}</td>
                    <td className="mono">{ex.deviceId}</td>
                    <td className="mono">{ex.executionMs.toFixed(3)} ms</td>
                    <td style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                      {ex.trace.map((t) => `${t.label}: ${t.result ? 'T' : 'F'}`).join(' → ')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
