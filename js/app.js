import { $, esc, parse, time, local, until, store, ago } from './util.js';
import { radar } from './radar.js';
import { traffic, onSettings, resetTraffic, used, cap } from './traffic.js';
import { setupAsk } from './ask.js';
import './track.js';
import { days, chart } from './forecast.js';
import { avalanche } from './avalanche.js';
import { setupReader } from './reader.js';
import { HERE, KEY, PLACES, view, go } from './places.js';
let raw = {}, board = {};

// ------------------------------------------------------------ frame
// On a phone the boxes stack in one scrolling column (see the CSS); otherwise the whole
// board scales to fit the screen.
const narrow = matchMedia('(max-width: 760px)');
function fit() {
  if (narrow.matches) { $('board').style.transform = ''; return; }
  const s = Math.min(innerWidth / 1180, innerHeight / 820);
  $('board').style.transform = `scale(${s}) translate(-50%, -50%)`;
}
function clock() {
  $('clock').textContent = time(new Date());
}
/** Shows how old a source's reading is, in red once we have not been able to refresh it for a while. */
function src(id, entry, text, maxMinutes = 45) {
  const old = !entry?.checked || Date.now() - parse(entry.checked) > maxMinutes * 60e3;
  $(id).innerHTML = old && entry?.checked ? `<span class="old">Checked ${ago(entry.checked)}</span>` : esc(text);
}

// ------------------------------------------------------------ top strip
function outside(c) {
  const d = c?.data;
  $('outside').textContent = d?.temp == null ? '' : `${d.temp}° out${d.feels_like != null && d.temp - d.feels_like >= 3 ? `, feels like ${d.feels_like}°` : ''}`;
}
const RANK = ['Extreme', 'Severe', 'Moderate', 'Minor'];
function alerts(a) {
  const list = [...(a?.data?.alerts ?? [])].sort((x, y) => (/Warning/.test(y.event) - /Warning/.test(x.event)) || RANK.indexOf(x.severity) - RANK.indexOf(y.severity));
  $('alert').classList.toggle('on', list.length > 0);
  if (!a?.data) { $('alert').innerHTML = '<div class="small">Weather alerts unavailable</div>'; return; }
  const [one, ...rest] = list, names = [...new Set(rest.map((x) => x.event))].filter((n) => n !== one.event);
  $('alert').classList.toggle('long', !!one && `${one.event} until ${until(one.ends ?? '')}`.length > 30);
  $('alert').innerHTML = one ? `<div class="big">${esc(one.event)}${one.ends ? ` until ${until(one.ends)}` : ''}</div>${names.length ? `<div class="small">Also: ${esc(names.join(', '))}</div>` : ''}` : '<div class="big">No weather alerts</div>';
}
const CHAINS = { 'R-0': 'No chains needed', 'R-1': 'Snow tires OK', 'R-1 MODIFIED': 'Chains for trailers', 'R-2': '4WD with snow tires OK', 'R-3': 'Chains on every car', ESC: 'CHP escort', VM: 'Metering cars', W: 'Snow on the road' };
function roads(r, o40) {
  const d = r?.data, w89 = d?.highway_89 ?? {}, order = Object.keys(CHAINS);
  if (o40) {
    const x = o40.data;
    $('road89').innerHTML = `<div class="strong">Old 40 ${x && !x.open ? '<span class="pill shut">Closed</span>' : ''}</div><div>${!x ? 'No report' : x.open ? 'Open from Truckee' : 'Closed from Truckee'}</div>`;
    $('road89').title = x?.detail ?? '';
  }
  const ways = [w89.to_palisades, w89.to_house].filter(Boolean), shut = ways.find((x) => x.closed);
  const worst = ways.sort((a, b) => order.indexOf(b.status) - order.indexOf(a.status))[0];
  if (!o40) $('road89').innerHTML = !d ? '<div class="strong">Highway 89</div><div>No report</div>' : `<div class="strong">Highway 89 ${shut ? '<span class="pill shut">Closed</span>' : ''}</div><div>${shut ? esc(shut.status === 'HT' ? 'Traffic held' : 'Closed to traffic') : esc(CHAINS[worst.status] ?? worst.status)}</div>`;
  const way = (n, x) => `<div class="way" title="${esc(x?.why ?? '')}"><span>I-80 ${n}</span>${!x ? '<span>No report</span>' : x.open ? '<span class="pill open">Open</span>' : '<span class="pill shut">Closed</span>'}</div>`;
  $('i80').innerHTML = way('west', d?.i80?.westbound) + way('east', d?.i80?.eastbound);
}

