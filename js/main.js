import { CLIMBS } from './routes.js';
import { loadClimb } from './geo.js';
import { parseGpx } from './gpx.js';
import { buildFreeRoute } from './free-route.js';
import { BikePhysics, steadySpeed, windCoefficient, DEFAULT_PARAMS } from './physics.js';
import { Recorder } from './recorder.js';
import { connectTrainer, isBluetoothAvailable } from './ble/trainer.js';
import { connectHeartRate } from './ble/heartrate.js';
import { SimulatedTrainer } from './ble/simulator.js';
import { RoadRenderer } from './render/road3d.js';
import { ProfileRenderer, gradeColor } from './render/profile.js';
import { StreetViewPlayer } from './render/streetview.js';
import { StreetViewEmbedPlayer } from './render/streetview-embed.js';
import { MiniMap } from './render/minimap.js';

const $ = (id) => document.getElementById(id);
const STORE = 'puertosim:settings';

// ------------------------------------------------------------------ state
const state = {
  route: null,
  trainer: null,
  hrSensor: null,
  running: false,
  paused: false,
  distance: 0,
  elapsed: 0,
  speed: 0,
  power: 0,
  cadence: 0,
  hr: null,
  lastDataAt: 0,
  powerHistory: [], // [t, W] for 3 s average
  sentGrade: null,
  gradeSentAt: 0,
  lastSampleAt: 0,
  view: 'streetview',
  svMode: null, // 'api' (with key) | 'embed' (no key)
  svCovered: false,
  eta: null,
};

const physics = new BikePhysics();
const recorder = new Recorder();
const road = new RoadRenderer($('road'));
const profile = new ProfileRenderer($('profile'));
const preview = new ProfileRenderer($('preview-profile'));
const minimap = new MiniMap($('minimap'));
const previewMap = new MiniMap($('preview-map'));
const streetView = new StreetViewPlayer($('streetview'), {
  onCoverage: (ok) => { state.svCovered = ok; applyView(); if (!ok) toast('Sin Street View en este tramo · vista 3D'); },
  onLog: log,
});
const streetEmbed = new StreetViewEmbedPlayer($('streetview-embed'));

// ------------------------------------------------------------------ settings
function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE) || '{}');
    if (s.riderKg) $('rider-kg').value = s.riderKg;
    if (s.bikeKg) $('bike-kg').value = s.bikeKg;
    if (s.ftp) $('ftp').value = s.ftp;
    if (s.difficulty !== undefined) $('difficulty').value = s.difficulty;
    if (s.protocol) $('protocol').value = s.protocol;
    if (s.gmapsKey) $('gmaps-key').value = s.gmapsKey;
    if (s.view) document.querySelector(`input[name=view][value="${s.view}"]`).checked = true;
  } catch { /* ignore */ }
  $('difficulty-label').textContent = $('difficulty').value;
}

function saveSettings() {
  localStorage.setItem(STORE, JSON.stringify({
    riderKg: +$('rider-kg').value,
    bikeKg: +$('bike-kg').value,
    ftp: +$('ftp').value,
    difficulty: +$('difficulty').value,
    protocol: $('protocol').value,
    gmapsKey: $('gmaps-key').value.trim(),
    view: document.querySelector('input[name=view]:checked').value,
  }));
}

const riderKg = () => +$('rider-kg').value || 72;
const totalMass = () => riderKg() + (+$('bike-kg').value || 8.5);
const difficulty = () => (+$('difficulty').value) / 100;

// ------------------------------------------------------------------ logging
function log(msg) {
  console.log('[MeetKom Virtual]', msg);
  $('setup-log').textContent = msg;
}

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3500);
}

// ------------------------------------------------------------------ devices
function onTrainerData(d) {
  state.lastDataAt = performance.now();
  if (d.power !== undefined) {
    state.power = Math.max(0, d.power);
    state.powerHistory.push([state.lastDataAt, state.power]);
  }
  if (d.cadence !== undefined) state.cadence = d.cadence;
  if (d.hr !== undefined && !state.hrSensor) state.hr = d.hr;
}

function setStatus(id, text, cls = '') {
  const el = $(id);
  el.textContent = text;
  el.className = `status ${cls}`;
}

function updateStartButton() {
  $('btn-start').disabled = !(state.route && state.trainer);
}

