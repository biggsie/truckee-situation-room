import { $, esc, parse, stamp, weekday } from './util.js';
const ASPECTS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const BANDS = [['above', 'Above treeline'], ['near', 'Near treeline'], ['below', 'Below treeline']];
const FILL = { 1: '#50B848', 2: '#FFF200', 3: '#F7941E', 4: '#D5161D', 5: '#17181A' };
/** Center ring is above treeline, outer ring is below it. Cells take the color of that elevation's rating. */
function rose(problem, danger) {
  const R = [0, 19, 37, 55], cx = 75, cy = 67, on = new Set(problem.where.map(([a, b]) => `${a} ${b}`));
  const P = (r, t) => `${(cx + r * Math.cos(t)).toFixed(1)} ${(cy + r * Math.sin(t)).toFixed(1)}`;
  let g = '';
  BANDS.forEach(([band], k) => ASPECTS.forEach((a, i) => {
    const t0 = ((i * 45 - 112.5) * Math.PI) / 180, t1 = t0 + Math.PI / 4, r0 = R[k], r1 = R[k + 1];
    const fill = on.has(`${a} ${band}`) ? FILL[danger?.[band]?.level] ?? '#8FA3AF' : '#EDF1F3';
    g += `<path d="M${P(r0, t0)} L${P(r1, t0)} A${r1} ${r1} 0 0 1 ${P(r1, t1)} L${P(r0, t1)}${r0 ? ` A${r0} ${r0} 0 0 0 ${P(r0, t0)}` : ''} Z" fill="${fill}" stroke="#73848C"/>`;
  }));
  const label = `${problem.name}: ${problem.where.map(([a, b]) => `${a} ${b} treeline`).join(', ')}`;
  return `<svg role="img" aria-label="${esc(label)}" width="138" height="126" viewBox="0 0 150 137">${g}<g font-family="Figtree, Arial, sans-serif" font-size="13" font-weight="700" fill="#42525A" text-anchor="middle"><text x="75" y="9">N</text><text x="75" y="134">S</text><text x="11" y="71.5">W</text><text x="139" y="71.5">E</text></g></svg>`;
}
const size = (s) => (s?.length > 1 && s[0] !== s[1] ? `size ${s[0]} to ${s[1]}` : `size ${s?.[0] ?? '?'}`);
export function avalanche(entry, src) {
  const d = entry?.data;
  if (!d) { $('av').innerHTML = '<p class="none">No forecast right now</p>'; return; }
  const expired = Date.now() > parse(d.expires).getTime() + 3600e3 * 4;
  src('av-src', entry, `Sierra Avalanche Center, ${stamp(d.published)}`, 180);
  const cell = (day, band) => { const r = d.danger[day]?.[band] ?? {}; return `<td><span class="lvl l${r.level > 0 ? r.level : 0}">${r.level > 0 ? `${r.level} ${r.name}` : 'No rating'}</span></td>`; };
  const day = parse(d.published), next = new Date(day.getTime() + 864e5);
  $('av').innerHTML = `<table><thead><tr><th></th><th scope="col">${expired ? weekday(day) : 'Today'}</th><th scope="col">${weekday(next)}</th></tr></thead><tbody>${BANDS.map(([b, n]) => `<tr><th scope="row">${n}</th>${cell('current', b)}${cell('tomorrow', b)}</tr>`).join('')}</tbody></table>`
    + (d.problems.length ? `<div class="roses">${d.problems.slice(0, 2).map((p) => `<div><b>${esc(p.name[0] + p.name.slice(1).toLowerCase())}</b><span>${esc(p.likelihood[0].toUpperCase() + p.likelihood.slice(1))}, ${size(p.size)}</span>${rose(p, d.danger.current)}</div>`).join('')}</div><div class="rosekey">${d.problems.length > 2 ? `Also: ${esc(d.problems.slice(2).map((p) => p.name.toLowerCase()).join(', '))}. ` : ''}Center is above treeline, outer ring is below it</div>` : '<p class="none">No avalanche problems listed</p>');
}