// ------------------------------------------------------------ lifts
const WORDS = { Hold: 'On hold', 'On Hold': 'On hold', 'Windy Conditions': 'Open, windy', 'Open to Mid-Station Only': 'To mid', 'Wind Closure': 'Closed, wind', Scheduled: 'Planned', 'Anticipated Weather Impact': 'May not open' };
function lifts(entry) {
  const d = entry?.data;
  if (!d) { $('lifts').innerHTML = '<p class="none">No lift report yet</p>'; return; }
  const plan = d.showing === 'plan', hour = local().hour;
  src('lift-src', entry, plan ? `${hour >= 12 ? "Tomorrow's" : "Today's"} plan, ${ago(d.as_of)}` : `${HERE.resort}, ${ago(d.as_of)}`);
  const col = (side, name) => {
    const l = d.lifts.filter((x) => x.side === side), n = l.filter((x) => x.state === (plan ? 'planned' : 'open') || x.state === 'open').length;
    return `<div class="lifthead"><b>${name}</b><span><b>${n}</b> of ${l.length} ${plan ? 'planned' : 'open'}</span></div>` + l.map((x) => `<div class="lift ${x.state}${x.state === 'open' && x.status !== 'Open' ? ' limited' : ''}"><i></i><span>${esc(x.name)}</span><em>${esc(WORDS[x.status] ?? x.status)}</em></div>`).join('');
  };
  const verb = (c) => (c.to === 'hold' ? (c.status === 'Delayed' ? 'delayed' : 'on wind hold') : c.to === 'open' ? 'opened' : 'closed');
  const seen = d.changes.filter((c) => c.lift && !(c.to === 'open' && c.from === 'planned')).reverse().slice(0, 8);
  const log = seen.length ? `<div class="changes"><b>Changes today</b>${seen.map((c) => `<div><span>${time(parse(c.time)).replace(/ [AP]M/, '')}</span> ${esc(c.lift)} ${verb(c)}</div>`).join('')}</div>` : '';
  const [[a, an], [b, bn]] = HERE.sides;
  $('lifts').innerHTML = `<div>${col(a, an)}</div><div>${col(b, bn)}${log}</div>`;
}

// A notice from the Palisades operations blog, shown only while a day it covers is today or later.
function notice(entry) {
  const n = entry?.data, box = $('lift-notice');
  const show = KEY === 'tahoe-donner' && n?.notice && (n.dates ?? []).some((d) => d >= local().date);
  box.hidden = !show; $('lift-box').classList.toggle('has-notice', !!show);
  if (show) box.innerHTML = `<b>${esc(n.notice)}</b> <span>Palisades blog, ${ago(n.seen ?? n.issued)}</span>`;
}

// ------------------------------------------------------------ written forecasts
const bold = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
function written(b) {
  const o = b.opensnow, n = b.nws_discussion;
  src('os-src', o, o?.data ? `Bryan Allegretto, ${ago(o.data.issued)}` : '', 180);
  $('os').innerHTML = o?.data ? (o.data.summary ? bold(o.data.summary) : `Today's post: <b>${esc(o.data.title)}</b>. The summary needs a Claude API key in the repository's secrets.`) : 'No post yet.';
  src('nws-src', n, n?.data ? ago(n.data.issued) : '', 180);
  $('nws').innerHTML = n?.data ? bold(n.data.summary || n.data.opening) : 'No discussion yet.';
}

