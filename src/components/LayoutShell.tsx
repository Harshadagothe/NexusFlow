import React from 'react';
import {
  Activity,
  AlertTriangle,
  Cpu,
  FlaskConical,
  GitBranch,
  Menu,
  Pause,
  Play,
  Radio,
} from 'lucide-react';

export type NavTab = 'dashboard' | 'rules' | 'devices' | 'alerts' | 'analytics';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  openAlertsCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ReactNode }> = [
  { id: 'dashboard', label: 'Live Telemetry', icon: <Activity size={17} /> },
  { id: 'rules', label: 'Visual Rule Engine', icon: <GitBranch size={17} /> },
  { id: 'devices', label: 'IoT Fleet & Sim', icon: <Cpu size={17} /> },
  { id: 'alerts', label: 'Alerts & Audit Log', icon: <AlertTriangle size={17} /> },
  { id: 'analytics', label: 'Model Evaluation', icon: <FlaskConical size={17} /> },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  openAlertsCount,
  mobileOpen,
  onCloseMobile,
}) => {
  return (
    <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
      <div>
        <div
          style={{
            padding: '18px 18px 16px',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 9,
              background: 'linear-gradient(135deg, #06b6d4, #2563eb)',
              display: 'grid',
              placeItems: 'center',
              fontWeight: 800,
              fontSize: 15,
              color: '#fff',
              boxShadow: '0 4px 14px rgba(6,182,212,0.3)',
            }}
          >
            NF
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, letterSpacing: '-0.01em' }}>
              NexusFlow
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              IoT Telemetry & Rules
            </div>
          </div>
        </div>

        <nav style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: 8,
                  border: active
                    ? '1px solid rgba(6, 182, 212, 0.35)'
                    : '1px solid transparent',
                  background: active ? 'rgba(6, 182, 212, 0.12)' : 'transparent',
                  color: active ? '#67e8f9' : 'var(--text-secondary)',
                  fontSize: 13,
                  fontWeight: active ? 600 : 500,
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.14s ease',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {item.icon}
                  {item.label}
                </span>
                {item.id === 'alerts' && openAlertsCount > 0 && (
                  <span
                    className="mono"
                    style={{
                      background: '#f43f5e',
                      color: '#fff',
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '1px 7px',
                      borderRadius: 999,
                    }}
                  >
                    {openAlertsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div
        style={{
          padding: 14,
          margin: 12,
          borderRadius: 10,
          background: 'var(--bg-app)',
          border: '1px solid var(--border)',
          fontSize: 11,
          color: 'var(--text-secondary)',
          lineHeight: 1.5,
        }}
      >
        <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
          Infotact Solutions
        </div>
        <div>Associate L1 Intern Project</div>
        <div className="mono" style={{ color: 'var(--text-muted)', marginTop: 2 }}>
          Ref: ITS/WEB/1901
        </div>
      </div>
    </aside>
  );
};

interface HeaderProps {
  title: string;
  wsConnected: boolean;
  simRunning: boolean;
  onToggleSim: () => void;
  onOpenMobileMenu: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  wsConnected,
  simRunning,
  onToggleSim,
  onOpenMobileMenu,
}) => {
  return (
    <header className="topbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <button
          className="btn btn-sm mobile-menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="Open menu"
        >
          <Menu size={16} />
        </button>
        <h1 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{title}</h1>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 7,
            padding: '5px 10px',
            borderRadius: 999,
            background: 'var(--bg-app)',
            border: '1px solid var(--border)',
            fontSize: 12,
            color: wsConnected ? '#6ee7b7' : '#fda4af',
          }}
        >
          {wsConnected ? <span className="pulse-dot" /> : <Radio size={13} />}
          <span>{wsConnected ? 'WS Live' : 'Reconnecting'}</span>
        </div>

        <button
          className={`btn btn-sm ${simRunning ? 'btn-emerald' : ''}`}
          onClick={onToggleSim}
        >
          {simRunning ? <Pause size={14} /> : <Play size={14} />}
          <span>{simRunning ? 'Simulator Active' : 'Simulator Paused'}</span>
        </button>
      </div>
    </header>
  );
};
