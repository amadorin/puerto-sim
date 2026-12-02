// Minimal FIT (Flexible and Interoperable Data Transfer) activity encoder.
// Writes an indoor cycling activity: file_id, event start/stop, one record per second, lap, session, activity.

const FIT_EPOCH = 631065600; // seconds between 1970-01-01 and 1989-12-31 (UTC)
const T = { enum: [0, 1], uint8: [2, 1], uint16: [0x84, 2], uint32: [0x86, 4], uint32z: [0x8c, 4] };
const INVALID = { enum: 0xff, uint8: 0xff, uint16: 0xffff, uint32: 0xffffffff, uint32z: 0 };

function crc16(bytes, crc = 0) {
  const tbl = [0x0000, 0xcc01, 0xd801, 0x1400, 0xf001, 0x3c00, 0x2800, 0xe401,
    0xa001, 0x6c00, 0x7800, 0xb401, 0x5000, 0x9c01, 0x8801, 0x4400];
  for (const b of bytes) {
    let t = tbl[crc & 0xf];
    crc = (crc >> 4) & 0x0fff;
    crc = crc ^ t ^ tbl[b & 0xf];
    t = tbl[crc & 0xf];
    crc = (crc >> 4) & 0x0fff;
    crc = crc ^ t ^ tbl[(b >> 4) & 0xf];
  }
  return crc;
}

class Writer {
  constructor() { this.bytes = []; this.local = 0; }
  u(v, n) { for (let i = 0; i < n; i++) this.bytes.push((v >>> (8 * i)) & 0xff); } // little endian
  // def: [[fieldNum, type], ...]
  define(globalNum, def) {
    const local = this.local++;
    this.bytes.push(0x40 | local, 0, 0); // definition header, reserved, little endian
    this.u(globalNum, 2);
    this.bytes.push(def.length);
    for (const [num, type] of def) this.bytes.push(num, T[type][1], T[type][0]);
    return { local, def };
  }
  write(d, values) {
    this.bytes.push(d.local);
    d.def.forEach(([, type], i) => {
      let v = values[i];
      if (v === undefined || v === null || Number.isNaN(v)) v = INVALID[type];
      this.u(Math.round(v), T[type][1]);
    });
  }
}

const ts = (date) => Math.floor(date.getTime() / 1000) - FIT_EPOCH;

// samples: [{t (s), d (m), e (m), power, cadence, hr, speed (m/s)}], summary from Recorder.summary
export function buildFit(samples, startDate, sum) {
  const w = new Writer();
  const t0 = ts(startDate);
  const last = samples[samples.length - 1];
  const dur = Math.max(1, last ? last.t : 1);
  const end = t0 + dur;

  const dFileId = w.define(0, [[0, 'enum'], [1, 'uint16'], [2, 'uint16'], [3, 'uint32z'], [4, 'uint32']]);
  w.write(dFileId, [4, 255, 1, 20261202, t0]);

  const dEvent = w.define(21, [[253, 'uint32'], [0, 'enum'], [1, 'enum']]);
  w.write(dEvent, [t0, 0, 0]); // timer start

  const dRec = w.define(20, [[253, 'uint32'], [3, 'uint8'], [4, 'uint8'], [5, 'uint32'], [6, 'uint16'], [7, 'uint16'], [2, 'uint16']]);
  let ascent = 0;
  let prevE = null;
  for (const x of samples) {
    if (prevE !== null && x.e > prevE) ascent += x.e - prevE;
    prevE = x.e;
    w.write(dRec, [
      t0 + Math.round(x.t),
      x.hr ? Math.min(254, x.hr) : null,
      Math.min(254, x.cadence || 0),
      Math.max(0, x.d) * 100,
      Math.max(0, x.speed || 0) * 1000,
      Math.min(65534, Math.max(0, x.power || 0)),
      (x.e + 500) * 5,
    ]);
  }

  w.write(dEvent, [end, 0, 4]); // timer stop_all

  const hr = sum && sum.avgHr ? Math.round(sum.avgHr) : null;
  const maxHr = sum && sum.maxHr ? Math.round(sum.maxHr) : null;
  const common = [
    t0, dur * 1000, dur * 1000, (last ? last.d : 0) * 100,
    sum ? sum.avgPower : 0, sum ? sum.maxPower : 0, hr, maxHr, sum ? sum.avgCadence : 0,
  ];

  const dLap = w.define(19, [[253, 'uint32'], [2, 'uint32'], [7, 'uint32'], [8, 'uint32'], [9, 'uint32'],
    [19, 'uint16'], [20, 'uint16'], [15, 'uint8'], [16, 'uint8'], [17, 'uint8'], [0, 'enum'], [1, 'enum'], [25, 'enum'], [26, 'enum'], [21, 'uint16']]);
  w.write(dLap, [end, ...common, 9, 1, 2, 6, ascent]);

  const dSes = w.define(18, [[253, 'uint32'], [2, 'uint32'], [7, 'uint32'], [8, 'uint32'], [9, 'uint32'],
    [20, 'uint16'], [21, 'uint16'], [16, 'uint8'], [17, 'uint8'], [18, 'uint8'], [0, 'enum'], [1, 'enum'], [5, 'enum'], [6, 'enum'],
    [25, 'uint16'], [26, 'uint16'], [34, 'uint16'], [14, 'uint16'], [22, 'uint16']]);
  w.write(dSes, [end, ...common, 8, 1, 2, 6, 0, 1, sum ? sum.normalizedPower || sum.avgPower : 0, sum ? sum.avgSpeed * 1000 : 0, ascent]);

  const dAct = w.define(34, [[253, 'uint32'], [0, 'uint32'], [1, 'uint16'], [2, 'enum'], [3, 'enum'], [4, 'enum']]);
  w.write(dAct, [end, dur * 1000, 1, 0, 26, 1]);

  const data = w.bytes;
  const header = [14, 0x20, 0, 0, 0, 0, 0, 0, 0x2e, 0x46, 0x49, 0x54]; // size 14, protocol 2.0, profile 2000 (0x07D0 below)
  header[2] = 0xd0; header[3] = 0x07;
  header[4] = data.length & 0xff; header[5] = (data.length >> 8) & 0xff;
  header[6] = (data.length >> 16) & 0xff; header[7] = (data.length >>> 24) & 0xff;
  const hcrc = crc16(header);
  const out = [...header, hcrc & 0xff, hcrc >> 8, ...data];
  const c = crc16(out.slice(14), 0);
  out.push(c & 0xff, c >> 8);
  return new Uint8Array(out);
}
