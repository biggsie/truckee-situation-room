// The Reno forecast discussion in full, opened by tapping the National Weather Service box.
import { $, esc, stamp } from './util.js';

const NAMES = { 'REV WATCHES/WARNINGS/ADVISORIES': 'Watches, warnings and advisories' };
const heading = (s) => NAMES[s.trim().toUpperCase()] ?? s.trim().charAt(0) + s.trim().slice(1).toLowerCase();

/** The discussion's plain text, reflowed into headings, paragraphs and bullet lists. */
export function format(text) {
  const out = [];
  let cur = null; // { kind: 'p' | 'li' | 'pre', lines: [] }
  const flush = () => {
    if (!cur) return;
    const tableish = cur.lines.length > 1 && cur.lines.some((l) => /\S {3,}\S/.test(l.trim()));
    if (tableish) out.push(`<pre>${esc(cur.lines.join('\n'))}</pre>`);
    else {
      const body = esc(cur.lines.map((l) => l.trim()).join(' ').replace(/\s+/g, ' ').trim());
      if (body) out.push(cur.kind === 'li' ? `<li>${body}</li>` : `<p>${body}</p>`);
    }
    cur = null;
  };
  const start = (kind, line) => { flush(); cur = { kind, lines: [line] }; };
  for (const raw of String(text ?? '').replace(/\r/g, '').split('\n')) {
    const line = raw.replace(/\s+$/, '');
    if (line.trim() === '$$') break;
    if (!line.trim() || line.trim() === '&&') { flush(); continue; }
    const h = line.match(/^\.([A-Z][A-Za-z0-9 /&,()-]*?)\.\.\.(.*)$/);
    if (h) { flush(); out.push(`<h3>${esc(heading(h[1]))}</h3>`); if (h[2].trim()) start('p', h[2]); continue; }
    const b = line.match(/^\s*[*•-]\s+(.*)$/);
    if (b) { start('li', b[1]); continue; }
    if (/^[A-Z]{2}\.\.\./.test(line)) { start('p', line); continue; }
    if (cur) cur.lines.push(line); else start('p', line);
  }
  flush();
  // Neighbouring list items share one list.
  return out.join('').replace(/<\/li><li>/g, '</li>\u0000<li>').replace(/(?<!\u0000)<li>/g, '<ul><li>').replace(/<\/li>(?!\u0000)/g, '</li></ul>').replace(/\u0000/g, '');
}

let shown = null;
async function load() {
  const body = $('nws-text');
  try {
    const r = await fetch(`data/nws-discussion.json?t=${Math.floor(Date.now() / 60e3)}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    $('nws-when').textContent = `Reno office, issued ${stamp(d.issued)}`;
    if (shown !== d.issued) { body.innerHTML = format(d.text); body.scrollTop = 0; shown = d.issued; }
  } catch {
    if (!shown) body.innerHTML = '<p class="none">The full discussion isn\'t available right now. It comes in with the board\'s next update.</p>';
  }
}

export function setupDiscussion() {
  const box = document.querySelector('.box.nws'), dlg = $('nws-big');
  const open = () => { dlg.showModal(); load(); };
  box.addEventListener('click', open);
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  // A tap on the dimmed area around the pop-up closes it too.
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
}
