// Records one sample per second and exports TCX and FIT files (uploadable to Strava, Garmin Connect, TrainingPeaks, etc).
import { buildFit } from './fit.js';

export class Recorder {
  constructor() { this.reset(); }

  reset() {
    this.samples = [];
    this.startedAt = null;
  }

  start() { if (!this.startedAt) this.startedAt = new Date(); }

  add(sample) { this.samples.push(sample); } // {t (s), d (m), e (m), power, cadence, hr, speed (m/s)}

  get summary() {
    const s = this.samples;
    if (!s.length) return null;
    const avg = (k) => s.reduce((a, x) => a + (x[k] || 0), 0) / s.length;
    const withHr = s.filter((x) => x.hr);
    // Normalized power (30 s rolling, 4th power)
    let np = 0;
    if (s.length >= 30) {
      const roll = [];
      let sum = 0;
      for (let i = 0; i < s.length; i++) {
        sum += s[i].power || 0;
        if (i >= 30) sum -= s[i - 30].power || 0;
        if (i >= 29) roll.push(sum / 30);
      }
      np = Math.pow(roll.reduce((a, x) => a + x ** 4, 0) / roll.length, 0.25);
    }
    return {
      duration: s[s.length - 1].t,
      distance: s[s.length - 1].d,
      avgPower: avg('power'),
      maxPower: Math.max(...s.map((x) => x.power || 0)),
      normalizedPower: np,
      avgCadence: avg('cadence'),
      avgHr: withHr.length ? withHr.reduce((a, x) => a + x.hr, 0) / withHr.length : null,
      maxHr: withHr.length ? Math.max(...withHr.map((x) => x.hr)) : null,
      avgSpeed: s[s.length - 1].d / Math.max(1, s[s.length - 1].t),
    };
  }

  toTcx(routeName) {
    const start = this.startedAt || new Date();
    const sum = this.summary;
    const iso = (t) => new Date(start.getTime() + t * 1000).toISOString();
    const pts = this.samples.map((x) => `
          <Trackpoint>
            <Time>${iso(x.t)}</Time>
            <AltitudeMeters>${x.e.toFixed(1)}</AltitudeMeters>
            <DistanceMeters>${x.d.toFixed(1)}</DistanceMeters>${x.hr ? `
            <HeartRateBpm><Value>${Math.round(x.hr)}</Value></HeartRateBpm>` : ''}
            <Cadence>${Math.round(x.cadence || 0)}</Cadence>
            <Extensions><ns3:TPX><ns3:Speed>${(x.speed || 0).toFixed(2)}</ns3:Speed><ns3:Watts>${Math.round(x.power || 0)}</ns3:Watts></ns3:TPX></Extensions>
          </Trackpoint>`).join('');
    return `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2" xmlns:ns3="http://www.garmin.com/xmlschemas/ActivityExtension/v2">
  <Activities>
    <Activity Sport="Biking">
      <Id>${start.toISOString()}</Id>
      <Lap StartTime="${start.toISOString()}">
        <TotalTimeSeconds>${sum ? sum.duration : 0}</TotalTimeSeconds>
        <DistanceMeters>${sum ? sum.distance.toFixed(1) : 0}</DistanceMeters>
        <Calories>${sum ? Math.round((sum.avgPower * sum.duration) / 1000) : 0}</Calories>
        <Intensity>Active</Intensity>
        <TriggerMethod>Manual</TriggerMethod>
        <Track>${pts}
        </Track>
        <Notes>MeetKom Virtual - ${routeName}</Notes>
      </Lap>
      <Creator xsi:type="Device_t" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><Name>MeetKom Virtual</Name></Creator>
    </Activity>
  </Activities>
</TrainingCenterDatabase>
`;
  }

  download(routeName) {
    const blob = new Blob([this.toTcx(routeName)], { type: 'application/vnd.garmin.tcx+xml' });
    const a = document.createElement('a');
    const date = (this.startedAt || new Date()).toISOString().slice(0, 16).replace(/[:T]/g, '-');
    a.href = URL.createObjectURL(blob);
    a.download = `meetkom-virtual-${routeName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${date}.tcx`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  toFit() {
    return buildFit(this.samples, this.startedAt || new Date(), this.summary);
  }

  downloadFit(routeName) {
    const blob = new Blob([this.toFit()], { type: 'application/vnd.ant.fit' });
    const a = document.createElement('a');
    const date = (this.startedAt || new Date()).toISOString().slice(0, 16).replace(/[:T]/g, '-');
    a.href = URL.createObjectURL(blob);
    a.download = `meetkom-virtual-${routeName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${date}.fit`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
}
