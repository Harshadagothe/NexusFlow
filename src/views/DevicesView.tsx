import React, { useState } from 'react';
import { Copy, Cpu, Flame, Plus, PowerOff, Trash2, Waves, Zap } from 'lucide-react';
import { api } from '../api';
import type { Device, FaultMode } from '../types';

interface DevicesViewProps {
  devices: Device[];
  onRefresh: () => Promise<void>;
  onSetFault: (id: string, faultMode: FaultMode) => Promise<void>;
}

const FAULT_OPTIONS: Array<{
  mode: FaultMode;
  label: string;
  icon: React.ReactNode;
}> = [
  { mode: 'none', label: 'Normal', icon: <Cpu size={13} /> },
  { mode: 'overheat', label: 'Overheat', icon: <Flame size={13} /> },
  { mode: 'voltage_spike', label: 'Volt Spike', icon: <Zap size={13} /> },
  { mode: 'vibration_surge', label: 'Vibration', icon: <Waves size={13} /> },
  { mode: 'offline', label: 'Offline', icon: <PowerOff size={13} /> },
];

export const DevicesView: React.FC<DevicesViewProps> = ({
  devices,
  onRefresh,
  onSetFault,
}) => {
  const [name, setName] = useState('');
  const [type, setType] = useState<Device['type']>('custom');
  const [location, setLocation] = useState('');
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !location.trim()) return;
    setCreating(true);
    try {
      await api.createDevice({
        name: name.trim(),
        type,
        location: location.trim(),
      });
      setName('');
      setLocation('');
      await onRefresh();
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    await api.deleteDevice(id);
    await onRefresh();
  };

  const copyCurl = (dev: Device) => {
    const cmd = `curl -X POST http://localhost:4000/api/telemetry/ingest -H "Content-Type: application/json" -d '{"deviceId":"${dev.id}","temperature":41.2,"humidity":44,"voltage":231,"vibration":1.3,"powerKw":12.1}'`;
    navigator.clipboard?.writeText(cmd);
    setCopiedId(dev.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Register New Device */}
      <form
        onSubmit={handleCreate}
        className="card"
        style={{
          display: 'grid',
          gridTemplateColumns: '2fr 1fr 2fr auto',
          gap: 10,
          alignItems: 'end',
        }}
      >
        <div>
          <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
            Device Name
          </label>
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Edge Gateway Pump 09"
            required
          />
        </div>
        <div>
          <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
            Profile Type
          </label>
          <select
            className="select"
            value={type}
            onChange={(e) => setType(e.target.value as Device['type'])}
          >
            <option value="hvac">HVAC Chiller</option>
            <option value="server_rack">Server Rack</option>
            <option value="inverter">Grid Inverter</option>
            <option value="cleanroom">Cleanroom Node</option>
            <option value="freezer">Cold-Storage Freezer</option>
            <option value="conveyor">Conveyor Drive</option>
            <option value="custom">Custom Sensor</option>
          </select>
        </div>
        <div>
          <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
            Location
          </label>
          <input
            className="input"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g., Building B • Floor 2"
            required
          />
        </div>
        <button className="btn btn-primary" type="submit" disabled={creating}>
          <Plus size={15} /> {creating ? 'Adding…' : 'Register Device'}
        </button>
      </form>

      {/* Device Grid */}
      <div className="grid-devices">
        {devices.map((dev) => (
          <div
            key={dev.id}
            className="card"
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{dev.name}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {dev.location}
                </div>
                <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                  ID: {dev.id}
                </div>
              </div>
              <span className={`badge badge-${dev.status}`}>{dev.status}</span>
            </div>

            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6 }}>
                Fault Injection Simulator
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {FAULT_OPTIONS.map((opt) => {
                  const active = dev.faultMode === opt.mode;
                  return (
                    <button
                      key={opt.mode}
                      className={`btn btn-sm ${
                        active
                          ? opt.mode === 'none'
                            ? 'btn-emerald'
                            : 'btn-danger'
                          : ''
                      }`}
                      onClick={() => onSetFault(dev.id, opt.mode)}
                    >
                      {opt.icon}
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              style={{
                borderTop: '1px solid var(--border)',
                paddingTop: 10,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <button className="btn btn-sm" onClick={() => copyCurl(dev)}>
                <Copy size={13} />
                {copiedId === dev.id ? 'Copied cURL!' : 'Copy Ingest cURL'}
              </button>
              <button
                className="btn btn-sm btn-danger"
                onClick={() => handleDelete(dev.id)}
                title="Remove device"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
