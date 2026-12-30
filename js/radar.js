// National Weather Service radar, looped over the last hour.
import { time } from './util.js';
const WMS = 'https://opengeo.ncep.noaa.gov/geoserver/conus/conus_bref_qcd/ows?service=WMS&version=1.1.1&request=GetMap&layers=conus_bref_qcd&styles=&format=image/png&transparent=true&srs=EPSG:4326';
const STEP = 10 * 60e3, FRAMES = 7, LAG = 4 * 60e3, STRETCH = 1.292; // one degree north is 1.29 degrees east here
const LAKE = [[-120.14, 39.172], [-120.085, 39.215], [-120.027, 39.237], [-119.955, 39.235], [-119.93, 39.198], [-119.94, 39.09], [-119.95, 39.005], [-119.95, 38.96], [-119.985, 38.945], [-120.04, 38.937], [-120.085, 38.96], [-120.095, 38.998], [-120.122, 39.037], [-120.16, 39.085], [-120.155, 39.138]];
const LINES = {
  state: [[-120, 42], [-120, 39], [-118, 37.51]],
  i80: [[-122.3, 38.1], [-121.74, 38.54], [-121.494, 38.6], [-121.29, 38.75], [-121.077, 38.897], [-120.953, 39.1], [-120.672, 39.297], [-120.46, 39.32], [-120.325, 39.342], [-120.183, 39.328], [-120.021, 39.395], [-119.988, 39.518], [-119.814, 39.53], [-119.25, 39.608], [-118.6, 40.0]],
  us50: [[-121.494, 38.57], [-121.1, 38.66], [-120.798, 38.73], [-120.297, 38.775], [-120.03, 38.813], [-119.985, 38.94], [-119.95, 38.96], [-119.93, 39.08], [-119.767, 39.164]],
};
const PLACES = [['Truckee', -120.19, 39.328, 'top'], ['Serene Lakes', -120.383, 39.299, 'left'], ['Palisades', -120.235, 39.196, 'left'], ['Reno', -119.81, 39.53, 'right'], ['Auburn', -121.077, 38.897, 'left'], ['Sacramento', -121.49, 38.58, 'left'], ['South Lake', -119.985, 38.93, 'right'], ['Quincy', -120.947, 39.937, 'top'], ['Carson City', -119.767, 39.164, 'right']];

export function radar(host, lonSpan, center = [-120.33, 39.29], home = 'Truckee') {
  const scope = host.querySelector('.scope'), when = host.querySelector('.when');
  let base = 0, shots = [], at = 0, timer = 0;
  function build() {
    const w = scope.clientWidth, h = scope.clientHeight;
    if (!w || !h) return;
    const newest = Math.floor((Date.now() - LAG) / STEP) * STEP;
    if (newest === base) return;
    base = newest;
    const perLon = w / lonSpan, perLat = perLon * STRETCH, west = center[0] - lonSpan / 2, north = center[1] + h / perLat / 2;
    const X = (lon) => ((lon - west) * perLon).toFixed(1), Y = (lat) => ((north - lat) * perLat).toFixed(1);
    const line = (p) => 'M' + p.map(([a, b]) => `${X(a)} ${Y(b)}`).join(' L');
    const big = w > 600, size = big ? 18 : 13;
    const box = [west, north - h / perLat, west + lonSpan, north].map((n) => n.toFixed(4)).join(',');
    const labels = PLACES.filter(([n]) => n === home || (big ? !(home === 'Serene Lakes' && n === 'Palisades') : ['Reno', 'Auburn', 'South Lake'].includes(n))).map(([n, lon, lat, side]) => {
      const dx = side === 'left' ? -8 : side === 'right' ? 8 : 0, dy = side === 'top' ? -9 : size / 3, mine = n === home;
      return `<circle cx="${X(lon)}" cy="${Y(lat)}" r="${mine ? 5 : 3.2}" fill="${mine ? '#D5161D' : '#17242B'}" stroke="#fff" stroke-width="1.5"/><text x="${+X(lon) + dx}" y="${+Y(lat) + dy}" text-anchor="${side === 'left' ? 'end' : side === 'right' ? 'start' : 'middle'}" font-size="${mine ? size + 2 : size}" font-weight="${mine ? 800 : 700}">${n}</text>`;
    }).join('');
    const svg = (inner) => `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${inner}</svg>`;
    const holder = document.createElement('div');
    holder.innerHTML = svg(`<path d="${line(LAKE)} Z" fill="#A9CFE3"/>`);
    const next = [];
    for (let i = FRAMES - 1; i >= 0; i--) {
      const t = base - i * STEP, img = new Image();
      img.alt = '';
      img.src = `${WMS}&bbox=${box}&width=${Math.round(w * 1.5)}&height=${Math.round(h * 1.5)}&time=${new Date(t).toISOString()}`;
      img.onload = () => show();
      holder.append(img);
      next.push({ t, img });
    }
    holder.insertAdjacentHTML('beforeend', svg(`<path d="${line(LAKE)} Z" fill="none" stroke="#2C6E93" stroke-width="1.5"/><path d="${line(LINES.state)}" fill="none" stroke="#42525A" stroke-width="1.2" stroke-dasharray="5 4"/><g fill="none" stroke="#17242B" stroke-opacity=".55" stroke-width="${big ? 2.5 : 1.8}"><path d="${line(LINES.i80)}"/><path d="${line(LINES.us50)}"/></g><g font-family="Figtree, Arial, sans-serif" fill="#17242B" stroke="#fff" stroke-width="3.5" stroke-linejoin="round" paint-order="stroke">${labels}</g>`));
    scope.replaceChildren(...holder.children);
    shots = next; at = shots.length - 1; show();
  }
  function show() {
    shots.forEach((s, i) => s.img.classList.toggle('show', i === at && s.img.naturalWidth > 0));
    if (shots[at]) when.textContent = time(new Date(shots[at].t));
  }
  function tick() {
    const ready = shots.map((s, i) => (s.img.complete && s.img.naturalWidth ? i : -1)).filter((i) => i >= 0);
    if (ready.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) { at = ready[(ready.indexOf(at) + 1) % ready.length]; show(); }
    timer = setTimeout(tick, at === shots.length - 1 ? 2600 : 550);
  }
  return {
    start() { build(); clearTimeout(timer); tick(); },
    stop() { clearTimeout(timer); },
    refresh: build,
  };
}
