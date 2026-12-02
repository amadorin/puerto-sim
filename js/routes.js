// Mountain climbs. Profiles are APPROXIMATE (per-km average grade) built from public data,
// good enough for training. You can load any real route with a GPX file.

export const CLIMBS = [
  {
    id: 'calentamiento',
    name: 'Calentamiento',
    region: 'Rampa de prueba',
    country: '🧪',
    description: 'Ruta corta para probar el rodillo: llano, rampas y un pequeño descenso.',
    startElevation: 400,
    segments: [[1, 0.5], [0.5, 3], [0.5, 6], [0.5, 9], [0.5, 2], [0.5, -4], [1, 1]],
  },
  {
    id: 'morcuera-miraflores',
    waypoints: [[40.8137, -3.7667], [40.8282, -3.8319]], // [lat, lon] inicio -> cima
    name: 'Morcuera por Miraflores',
    region: 'Miraflores de la Sierra, Guadarrama',
    country: '🇪🇸',
    description: 'Vertiente sur por la M-611: constante, entre pinares y con vistas a la Pedriza.',
    startElevation: 1150,
    segments: [[1, 5.5], [1, 6.0], [1, 7.0], [1, 7.5], [1, 6.5], [1, 7.0], [1, 7.0], [1, 6.5], [1, 6.0], [0.4, 5.0]],
  },
  {
    id: 'morcuera-rascafria',
    waypoints: [[40.9039, -3.8803], [40.8282, -3.8319]],
    name: 'Morcuera por Rascafría',
    region: 'Rascafría, Valle del Lozoya',
    country: '🇪🇸',
    description: 'Vertiente norte: salida por el valle del Lozoya y subida larga y tendida por la M-611.',
    startElevation: 1160,
    segments: [[3, 2.5], [1, 4.5], [1, 5.5], [1, 5.5], [1, 6.0], [1, 6.0], [1, 5.5], [1, 5.0], [1, 5.5], [1, 5.0], [1, 4.5], [1, 4.0], [1, 4.0]],
  },
  {
    id: 'canencia-miraflores',
    waypoints: [[40.8137, -3.7667], [40.8689, -3.7638]],
    name: 'Canencia por Miraflores',
    region: 'Miraflores de la Sierra, Guadarrama',
    country: '🇪🇸',
    description: 'Vertiente sur por la M-629: arranque duro saliendo del pueblo, respiro y final constante.',
    startElevation: 1150,
    segments: [[1, 6.0], [1, 4.5], [1, 2.5], [1, 4.5], [1, 6.0], [1, 6.0], [1, 5.5], [0.6, 4.0]],
  },
  {
    id: 'canencia-canencia',
    waypoints: [[40.9096, -3.7376], [40.8689, -3.7638]],
    name: 'Canencia por Canencia',
    region: 'Canencia, Valle del Lozoya',
    country: '🇪🇸',
    description: 'Vertiente norte desde el pueblo de Canencia: suave al principio y más dura en el bosque.',
    startElevation: 1140,
    segments: [[1, 2.0], [1, 3.0], [1, 3.5], [1, 4.5], [1, 5.5], [1, 6.0], [1, 6.0], [1, 5.5], [1, 5.0], [0.3, 3.0]],
  },
  {
    id: 'ratpenat-sitges',
    waypoints: [[41.26456, 1.92691], [41.28228, 1.90621]],
    name: 'Rat Penat por Sitges',
    region: 'Port Ginesta, Garraf',
    country: '🇪🇸',
    description: 'La clásica del Garraf desde el mar: corta, dura y con rampas por encima del 12 %.',
    startElevation: 30,
    segments: [[1, 10.5], [1, 9.5], [1, 6.0], [1, 7.5], [0.7, 9.0]],
  },
  {
    id: 'ratpenat-plana-novella',
    waypoints: [[41.2909, 1.8561], [41.28228, 1.90621]],
    name: 'Rat Penat por la Plana Novella',
    region: 'Olivella, Garraf',
    country: '🇪🇸',
    description: 'Vertiente interior, rompepiernas: subidas y bajadas por el macizo hasta el alto.',
    startElevation: 280,
    segments: [[1, 4.5], [1, 2.5], [1, 1.0], [1, 5.0], [1, 3.5], [0.7, 6.0]],
  },
  {
    id: 'alpe-huez',
    waypoints: [[45.0556, 6.0306], [45.0917, 6.0686]], // [lat, lon] inicio -> cima
    name: "Alpe d'Huez",
    region: "Bourg-d'Oisans, Alpes",
    country: '🇫🇷',
    description: 'Las 21 curvas legendarias del Tour de Francia.',
    startElevation: 744,
    segments: [
      [1, 10.4], [1, 9.8], [1, 7.9], [1, 9.4], [1, 8.6], [1, 7.6], [1, 8.6],
      [1, 9.0], [1, 7.6], [1, 7.4], [1, 5.6], [1, 8.6], [1, 6.0], [0.8, 4.0],
    ],
  },
  {
    id: 'angliru',
    waypoints: [[43.2307, -5.8820], [43.2257, -5.9380]], // [lat, lon] inicio -> cima
    name: "L'Angliru",
    region: 'Riosa, Asturias',
    country: '🇪🇸',
    description: 'El coloso de la Vuelta. La Cueña les Cabres supera el 20 %.',
    startElevation: 270,
    segments: [
      [1, 7.3], [1, 6.0], [1, 5.0], [1, 8.0], [1, 9.5], [1, 13.5], [1, 14.0],
      [1, 13.0], [1, 9.5], [0.5, 15.0], [0.5, 20.0], [1, 11.5], [1, 12.5], [0.4, 7.0],
    ],
  },
  {
    id: 'lagos-covadonga',
    waypoints: [[43.3087, -5.0566], [43.2716, -4.9875]], // [lat, lon] inicio -> cima
    name: 'Lagos de Covadonga',
    region: 'Cangas de Onís, Asturias',
    country: '🇪🇸',
    description: 'Irregular, con La Huesera y un respiro antes del Lago Enol.',
    startElevation: 300,
    segments: [
      [1, 6.8], [1, 7.2], [1, 9.5], [1, 9.8], [1, 8.0], [1, 6.5], [1, 5.0],
      [1, 10.5], [1, 13.0], [1, 4.5], [1, -3.0], [1, 3.5], [0.2, 6.0],
    ],
  },
  {
    id: 'tourmalet',
    waypoints: [[42.8726, -0.0035], [42.9084, 0.1453]], // [lat, lon] inicio -> cima
    name: 'Col du Tourmalet',
    region: 'Luz-Saint-Sauveur, Pirineos',
    country: '🇫🇷',
    description: 'El puerto más subido del Tour, por su vertiente oeste.',
    startElevation: 711,
    segments: [
      [1, 5.5], [1, 6.5], [1, 6.0], [1, 7.0], [1, 7.5], [1, 7.0], [1, 7.0],
      [1, 6.5], [1, 7.5], [1, 7.5], [1, 7.0], [1, 7.5], [1, 8.0], [1, 8.5],
      [1, 8.0], [1, 8.5], [1, 9.0], [1, 9.0], [0.8, 8.5],
    ],
  },
  {
    id: 'mortirolo',
    waypoints: [[46.2582, 10.2554], [46.2479, 10.2983]], // [lat, lon] inicio -> cima
    name: 'Passo del Mortirolo',
    region: 'Mazzo di Valtellina, Lombardía',
    country: '🇮🇹',
    description: 'Durísimo y constante: más de 10 km por encima del 10 %.',
    startElevation: 552,
    segments: [
      [1, 7.5], [1, 10.5], [1, 11.0], [1, 12.5], [1, 11.5], [1, 12.0],
      [1, 11.0], [1, 12.5], [1, 10.5], [1, 10.0], [1, 8.5], [1, 8.0], [0.4, 5.0],
    ],
  },
  {
    id: 'ventoux',
    waypoints: [[44.1240, 5.1789], [44.1740, 5.2789]], // [lat, lon] inicio -> cima
    name: 'Mont Ventoux',
    region: 'Bédoin, Provenza',
    country: '🇫🇷',
    description: 'El Gigante de Provenza: bosque al 9 % y el paisaje lunar final.',
    startElevation: 300,
    segments: [
      [1, 3.5], [1, 4.0], [1, 4.5], [1, 4.5], [1, 5.0], [1, 8.5], [1, 9.0],
      [1, 9.5], [1, 10.0], [1, 9.5], [1, 9.0], [1, 9.0], [1, 8.5], [1, 8.5],
      [1, 7.5], [1, 5.5], [1, 6.5], [1, 7.0], [1, 7.5], [1, 8.0], [1, 8.5], [0.5, 9.5],
    ],
  },
];