async function onConnectTrainer() {
  if (!isBluetoothAvailable()) return;
  try {
    if (state.trainer) state.trainer.disconnect();
    $('use-sim').checked = false;
    setStatus('trainer-status', 'Buscando…');
    state.trainer = await connectTrainer({
      onData: onTrainerData,
      onLog: log,
      preference: $('protocol').value,
      onDisconnect: () => {
        setStatus('trainer-status', 'Desconectado', 'err');
        toast('⚠️ Rodillo desconectado');
        state.trainer = null;
        updateStartButton();
      },
    });
    setStatus('trainer-status', `${state.trainer.name} · ${state.trainer.protocol}${state.trainer.controllable ? '' : ' (sin control)'}`, 'ok');
    await state.trainer.setUserConfig({ riderKg: riderKg(), bikeKg: +$('bike-kg').value });
  } catch (err) {
    if (err.name !== 'NotFoundError') setStatus('trainer-status', err.message, 'err');
    else setStatus('trainer-status', 'Sin conectar');
  }
  updateStartButton();
}

async function onConnectHr() {
  if (!isBluetoothAvailable()) return;
  try {
    setStatus('hr-status', 'Buscando…');
    state.hrSensor = await connectHeartRate({
      onData: ({ hr }) => { state.hr = hr; },
      onDisconnect: () => { setStatus('hr-status', 'Desconectado', 'err'); state.hrSensor = null; },
    });
    setStatus('hr-status', state.hrSensor.name, 'ok');
  } catch (err) {
    setStatus('hr-status', err.name === 'NotFoundError' ? 'Opcional' : err.message, err.name === 'NotFoundError' ? '' : 'err');
  }
}

function onToggleSim(e) {
  if (e.target.checked) {
    if (state.trainer) state.trainer.disconnect();
    state.trainer = new SimulatedTrainer({ onData: onTrainerData, onLog: log });
    state.trainer.targetPower = +$('sim-power').value;
    setStatus('trainer-status', 'Simulador', 'ok');
  } else if (state.trainer instanceof SimulatedTrainer) {
    state.trainer.disconnect();
    state.trainer = null;
    setStatus('trainer-status', 'Sin conectar');
  }
  updateStartButton();
}

function setSimPower(w) {
  w = Math.max(0, Math.min(1500, w));
  $('sim-power').value = w;
  $('sim-power-label').textContent = w;
  if (state.trainer instanceof SimulatedTrainer) state.trainer.targetPower = w;
}

// ------------------------------------------------------------------ routes
function renderRouteList() {
  const list = $('route-list');
  list.innerHTML = '';
  for (const climb of CLIMBS) {
    const km = climb.segments.reduce((s, [k]) => s + k, 0);
    const gain = climb.segments.reduce((s, [k, g]) => s + Math.max(0, k * g * 10), 0);
    const btn = document.createElement('button');
    btn.className = 'route-card';
    btn.dataset.id = climb.id;
    btn.innerHTML = `<span class="name">${climb.country} ${climb.name}</span>
      <span class="meta">${climb.region}</span>
      <span class="meta">${km.toFixed(1)} km · ${Math.round(gain)} m+ · ${(gain / km / 10).toFixed(1)} %</span>`;
    btn.addEventListener('click', () => selectClimb(climb, btn));
    list.appendChild(btn);
  }
}

async function selectClimb(climb, btn) {
  document.querySelectorAll('.route-card').forEach((b) => b.classList.remove('selected'));
  btn.classList.add('selected');
  $('btn-start').disabled = true;
  const route = await loadClimb(climb, { onLog: log });
  setRoute(route);
}

function setRoute(route) {
  state.route = route;
  $('route-preview').hidden = false;
  $('preview-stats').innerHTML = `
    <span><b>${(route.length / 1000).toFixed(1)}</b> km</span>
    <span><b>${Math.round(route.ascent)}</b> m+</span>
    <span>media <b>${route.avgGrade.toFixed(1)} %</b></span>
    <span>máx <b>${route.maxGrade.toFixed(1)} %</b></span>
    <span><b>${Math.round(route.minElevation)} → ${Math.round(route.maxElevation)}</b> m</span>
    <span>Fuente: ${route.source}${route.virtualOnly ? ' · 🗺️ Vista virtual' : route.hasGeo ? ' · 📷 Street View posible' : ''}</span>`;
  preview.resize();
  preview.setRoute(route);
  preview.render(0);
  previewMap.setRoute(route);
  // Free routes have no photos: force the virtual 3D road and disable Street View
  const svRadio = document.querySelector('input[name=view][value="streetview"]');
  svRadio.disabled = !!route.virtualOnly;
  if (route.virtualOnly) document.querySelector('input[name=view][value="3d"]').checked = true;
  log(`${route.name} listo`);
  updateStartButton();
}

