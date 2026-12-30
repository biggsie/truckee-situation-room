export const TZ = 'America/Los_Angeles';
export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (o) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, ...o });
const T = fmt({ hour: 'numeric', minute: '2-digit' }), DAY = fmt({ weekday: 'long', month: 'long', day: 'numeric' }), BRIEF = fmt({ weekday: 'short', month: 'short', day: 'numeric' });
const WD = fmt({ weekday: 'long' }), SHORT = fmt({ month: 'short', day: 'numeric' });
const PARTS = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const parse = (s) => new Date(String(s).replace(/([+-]\d\d)(\d\d)$/, '$1:$2'));
export const time = (d) => T.format(d);
export const longDay = (d) => DAY.format(d);
export const briefDay = (d) => BRIEF.format(d);
export const weekday = (d) => WD.format(d);
export const shortDate = (d) => SHORT.format(d);
/** Date and clock in Truckee, whatever time zone the device is set to. */
export function local(d = new Date()) {
  const p = Object.fromEntries(PARTS.formatToParts(d).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: +p.hour + p.minute / 60 };
}
/** "7 AM", "1:44 PM", or with the day when it is not today. */
export function stamp(s) {
  const d = parse(s), t = time(d).replace(':00', '');
  return local(d).date === local().date ? t : `${shortDate(d)}, ${t}`;
}
export function until(s) {
  const d = parse(s), t = time(d).replace(':00', '');
  return local(d).date === local().date ? t : `${t} ${weekday(d)}`;
}
export const store = {
  get(k, or) { try { return JSON.parse(localStorage.getItem('sr.' + k)) ?? or; } catch { return or; } },
  set(k, v) { try { localStorage.setItem('sr.' + k, JSON.stringify(v)); } catch { /* storage off */ } },
};
/** How old a reading is: "Now", "23M ago", "3H ago", "2D ago". */
export function ago(s) {
  const m = Math.floor((Date.now() - parse(s).getTime()) / 60e3);
  if (!(m >= 1)) return 'Now';
  if (m < 60) return `${m}M ago`;
  const h = Math.floor(m / 60);
  return h < 48 ? `${h}H ago` : `${Math.floor(h / 24)}D ago`;
}
/** Settings every device shares (data/site-config.json), loaded once. */
let site;
export function siteConfig() {
  site ??= fetch(`data/site-config.json?t=${Math.floor(Date.now() / 3600e3)}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  return site;
}
