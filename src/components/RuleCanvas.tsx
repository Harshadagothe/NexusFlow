import React, { useRef, useState } from 'react';
import {
  Activity,
  Bell,
  GitMerge,
  Plus,
  Send,
  ShieldAlert,
  Terminal,
  Trash2,
  Zap,
} from 'lucide-react';
import type {
  NodeCategory,
  NodeEvaluationTrace,
  NodeKind,
  RuleEdge,
  RuleNode,
} from '../types';

interface RuleCanvasProps {
  nodes: RuleNode[];
  edges: RuleEdge[];
  selectedNodeId: string | null;
  traceMap: Record<string, NodeEvaluationTrace>;
  onSelectNode: (id: string | null) => void;
  onChangeNodes: (nodes: RuleNode[]) => void;
  onChangeEdges: (edges: RuleEdge[]) => void;
}

const CATEGORY_STYLE: Record<
  NodeCategory,
  { badge: string; headerBg: string; border: string }
> = {
  trigger: {
    badge: '#22d3ee',
    headerBg: 'rgba(6, 182, 212, 0.14)',
    border: 'rgba(6, 182, 212, 0.35)',
  },
  logic: {
    badge: '#a78bfa',
    headerBg: 'rgba(139, 92, 246, 0.14)',
    border: 'rgba(139, 92, 246, 0.35)',
  },
  action: {
    badge: '#fb7185',
    headerBg: 'rgba(244, 63, 94, 0.14)',
    border: 'rgba(244, 63, 94, 0.35)',
  },
};

function iconForKind(kind: NodeKind): React.ReactNode {
  switch (kind) {
    case 'telemetry_threshold':
      return <Activity size={14} />;
    case 'anomaly_spike':
      return <ShieldAlert size={14} />;
    case 'rate_of_change':
      return <Zap size={14} />;
    case 'and_gate':
    case 'or_gate':
    case 'not_gate':
    case 'consecutive_count':
      return <GitMerge size={14} />;
    case 'create_alert':
      return <Bell size={14} />;
    case 'webhook_dispatch':
      return <Send size={14} />;
    case 'device_command':
      return <Terminal size={14} />;
  }
}