async function onFreeRoute() {
  const origin = $('free-origin').value.trim();
  const destination = $('free-destination').value.trim();
  if (!origin || !destination) { log('Pon salida y llegada'); return; }
  $('btn-free-route').disabled = true;
  try {
    const route = await buildFreeRoute(origin, destination, { onLog: log });
    document.querySelectorAll('.route-card').forEach((b) => b.classList.remove('selected'));
    setRoute(route);
    toast('Ruta libre: sin fotos, se ve en vista virtual');
  } catch (err) {
    log(`Ruta libre: ${err.message}`);
  }
  $('btn-free-route').disabled = false;
}

async function onGpx(e) {
  const file = e.target.files[0];
  if (!file) return;
  try {
    log('Leyendo GPX…');
    const route = await parseGpx(await file.text(), file.name.replace(/\.gpx$/i, ''));
    document.querySelectorAll('.route-card').forEach((b) => b.classList.remove('selected'));
    setRoute(route);
  } catch (err) {
    log(`Error GPX: ${err.message}`);
  }
}

// ------------------------------------------------------------------ view
const streetViewActive = () => state.view === 'streetview' && state.route?.hasGeo
  && ((state.svMode === 'api' && streetView.ready) || (state.svMode === 'embed' && streetEmbed.ready));

function applyView() {
  const sv = streetViewActive();
  $('streetview').hidden = !(sv && state.svMode === 'api');
  $('streetview-embed').hidden = !(sv && state.svMode === 'embed');
  $('road').style.visibility = sv && state.svCovered ? 'hidden' : 'visible';
  $('view-note').hidden = !(sv && !state.svCovered);
  $('view-note').textContent = 'Buscando imágenes de Street View… mostrando vista 3D';
}

function startEmbed() {
  if (!streetEmbed.ready) streetEmbed.init();
  streetEmbed.setRoute(state.route);
  state.svMode = 'embed';
  state.svCovered = true; // cannot detect coverage inside a cross-origin iframe
}

async function initStreetView() {
  const key = $('gmaps-key').value.trim();
  if (state.view !== 'streetview') return;
  if (!state.route.hasGeo) { toast('Esta ruta no tiene coordenadas: vista 3D'); state.view = '3d'; return; }
  if (!key) { startEmbed(); return; }
  try {
    if (!streetView.ready) await streetView.init(key);
    streetView.setRoute(state.route);
    state.svMode = 'api';
    state.svCovered = false;
  } catch (err) {
    toast(`API de Street View no disponible (${err.message}): usando visor sin clave`);
    startEmbed();
  }
}

window.addEventListener('puertosim:maps-auth-failure', () => {
  toast('❌ API key de Google inválida: usando el visor de Street View sin clave');
  if (state.running && state.route?.hasGeo) startEmbed();
  applyView();
});

// ------------------------------------------------------------------ ride control
async function startRide() {
  saveSettings();
  state.view = state.route.virtualOnly ? '3d' : document.querySelector('input[name=view]:checked').value;
  Object.assign(state, { distance: 0, elapsed: 0, speed: 0, sentGrade: null, gradeSentAt: 0, lastSampleAt: 0, paused: false, eta: null, powerHistory: [] });
  physics.reset();
  recorder.reset();
  $('setup').hidden = true;
  $('summary').hidden = true;
  $('sim-controls').hidden = !(state.trainer instanceof SimulatedTrainer);
  $('route-title').textContent = `${state.route.country} ${state.route.name}`;
  $('hud-total').textContent = (state.route.length / 1000).toFixed(1);
  road.resize();
  road.setRoute(state.route);
  profile.resize();
  profile.setRoute(state.route);
  minimap.setRoute(state.route);
  await initStreetView();
  applyView();
  recorder.start();
  state.running = true;
  $('btn-pause').textContent = '⏸ Pausa';
  toast(`¡Vamos! ${state.route.name}: ${(state.route.length / 1000).toFixed(1)} km al ${state.route.avgGrade.toFixed(1)} %`);
}

function togglePause() {
  if (!state.running) return;
  state.paused = !state.paused;
  $('btn-pause').textContent = state.paused ? '▶ Seguir' : '⏸ Pausa';
  toast(state.paused ? 'En pausa' : 'Seguimos');
}

