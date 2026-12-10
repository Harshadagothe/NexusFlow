import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  FlaskConical,
  Plus,
  Save,
  Trash2,
  XCircle,
} from 'lucide-react';
import { api } from '../api';
import { NodeInspector } from '../components/NodeInspector';
import { RuleCanvas } from '../components/RuleCanvas';
import type {
  Device,
  NodeEvaluationTrace,
  RuleEdge,
  RuleExecutionResult,
  RuleNode,
  RuleWorkflow,
} from '../types';

interface RuleBuilderViewProps {
  rules: RuleWorkflow[];
  devices: Device[];
  onRefreshRules: () => Promise<void>;
}

const DEFAULT_NEW_NODES: RuleNode[] = [
  {
    id: 'n-t1',
    kind: 'telemetry_threshold',
    category: 'trigger',
    label: 'Temp > 36°C',
    x: 60,
    y: 150,
    config: { deviceId: 'any', metric: 'temperature', operator: '>', value: 36 },
  },
  {
    id: 'n-a1',
    kind: 'create_alert',
    category: 'action',
    label: 'Raise Warning Alert',
    x: 420,
    y: 150,
    config: {
      severity: 'warning',
      title: 'High Temperature on {{device}}',
      messageTemplate: '{{device}} reached {{temperature}}°C.',
    },
  },
];

const DEFAULT_NEW_EDGES: RuleEdge[] = [
  { id: 'e-1', source: 'n-t1', target: 'n-a1' },
];