function summarizeConfig(node: RuleNode): string {
  const c = node.config;
  switch (node.kind) {
    case 'telemetry_threshold':
      return `${c.metric ?? 'temperature'} ${c.operator ?? '>'} ${c.value ?? 0}`;
    case 'anomaly_spike':
      return `Score >= ${c.minScore ?? 65}`;
    case 'rate_of_change':
      return `Δ${c.metric ?? 'temperature'} >= ${c.deltaThreshold ?? 5}`;
    case 'and_gate':
      return 'All inputs must be TRUE';
    case 'or_gate':
      return 'Any input TRUE';
    case 'not_gate':
      return 'Inverts input signal';
    case 'consecutive_count':
      return `Hold ${c.count ?? 3}x consecutive`;
    case 'create_alert':
      return `${(c.severity ?? 'warning').toUpperCase()} Alert`;
    case 'webhook_dispatch':
      return c.url ? c.url.replace(/^https?:\/\//, '').slice(0, 24) : 'POST Webhook';
    case 'device_command':
      return c.command ?? 'THROTTLE';
  }
}

export const PALETTE_ITEMS: Array<{
  kind: NodeKind;
  category: NodeCategory;
  label: string;
  defaultConfig: RuleNode['config'];
}> = [
  {
    kind: 'telemetry_threshold',
    category: 'trigger',
    label: 'Threshold Trigger',
    defaultConfig: { deviceId: 'any', metric: 'temperature', operator: '>', value: 35 },
  },
  {
    kind: 'anomaly_spike',
    category: 'trigger',
    label: 'Anomaly Spike',
    defaultConfig: { deviceId: 'any', minScore: 65 },
  },
  {
    kind: 'rate_of_change',
    category: 'trigger',
    label: 'Rate of Change',
    defaultConfig: {
      deviceId: 'any',
      metric: 'temperature',
      deltaThreshold: 6,
      windowSamples: 3,
    },
  },
  {
    kind: 'and_gate',
    category: 'logic',
    label: 'AND Gate',
    defaultConfig: {},
  },
  {
    kind: 'or_gate',
    category: 'logic',
    label: 'OR Gate',
    defaultConfig: {},
  },
  {
    kind: 'not_gate',
    category: 'logic',
    label: 'NOT Gate',
    defaultConfig: {},
  },
  {
    kind: 'consecutive_count',
    category: 'logic',
    label: 'Debounce (Nx)',
    defaultConfig: { count: 2 },
  },
  {
    kind: 'create_alert',
    category: 'action',
    label: 'Raise Alert',
    defaultConfig: {
      severity: 'warning',
      title: 'Rule Alert on {{device}}',
      messageTemplate: '{{device}} triggered rule at {{temperature}}°C',
    },
  },
  {
    kind: 'device_command',
    category: 'action',
    label: 'Device Command',
    defaultConfig: { command: 'ENGAGE_SAFE_MODE', targetStatus: 'warning' },
  },
  {
    kind: 'webhook_dispatch',
    category: 'action',
    label: 'Webhook POST',
    defaultConfig: { url: 'https://hooks.nexusflow.local/events' },
  },
];

export const RuleCanvas: React.FC<RuleCanvasProps> = ({
  nodes,
  edges,
  selectedNodeId,
  traceMap,
  onSelectNode,
  onChangeNodes,
  onChangeEdges,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [connectingFrom, setConnectingFrom] = useState<string | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  const NODE_W = 210;
  const NODE_H = 88;

  const getRelativePoint = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  };

  const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const pt = getRelativePoint(e.clientX, e.clientY);
    setMousePos(pt);
    if (draggingId) {
      const nextX = Math.max(12, Math.min(pt.x - dragOffset.x, 1200));
      const nextY = Math.max(12, Math.min(pt.y - dragOffset.y, 420));
      onChangeNodes(
        nodes.map((n) => (n.id === draggingId ? { ...n, x: nextX, y: nextY } : n))
      );
    }
  };

  const handleStageMouseUp = () => {
    setDraggingId(null);
    setConnectingFrom(null);
  };

  const addNode = (item: (typeof PALETTE_ITEMS)[number]) => {
    const offset = (nodes.length % 5) * 32;
    const baseX =
      item.category === 'trigger' ? 40 : item.category === 'logic' ? 350 : 660;
    const newNode: RuleNode = {
      id: `node-${Date.now().toString(36)}-${Math.floor(Math.random() * 99)}`,
      kind: item.kind,
      category: item.category,
      label: item.label,
      x: baseX + offset,
      y: 60 + offset,
      config: { ...item.defaultConfig },
    };
    onChangeNodes([...nodes, newNode]);
    onSelectNode(newNode.id);
  };

  const completeConnection = (targetId: string) => {
    if (!connectingFrom || connectingFrom === targetId) {
      setConnectingFrom(null);
      return;
    }
    const duplicate = edges.some(
      (ed) => ed.source === connectingFrom && ed.target === targetId
    );
    if (!duplicate) {
      onChangeEdges([
        ...edges,
        {
          id: `edge-${Date.now().toString(36)}-${Math.floor(Math.random() * 99)}`,
          source: connectingFrom,
          target: targetId,
        },
      ]);
    }
    setConnectingFrom(null);
  };

  const removeNode = (id: string) => {
    onChangeNodes(nodes.filter((n) => n.id !== id));
    onChangeEdges(edges.filter((e) => e.source !== id && e.target !== id));
    if (selectedNodeId === id) onSelectNode(null);
  };

  const bezierPath = (x1: number, y1: number, x2: number, y2: number) => {
    const dx = Math.max(45, Math.abs(x2 - x1) * 0.5);
    return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  };

  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Palette Bar */}
      <div
        className="card"
        style={{
          padding: '10px 12px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 6,
          alignItems: 'center',
        }}
      >
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: 'var(--text-muted)',
            textTransform: 'uppercase',
            marginRight: 4,
          }}
        >
          Add Node:
        </span>
        {PALETTE_ITEMS.map((item) => {
          const style = CATEGORY_STYLE[item.category];
          return (
            <button
              key={item.kind}
              className="btn btn-sm"
              onClick={() => addNode(item)}
              style={{
                borderColor: style.border,
                background: style.headerBg,
              }}
            >
              <Plus size={12} style={{ color: style.badge }} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Interactive Stage */}
      <div
        ref={stageRef}
        className="canvas-stage"
        onMouseMove={handleStageMouseMove}
        onMouseUp={handleStageMouseUp}
        onClick={(e) => {
          if (e.target === stageRef.current) onSelectNode(null);
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 10,
            right: 12,
            fontSize: 11,
            color: 'var(--text-muted)',
            pointerEvents: 'none',
            background: 'rgba(8, 12, 20, 0.75)',
            padding: '4px 9px',
            borderRadius: 6,
            border: '1px solid var(--border)',
          }}
        >
          Drag nodes to position • Drag right cyan port to left port to wire • Click wire to remove
        </div>

        {/* SVG Wire Layer */}
        <svg
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
          }}
        >
          {edges.map((edge) => {
            const src = nodeById.get(edge.source);
            const tgt = nodeById.get(edge.target);
            if (!src || !tgt) return null;
            const x1 = src.x + NODE_W;
            const y1 = src.y + NODE_H / 2;
            const x2 = tgt.x;
            const y2 = tgt.y + NODE_H / 2;
            const srcActive = traceMap[src.id]?.result;
            const stroke = srcActive ? '#10b981' : '#38bdf8';

            return (
              <g key={edge.id} style={{ pointerEvents: 'all', cursor: 'pointer' }}>
                <path
                  d={bezierPath(x1, y1, x2, y2)}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={14}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    onChangeEdges(edges.filter((e) => e.id !== edge.id));
                  }}
                />
                <path
                  d={bezierPath(x1, y1, x2, y2)}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={srcActive ? 3 : 2.2}
                  strokeDasharray={srcActive ? '6 3' : undefined}
                  opacity={0.88}
                />
              </g>
            );
          })}

          {connectingFrom && nodeById.has(connectingFrom) && (
            <path
              d={bezierPath(
                nodeById.get(connectingFrom)!.x + NODE_W,
                nodeById.get(connectingFrom)!.y + NODE_H / 2,
                mousePos.x,
                mousePos.y
              )}
              fill="none"
              stroke="#22d3ee"
              strokeWidth={2}
              strokeDasharray="4 4"
            />
          )}
        </svg>

        {/* Node Layer */}
        {nodes.map((node) => {
          const catStyle = CATEGORY_STYLE[node.category];
          const trace = traceMap[node.id];
          const isSelected = selectedNodeId === node.id;

          return (
            <div
              key={node.id}
              className={`rule-node ${isSelected ? 'selected' : ''} ${
                trace?.result ? 'active-true' : ''
              }`}
              style={{ left: node.x, top: node.y, height: NODE_H }}
              onMouseDown={(e) => {
                e.stopPropagation();
                onSelectNode(node.id);
                const pt = getRelativePoint(e.clientX, e.clientY);
                setDraggingId(node.id);
                setDragOffset({ x: pt.x - node.x, y: pt.y - node.y });
              }}
            >
              {/* Input Port (Logic & Action nodes) */}
              {node.category !== 'trigger' && (
                <div
                  className="port-dot"
                  title="Drop wire here to connect input"
                  style={{
                    position: 'absolute',
                    left: -7,
                    top: NODE_H / 2 - 7,
                  }}
                  onMouseUp={(e) => {
                    e.stopPropagation();
                    completeConnection(node.id);
                  }}
                />
              )}

              {/* Output Port (Trigger & Logic nodes) */}
              {node.category !== 'action' && (
                <div
                  className="port-dot"
                  title="Drag from here to connect output"
                  style={{
                    position: 'absolute',
                    right: -7,
                    top: NODE_H / 2 - 7,
                  }}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    setConnectingFrom(node.id);
                  }}
                />
              )}

              {/* Header */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '6px 10px',
                  borderTopLeftRadius: 9,
                  borderTopRightRadius: 9,
                  background: catStyle.headerBg,
                  borderBottom: '1px solid var(--border)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 11,
                    fontWeight: 700,
                    color: catStyle.badge,
                    textTransform: 'uppercase',
                  }}
                >
                  {iconForKind(node.kind)}
                  <span>{node.category}</span>
                </div>
                <button
                  title="Delete node"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    removeNode(node.id);
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: 2,
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </div>

              {/* Body */}
              <div style={{ padding: '8px 10px' }}>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {node.label}
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    color: 'var(--text-secondary)',
                    marginTop: 4,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {trace ? `${trace.result ? 'TRUE' : 'FALSE'} • ${trace.detail}` : summarizeConfig(node)}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
