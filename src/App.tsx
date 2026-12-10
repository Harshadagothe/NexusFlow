import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { Header, Sidebar, type NavTab } from './components/LayoutShell';
import type {
  AlertRecord,
  Device,
  FaultMode,
  OverviewStats,
  RuleExecutionLog,
  RuleExecutionResult,
  RuleWorkflow,
  TelemetryPoint,
} from './types';
import { AlertsView } from './views/AlertsView';
import { AnalyticsView } from './views/AnalyticsView';
import { DashboardView } from './views/DashboardView';
import { DevicesView } from './views/DevicesView';
import { RuleBuilderView } from './views/RuleBuilderView';

const TAB_TITLES: Record<NavTab, string> = {
  dashboard: 'Live Telemetry & Fleet Overview',
  rules: 'Visual IoT Rule Engine Builder',
  devices: 'IoT Device Fleet & Fault Simulator',
  alerts: 'Alerts Inbox & Rule Execution Audit',
  analytics: 'Model Evaluation & Latency Benchmarks',
};

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [stats, setStats] = useState<OverviewStats>({
    totalDevices: 0,
    onlineDevices: 0,
    warningOrCriticalDevices: 0,
    openAlerts: 0,
    activeRules: 0,
    totalTelemetryPoints: 0,
    avgRuleLatencyMs: 0,
  });
  const [simRunning, setSimRunning] = useState(true);
  const [wsConnected, setWsConnected] = useState(false);
  const [devices, setDevices] = useState<Device[]>([]);
  const [telemetry, setTelemetry] = useState<TelemetryPoint[]>([]);
  const [rules, setRules] = useState<RuleWorkflow[]>([]);
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [executions, setExecutions] = useState<RuleExecutionLog[]>([]);
  const [recentExecutions, setRecentExecutions] = useState<RuleExecutionResult[]>([]);

  const loadAll = useCallback(async () => {
    const [ov, devRes, telRes, ruleRes, alertRes, execRes] = await Promise.all([
      api.getOverview(),
      api.getDevices(),
      api.getTelemetry('all', 260),
      api.getRules(),
      api.getAlerts('all'),
      api.getExecutions(40),
    ]);
    setStats(ov.stats);
    setSimRunning(ov.simulator.running);
    setDevices(devRes.devices);
    setTelemetry(telRes.telemetry);
    setRules(ruleRes.rules);
    setAlerts(alertRes.alerts);
    setExecutions(execRes.executions);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Live WebSocket subscription
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: number | undefined;

    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
      ws = new WebSocket(`${proto}://${window.location.host}/ws`);

      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => {
        setWsConnected(false);
        reconnectTimer = window.setTimeout(connect, 2500);
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as { type: string; payload: unknown };
          if (msg.type === 'telemetry') {
            const pt = msg.payload as TelemetryPoint;
            setTelemetry((prev) => [...prev.slice(-299), pt]);
            setStats((prev) => ({
              ...prev,
              totalTelemetryPoints: prev.totalTelemetryPoints + 1,
            }));
          } else if (msg.type === 'device_update') {
            const updated = msg.payload as Device;
            setDevices((prev) => {
              const exists = prev.some((d) => d.id === updated.id);
              return exists
                ? prev.map((d) => (d.id === updated.id ? updated : d))
                : [...prev, updated];
            });
          } else if (msg.type === 'alert') {
            const al = msg.payload as AlertRecord;
            setAlerts((prev) => {
              const exists = prev.some((a) => a.id === al.id);
              return exists
                ? prev.map((a) => (a.id === al.id ? al : a))
                : [al, ...prev.slice(0, 149)];
            });
          } else if (msg.type === 'rule_execution') {
            const res = msg.payload as RuleExecutionResult;
            setRecentExecutions((prev) => [res, ...prev.slice(0, 9)]);
          }
        } catch {
          // ignore malformed event
        }
      };
    };

    connect();
    return () => {
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);

  // Periodic light overview refresh for derived stats
  useEffect(() => {
    const id = window.setInterval(async () => {
      try {
        const [ov, execRes] = await Promise.all([
          api.getOverview(),
          api.getExecutions(40),
        ]);
        setStats(ov.stats);
        setExecutions(execRes.executions);
      } catch {
        // ignore transient refresh errors
      }
    }, 5000);
    return () => clearInterval(id);
  }, []);

  const handleToggleSim = async () => {
    const next = !simRunning;
    const res = await api.setSimulator(next);
    setSimRunning(res.simulator.running);
  };

  const handleSetFault = async (deviceId: string, faultMode: FaultMode) => {
    await api.updateDeviceFault(deviceId, faultMode);
    await loadAll();
  };

  const openAlertsCount = alerts.filter((a) => a.status === 'open').length;

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        openAlertsCount={openAlertsCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="main-area">
        <Header
          title={TAB_TITLES[activeTab]}
          wsConnected={wsConnected}
          simRunning={simRunning}
          onToggleSim={handleToggleSim}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="content-scroll">
          {activeTab === 'dashboard' && (
            <DashboardView
              stats={stats}
              devices={devices}
              telemetry={telemetry}
              alerts={alerts}
              recentExecutions={recentExecutions}
              onSetFault={handleSetFault}
              onNavigateAlerts={() => setActiveTab('alerts')}
            />
          )}

          {activeTab === 'rules' && (
            <RuleBuilderView
              rules={rules}
              devices={devices}
              onRefreshRules={async () => {
                const res = await api.getRules();
                setRules(res.rules);
                const ov = await api.getOverview();
                setStats(ov.stats);
              }}
            />
          )}

          {activeTab === 'devices' && (
            <DevicesView
              devices={devices}
              onRefresh={loadAll}
              onSetFault={handleSetFault}
            />
          )}

          {activeTab === 'alerts' && (
            <AlertsView
              alerts={alerts}
              executions={executions}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'analytics' && <AnalyticsView />}
        </main>
      </div>
    </div>
  );
}

export default App;
