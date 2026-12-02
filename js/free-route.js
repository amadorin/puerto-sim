// Free routes: ride from anywhere to anywhere. Places are geocoded with Nominatim,
// the road track comes from OSRM and the elevation from Open-Meteo (same services as
// the built-in climbs). No Street View: these routes always ride the virtual 3D view.

import { buildFromSamples } from './routes.js';
import { fetchRoadGeometry, fetchElevations, densify } from './geo.js';

const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const CACHE_PREFIX = 'meetkomvirtual:freeroute:v1:';

/** Geocode a free-text place ("San Sebastián de los Reyes") -> {lat, lon, name}. */
export async function geocode(place) {
  const url = `${NOMINATIM}?format=json&limit=1&accept-language=es&q=${encodeURIComponent(place)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Error ${res.status} buscando «${place}»`);
  const hits = await res.json();
  if (!hits.length) throw new Error(`No encuentro «${place}». Prueba con más detalle (pueblo, provincia)`);
  return {
    lat: +hits[0].lat,
    lon: +hits[0].lon,
    name: hits[0].display_name.split(',')[0].trim(),
  };
}

/**
 * Build a Route from origin to destination place names.
 * onLog receives progress messages. Results are cached in localStorage.
 */
export async function buildFreeRoute(origin, destination, { onLog } = {}) {
  onLog && onLog(`Buscando «${origin}»…`);
  const a = await geocode(origin);
  onLog && onLog(`Buscando «${destination}»…`);
  const b = await geocode(destination);

  const key = CACHE_PREFIX + [a.lat, a.lon, b.lat, b.lon].map((x) => x.toFixed(4)).join(',');
  let samples;
  const cached = localStorage.getItem(key);
  if (cached) {
    samples = JSON.parse(cached);
  } else {
    onLog && onLog('Descargando trazado por carretera…');
    const road = densify(await fetchRoadGeometry([[a.lat, a.lon], [b.lat, b.lon]]));
    if (road.length < 2) throw new Error('No hay camino por carretera entre esos puntos');
    onLog && onLog(`Descargando altimetría (${road.length} puntos)…`);
    const elev = await fetchElevations(road);
    samples = road.map((p, i) => ({ d: +p.d.toFixed(1), lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6), e: elev[i] }));
    try { localStorage.setItem(key, JSON.stringify(samples)); } catch { /* quota */ }
  }

  return buildFromSamples(`${a.name} → ${b.name}`, samples, {
    region: 'Ruta libre',
    country: '🗺️',
    description: `Ruta libre de ${a.name} a ${b.name}. Sin fotos: vista virtual.`,
    source: 'OpenStreetMap + DEM Copernicus',
    virtualOnly: true,
  });
}