const STEP = 20; // m between profile points

/** A route = elevation profile sampled every STEP metres. */
export class Route {
  constructor({ id, name, region = '', country = '', description = '', points, coords = null, source = 'perfil aproximado', virtualOnly = false }) {
    this.virtualOnly = virtualOnly;
    this.id = id;
    this.name = name;
    this.region = region;
    this.country = country;
    this.description = description;
    this.source = source;
    this.points = points; // [{d, e}]
    this.coords = coords; // [{d, lat, lon}] or null when there is no real geometry
    this.length = points[points.length - 1].d;
    let ascent = 0, min = Infinity, max = -Infinity;
    for (let i = 0; i < points.length; i++) {
      const e = points[i].e;
      if (i > 0 && e > points[i - 1].e) ascent += e - points[i - 1].e;
      min = Math.min(min, e); max = Math.max(max, e);
    }
    this.ascent = ascent;
    this.minElevation = min;
    this.maxElevation = max;
    this.avgGrade = ((points[points.length - 1].e - points[0].e) / this.length) * 100;
    this.maxGrade = 0;
    for (let d = 0; d < this.length - 100; d += 50) this.maxGrade = Math.max(this.maxGrade, this.gradeAt(d + 50, 50));
  }

  elevationAt(d) {
    const pts = this.points;
    if (d <= 0) return pts[0].e;
    if (d >= this.length) return pts[pts.length - 1].e;
    const i = Math.min(pts.length - 2, Math.floor(d / STEP));
    const a = pts[i], b = pts[i + 1];
    return a.e + ((b.e - a.e) * (d - a.d)) / (b.d - a.d);
  }