function finishRide(reachedTop) {
  state.running = false;
  const s = recorder.summary;
  $('summary-title').textContent = reachedTop ? `🏔️ ¡Cima de ${state.route.name} conquistada!` : `Entreno en ${state.route.name}`;
  const fmt = formatTime;
  const climbed = state.route.elevationAt(state.distance) - state.route.elevationAt(0);
  const vam = s && s.duration > 0 ? (Math.max(0, climbed) / s.duration) * 3600 : 0;
  const stats = s ? [
    ['Tiempo', fmt(s.duration)],
    ['Distancia', `${(s.distance / 1000).toFixed(2)} km`],
    ['Desnivel', `${Math.round(Math.max(0, climbed))} m`],
    ['Potencia media', `${Math.round(s.avgPower)} W`],
    ['W/kg medio', (s.avgPower / riderKg()).toFixed(2)],
    ['Potencia normalizada', s.normalizedPower ? `${Math.round(s.normalizedPower)} W` : '–'],
    ['Potencia máx', `${Math.round(s.maxPower)} W`],
    ['VAM', `${Math.round(vam)} m/h`],
    ['Velocidad media', `${(s.avgSpeed * 3.6).toFixed(1)} km/h`],
    ['Cadencia media', `${Math.round(s.avgCadence)} rpm`],
    ['Pulso medio', s.avgHr ? `${Math.round(s.avgHr)} ppm` : '–'],
    ['IF', s.normalizedPower ? (s.normalizedPower / (+$('ftp').value || 230)).toFixed(2) : '–'],
  ] : [['Sin datos', '–']];
  $('summary-stats').innerHTML = stats.map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('');
  $('btn-export').disabled = !s;
  $('summary').hidden = false;
  if (state.trainer) state.trainer.setSimulation({ grade: 0 }).catch(() => {});
}

// ------------------------------------------------------------------ trainer resistance
function updateResistance(now) {
  if (!state.trainer || !state.trainer.controllable) return;
  const realGrade = state.route.gradeAt(state.distance + 5, 15);
  const grade = Math.round(realGrade * difficulty() * 10) / 10;
  const changed = state.sentGrade === null || Math.abs(grade - state.sentGrade) >= 0.1;
  if ((changed && now - state.gradeSentAt > 1000) || now - state.gradeSentAt > 5000) {
    state.sentGrade = grade;
    state.gradeSentAt = now;
    state.trainer.setSimulation({
      grade,
      crr: DEFAULT_PARAMS.crr,
      cw: windCoefficient(),
    }).catch((err) => console.warn('setSimulation', err));
  }
}