// ------------------------------------------------------------ data
function render() {
  board = view(raw);
  outside(board.current); alerts(board.alerts); roads(board.roads, KEY === 'serene-lakes' ? (board.old_40 ?? {}) : null); lifts(board.lifts); notice(board.palisades_notice);
  avalanche(board.avalanche, src);
  src('fc-src', board.forecast, board.forecast?.data ? `NWS, ${ago(board.forecast.data.as_of)}` : 'NWS', 90);
  days($('days'), board.forecast?.data); chart($('chart'), board.forecast?.data);
  written(board);
}
async function load() {
  try {
    const r = await fetch(`data/board.json?t=${Math.floor(Date.now() / 60e3)}`, { cache: 'no-store' });
    if (r.ok) raw = await r.json();
  } catch { /* offline: keep showing the last reading, marked old */ }
  render();
}

// ------------------------------------------------------------ settings, wake lock, start
function openSettings() {
  const s = store.get('settings', {}), f = $('settings-form');
  f.maps.value = s.maps ?? ''; f.claude.value = s.claude ?? ''; f.cap.value = s.cap ?? 1000;
  $('usage').textContent = `${used()} of ${cap()} traffic checks used this month. Google includes 1,000 a month at no charge, and each update uses 2.`;
  $('settings').showModal();
}
$('settings-form').addEventListener('submit', () => {
  const f = $('settings-form');
  store.set('settings', { ...store.get('settings', {}), maps: f.maps.value.trim(), claude: f.claude.value.trim(), cap: Math.max(0, +f.cap.value || 0) });
  resetTraffic();
  if (window.google?.maps) location.reload(); else traffic(true);
});
document.querySelectorAll('dialog .close').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
document.querySelector('.now').addEventListener('click', (e) => { if (!e.target.closest('button')) openSettings(); });

let lock;
async function awake() { try { if (!document.hidden && (!lock || lock.released)) lock = await navigator.wakeLock?.request('screen'); } catch { /* not allowed yet */ } }
addEventListener('pointerdown', () => { const was = store.get('touched', 0); store.set('touched', Date.now()); awake(); if (Date.now() - was > 36 * 3600e3) traffic(true); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { awake(); load(); traffic(); small.start(); } else small.stop(); });

const small = radar($('radar'), 2.6, HERE.radar.center, HERE.radar.home), big = radar($('radar-big'), 5, HERE.radar.center, HERE.radar.home);
$('radar').onclick = () => { $('radar-big').showModal(); big.start(); };
$('radar-big').addEventListener('close', () => big.stop());
onSettings(openSettings);
setupReader(() => board);
setupAsk(() => board, openSettings);
addEventListener('resize', fit);

// ------------------------------------------------------------ place
$('place-name').textContent = HERE.name;
document.title = `${HERE.name} situation room`;
$('app-title').content = HERE.short;
$('manifest').href = HERE.manifest;
document.querySelector('.traffic.out h2').textContent = `To ${HERE.resort}`;
$('place').onclick = () => $('picker').showModal();
for (const b of document.querySelectorAll('#picker [data-loc]')) {
  b.classList.toggle('on', b.dataset.loc === KEY);
  b.onclick = () => (b.dataset.loc === KEY ? $('picker').close() : go(b.dataset.loc));
}
$('picker').addEventListener('click', (e) => { if (e.target === $('picker')) $('picker').close(); });
fit(); clock(); load(); awake(); small.start(); traffic();
setInterval(clock, 1000);
setInterval(() => { load(); small.refresh(); traffic(); }, 60e3);
// Pick up new versions of the page overnight.
setInterval(() => { const h = local().hour; if (h >= 3 && h < 3.02 && !document.querySelector('dialog[open]')) location.reload(); }, 70e3);
