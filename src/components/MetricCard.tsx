import React from 'react';

interface MetricCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  accent?: 'cyan' | 'emerald' | 'amber' | 'rose' | 'violet';
  icon: React.ReactNode;
}

const ACCENT_COLORS: Record<NonNullable<MetricCardProps['accent']>, string> = {
  cyan: '#06b6d4',
  emerald: '#10b981',
  amber: '#f59e0b',
  rose: '#f43f5e',
  violet: '#8b5cf6',
};

export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  sublabel,
  accent = 'cyan',
  icon,
}) => {
  const color = ACCENT_COLORS[accent];
  return (
    <div
      className="card"
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 12,
      }}
    >
      <div>
        <div
          style={{
            fontSize: 12,
            color: 'var(--text-secondary)',
            fontWeight: 500,
            marginBottom: 6,
          }}
        >
          {label}
        </div>
        <div
          className="mono"
          style={{
            fontSize: 26,
            fontWeight: 700,
            letterSpacing: '-0.02em',
            lineHeight: 1.1,
          }}
        >
          {value}
        </div>
        {sublabel && (
          <div
            style={{
              fontSize: 11,
              color: 'var(--text-muted)',
              marginTop: 6,
            }}
          >
            {sublabel}
          </div>
        )}
      </div>
      <div
        style={{
          width: 38,
          height: 38,
          borderRadius: 10,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: `${color}1f`,
          color,
          border: `1px solid ${color}40`,
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
    </div>
  );
};
