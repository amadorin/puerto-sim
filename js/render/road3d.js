// Pseudo-3D road renderer (classic "segment projection" technique) driven by the route's
// real elevation profile. Curves and scenery are procedural but deterministic per route.

const SEG = 5;          // metres per road segment
const DRAW = 320;       // segments drawn (~1.6 km)
const ROAD_W = 3.2;     // half road width (m)
const CAM_H = 2.3;      // camera height above road (m)
const CAM_BACK = 7;     // camera distance behind rider (m)
const CAM_DEPTH = 0.9;  // ~ 1/tan(fov/2)
const HORIZON = 0.42;   // horizon position (fraction of height)

const SKY_TOP = [74, 144, 226];
const SKY_HORIZON = [205, 228, 245];

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
function hashStr(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return (Math.abs(h) % 1000) / 100;
}
const mix = (a, b, t) => `rgb(${(a[0] + (b[0] - a[0]) * t) | 0},${(a[1] + (b[1] - a[1]) * t) | 0},${(a[2] + (b[2] - a[2]) * t) | 0})`;
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Landscape colours by altitude: meadows -> alpine pasture -> bare rock. */
function grassColor(elev, dark) {
  const low = dark ? [62, 128, 52] : [74, 142, 60];
  const alpine = dark ? [118, 140, 78] : [132, 152, 88];
  const rock = dark ? [150, 146, 136] : [166, 162, 152];
  if (elev < 1300) return low;
  if (elev < 1900) return lerp(low, alpine, (elev - 1300) / 600);
  if (elev < 2300) return lerp(alpine, rock, (elev - 1900) / 400);
  return rock;
}

