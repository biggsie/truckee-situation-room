// Two small Google maps, one for each direction, between this place and its resort. The key
// lives only on this device, and Google's answers are drawn and then dropped, never saved.
import { $, store, local, time, ago, siteConfig } from './util.js';
import { HERE } from './places.js';
const COLOR = { NORMAL: '#1E9E57', SLOW: '#F4B400', TRAFFIC_JAM: '#D93025' };
const STYLE = [{ featureType: 'poi', stylers: [{ visibility: 'off' }] }, { featureType: 'transit', stylers: [{ visibility: 'off' }] }, { featureType: 'administrative.neighborhood', stylers: [{ visibility: 'off' }] }];
const cards = [...document.querySelectorAll('.traffic')], maps = {};
export const trafficNow = {};
let loading, last = 0, openSettings = () => {}, shared = null;
// This device's own key wins; otherwise the board's shared key.
const mapsKey = () => settings().maps || shared;

const settings = () => store.get('settings', {});
const month = () => local().date.slice(0, 7);
export const used = () => { const u = store.get('calls', {}); return u.month === month() ? u.n : 0; };
const count = () => store.set('calls', { month: month(), n: used() + 1 });
export const cap = () => settings().cap ?? 1000;

function google_() {
  loading ??= new Promise((ok, no) => {
    window.__mapsReady = () => ok(window.google.maps);
    window.gm_authFailure = () => { cards.forEach((c) => say(c, '--', 'Google refused the key')); };
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(mapsKey())}&v=weekly&loading=async&callback=__mapsReady`;
    s.onerror = () => { loading = null; no(new Error('Google Maps did not load')); };
    document.head.append(s);
  });
  return loading;
}
const checked = {}; // way -> { at, delay } from the last good update
function say(card, mins, sub) {
  card.querySelector('.mins').innerHTML = mins === '--' ? '&ndash;' : `${mins}<small>min</small>`;
  card.querySelector('.sub').textContent = sub;
}
/** "No delays, 4M ago": how old each drive time is, kept current every minute. */
function ages() {
  for (const c of cards) { const k = checked[c.dataset.way]; if (k) c.querySelector('.sub').textContent = `${k.delay}, ${ago(k.at)}`; }
}
setInterval(ages, 60e3);
function prompt(card, text, act) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = text; b.onclick = act;
  card.querySelector('.map').replaceChildren(b);
}
async function draw(card) {
  const way = card.dataset.way, host = card.querySelector('.map'), gm = await google_();
  const [{ Map, Polyline }, { Route }] = await Promise.all([gm.importLibrary('maps'), gm.importLibrary('routes')]);
  const ends = [HERE.from, HERE.to];
  if (way === 'back') ends.reverse();
  count();
  const { routes } = await Route.computeRoutes({
    origin: ends[0], destination: ends[1], travelMode: 'DRIVING', routingPreference: 'TRAFFIC_AWARE',
    extraComputations: ['TRAFFIC_ON_POLYLINE'], fields: ['durationMillis', 'staticDurationMillis', 'distanceMeters', 'speedPaths', 'path', 'viewport'],
  });
  const r = routes?.[0];
  if (!r) throw new Error('No route found');
  let m = maps[way];
  if (!m) {
    host.replaceChildren();
    m = maps[way] = { map: new Map(host, { disableDefaultUI: true, gestureHandling: 'none', keyboardShortcuts: false, clickableIcons: false, styles: STYLE, center: { lat: 39.27, lng: -120.22 }, zoom: 11 }), lines: [] };
  }
  m.lines.forEach((l) => l.setMap(null));
  m.lines = [new Polyline({ map: m.map, path: r.path, strokeColor: '#fff', strokeWeight: 10, zIndex: 1 })];
  const parts = r.speedPaths?.length ? r.speedPaths : [{ path: r.path, speed: 'NORMAL' }];
  for (const p of parts) m.lines.push(new Polyline({ map: m.map, path: p.path, strokeColor: COLOR[p.speed] ?? COLOR.NORMAL, strokeWeight: 6, zIndex: p.speed === 'TRAFFIC_JAM' ? 4 : p.speed === 'SLOW' ? 3 : 2 }));
  m.map.fitBounds(r.viewport, 14);
  const mins = Math.round(r.durationMillis / 60000), extra = mins - Math.round(r.staticDurationMillis / 60000);
  checked[way] = { at: new Date().toISOString(), delay: extra >= 3 ? `+${extra} min` : 'No delays' };
  say(card, mins, `${checked[way].delay}, Now`);
  trafficNow[way === 'out' ? `${HERE.name} to ${HERE.resort}` : `${HERE.resort} to ${HERE.name}`] = { minutes: mins, minutes_without_traffic: mins - extra, checked: time(new Date()) };
}
export async function traffic(force = false) {
  shared ??= (await siteConfig()).maps_key || null;
  const h = local().hour, touched = store.get('touched', 0);
  if (!mapsKey()) { cards.forEach((c) => { say(c, '--', 'Needs setup'); prompt(c, 'Add your Google Maps key', openSettings); }); return; }
  const busy = (h >= 6 && h < 10) || (h >= 14 && h < 18), every = busy ? 10 : 30;
  if (!force) {
    if (document.hidden || h < 6 || h >= 20 || Date.now() - last < every * 60e3 - 15e3) return;
    if (Date.now() - touched > 36 * 3600e3) { cards.forEach((c) => c.querySelector('.sub').textContent = 'Paused, tap the board'); return; }
  }
  if (used() + 2 > cap()) { cards.forEach((c) => c.querySelector('.sub').textContent = 'Monthly limit reached'); return; }
  last = Date.now();
  for (const c of cards) {
    try { await draw(c); } catch (e) { console.warn('traffic', e); c.querySelector('.sub').textContent = 'Update failed'; if (!maps[c.dataset.way]) c.querySelector('.mins').innerHTML = '&ndash;'; }
  }
}
export function onSettings(fn) { openSettings = fn; }
export function resetTraffic() { last = 0; for (const k in maps) delete maps[k]; }
