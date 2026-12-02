// Elevation profile with grade colouring and the rider's position.

export function gradeColor(g) {
  if (g < 0) return '#4fc3f7';
  if (g < 3) return '#66bb6a';
  if (g < 6) return '#d4e157';
  if (g < 9) return '#ffa726';
  if (g < 12) return '#ef5350';
  return '#8e24aa';
}

export class ProfileRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.route = null;
    this.resize();
    window.addEventListener('resize', () => { this.resize(); });
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = this.canvas.getBoundingClientRect();
    this.dpr = dpr;
    this.w = Math.max(2, Math.round(r.width * dpr));
    this.h = Math.max(2, Math.round(r.height * dpr));
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.cache = null;
  }

  setRoute(route) { this.route = route; this.cache = null; }

  geometry() {
    const { w, h, route } = this;
    const pad = { l: 8 * this.dpr, r: 8 * this.dpr, t: 18 * this.dpr, b: 16 * this.dpr };
    const range = Math.max(50, route.maxElevation - route.minElevation);
    const lo = route.minElevation - range * 0.08;
    const hi = route.maxElevation + range * 0.05;
    return {
      X: (d) => pad.l + (d / route.length) * (w - pad.l - pad.r),
      Y: (e) => pad.t + (1 - (e - lo) / (hi - lo)) * (h - pad.t - pad.b),
      pad,
    };
  }

  buildCache() {
    const c = document.createElement('canvas');
    c.width = this.w; c.height = this.h;
    const g = c.getContext('2d');
    const { route, h, dpr } = this;
    const { X, Y, pad } = this.geometry();
    const step = Math.max(100, route.length / 200);
    for (let d = 0; d < route.length; d += step) {
      const d2 = Math.min(route.length, d + step);
      const grade = ((route.elevationAt(d2) - route.elevationAt(d)) / (d2 - d)) * 100;
      g.fillStyle = gradeColor(grade);
      g.beginPath();
      g.moveTo(X(d), h - pad.b);
      g.lineTo(X(d), Y(route.elevationAt(d)));
      g.lineTo(X(d2), Y(route.elevationAt(d2)));
      g.lineTo(X(d2), h - pad.b);
      g.closePath();
      g.fill();
    }
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 1.5 * dpr;
    g.beginPath();
    for (let d = 0; d <= route.length; d += step / 2) {
      const x = X(d), y = Y(route.elevationAt(d));
      d === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.stroke();
    // km ticks
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.font = `${10 * dpr}px system-ui, sans-serif`;
    g.textAlign = 'center';
    const every = route.length > 30000 ? 5000 : route.length > 12000 ? 2000 : 1000;
    for (let d = every; d < route.length; d += every) {
      g.fillRect(X(d), h - pad.b, 1, 4 * dpr);
      g.fillText(`${d / 1000}`, X(d), h - 3 * dpr);
    }
    this.cache = c;
  }

  render(distance) {
    const { ctx, w, h, route, dpr } = this;
    if (!route) return;
    if (!this.cache) this.buildCache();
    ctx.clearRect(0, 0, w, h);
    const { X, Y, pad } = this.geometry();
    const x = X(Math.min(distance, route.length));
    // done part dimmed
    ctx.drawImage(this.cache, 0, 0);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(pad.l, 0, x - pad.l, h - pad.b);
    // rider marker
    const y = Y(route.elevationAt(distance));
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1 * dpr;
    ctx.setLineDash([3 * dpr, 3 * dpr]);
    ctx.beginPath(); ctx.moveTo(x, pad.t - 6 * dpr); ctx.lineTo(x, h - pad.b); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ff1744';
    ctx.beginPath(); ctx.arc(x, y, 5 * dpr, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * dpr; ctx.stroke();
    // labels
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${11 * dpr}px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(`${Math.round(route.minElevation)} m`, pad.l, 12 * dpr);
    ctx.textAlign = 'right';
    ctx.fillText(`Cima ${Math.round(route.maxElevation)} m`, w - pad.r, 12 * dpr);
  }
}