export class RoadRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.route = null;
    this.seed = 1;
    this.bgOffset = 0;
    this.lastDistance = 0;
    this.crank = 0;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = this.canvas.getBoundingClientRect();
    this.w = Math.max(2, Math.round(r.width * dpr));
    this.h = Math.max(2, Math.round(r.height * dpr));
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.buildBackground();
  }

  setRoute(route) {
    this.route = route;
    this.seed = hashStr(route.id || route.name);
    this.bgOffset = 0;
    this.lastDistance = 0;
    this.realCurves = route.hasGeo ? this.buildRealCurves(route) : null;
    this.buildBackground();
  }

  /** Per-segment curvature from the real road geometry (change of heading every SEG metres). */
  buildRealCurves(route) {
    const n = Math.ceil(route.length / SEG) + 1;
    const heading = new Float32Array(n + 1);
    for (let i = 0; i <= n; i++) heading[i] = route.bearingAt(Math.max(0, i * SEG - 20), 40);
    const curves = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let diff = heading[i + 1] - heading[i];
      if (diff > 180) diff -= 360;
      if (diff < -180) diff += 360;
      curves[i] = Math.max(-0.5, Math.min(0.5, SEG * Math.tan((diff * Math.PI) / 180)));
    }
    return curves;
  }

  /** Road curvature at distance d. Real when the route has coordinates, procedural otherwise. */
  curveAt(d) {
    if (this.realCurves) {
      const i = Math.floor(d / SEG);
      return i >= 0 && i < this.realCurves.length ? this.realCurves[i] : 0;
    }
    const s = this.seed;
    const steep = this.route ? Math.min(1.6, Math.max(0, this.route.gradeAt(d, 60)) / 7) : 0;
    const base = 0.010 * Math.sin(d / 310 + s) + 0.006 * Math.sin(d / 127 + s * 2.3);
    const hairpin = 0.022 * Math.max(0, Math.sin(d / 420 + s * 0.7)) ** 6 * Math.sign(Math.sin(d / 900 + s));
    return base * (0.6 + steep) + hairpin * steep;
  }

  /** Periodic mountain ridges drawn once to an offscreen canvas (2× width, tiled). */
  buildBackground() {
    const W = this.w * 2;
    const H = Math.round(this.h * HORIZON);
    if (W < 4 || H < 4) return;
    const bg = document.createElement('canvas');
    bg.width = W; bg.height = H;
    const g = bg.getContext('2d');
    const s = this.seed;
    const ridge = (x, amps, phase) => amps.reduce((acc, [k, a], idx) => acc + a * Math.sin((2 * Math.PI * k * x) / W + phase * (idx + 1)), 0);

    // Far range (bluish, snow-capped)
    const far = [];
    for (let x = 0; x <= W; x += 4) far.push([x, H * 0.38 - ridge(x, [[2, 0.18], [3, 0.12], [7, 0.07], [13, 0.035], [29, 0.015]], s) * H]);
    g.beginPath(); g.moveTo(0, H);
    far.forEach(([x, y]) => g.lineTo(x, y));
    g.lineTo(W, H); g.closePath();
    const farGrad = g.createLinearGradient(0, H * 0.1, 0, H);
    farGrad.addColorStop(0, '#8ea6c4'); farGrad.addColorStop(1, '#b9cadc');
    g.fillStyle = farGrad; g.fill();
    // Snow caps
    g.save(); g.clip();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath(); g.moveTo(0, 0);
    far.forEach(([x, y]) => g.lineTo(x, Math.min(H * 0.28, y + H * 0.06 + 6 * Math.sin(x / 9))));
    g.lineTo(W, 0); g.closePath(); g.fill();
    g.restore();

    // Near hills (greener)
    g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 4) g.lineTo(x, H * 0.72 - ridge(x, [[3, 0.1], [5, 0.07], [11, 0.04], [23, 0.015]], s + 1.7) * H);
    g.lineTo(W, H); g.closePath();
    const nearGrad = g.createLinearGradient(0, H * 0.4, 0, H);
    nearGrad.addColorStop(0, '#6f8f6a'); nearGrad.addColorStop(1, '#9db394');
    g.fillStyle = nearGrad; g.fill();
    this.bg = bg;
  }

  project(x, y, z) {
    const s = CAM_DEPTH / z;
    const half = this.w / 2;
    return { x: half + s * x * half, y: this.h * HORIZON - s * y * half, s, w: s * ROAD_W * half };
  }

  render({ distance, cadence = 0, power = 0, grade = 0, dt = 0.016 }) {
    const { ctx, w, h, route } = this;
    if (!route) return;
    const horizonY = h * HORIZON;
    const half = w / 2;

    // --- sky + parallax mountains
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, mix(SKY_TOP, SKY_TOP, 0));
    sky.addColorStop(1, mix(SKY_HORIZON, SKY_HORIZON, 0));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizonY + 2);
    const ds = distance - this.lastDistance;
    this.lastDistance = distance;
    if (Math.abs(ds) < 50) this.bgOffset += (this.curveAt(distance) / SEG) * ds * w * 0.6;
    if (this.bg) {
      const W = this.bg.width;
      const off = ((this.bgOffset % W) + W) % W;
      ctx.drawImage(this.bg, -off, horizonY - this.bg.height + 1);
      ctx.drawImage(this.bg, W - off, horizonY - this.bg.height + 1);
    }

    // --- road geometry
    const camZ = distance - CAM_BACK;
    const baseIdx = Math.floor(camZ / SEG);
    const pct = (camZ - baseIdx * SEG) / SEG;
    const xs = new Float32Array(DRAW + 2);
    let x = 0, dx = -this.curveAt(baseIdx * SEG) * pct;
    for (let n = 0; n < DRAW + 2; n++) {
      xs[n] = x;
      x += dx;
      // limit apparent heading to ~60° so hairpins don't wrap behind the camera
      dx = Math.max(-SEG * 1.7, Math.min(SEG * 1.7, dx + this.curveAt((baseIdx + n) * SEG)));
    }
    const riderN = (distance - baseIdx * SEG) / SEG;
    const rn = Math.floor(riderN);
    const camX = xs[rn] + (xs[rn + 1] - xs[rn]) * (riderN - rn);
    const camY = route.elevationAt(distance) + CAM_H;

    let maxy = h;
    const sprites = [];
    // Ground fill below horizon (in case road ends above)
    ctx.fillStyle = mix(grassColor(route.elevationAt(distance), false), SKY_HORIZON, 0.55);
    ctx.fillRect(0, horizonY, w, h - horizonY);

    for (let n = 0; n < DRAW; n++) {
      const i = baseIdx + n;
      const z1 = i * SEG, z2 = z1 + SEG;
      const dz1 = z1 - camZ, dz2 = z2 - camZ;
      if (dz2 <= 0.5) continue;
      const e1 = route.elevationAt(z1), e2 = route.elevationAt(z2);
      const p1 = this.project(xs[n] - camX, e1 - camY, Math.max(0.5, dz1));
      const p2 = this.project(xs[n + 1] - camX, e2 - camY, dz2);
      const fog = Math.min(1, (n / DRAW) ** 1.6);
      const clip = maxy;

      // Scenery for this segment
      const r = hash(i + this.seed * 13);
      const treeLine = e1 < 2000;
      if (r < (treeLine ? 0.22 : 0.08)) {
        const side = hash(i * 1.7 + 3.1) < 0.5 ? -1 : 1;
        const off = side * ROAD_W * (1.7 + hash(i * 2.3 + 1.3) * 3.5);
        sprites.push({ kind: treeLine ? 'tree' : 'rock', x: xs[n] + off - camX, y: e1 - camY, z: Math.max(0.5, dz1), clip, fog, v: hash(i + 0.33) });
      }
      if (z1 % 1000 === 0 && z1 > 0 && z1 < route.length) {
        const kmLeft = Math.round((route.length - z1) / 1000);
        const nextGrade = route.gradeAt(z1 + 500, 500);
        sprites.push({ kind: 'km', x: xs[n] + ROAD_W * 1.5 - camX, y: e1 - camY, z: Math.max(0.5, dz1), clip, fog, kmLeft, nextGrade });
      }
      if (z1 <= route.length && z2 > route.length) {
        sprites.push({ kind: 'finish', x: xs[n] - camX, y: e1 - camY, z: Math.max(0.5, dz1), clip, fog });
      }

      if (p2.y >= p1.y || p2.y >= maxy) continue;

      const dark = Math.floor(i / 3) % 2 === 0;
      // grass
      ctx.fillStyle = mix(grassColor(e1, dark), SKY_HORIZON, fog);
      ctx.fillRect(0, p2.y, w, p1.y - p2.y + 1);
      // rumble strip
      this.quad(p1.x, p1.y, p1.w * 1.12, p2.x, p2.y, p2.w * 1.12, mix(dark ? [200, 40, 40] : [235, 235, 235], SKY_HORIZON, fog));
      // asphalt
      this.quad(p1.x, p1.y, p1.w, p2.x, p2.y, p2.w, mix(dark ? [88, 88, 92] : [96, 96, 100], SKY_HORIZON, fog));
      // edge lines
      const lc = mix([240, 240, 240], SKY_HORIZON, fog);
      this.quad(p1.x - p1.w * 0.93, p1.y, p1.w * 0.025, p2.x - p2.w * 0.93, p2.y, p2.w * 0.025, lc);
      this.quad(p1.x + p1.w * 0.93, p1.y, p1.w * 0.025, p2.x + p2.w * 0.93, p2.y, p2.w * 0.025, lc);
      // centre dashes
      if (dark) this.quad(p1.x, p1.y, p1.w * 0.02, p2.x, p2.y, p2.w * 0.02, mix([245, 225, 120], SKY_HORIZON, fog));
      maxy = p2.y;
    }

    // --- sprites, far to near
    for (let k = sprites.length - 1; k >= 0; k--) this.drawSprite(sprites[k]);

    // --- rider
    const riderP = this.project(0, -CAM_H, CAM_BACK);
    const pxPerM = riderP.s * half;
    this.crank += (cadence / 60) * 2 * Math.PI * dt;
    const standing = grade > 8 && power > 0 && cadence > 0 && cadence < 75;
    this.drawRider(riderP.x, riderP.y, pxPerM, this.crank, standing);
  }

  quad(x1, y1, w1, x2, y2, w2, color) {
    const c = this.ctx;
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x1 - w1, y1); c.lineTo(x2 - w2, y2); c.lineTo(x2 + w2, y2); c.lineTo(x1 + w1, y1);
    c.closePath(); c.fill();
  }

  drawSprite(sp) {
    const c = this.ctx;
    const p = this.project(sp.x, sp.y, sp.z);
    const m = p.s * (this.w / 2); // px per metre
    if (m < 0.15 || p.y < 0) return;
    c.save();
    c.beginPath(); c.rect(0, 0, this.w, sp.clip); c.clip();
    const fogC = (rgb) => mix(rgb, SKY_HORIZON, sp.fog);
    if (sp.kind === 'tree') {
      const hgt = (7 + sp.v * 6) * m, wid = hgt * 0.38;
      c.fillStyle = fogC([90, 60, 40]);
      c.fillRect(p.x - wid * 0.06, p.y - hgt * 0.18, wid * 0.12, hgt * 0.18);
      const green = sp.v > 0.5 ? [30, 90, 45] : [40, 105, 50];
      for (let t = 0; t < 3; t++) {
        const base = p.y - hgt * (0.12 + t * 0.26), top = base - hgt * 0.42, ww = wid * (1 - t * 0.22);
        c.fillStyle = fogC(green.map((v) => v + t * 8));
        c.beginPath(); c.moveTo(p.x - ww / 2, base); c.lineTo(p.x, top); c.lineTo(p.x + ww / 2, base); c.closePath(); c.fill();
      }
    } else if (sp.kind === 'rock') {
      const s = (1 + sp.v * 2.5) * m;
      c.fillStyle = fogC([128, 124, 118]);
      c.beginPath();
      c.moveTo(p.x - s, p.y); c.lineTo(p.x - s * 0.7, p.y - s * 0.7); c.lineTo(p.x, p.y - s * 0.9);
      c.lineTo(p.x + s * 0.8, p.y - s * 0.5); c.lineTo(p.x + s, p.y); c.closePath(); c.fill();
    } else if (sp.kind === 'km') {
      // Classic mountain km marker: white post, yellow top with km to summit + next km grade
      const postW = 0.5 * m, postH = 1.1 * m;
      c.fillStyle = fogC([245, 245, 245]);
      c.fillRect(p.x - postW / 2, p.y - postH, postW, postH);
      c.fillStyle = fogC([240, 200, 30]);
      c.fillRect(p.x - postW / 2, p.y - postH, postW, postH * 0.35);
      if (m > 6) {
        c.fillStyle = '#222';
        c.textAlign = 'center';
        c.font = `bold ${Math.round(postW * 0.32)}px system-ui, sans-serif`;
        c.fillText(`${sp.kmLeft} km`, p.x, p.y - postH * 0.73);
        c.font = `bold ${Math.round(postW * 0.3)}px system-ui, sans-serif`;
        c.fillStyle = sp.nextGrade >= 9 ? '#c0392b' : '#222';
        c.fillText(`${sp.nextGrade.toFixed(1)}%`, p.x, p.y - postH * 0.35);
      }
    } else if (sp.kind === 'finish') {
      const span = ROAD_W * 1.35 * m, hgt = 5.5 * m;
      c.fillStyle = fogC([40, 40, 40]);
      c.fillRect(p.x - span, p.y - hgt, 0.25 * m, hgt);
      c.fillRect(p.x + span - 0.25 * m, p.y - hgt, 0.25 * m, hgt);
      c.fillStyle = fogC([200, 30, 40]);
      c.fillRect(p.x - span, p.y - hgt, span * 2, 1.2 * m);
      if (m > 3) {
        c.fillStyle = '#fff';
        c.textAlign = 'center';
        c.font = `bold ${Math.round(0.8 * m)}px system-ui, sans-serif`;
        c.fillText('CIMA', p.x, p.y - hgt + 0.9 * m);
      }
    }
    c.restore();
  }

  /** Cyclist seen from behind wearing the polka-dot (KOM) jersey. */
  drawRider(cx, groundY, m, crank, standing) {
    const c = this.ctx;
    const sway = standing ? Math.sin(crank) * 0.09 : Math.sin(crank) * 0.015;
    c.save();
    c.translate(cx, groundY);
    // shadow
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.beginPath(); c.ellipse(0, 0, 0.35 * m, 0.07 * m, 0, 0, Math.PI * 2); c.fill();
    c.rotate(sway);

    const Y = (meters) => -meters * m;
    // rear wheel + tyre
    c.fillStyle = '#151515';
    c.beginPath(); c.roundRect(-0.03 * m, Y(0.7), 0.06 * m, 0.7 * m, 0.03 * m); c.fill();
    // frame / seat tube
    c.fillStyle = '#d32f2f';
    c.fillRect(-0.025 * m, Y(0.95), 0.05 * m, 0.55 * m);

    const hipY = standing ? 1.05 : 0.95;
    const bb = 0.3, crankR = 0.17;
    const leg = (side, angle) => {
      const footY = bb + crankR * Math.sin(angle);
      const footX = side * 0.11;
      const hipX = side * 0.1;
      const kneeY = (hipY + footY) / 2 + 0.12 + (footY - bb) * 0.4;
      const kneeX = side * 0.16;
      c.strokeStyle = '#e0ac80'; // calf
      c.lineCap = 'round';
      c.lineWidth = 0.09 * m;
      c.beginPath(); c.moveTo(kneeX * m, Y(kneeY)); c.lineTo(footX * m, Y(footY)); c.stroke();
      c.strokeStyle = '#111'; // shorts / thigh
      c.lineWidth = 0.13 * m;
      c.beginPath(); c.moveTo(hipX * m, Y(hipY)); c.lineTo(kneeX * m, Y(kneeY)); c.stroke();
      c.fillStyle = '#fafafa'; // shoe
      c.beginPath(); c.ellipse(footX * m, Y(footY - 0.02), 0.05 * m, 0.04 * m, 0, 0, Math.PI * 2); c.fill();
    };
    leg(-1, crank);
    leg(1, crank + Math.PI);

    // shorts
    c.fillStyle = '#111';
    c.beginPath(); c.ellipse(0, Y(hipY), 0.17 * m, 0.09 * m, 0, 0, Math.PI * 2); c.fill();

    // torso (back), leaning forward -> foreshortened
    const shY = standing ? 1.45 : 1.33;
    c.beginPath();
    c.moveTo(-0.16 * m, Y(hipY));
    c.lineTo(-0.22 * m, Y(shY));
    c.quadraticCurveTo(0, Y(shY + 0.06), 0.22 * m, Y(shY));
    c.lineTo(0.16 * m, Y(hipY));
    c.closePath();
    c.fillStyle = '#ffffff'; c.fill();
    c.save(); c.clip();
    c.fillStyle = '#d0021b';
    for (let yy = hipY; yy < shY + 0.1; yy += 0.09) {
      for (let xx = -0.25; xx < 0.26; xx += 0.09) {
        const ox = (Math.round(yy / 0.09) % 2) * 0.045;
        c.beginPath(); c.arc((xx + ox) * m, Y(yy), 0.022 * m, 0, Math.PI * 2); c.fill();
      }
    }
    c.restore();

    // arms
    c.strokeStyle = '#e0ac80'; c.lineWidth = 0.07 * m; c.lineCap = 'round';
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(s * 0.2 * m, Y(shY - 0.03)); c.lineTo(s * 0.24 * m, Y(1.05)); c.stroke();
    }
    // head + helmet
    c.fillStyle = '#e0ac80';
    c.beginPath(); c.ellipse(0, Y(shY + 0.1), 0.075 * m, 0.08 * m, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1e88e5';
    c.beginPath(); c.ellipse(0, Y(shY + 0.15), 0.1 * m, 0.08 * m, 0, Math.PI, 0); c.fill();
    c.restore();
  }
}
