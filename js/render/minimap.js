// Mini map (Leaflet + OpenStreetMap tiles) showing the route and the rider.

export class MiniMap {
  constructor(el) {
    this.el = el;
    this.map = null;
  }

  setRoute(route) {
    if (typeof L === 'undefined') return;
    if (!route.hasGeo) { this.el.hidden = true; return; }
    this.el.hidden = false;
    if (!this.map) {
      this.map = L.map(this.el, { zoomControl: false, attributionControl: true, dragging: true, scrollWheelZoom: true });
      L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
        maxZoom: 17,
        attribution: '© OpenStreetMap, SRTM | © OpenTopoMap',
      }).addTo(this.map);
    }
    if (this.line) this.line.remove();
    if (this.marker) this.marker.remove();
    const latlngs = route.coords.map((c) => [c.lat, c.lon]);
    this.line = L.polyline(latlngs, { color: '#ff1744', weight: 4, opacity: 0.85 }).addTo(this.map);
    this.marker = L.circleMarker(latlngs[0], { radius: 7, color: '#fff', weight: 2, fillColor: '#1e88e5', fillOpacity: 1 }).addTo(this.map);
    const refit = () => { this.map.invalidateSize(); this.map.fitBounds(this.line.getBounds(), { padding: [10, 10] }); };
    setTimeout(refit, 50);
    setTimeout(refit, 600); // containers that were hidden when the map was created
    this.route = route;
    this.lastPan = 0;
  }

  update(distance) {
    if (!this.map || !this.route || !this.route.hasGeo) return;
    const p = this.route.positionAt(distance);
    this.marker.setLatLng([p.lat, p.lon]);
  }
}