  get hasGeo() { return Array.isArray(this.coords) && this.coords.length > 1; }

  /** {lat, lon} at distance d (linear interpolation along the polyline). */
  positionAt(d) {
    const c = this.coords;
    if (!this.hasGeo) return null;
    d = Math.min(Math.max(0, d), c[c.length - 1].d);
    let lo = 0, hi = c.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (c[mid].d <= d) lo = mid; else hi = mid; }
    const a = c[lo], b = c[hi];
    const t = b.d > a.d ? (d - a.d) / (b.d - a.d) : 0;
    return { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t };
  }

  /** Compass bearing (deg) of the road at distance d, looking `ahead` metres forward. */
  bearingAt(d, ahead = 25) {
    if (!this.hasGeo) return 0;
    const end = this.coords[this.coords.length - 1].d;
    const d0 = Math.min(d, end - ahead), d1 = Math.min(end, d0 + ahead);
    return bearing(this.positionAt(d0), this.positionAt(d1));
  }

  /** Grade (%) averaged over a ±window centred at d. */
  gradeAt(d, window = 30) {
    const d0 = Math.max(0, d - window), d1 = Math.min(this.length, d + window);
    if (d1 - d0 < 1) return 0;
    return ((this.elevationAt(d1) - this.elevationAt(d0)) / (d1 - d0)) * 100;
  }
}

const toRad = (x) => (x * Math.PI) / 180;

export function haversine(a, b) {
  const dLat = toRad(b.lat - a.lat), dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

export function bearing(a, b) {
  const y = Math.sin(toRad(b.lon - a.lon)) * Math.cos(toRad(b.lat));
  const x = Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) - Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lon - a.lon));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function smooth(values, radius) {
  const out = new Array(values.length);
  for (let i = 0; i < values.length; i++) {
    let s = 0, n = 0;
    for (let k = -radius; k <= radius; k++) {
      const j = i + k;
      if (j >= 0 && j < values.length) { s += values[j]; n++; }
    }
    out[i] = s / n;
  }
  return out;
}

/** Build a Route from a climb definition (segments of [km, grade %]). */
export function buildClimb(climb) {
  const total = climb.segments.reduce((s, [km]) => s + km * 1000, 0);
  const n = Math.round(total / STEP);
  const grades = [];
  let segIdx = 0, segEnd = climb.segments[0][0] * 1000;
  for (let i = 0; i < n; i++) {
    const d = i * STEP + STEP / 2;
    while (d > segEnd && segIdx < climb.segments.length - 1) {
      segIdx++;
      segEnd += climb.segments[segIdx][0] * 1000;
    }
    grades.push(climb.segments[segIdx][1]);
  }
  // Soften transitions between kilometres (~200 m) and add small natural variation
  const smoothed = smooth(grades, 5).map((g, i) => g + 0.6 * Math.sin(i * 0.37) * Math.sin(i * 0.11));
  const points = [{ d: 0, e: climb.startElevation }];
  for (let i = 0; i < n; i++) {
    const prev = points[points.length - 1];
    points.push({ d: (i + 1) * STEP, e: prev.e + (smoothed[i] / 100) * STEP });
  }
  return new Route({ ...climb, points });
}

/**
 * Build a Route from raw [{d, e, lat?, lon?}] samples (GPX or OSRM+DEM), resampling the
 * elevation to STEP and keeping the original geometry for map / Street View.
 */
export function buildFromSamples(name, samples, meta = {}) {
  const coords = samples[0].lat !== undefined ? samples.map(({ d, lat, lon }) => ({ d, lat, lon })) : null;
  const total = samples[samples.length - 1].d;
  const n = Math.floor(total / STEP);
  const raw = [];
  let j = 0;
  for (let i = 0; i <= n; i++) {
    const d = i * STEP;
    while (j < samples.length - 2 && samples[j + 1].d < d) j++;
    const a = samples[j], b = samples[j + 1];
    const t = b.d > a.d ? (d - a.d) / (b.d - a.d) : 0;
    raw.push(a.e + (b.e - a.e) * Math.min(1, Math.max(0, t)));
  }
  // DEM/GPS noise filter. On switchbacks a 90 m DEM picks up the hillside, so we need
  // a fairly wide window (~400 m effective) to keep realistic gradients.
  const radius = meta.smoothRadius ?? 10;
  const e = smooth(smooth(raw, radius), radius);
  const points = e.map((ev, i) => ({ d: i * STEP, e: ev }));
  return new Route({ id: `gpx-${Date.now()}`, name, country: '📍', region: 'Ruta GPX', source: 'GPX', ...meta, points, coords });
}