// ------------------------------------------------------------------ HUD
function formatTime(sec) {
  sec = Math.round(sec);
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

function avgPower(windowMs, now) {
  const h = state.powerHistory;
  while (h.length && now - h[0][0] > 30000) h.shift();
  const recent = h.filter(([t]) => now - t <= windowMs);
  if (!recent.length || now - state.lastDataAt > 3000) return 0;
  return recent.reduce((a, [, w]) => a + w, 0) / recent.length;
}

let etaAt = 0;
function updateHud(now) {
  const r = state.route;
  const p3 = avgPower(3000, now);
  const grade = r.gradeAt(state.distance);
  $('hud-power').textContent = Math.round(p3);
  $('hud-wkg').textContent = (p3 / riderKg()).toFixed(1);
  $('hud-speed').textContent = (state.speed * 3.6).toFixed(1);
  $('hud-cadence').textContent = state.cadence ? Math.round(state.cadence) : '–';
  $('hud-hr').textContent = state.hr ? Math.round(state.hr) : '–';
  $('hud-time').textContent = formatTime(state.elapsed);
  $('hud-grade').textContent = grade.toFixed(1);
  $('grade-badge').style.background = gradeColor(grade);
  const d = Math.min(state.distance, r.length);
  $('hud-dist').textContent = (d / 1000).toFixed(2);
  $('hud-remaining').textContent = ((r.length - d) / 1000).toFixed(1);
  $('hud-elev').textContent = Math.round(r.elevationAt(d));
  let left = 0;
  for (let x = d; x < r.length; x += 20) left += Math.max(0, r.elevationAt(Math.min(r.length, x + 20)) - r.elevationAt(x));
  $('hud-climb-left').textContent = Math.round(left);

  // ETA from the last 30 s average power over the remaining average grade
  if (now - etaAt > 2000) {
    etaAt = now;
    const p30 = avgPower(30000, now);
    const remaining = r.length - d;
    if (p30 > 30 && remaining > 0) {
      const g = ((r.elevationAt(r.length) - r.elevationAt(d)) / remaining) * 100;
      const v = steadySpeed(p30, g, totalMass());
      state.eta = v > 0.3 ? remaining / v : null;
    } else state.eta = null;
    $('hud-eta').textContent = state.eta ? formatTime(state.eta) : '–';
  }
}

// ------------------------------------------------------------------ main loop
let last = performance.now();
let hudAt = 0, mapAt = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const r = state.route;

  if (state.running && r) {
    const grade = r.gradeAt(state.distance);
    if (!state.paused) {
      const power = now - state.lastDataAt < 3000 ? state.power : 0;
      if (now - state.lastDataAt >= 3000) state.cadence = 0;
      state.speed = physics.step(power, grade, dt, { mass: totalMass() });
      state.distance += state.speed * dt;
      state.elapsed += dt;
      if (state.elapsed - state.lastSampleAt >= 1) {
        state.lastSampleAt = Math.floor(state.elapsed);
        recorder.add({
          t: state.lastSampleAt,
          d: Math.min(state.distance, r.length),
          e: r.elevationAt(state.distance),
          power: avgPower(1000, now),
          cadence: state.cadence,
          hr: state.hr,
          speed: state.speed,
        });
      }
      updateResistance(now);
      if (state.distance >= r.length) {
        state.distance = r.length;
        finishRide(true);
      }
    }

    const sv = streetViewActive();
    const showRoad = !(sv && state.svCovered);
    if (sv && state.svMode === 'api') streetView.update(state.distance, { grade, speed: state.speed });
    if (sv && state.svMode === 'embed') streetEmbed.update(state.distance, { grade, speed: state.speed });
    if (showRoad) {
      road.render({ distance: state.distance, cadence: state.paused ? 0 : state.cadence, power: state.power, grade, dt });
    }
    profile.render(state.distance);
    if (now - hudAt > 200) { hudAt = now; updateHud(now); }
    if (now - mapAt > 500) { mapAt = now; minimap.update(state.distance); }
  }
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------------ wiring
function init() {
  loadSettings();
  renderRouteList();
  if (!isBluetoothAvailable()) {
    $('bt-warning').hidden = false;
    $('btn-trainer').disabled = true;
    $('btn-hr').disabled = true;
  }
  $('btn-trainer').addEventListener('click', onConnectTrainer);
  $('btn-hr').addEventListener('click', onConnectHr);
  $('use-sim').addEventListener('change', onToggleSim);
  $('gpx-file').addEventListener('change', onGpx);
  $('btn-free-route').addEventListener('click', onFreeRoute);
  ['free-origin', 'free-destination'].forEach((id) => $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') onFreeRoute(); }));
  $('difficulty').addEventListener('input', (e) => { $('difficulty-label').textContent = e.target.value; state.sentGrade = null; });
  ['rider-kg', 'bike-kg', 'ftp', 'protocol', 'gmaps-key'].forEach((id) => $(id).addEventListener('change', saveSettings));
  document.querySelectorAll('input[name=view]').forEach((el) => el.addEventListener('change', saveSettings));
  $('sim-power').addEventListener('input', (e) => setSimPower(+e.target.value));
  $('btn-start').addEventListener('click', startRide);
  $('btn-pause').addEventListener('click', togglePause);
  $('btn-finish').addEventListener('click', () => state.running && finishRide(false));
  $('btn-view').addEventListener('click', toggleView);
  $('btn-fullscreen').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
  });
  $('btn-export').addEventListener('click', () => recorder.download(state.route.name));
  $('btn-export-fit').addEventListener('click', () => recorder.downloadFit(state.route.name));
  $('btn-again').addEventListener('click', () => { $('summary').hidden = true; $('setup').hidden = false; });

  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    if (e.key === 'ArrowUp') { setSimPower(+$('sim-power').value + 10); e.preventDefault(); }
    if (e.key === 'ArrowDown') { setSimPower(+$('sim-power').value - 10); e.preventDefault(); }
    if (e.key === ' ') { togglePause(); e.preventDefault(); }
    if (e.key === 'v' || e.key === 'V') toggleView();
  });

  // Dev helper: ?demo=<climb-id> starts directly with the simulator
  const demo = new URLSearchParams(location.search).get('demo');
  if (demo) {
    const climb = CLIMBS.find((c) => c.id === demo) || CLIMBS[0];
    $('use-sim').checked = true;
    onToggleSim({ target: $('use-sim') });
    loadClimb(climb, { onLog: log }).then((route) => {
      setRoute(route);
      const dist = parseFloat(new URLSearchParams(location.search).get('km') || '0') * 1000;
      startRide().then(() => { state.distance = dist; });
    });
  }

  requestAnimationFrame(frame);
}

async function toggleView() {
  if (!state.running) return;
  if (state.route?.virtualOnly) { toast('Ruta libre: solo vista virtual (sin fotos del recorrido)'); return; }
  if (state.view === 'streetview') {
    state.view = '3d';
  } else {
    state.view = 'streetview';
    await initStreetView();
  }
  applyView();
  toast(state.view === 'streetview' ? 'Vista: Street View' : 'Vista: carretera 3D');
}

init();
