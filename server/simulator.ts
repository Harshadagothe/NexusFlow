import type { Device, TelemetryPayload } from './types.js';

interface BaselineProfile {
  temp: number;
  humidity: number;
  voltage: number;
  vibration: number;
  powerKw: number;
}

const BASELINES: Record<Device['type'], BaselineProfile> = {
  hvac: { temp: 22.5, humidity: 48, voltage: 230, vibration: 1.4, powerKw: 6.2 },
  server_rack: { temp: 27.0, humidity: 42, voltage: 228, vibration: 0.5, powerKw: 8.8 },
  inverter: { temp: 31.0, humidity: 38, voltage: 232, vibration: 0.7, powerKw: 9.4 },
  cleanroom: { temp: 20.0, humidity: 45, voltage: 229, vibration: 0.3, powerKw: 3.1 },
  freezer: { temp: -18.0, humidity: 32, voltage: 231, vibration: 1.1, powerKw: 4.6 },
  conveyor: { temp: 29.0, humidity: 50, voltage: 230, vibration: 2.2, powerKw: 7.5 },
  custom: { temp: 24.0, humidity: 45, voltage: 230, vibration: 1.0, powerKw: 5.0 },
};

function jitter(magnitude: number): number {
  return (Math.random() - 0.5) * 2 * magnitude;
}

function round(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Generates realistic sensor telemetry for a device based on its baseline profile,
 * sinusoidal diurnal wave, and any active fault injection mode.
 */
export function generateSimulatedTelemetry(
  device: Device,
  tick: number
): TelemetryPayload | null {
  if (device.faultMode === 'offline') {
    return null;
  }

  const base = BASELINES[device.type] ?? BASELINES.custom;
  const wave = Math.sin((tick + device.id.length * 3) / 6);

  let temperature = base.temp + wave * 1.1 + jitter(0.6);
  let humidity = Math.min(95, Math.max(15, base.humidity + wave * 2.0 + jitter(1.2)));
  let voltage = base.voltage + wave * 1.8 + jitter(1.5);
  let vibration = Math.max(0.1, base.vibration + Math.abs(wave) * 0.25 + jitter(0.18));
  let powerKw = Math.max(0.2, base.powerKw + wave * 0.7 + jitter(0.45));

  switch (device.faultMode) {
    case 'overheat':
      temperature += 19.5 + Math.random() * 4.5;
      powerKw += 4.2 + Math.random() * 1.8;
      humidity = Math.max(12, humidity - 12);
      break;
    case 'voltage_spike':
      voltage += 23 + Math.random() * 11;
      powerKw += 2.6 + Math.random() * 1.1;
      break;
    case 'vibration_surge':
      vibration += 4.2 + Math.random() * 2.4;
      powerKw += 1.9 + Math.random() * 0.8;
      break;
    case 'none':
    default:
      break;
  }

  return {
    deviceId: device.id,
    timestamp: new Date().toISOString(),
    temperature: round(temperature, 2),
    humidity: round(humidity, 2),
    voltage: round(voltage, 2),
    vibration: round(vibration, 2),
    powerKw: round(powerKw, 2),
  };
}
