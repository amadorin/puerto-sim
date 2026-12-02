// Tacx proprietary "ANT+ FE-C over BLE" protocol.
// Tacx trainers (Flux, Flux S, Neo...) expose ANT+ FE-C pages wrapped in ANT messages
// through a custom Nordic-UART-like service.

export const TACX_FEC_SERVICE = '6e40fec1-b5a3-f393-e0a9-e50e24dcca9e';
const FEC_NOTIFY = '6e40fec2-b5a3-f393-e0a9-e50e24dcca9e';
const FEC_WRITE = '6e40fec3-b5a3-f393-e0a9-e50e24dcca9e';

const SYNC = 0xa4;
const MSG_ACK_DATA = 0x4f;
const CHANNEL = 0x05;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Wrap an 8-byte FE-C data page into an ANT acknowledged message with checksum. */
export function antMessage(page) {
  const msg = [SYNC, 0x09, MSG_ACK_DATA, CHANNEL, ...page];
  const checksum = msg.reduce((a, b) => a ^ b, 0);
  return new Uint8Array([...msg, checksum]);
}

/** Page 51 (0x33) - Track resistance: grade in % (offset -200 %, 0.01 % units). */
export function trackResistancePage(grade, crr = 0.004) {
  const g = Math.round((clamp(grade, -200, 200) + 200) * 100);
  const c = clamp(Math.round(crr / 0.00005), 0, 254);
  return [0x33, 0xff, 0xff, 0xff, 0xff, g & 0xff, (g >> 8) & 0xff, c];
}

/** Page 55 (0x37) - User configuration. */
export function userConfigPage(riderKg, bikeKg, wheelDiameterM = 0.7) {
  const u = clamp(Math.round(riderKg * 100), 0, 0xfffe);
  const b = clamp(Math.round(bikeKg / 0.05), 0, 0xfff);
  const wheel = clamp(Math.round(wheelDiameterM * 100), 0, 254);
  return [
    0x37,
    u & 0xff, (u >> 8) & 0xff,
    0xff,
    0x0f | ((b & 0x0f) << 4), // wheel offset invalid (0xF) + bike weight LSN
    (b >> 4) & 0xff,          // bike weight MSB
    wheel,
    0x00,                      // gear ratio: invalid
  ];
}

/** Parse an incoming ANT message carrying an FE-C page. */
export function parseFecMessage(dv) {
  if (dv.byteLength < 12 || dv.getUint8(0) !== SYNC) return null;
  const page = dv.getUint8(4);
  const b = (n) => dv.getUint8(4 + n); // payload byte n
  if (page === 0x10) {
    // General FE data
    const speedRaw = b(4) | (b(5) << 8);
    const out = { speed: (speedRaw * 0.001) * 3.6 };
    const hr = b(6);
    if (hr !== 0xff && hr > 0) out.hr = hr;
    return out;
  }
  if (page === 0x19) {
    // Specific trainer / stationary bike data
    const out = {};
    const cad = b(2);
    if (cad !== 0xff) out.cadence = cad;
    const pwr = b(5) | ((b(6) & 0x0f) << 8);
    if (pwr !== 0xfff) out.power = pwr;
    return out;
  }
  return null;
}

export class TacxFecTrainer {
  constructor(device, server, { onData, onLog }) {
    this.device = device;
    this.server = server;
    this.onData = onData;
    this.log = onLog || (() => {});
    this.protocol = 'Tacx FE-C';
    this.controllable = false;
    this.queue = Promise.resolve();
  }

  static async create(device, server, opts) {
    const t = new TacxFecTrainer(device, server, opts);
    await t.init();
    return t;
  }

  async init() {
    const service = await this.server.getPrimaryService(TACX_FEC_SERVICE);
    this.rx = await service.getCharacteristic(FEC_NOTIFY);
    this.tx = await service.getCharacteristic(FEC_WRITE);
    this.rx.addEventListener('characteristicvaluechanged', (e) => {
      const data = parseFecMessage(e.target.value);
      if (data) this.onData(data);
    });
    await this.rx.startNotifications();
    this.controllable = true;
    this.log('Tacx FE-C: conectado, modo simulación disponible');
  }

  send(page) {
    const run = async () => {
      const msg = antMessage(page);
      if (this.tx.writeValueWithoutResponse) await this.tx.writeValueWithoutResponse(msg);
      else await this.tx.writeValue(msg);
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p;
  }

  async setSimulation({ grade, crr = 0.004 }) {
    await this.send(trackResistancePage(grade, crr));
  }

  async setUserConfig({ riderKg, bikeKg }) {
    await this.send(userConfigPage(riderKg, bikeKg));
  }

  disconnect() {
    if (this.device.gatt.connected) this.device.gatt.disconnect();
  }
}
