// Cycling Power Service (read-only fallback: power + cadence, no resistance control).

export const CPS_SERVICE = 0x1818;
const CP_MEASUREMENT = 0x2a63;

export class CyclingPowerSensor {
  constructor(device, server, { onData, onLog }) {
    this.device = device;
    this.server = server;
    this.onData = onData;
    this.log = onLog || (() => {});
    this.protocol = 'Cycling Power (solo lectura)';
    this.controllable = false;
    this.lastCrank = null;
  }

  static async create(device, server, opts) {
    const s = new CyclingPowerSensor(device, server, opts);
    await s.init();
    return s;
  }

  async init() {
    const service = await this.server.getPrimaryService(CPS_SERVICE);
    const ch = await service.getCharacteristic(CP_MEASUREMENT);
    ch.addEventListener('characteristicvaluechanged', (e) => this.onData(this.parse(e.target.value)));
    await ch.startNotifications();
    this.log('Sensor de potencia conectado (sin control de resistencia)');
  }

  parse(dv) {
    const flags = dv.getUint16(0, true);
    const out = { power: dv.getInt16(2, true) };
    let i = 4;
    if (flags & 0x0001) i += 1; // pedal power balance
    if (flags & 0x0004) i += 2; // accumulated torque
    if (flags & 0x0010) i += 6; // wheel revolution data
    if (flags & 0x0020) {
      const revs = dv.getUint16(i, true);
      const time = dv.getUint16(i + 2, true); // 1/1024 s
      if (this.lastCrank) {
        const dRevs = (revs - this.lastCrank.revs + 65536) % 65536;
        const dTime = ((time - this.lastCrank.time + 65536) % 65536) / 1024;
        if (dTime > 0) { out.cadence = (dRevs / dTime) * 60; this.lastCadenceAt = performance.now(); }
        else if (performance.now() - (this.lastCadenceAt || 0) > 3000) out.cadence = 0;
      }
      this.lastCrank = { revs, time };
    }
    return out;
  }

  async setSimulation() {}
  async setUserConfig() {}

  disconnect() {
    if (this.device.gatt.connected) this.device.gatt.disconnect();
  }
}
