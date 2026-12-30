import { parse, local } from './util.js';
const flake = (cx, cy, r, w) => {
  let d = '';
  for (let k = 0; k < 6; k++) {
    const t = ((60 * k + 30) * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t), bx = cx + 0.58 * r * c, by = cy + 0.58 * r * s;
    d += `M${cx} ${cy}L${(cx + r * c).toFixed(1)} ${(cy + r * s).toFixed(1)}`;
    for (const q of [-0.87, 0.87]) d += `M${bx.toFixed(1)} ${by.toFixed(1)}L${(bx + 0.36 * r * Math.cos(t + q)).toFixed(1)} ${(by + 0.36 * r * Math.sin(t + q)).toFixed(1)}`;
  }
  return `<path d="${d}" stroke="#5DB7E8" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
};
const CLOUD = '<path d="M10 21 a6 6 0 0 1 .7 -11.9 a8.4 8.4 0 0 1 16 -1.4 a6.7 6.7 0 0 1 -.4 13.3 Z" fill="#1C2930" stroke="#D3DCE1" stroke-width="2" stroke-linejoin="round"/>';
const LOW = `<g transform="translate(-3 6) scale(.92)">${CLOUD}</g>`;
const SUN = '<circle cx="27" cy="8" r="7.5" fill="#FFC83D"/>', MOON = '<path d="M28 0 a8.5 8.5 0 1 0 8 12 a7.2 7.2 0 0 1 -8 -12 Z" fill="#FFE29A"/>';
const drops = '<path d="M12 24 l-2 6 M19 24 l-2 6 M26 24 l-2 6" stroke="#7CCBF2" stroke-width="2.4" stroke-linecap="round"/>';
const LIKELY = new Set(['likely', 'definite', 'occasional', 'numerous', 'widespread', 'categorical', 'frequent', 'intermittent', 'periods', 'areas', 'brief']);
const WET = /snow|rain|sleet|freezing|thunder/;
/** What the sky is doing: the picture to draw and the words for it. */
function read(sky, night) {
  const wet = (sky?.weather ?? []).filter((w) => WET.test(w.what)), light = night ? MOON : SUN, cloud = sky?.cloud ?? 50;
  const snow = wet.find((w) => /snow|sleet/.test(w.what)), rain = wet.find((w) => /rain/.test(w.what)), main = snow ?? rain ?? wet[0];
  if (!main) {
    if (cloud < 25) return { svg: night ? '<path d="M22 4 a12 12 0 1 0 11 17 a10 10 0 0 1 -11 -17 Z" fill="#FFE29A"/>' : '<circle cx="18" cy="16" r="10" fill="#FFC83D"/>', words: night ? 'Clear' : 'Sunny' };
    return cloud < 70 ? { svg: light + LOW, words: night ? 'Some clouds' : 'Partly sunny' } : { svg: CLOUD, words: 'Cloudy' };
  }
  const likely = LIKELY.has(main.how_likely), hard = main.how_hard === 'heavy', name = snow && rain ? 'Snow and rain' : snow ? 'Snow' : rain ? 'Rain' : 'Storms';
  if (!likely) return { svg: (cloud < 90 ? light + LOW : CLOUD) + (snow ? flake(14, 29.5, 4.4, 1.5) : drops), words: `Maybe ${name.toLowerCase()}` };
  if (!snow) return { svg: CLOUD + drops, words: hard ? 'Heavy rain' : 'Rain' };
  if (rain) return { svg: CLOUD + '<path d="M12 24 l-2 6" stroke="#7CCBF2" stroke-width="2.4" stroke-linecap="round"/>' + flake(23, 27, 4.6, 1.5), words: name };
  return main.how_hard === 'heavy' || main.how_hard === 'moderate' ? { svg: CLOUD + flake(11, 25, 4.6, 1.5) + flake(19, 20, 4.6, 1.5) + flake(26, 26, 4.6, 1.5), words: hard ? 'Heavy snow' : 'Snow' } : { svg: flake(18, 16, 13, 2), words: 'Snow' };
}
const icon = (s) => `<svg aria-hidden="true" width="34" height="32" viewBox="0 0 36 33">${s}</svg>`;
const deg = (n) => (n == null ? '&ndash;' : `${n}°`);
export function days(host, f) {
  if (!f) { host.innerHTML = ''; return; }
  const today = local().date;
  host.innerHTML = f.days.map((d) => {
    const at = new Date(`${d.date}T12:00:00Z`), a = read(d.day, false), b = read(d.night, true), n = d.snow_in;
    const name = d.date === today ? 'Today' : `${at.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })} ${at.getUTCDate()}`;
    const words = n >= 8 ? 'Heavy snow' : a.words, amount = n >= 1 ? `${Math.round(n)}"` : n >= 0.1 ? '<1"' : '0"';
    return `<div class="day"><div class="d">${name}</div><div class="icons">${icon(a.svg)}${icon(b.svg)}</div><div class="c">${words}</div><div class="t">${deg(d.high)} <i>|</i> ${deg(d.low)}</div><div class="s">${d.chance ?? '&ndash;'}% <b>${amount}</b></div></div>`;
  }).join('');
}
export function chart(host, f) {
  if (!f?.hourly?.length) { host.innerHTML = ''; return; }
  const W = 744, H = 84, t0 = parse(f.hourly.find((h) => h.t.startsWith(local().date))?.t ?? f.hourly[0].t), begin = t0.getTime() - local(t0).hour * 3600e3;
  const X = (t) => ((t - begin) / (168 * 3600e3)) * W;
  const pts = f.hourly.map((h) => ({ x: X(parse(h.t).getTime() + 18e5), hour: local(parse(h.t)).hour, d: h.t.slice(0, 10), temp: h.temp, p: h.chance, wind: h.wind })).filter((p) => p.x >= 0 && p.x <= W + 5);
  const temps = pts.map((p) => p.temp).filter((v) => v != null), lo = Math.min(...temps) - 4, hi = Math.max(...temps) + 6;
  const wTop = Math.max(40, ...pts.map((p) => p.wind ?? 0)) + 5, yW = (v) => H - 4 - (v / wTop) * (H - 18);
  const yT = (v) => H - 8 - ((v - lo) / (hi - lo)) * (H - 22), yP = (v) => H - (v / 100) * (H - 10), n = (v) => v.toFixed(1);
  // The forecast gives one chance per 6-hour block; joining block centers reads as a smooth curve.
  const blocks = [];
  for (const p of pts) { if (p.p == null) continue; const b = blocks.at(-1); if (b && b.p === p.p && b.xs.length < 6) b.xs.push(p.x); else blocks.push({ p: p.p, xs: [p.x] }); }
  const rain = blocks.map((b) => [(b.xs[0] + b.xs.at(-1)) / 2, b.p]);
  if (rain.length) { rain.unshift([pts[0].x, rain[0][1]]); rain.push([pts.at(-1).x, rain.at(-1)[1]]); }
  const path = (a, y) => a.map(([x, v]) => `${n(x)} ${n(y(v))}`).join(' L');
  let back = '', dots = '';
  for (let d = 0; d < 7; d++) {
    back += `<rect x="${n(X(begin + (d * 24 + 7.33) * 3600e3))}" width="${n((9.44 / 168) * W)}" height="${H}" fill="#fff" fill-opacity=".09"/>` + (d ? `<path d="M${n((d / 7) * W)} 0V${H}" stroke="#fff" stroke-opacity=".3"/>` : '');
    const a = pts.filter((p) => p.x >= ((d * 24 + 7) / 168) * W && p.x < ((d * 24 + 19) / 168) * W && p.temp != null), b = pts.filter((p) => p.x >= ((d * 24 + 19) / 168) * W && p.x < ((d * 24 + 33) / 168) * W && p.temp != null);
    for (const q of [a.length && a.reduce((m, p) => (p.temp > m.temp ? p : m)), b.length && b.reduce((m, p) => (p.temp < m.temp ? p : m))]) if (q) dots += `<circle cx="${n(q.x)}" cy="${n(yT(q.temp))}" r="3.4" fill="#1C2930" stroke="#FF8D85" stroke-width="2"/>`;
  }
  const grid = [25, 50, 75, 100].map((v) => `<path d="M0 ${n(yP(v))}H${W}" stroke="#fff" stroke-opacity=".28" stroke-dasharray="4 6"/>`).join('');
  const wl = pts.filter((p) => p.wind != null).map((p) => [p.x, p.wind]);
  const wind = wl.length > 1 ? `<path d="M${path(wl, yW)}" fill="none" stroke="#C3B5F7" stroke-width="2" stroke-linejoin="round"/>` : '';
  const area = rain.length ? `<path d="M${n(rain[0][0])} ${H} L${path(rain, yP)} L${n(rain.at(-1)[0])} ${H}Z" fill="#5DB7E8" fill-opacity=".3"/><path d="M${path(rain, yP)}" fill="none" stroke="#7CCBF2" stroke-width="2.2" stroke-linejoin="round"/>` : '';
  host.innerHTML = `<svg role="img" aria-label="Chance of snow, temperature and wind by hour for seven days" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${back}${area}${grid}<path d="M${path(pts.filter((p) => p.temp != null).map((p) => [p.x, p.temp]), yT)}" fill="none" stroke="#FF8D85" stroke-width="2.4" stroke-linejoin="round"/>${wind}${dots}<path d="M${n(X(Date.now()))} 0V${H}" stroke="#fff" stroke-width="2"/></svg>`;
}
