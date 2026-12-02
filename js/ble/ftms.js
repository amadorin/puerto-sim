// Fitness Machine Service (FTMS) - Bluetooth SIG standard.
// Supported by Tacx Flux S (recent firmware), Wahoo, Elite, etc.

export const FTMS_SERVICE = 0x1826;
const INDOOR_BIKE_DATA = 0x2ad2;
const CONTROL_POINT = 0x2ad9;

const OP = {
  REQUEST_CONTROL: 0x00,
  RESET: 0x01,
  START_RESUME: 0x07,
  SET_SIMULATION: 0x11,
  RESPONSE: 0x80,
};

const RESULT = {
  1: 'OK',
  2: 'Op code no soportado',
  3: 'Parámetro inválido',
  4: 'Operación fallida',
  5: 'Control no permitido',
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Parse the Indoor Bike Data characteristic (0x2AD2). */
export function parseIndoorBikeData(dv) {
  const flags = dv.getUint16(0, true);
  let i = 2;
  const out = {};
  // Bit 0 "More Data" is inverted: 0 => instantaneous speed present
  if ((flags & 0x0001) === 0) { out.speed = dv.getUint16(i, true) / 100; i += 2; }
  if (flags & 0x0002) { i += 2; } // average speed
  if (flags & 0x0004) { out.cadence = dv.getUint16(i, true) / 2; i += 2; }
  if (flags & 0x0008) { i += 2; } // average cadence
  if (flags & 0x0010) { i += 3; } // total distance (uint24)
  if (flags & 0x0020) { i += 2; } // resistance level
  if (flags & 0x0040) { out.power = dv.getInt16(i, true); i += 2; }
  if (flags & 0x0080) { i += 2; } // average power
  if (flags & 0x0100) { i += 5; } // expended energy
  if (flags & 0x0200) { const hr = dv.getUint8(i); if (hr > 0) out.hr = hr; i += 1; }
  return out;
}

export class FtmsTrainer {
  constructor(device, server, { onData, onLog }) {
    this.device = device;
    this.server = server;
    this.onData = onData;
    this.log = onLog || (() => {});
    this.protocol = 'FTMS';
    this.controllable = false;
    this.queue = Promise.resolve();
    this.pending = null;
  }

  static async create(device, server, opts) {
    const t = new FtmsTrainer(device, server, opts);
    await t.init();
    return t;
  }

  async init() {
    const service = await this.server.getPrimaryService(FTMS_SERVICE);

    this.bikeData = await service.getCharacteristic(INDOOR_BIKE_DATA);
    this.bikeData.addEventListener('characteristicvaluechanged', (e) => {
      this.onData(parseIndoorBikeData(e.target.value));
    });
    await this.bikeData.startNotifications();

    try {
      this.cp = await service.getCharacteristic(CONTROL_POINT);
      this.cp.addEventListener('characteristicvaluechanged', (e) => this.handleResponse(e.target.value));
      await this.cp.startNotifications(); // indications are required before writing
      const ok = await this.command([OP.REQUEST_CONTROL]);
      await this.command([OP.START_RESUME]);
      this.controllable = ok;
      this.log(ok ? 'FTMS: control del rodillo concedido' : 'FTMS: el rodillo no concedió el control');
    } catch (err) {
      this.log(`FTMS: sin punto de control (${err.message}). Solo lectura.`);
    }
  }

  handleResponse(dv) {
    if (dv.getUint8(0) !== OP.RESPONSE) return;
    const op = dv.getUint8(1);
    const result = dv.getUint8(2);
    if (result !== 1) this.log(`FTMS op 0x${op.toString(16)}: ${RESULT[result] || result}`);
    if (this.pending && this.pending.op === op) {
      this.pending.resolve(result === 1);
      this.pending = null;
    }
    if (result === 5 && op !== OP.REQUEST_CONTROL) {
      // Lost control (another app?) -> request it again
      this.command([OP.REQUEST_CONTROL]);
    }
  }

  /** Serialised write to the control point, waiting for the indication (max 2 s). */
  command(bytes) {
    const run = async () => {
      const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
      const response = new Promise((resolve) => {
        this.pending = { op: data[0], resolve };
        setTimeout(() => { if (this.pending && this.pending.op === data[0]) { this.pending = null; resolve(false); } }, 2000);
      });
      if (this.cp.writeValueWithResponse) await this.cp.writeValueWithResponse(data);
      else await this.cp.writeValue(data);
      return response;
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => false);
    return p;
  }

  /**
   * Simulation mode: the trainer computes resistance from grade + params.
   * grade in %, crr (e.g. 0.004), cw = wind resistance coefficient in kg/m (0.5·rho·CdA).
   */
  async setSimulation({ grade, crr = 0.004, cw = 0.2, windSpeed = 0 }) {
    if (!this.controllable) return;
    const dv = new DataView(new ArrayBuffer(7));
    dv.setUint8(0, OP.SET_SIMULATION);
    dv.setInt16(1, Math.round(windSpeed * 1000), true);
    dv.setInt16(3, Math.round(clamp(grade, -40, 40) * 100), true);
    dv.setUint8(5, clamp(Math.round(crr * 10000), 0, 255));
    dv.setUint8(6, clamp(Math.round(cw * 100), 0, 255));
    await this.command(new Uint8Array(dv.buffer));
  }

  async setUserConfig() { /* not part of FTMS */ }

  disconnect() {
    if (this.device.gatt.connected) this.device.gatt.disconnect();
  }
}
