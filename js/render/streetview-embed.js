// Real Google Street View imagery WITHOUT an API key, using Google's embeddable viewer
// (the same one produced by "Share -> Embed a map" in Google Maps).
//
// Two stacked iframes act as a double buffer: the next viewpoint along the route is loaded in the
// hidden one and cross-faded in once painted, while a slow CSS zoom on the visible one gives the
// feeling of moving forward. Iframe loads take ~1.5-3 s, so viewpoints are spaced by time.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function embedUrl(lat, lon, heading, pitch = 0, zoom = 0.75) {
  return 'https://www.google.com/maps/embed?pb=!6m7!1m6!2m2'
    + `!1d${lat.toFixed(6)}!2d${lon.toFixed(6)}!3f${heading.toFixed(1)}!4f${pitch.toFixed(1)}!5f${zoom}`;
}

const LOAD_TIME = 2.5;     // s, expected time to load + paint a viewpoint
const PAINT_DELAY = 1600;  // ms after iframe "load" before cross-fading (tiles painting)
const MAX_WAIT = 7000;     // ms, give up waiting for "load"

export class StreetViewEmbedPlayer {
  constructor(container) {
    this.container = container;
    this.ready = false;
  }

  init() {
    this.container.innerHTML = '';
    this.layers = [0, 1].map((i) => {
      const wrap = document.createElement('div');
      wrap.className = 'sv-embed-layer';
      wrap.style.opacity = i === 0 ? '1' : '0';
      const frame = document.createElement('iframe');
      frame.setAttribute('referrerpolicy', 'no-referrer-when-downgrade');
      frame.setAttribute('allowfullscreen', '');
      frame.setAttribute('loading', 'eager');
      frame.title = 'Google Street View';
      wrap.appendChild(frame);
      this.container.appendChild(wrap);
      return { wrap, frame };
    });
    this.front = 0;
    this.ready = true;
  }

  setRoute(route) {
    this.route = route;
    this.shownD = null;
    this.nextD = 0;
    this.loading = false;
    this.zoomFrom = 0;
  }

  /** Called every frame. */
  update(distance, { speed = 0, grade = 0 } = {}) {
    if (!this.ready || !this.route || !this.route.hasGeo) return;
    // Space viewpoints so a new one can load while the current one is shown (min 12 m)
    const step = clamp(speed * (LOAD_TIME + 1), 12, 80);

    if (!this.loading && distance >= this.nextD) {
      // Aim at where the rider will be once the image is ready
      const target = Math.min(this.route.length, distance + speed * LOAD_TIME + 3);
      this.load(target, step, grade);
    }

    // Slow forward zoom on the visible layer (Ken Burns) between viewpoints
    if (this.shownD !== null) {
      const progress = clamp((distance - this.shownD) / step, -0.2, 1.2);
      const scale = 1.02 + Math.max(0, progress) * 0.1;
      this.layers[this.front].wrap.style.transform = `scale(${scale.toFixed(4)})`;
    }
  }

  load(d, step, grade) {
    this.loading = true;
    const pos = this.route.positionAt(d);
    const heading = this.route.bearingAt(d, 30);
    const pitch = clamp(grade * 0.4, -5, 6);
    const back = this.layers[1 - this.front];
    const front = this.layers[this.front];
    let done = false;
    const swap = () => {
      if (done) return;
      done = true;
      back.frame.removeEventListener('load', onLoad);
      back.wrap.style.transform = 'scale(1.02)';
      back.wrap.style.opacity = '1';
      front.wrap.style.opacity = '0';
      this.front = 1 - this.front;
      this.shownD = d;
      this.nextD = d + step - step * 0.15;
      this.loading = false;
    };
    const onLoad = () => setTimeout(swap, PAINT_DELAY);
    back.frame.addEventListener('load', onLoad);
    setTimeout(swap, MAX_WAIT);
    back.frame.src = embedUrl(pos.lat, pos.lon, heading, pitch);
  }
}
