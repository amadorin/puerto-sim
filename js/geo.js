// Real route geometry + elevation from free open services (no API key):
//  - OSRM (OpenStreetMap road network) for the road polyline between waypoints
//  - Open-Meteo Elevation API (Copernicus DEM, 90 m) for altitude
// Results are cached in localStorage so each climb is downloaded only once.

import { buildClimb, buildFromSamples, haversine } from './routes.js';

const OSRM = 'https://router.project-osrm.org/route/v1/driving';
const ELEVATION = 'https://api.open-meteo.com/v1/elevation';
const CACHE_PREFIX = 'puertosim:route:v1:';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url, retries = 3) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url);
    if (res.ok) return res.json();
    if (res.status === 429 && attempt < retries) { await sleep(1500 * (attempt + 1) ** 2); continue; }
    throw new Error(`HTTP ${res.status} en ${new URL(url).host}`);
  }
}

/** Road polyline between [lat, lon] waypoints -> [{lat, lon}] */
export async function fetchRoadGeometry(waypoints) {
  const coords = waypoints.map(([lat, lon]) => `${lon},${lat}`).join(';');
  const data = await fetchJson(`${OSRM}/${coords}?overview=full&geometries=geojson`);
  if (data.code !== 'Ok' || !data.routes.length) throw new Error('OSRM no encontró ruta');
  return data.routes[0].geometry.coordinates.map(([lon, lat]) => ({ lat, lon }));
}

/** Raw DEM lookup, 100 points per request. */
async function fetchDem(points) {
  const out = [];
  for (let i = 0; i < points.length; i += 100) {
    const chunk = points.slice(i, i + 100);
    const lat = chunk.map((p) => p.lat.toFixed(5)).join(',');
    const lon = chunk.map((p) => p.lon.toFixed(5)).join(',');
    const data = await fetchJson(`${ELEVATION}?latitude=${lat}&longitude=${lon}`);
    out.push(...data.elevation);
    if (i + 100 < points.length) await sleep(400);
  }
  return out;
}

/**
 * Elevation (m) for each point with cumulative distance `d`. The DEM resolution is ~90 m,
 * so we query one point every `every` metres and interpolate the rest (saves API quota).
 */
export async function fetchElevations(points, every = 80) {
  if (points[0].d === undefined) {
    let d = 0;
    points = points.map((p, i) => { if (i) d += haversine(points[i - 1], p); return { ...p, d }; });
  }
  const picks = [0];
  for (let i = 1; i < points.length - 1; i++) if (points[i].d - points[picks[picks.length - 1]].d >= every) picks.push(i);
  picks.push(points.length - 1);
  const dem = await fetchDem(picks.map((i) => points[i]));
  const out = new Array(points.length);
  for (let k = 0; k < picks.length - 1; k++) {
    const a = picks[k], b = picks[k + 1];
    for (let i = a; i <= b; i++) {
      const t = points[b].d > points[a].d ? (points[i].d - points[a].d) / (points[b].d - points[a].d) : 0;
      out[i] = dem[k] + (dem[k + 1] - dem[k]) * t;
    }
  }
  return out;
}

/** Densify a polyline so consecutive points are at most `maxStep` m apart, adding cumulative distance. */
export function densify(points, maxStep = 40) {
  const out = [{ ...points[0], d: 0 }];
  let d = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const len = haversine(a, b);
    if (len < 0.5) continue;
    const n = Math.ceil(len / maxStep);
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      out.push({ lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t, d: d + len * t });
    }
    d += len;
  }
  return out;
}

/**
 * Build the real route for a climb. Falls back to the approximate profile if the
 * network services are unavailable.
 */
export async function loadClimb(climb, { onLog } = {}) {
  if (!climb.waypoints) return buildClimb(climb);
  const key = CACHE_PREFIX + climb.id;
  try {
    let samples;
    const cached = localStorage.getItem(key);
    if (cached) {
      samples = JSON.parse(cached);
    } else {
      onLog && onLog(`Descargando trazado real de ${climb.name}…`);
      const road = densify(await fetchRoadGeometry(climb.waypoints));
      onLog && onLog(`Descargando altimetría (${road.length} puntos)…`);
      const elev = await fetchElevations(road);
      samples = road.map((p, i) => ({ d: +p.d.toFixed(1), lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6), e: elev[i] }));
      try { localStorage.setItem(key, JSON.stringify(samples)); } catch { /* quota */ }
    }
    return buildFromSamples(climb.name, samples, {
      id: climb.id, region: climb.region, country: climb.country,
      description: climb.description, source: 'OpenStreetMap + DEM Copernicus',
    });
  } catch (err) {
    onLog && onLog(`No se pudo obtener la ruta real (${err.message}). Usando perfil aproximado.`);
    return buildClimb(climb);
  }
}
