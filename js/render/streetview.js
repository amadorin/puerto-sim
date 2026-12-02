// "Hyperlapse"-style Google Street View player.
// Two stacked StreetViewPanorama instances (double buffer): the next panorama along the route
// is loaded in the hidden one and cross-faded in, while a progressive zoom on the visible one
// gives the feeling of continuous forward motion between panoramas (~10-15 m apart).

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

let apiPromise = null;

/** Load the Maps JavaScript API once with the user's key. */
export function loadGoogleMaps(apiKey) {
  if (window.google?.maps?.importLibrary) return Promise.resolve();
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    window.__puertosimMapsReady = () => resolve();
    window.gm_authFailure = () => {
      window.dispatchEvent(new CustomEvent('puertosim:maps-auth-failure'));
    };
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly&loading=async&callback=__puertosimMapsReady`;
    s.async = true;
    s.onerror = () => { apiPromise = null; reject(new Error('No se pudo cargar Google Maps JavaScript API')); };
    document.head.appendChild(s);
  });
  return apiPromise;
}

export class StreetViewPlayer {
  /**
   * @param {HTMLElement} container element that will hold the two panorama layers
   * @param {{onCoverage?: (ok:boolean)=>void, onLog?: (msg:string)=>void}} opts
   */
  constructor(container, { onCoverage, onLog } = {}) {
    this.container = container;
    this.onCoverage = onCoverage || (() => {});
    this.log = onLog || (() => {});
    this.ready = false;
  }

  async init(apiKey) {
    await loadGoogleMaps(apiKey);
    const { StreetViewPanorama, StreetViewService } = await google.maps.importLibrary('streetView');
    this.service = new StreetViewService();
    const opts = {
      disableDefaultUI: true,
      clickToGo: false,
      linksControl: false,
      panControl: false,
      zoomControl: false,
      addressControl: false,
      fullscreenControl: false,
      motionTracking: false,
      motionTrackingControl: false,
      showRoadLabels: false,
      scrollwheel: false,
      disableDoubleClickZoom: true,
      keyboardShortcuts: false,
      visible: true,
    };
    this.container.innerHTML = '';
    this.layers = [0, 1].map((i) => {
      const el = document.createElement('div');
      el.className = 'sv-layer';
      el.style.opacity = i === 0 ? '1' : '0';
      this.container.appendChild(el);
      return { el, pano: new StreetViewPanorama(el, opts) };
    });
    this.front = 0;
    this.ready = true;
  }

  setRoute(route) {
    this.route = route;
    this.panoId = null;
    this.shownD = -Infinity;   // route distance of the visible panorama
    this.nextQueryD = 0;       // next route distance where we look for a panorama
    this.busy = false;
    this.misses = 0;
    this.lastPovAt = 0;
    this.covered = null;
  }

  setCoverage(ok) {
    if (this.covered !== ok) { this.covered = ok; this.onCoverage(ok); }
  }

  /** Called every frame. */
  update(distance, { grade = 0, speed = 0 } = {}) {
    if (!this.ready || !this.route || !this.route.hasGeo) return;
    const step = clamp(speed * 1.6, 10, 25); // metres between panoramas

    if (!this.busy && distance + step >= this.nextQueryD) {
      this.fetchNext(Math.max(distance + step * 0.5, this.nextQueryD), step);
    }

    // Progressive zoom + heading follow on the visible panorama (throttled to ~12 Hz)
    const now = performance.now();
    if (now - this.lastPovAt > 80 && this.panoId) {
      this.lastPovAt = now;
      const { pano } = this.layers[this.front];
      const progress = clamp((distance - (this.shownD - step)) / (step * 1.6), 0, 1);
      pano.setZoom(0.15 + progress * 0.55);
      pano.setPov({ heading: this.route.bearingAt(Math.max(distance, this.shownD - 5), 30), pitch: clamp(grade * 0.45, -6, 8) });
    }
  }

  async fetchNext(d, step) {
    this.busy = true;
    try {
      const pos = this.route.positionAt(d);
      const { data } = await this.service.getPanorama({
        location: { lat: pos.lat, lng: pos.lon },
        radius: 30,
        preference: google.maps.StreetViewPreference.NEAREST,
        sources: [google.maps.StreetViewSource.OUTDOOR],
      });
      const id = data.location.pano;
      this.misses = 0;
      this.setCoverage(true);
      if (id === this.panoId) {
        this.nextQueryD = d + step * 0.6; // same panorama, look further ahead
      } else {
        await this.showPano(id, d);
        this.nextQueryD = d + step;
      }
    } catch (err) {
      // ZERO_RESULTS: no imagery here
      this.misses++;
      this.nextQueryD = d + 40;
      if (this.misses >= 3) this.setCoverage(false);
    } finally {
      this.busy = false;
    }
  }

  showPano(id, d) {
    return new Promise((resolve) => {
      const back = this.layers[1 - this.front];
      const front = this.layers[this.front];
      const heading = this.route.bearingAt(d, 30);
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        google.maps.event.removeListener(listener);
        // Give tiles a moment to paint, then cross-fade
        setTimeout(() => {
          back.el.style.opacity = '1';
          front.el.style.opacity = '0';
          this.front = 1 - this.front;
          this.panoId = id;
          this.shownD = d;
          resolve();
        }, 280);
      };
      const listener = back.pano.addListener('status_changed', finish);
      back.pano.setZoom(0.15);
      back.pano.setPov({ heading, pitch: 0 });
      back.pano.setPano(id);
      setTimeout(finish, 1500);
    });
  }

  /** Jump directly to a distance (route start / reset). */
  reset() {
    if (!this.route) return;
    this.setRoute(this.route);
  }
}
