import { FTMS_SERVICE, FtmsTrainer } from './ftms.js';
import { TACX_FEC_SERVICE, TacxFecTrainer } from './tacx-fec.js';
import { CPS_SERVICE, CyclingPowerSensor } from './cycling-power.js';

export function isBluetoothAvailable() {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
}

/**
 * Opens the browser device picker and connects to a smart trainer.
 * preference: 'auto' (FTMS > Tacx FE-C > Cycling Power) | 'fec' (Tacx FE-C first)
 */
export async function connectTrainer({ onData, onDisconnect, onLog, preference = 'auto' }) {
  const device = await navigator.bluetooth.requestDevice({
    filters: [
      { services: [FTMS_SERVICE] },
      { services: [TACX_FEC_SERVICE] },
      { services: [CPS_SERVICE] },
      { namePrefix: 'Tacx' },
    ],
    optionalServices: [FTMS_SERVICE, TACX_FEC_SERVICE, CPS_SERVICE],
  });

  device.addEventListener('gattserverdisconnected', () => onDisconnect && onDisconnect());
  onLog && onLog(`Conectando a ${device.name || 'rodillo'}…`);
  const server = await device.gatt.connect();

  const available = new Set();
  for (const s of await server.getPrimaryServices()) available.add(s.uuid);
  const has = (uuid) => available.has(typeof uuid === 'number' ? BluetoothUUID.getService(uuid) : uuid);

  const order = preference === 'fec'
    ? [[TACX_FEC_SERVICE, TacxFecTrainer], [FTMS_SERVICE, FtmsTrainer], [CPS_SERVICE, CyclingPowerSensor]]
    : [[FTMS_SERVICE, FtmsTrainer], [TACX_FEC_SERVICE, TacxFecTrainer], [CPS_SERVICE, CyclingPowerSensor]];

  for (const [uuid, Impl] of order) {
    if (!has(uuid)) continue;
    try {
      const trainer = await Impl.create(device, server, { onData, onLog });
      trainer.name = device.name || 'Rodillo';
      return trainer;
    } catch (err) {
      onLog && onLog(`Fallo con ${Impl.name}: ${err.message}`);
    }
  }
  device.gatt.disconnect();
  throw new Error('El dispositivo no expone FTMS, Tacx FE-C ni Cycling Power.');
}