export const RuleBuilderView: React.FC<RuleBuilderViewProps> = ({
  rules,
  devices,
  onRefreshRules,
}) => {
  const [activeRuleId, setActiveRuleId] = useState<string | null>(
    rules[0]?.id ?? null
  );
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [nodes, setNodes] = useState<RuleNode[]>(DEFAULT_NEW_NODES);
  const [edges, setEdges] = useState<RuleEdge[]>(DEFAULT_NEW_EDGES);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Dry-run state
  const [dryTemp, setDryTemp] = useState(41.5);
  const [dryVolt, setDryVolt] = useState(252);
  const [dryVib, setDryVib] = useState(5.2);
  const [dryPower, setDryPower] = useState(12.4);
  const [dryAnomaly, setDryAnomaly] = useState(72);
  const [dryResult, setDryResult] = useState<RuleExecutionResult | null>(null);

  useEffect(() => {
    if (!activeRuleId && rules.length > 0) {
      loadRuleIntoEditor(rules[0]);
    }
  }, [rules]);

  const loadRuleIntoEditor = (rule: RuleWorkflow) => {
    setActiveRuleId(rule.id);
    setName(rule.name);
    setDescription(rule.description);
    setEnabled(rule.enabled);
    setNodes(rule.nodes);
    setEdges(rule.edges);
    setSelectedNodeId(null);
    setDryResult(null);
    setStatusMsg(null);
  };

  const startNewRule = () => {
    setActiveRuleId(null);
    setName('Custom IoT Rule');
    setDescription('Visual DAG automation workflow');
    setEnabled(true);
    setNodes(DEFAULT_NEW_NODES);
    setEdges(DEFAULT_NEW_EDGES);
    setSelectedNodeId(null);
    setDryResult(null);
    setStatusMsg(null);
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const { rule } = await api.saveRule({
        id: activeRuleId ?? undefined,
        name: name.trim(),
        description: description.trim(),
        enabled,
        nodes,
        edges,
      });
      setActiveRuleId(rule.id);
      await onRefreshRules();
      setStatusMsg('Rule workflow saved to SQLite');
    } catch (err) {
      setStatusMsg((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await api.deleteRule(id);
    await onRefreshRules();
    if (activeRuleId === id) {
      startNewRule();
    }
  };

  const handleToggle = async (rule: RuleWorkflow) => {
    await api.toggleRule(rule.id, !rule.enabled);
    await onRefreshRules();
    if (activeRuleId === rule.id) {
      setEnabled(!rule.enabled);
    }
  };

  const handleDryRun = async () => {
    const res = await api.dryRunRule({
      rule: { id: activeRuleId ?? 'preview', name, nodes, edges },
      deviceId: devices[0]?.id,
      telemetry: {
        temperature: dryTemp,
        voltage: dryVolt,
        vibration: dryVib,
        powerKw: dryPower,
        anomalyScore: dryAnomaly,
        humidity: 45,
      },
    });
    setDryResult(res.result);
  };

  const traceMap: Record<string, NodeEvaluationTrace> = {};
  if (dryResult) {
    for (const tr of dryResult.nodeResults) {
      traceMap[tr.nodeId] = tr;
    }
  }

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Rule List & Toolbar */}
      <div
        className="card"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          {rules.map((r) => (
            <div
              key={r.id}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                borderRadius: 8,
                border:
                  activeRuleId === r.id
                    ? '1px solid var(--accent-cyan)'
                    : '1px solid var(--border)',
                background:
                  activeRuleId === r.id
                    ? 'rgba(6, 182, 212, 0.12)'
                    : 'var(--bg-app)',
                padding: '4px 8px',
                gap: 8,
              }}
            >
              <button
                onClick={() => loadRuleIntoEditor(r)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: 500,
                }}
              >
                {r.name}
              </button>
              <button
                onClick={() => handleToggle(r)}
                className={`badge ${r.enabled ? 'badge-online' : 'badge-offline'}`}
                style={{ cursor: 'pointer' }}
                title="Toggle active state"
              >
                {r.enabled ? 'ON' : 'OFF'}
              </button>
              <button
                onClick={() => handleDelete(r.id)}
                title="Delete rule"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: 2,
                }}
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
          <button className="btn btn-sm" onClick={startNewRule}>
            <Plus size={14} /> New Rule
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {statusMsg && (
            <span style={{ fontSize: 12, color: '#34d399' }}>{statusMsg}</span>
          )}
          <button className="btn btn-sm" onClick={handleDryRun}>
            <FlaskConical size={14} /> Dry-Run Test
          </button>
          <button
            className="btn btn-sm btn-primary"
            onClick={handleSave}
            disabled={saving}
          >
            <Save size={14} /> {saving ? 'Saving…' : 'Save Rule'}
          </button>
        </div>
      </div>

      {/* Metadata Row */}
      <div className="card" style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12 }}>
        <div>
          <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
            Rule Name
          </label>
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Thermal Runaway Guard"
          />
        </div>
        <div>
          <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
            Description
          </label>
          <input
            className="input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Explain when this DAG workflow triggers"
          />
        </div>
      </div>

      {/* Main Canvas + Inspector */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) 310px',
          gap: 16,
          alignItems: 'start',
        }}
      >
        <RuleCanvas
          nodes={nodes}
          edges={edges}
          selectedNodeId={selectedNodeId}
          traceMap={traceMap}
          onSelectNode={setSelectedNodeId}
          onChangeNodes={setNodes}
          onChangeEdges={setEdges}
        />

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <NodeInspector
            node={selectedNode}
            devices={devices}
            onChangeNode={(updated) =>
              setNodes(nodes.map((n) => (n.id === updated.id ? updated : n)))
            }
          />

          {/* Dry-Run Simulator Card */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>
              Synthetic Payload Tester
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  Temp (°C)
                </label>
                <input
                  type="number"
                  className="input"
                  value={dryTemp}
                  onChange={(e) => setDryTemp(Number(e.target.value))}
                />
              </div>
              <div>
                <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  Voltage (V)
                </label>
                <input
                  type="number"
                  className="input"
                  value={dryVolt}
                  onChange={(e) => setDryVolt(Number(e.target.value))}
                />
              </div>
              <div>
                <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  Power (kW)
                </label>
                <input
                  type="number"
                  className="input"
                  value={dryPower}
                  onChange={(e) => setDryPower(Number(e.target.value))}
                />
              </div>
              <div>
                <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  Anomaly Score
                </label>
                <input
                  type="number"
                  className="input"
                  value={dryAnomaly}
                  onChange={(e) => setDryAnomaly(Number(e.target.value))}
                />
              </div>
            </div>
            <div>
              <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Vibration (mm/s)
              </label>
              <input
                type="number"
                step="0.1"
                className="input"
                value={dryVib}
                onChange={(e) => setDryVib(Number(e.target.value))}
              />
            </div>

            {dryResult && (
              <div
                style={{
                  padding: 10,
                  borderRadius: 8,
                  background: dryResult.triggered
                    ? 'rgba(16, 185, 129, 0.12)'
                    : 'rgba(100, 116, 139, 0.12)',
                  border: dryResult.triggered
                    ? '1px solid rgba(16, 185, 129, 0.35)'
                    : '1px solid var(--border)',
                  fontSize: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                  {dryResult.triggered ? (
                    <CheckCircle2 size={15} color="#34d399" />
                  ) : (
                    <XCircle size={15} color="#94a3b8" />
                  )}
                  <span>
                    {dryResult.triggered
                      ? `TRIGGERED (${dryResult.executionMs.toFixed(3)} ms)`
                      : `Did not trigger (${dryResult.executionMs.toFixed(3)} ms)`}
                  </span>
                </div>
                {dryResult.actionsFired.map((act) => (
                  <div key={act.nodeId} className="mono" style={{ marginTop: 4, fontSize: 11 }}>
                    • {act.summary}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
