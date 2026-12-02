import { buildFromSamples, haversine } from './routes.js';
import { fetchElevations } from './geo.js';

/** Parse a GPX string (tracks or routes) into a Route. Missing elevation is fetched from a DEM. */
export async function parseGpx(text, fallbackName = 'Ruta GPX') {
  const xml = new DOMParser().parseFromString(text, 'application/xml');
  if (xml.querySelector('parsererror')) throw new Error('El archivo no es un GPX válido');
  let nodes = [...xml.getElementsByTagName('trkpt')];
  if (!nodes.length) nodes = [...xml.getElementsByTagName('rtept')];
  if (nodes.length < 2) throw new Error('El GPX no contiene puntos de track');

  const pts = nodes.map((n) => {
    const ele = n.getElementsByTagName('ele')[0];
    return { lat: parseFloat(n.getAttribute('lat')), lon: parseFloat(n.getAttribute('lon')), e: ele ? parseFloat(ele.textContent) : NaN };
  });

  const samples = [{ d: 0, ...pts[0] }];
  let d = 0;
  for (let i = 1; i < pts.length; i++) {
    const step = haversine(samples[samples.length - 1], pts[i]);
    if (step < 1) continue;
    d += step;
    samples.push({ d, ...pts[i] });
  }
  if (d < 200) throw new Error('La ruta es demasiado corta');

  if (samples.some((s) => Number.isNaN(s.e))) {
    const elev = await fetchElevations(samples);
    samples.forEach((s, i) => { s.e = elev[i]; });
  }

  const nameNode = xml.querySelector('trk > name, rte > name, metadata > name');
  const name = (nameNode && nameNode.textContent.trim()) || fallbackName;
  return buildFromSamples(name, samples, {
    description: `Importada desde GPX (${(d / 1000).toFixed(1)} km)`,
    smoothRadius: 6,
  });
}
