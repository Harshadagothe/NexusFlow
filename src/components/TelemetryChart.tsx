import React from 'react';
import type { MetricKey, TelemetryPoint } from '../types';

interface TelemetryChartProps {
  points: TelemetryPoint[];
  metric: MetricKey;
  title: string;
  unit: string;
  color: string;
  threshold?: number;
}

export const TelemetryChart: React.FC<TelemetryChartProps> = ({
  points,
  metric,
  title,
  unit,
  color,
  threshold,
}) => {
  const width = 560;
  const height = 190;
  const pad = { top: 16, right: 16, bottom: 26, left: 42 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  if (points.length === 0) {
    return (
      <div className="card" style={{ height: 245, display: 'grid', placeItems: 'center' }}>
        <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>
          Waiting for telemetry samples…
        </span>
      </div>
    );
  }

  const values = points.map((p) => p[metric]);
  let minVal = Math.min(...values);
  let maxVal = Math.max(...values);
  if (threshold !== undefined) {
    minVal = Math.min(minVal, threshold);
    maxVal = Math.max(maxVal, threshold);
  }
  const span = Math.max(1, maxVal - minVal);
  minVal -= span * 0.12;
  maxVal += span * 0.12;

  const xFor = (idx: number) =>
    pad.left + (points.length === 1 ? plotW / 2 : (idx / (points.length - 1)) * plotW);
  const yFor = (val: number) =>
    pad.top + plotH - ((val - minVal) / (maxVal - minVal)) * plotH;

  const linePath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${xFor(idx).toFixed(1)} ${yFor(pt[metric]).toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${xFor(points.length - 1).toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${xFor(0).toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`;

  const latest = points[points.length - 1];
  const latestVal = latest[metric];
  const gradId = `grad-${metric}-${title.replace(/\W+/g, '')}`;

  const yTicks = [0, 0.5, 1].map((t) => minVal + (maxVal - minVal) * t);

  return (
    <div className="card" style={{ padding: 14 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          marginBottom: 8,
        }}
      >
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
          {title}
        </div>
        <div className="mono" style={{ fontSize: 16, fontWeight: 700, color }}>
          {latestVal.toFixed(metric === 'vibration' ? 2 : 1)} {unit}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.32" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {yTicks.map((tickVal, idx) => {
          const y = yFor(tickVal);
          return (
            <g key={idx}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                stroke="#1e293b"
                strokeDasharray="3 3"
              />
              <text
                x={pad.left - 6}
                y={y + 3}
                textAnchor="end"
                fill="#64748b"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {tickVal.toFixed(0)}
              </text>
            </g>
          );
        })}

        {threshold !== undefined && (
          <g>
            <line
              x1={pad.left}
              y1={yFor(threshold)}
              x2={width - pad.right}
              y2={yFor(threshold)}
              stroke="#f43f5e"
              strokeWidth="1.2"
              strokeDasharray="5 4"
            />
            <text
              x={width - pad.right - 4}
              y={yFor(threshold) - 4}
              textAnchor="end"
              fill="#fb7185"
              fontSize="10"
            >
              Limit {threshold}
              {unit}
            </text>
          </g>
        )}

        <path d={areaPath} fill={`url(#${gradId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />

        {points.map((pt, idx) =>
          pt.isAnomaly ? (
            <circle
              key={pt.id || idx}
              cx={xFor(idx)}
              cy={yFor(pt[metric])}
              r={4.2}
              fill="#f43f5e"
              stroke="#080c14"
              strokeWidth="1.5"
            />
          ) : null
        )}

        <text
          x={pad.left}
          y={height - 6}
          fill="#64748b"
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
        >
          {new Date(points[0].timestamp).toLocaleTimeString()}
        </text>
        <text
          x={width - pad.right}
          y={height - 6}
          textAnchor="end"
          fill="#64748b"
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
        >
          {new Date(latest.timestamp).toLocaleTimeString()}
        </text>
      </svg>
    </div>
  );
};
