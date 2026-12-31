// Full texts behind three boxes: the NWS forecast discussion, the avalanche forecast and OpenSnow.
import { $, esc, ago } from './util.js';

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

const para = (text) => {
  const out = [];
  for (const line of String(text ?? '').split('\n')) {
    const li = line.match(/^•\s*(.*)$/);
    out.push(li ? `<li>${esc(li[1])}</li>` : `<p>${esc(line)}</p>`);
  }
  return out.join('').replace(/<\/li><li>/g, '</li>\u0000<li>').replace(/(?<!\u0000)<li>/g, '<ul><li>').replace(/<\/li>(?!\u0000)/g, '</li></ul>').replace(/\u0000/g, '');
};
const getJSON = async (path) => {
  const r = await fetch(`${path}?t=${Math.floor(Date.now() / 60e3)}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(r.status);
  return r.json();
};
const missing = '<p class="none">The full text isn\'t available right now. It comes in with the board\'s next update.</p>';

// Each box that opens: its title, and how to fill the pop-up.
const SOURCES = {
  nws: { title: 'Forecast discussion', async fill(board) {
    const d = await getJSON('data/nws-discussion.json');
    return { when: `National Weather Service, Reno, ${ago(d.issued)}`, html: format(d.text) };
  } },
  avalanche: { title: 'Avalanche forecast', async fill(board) {
    const d = await getJSON('data/avalanche-text.json');
    const html = d.parts.map((p) => `<h3>${esc(p.title)}</h3>${para(p.text)}`).join('');
    return { when: `Sierra Avalanche Center${d.author ? `, ${d.author}` : ''}, ${ago(d.published)}`, html: html || missing };
  } },
  alibi: { title: 'Alibi Truckee, on tap', async fill(board) {
    const e = board().alibi, d = e?.data;
    if (!d?.beers?.length) return { when: '', html: missing };
    const items = d.beers.map((b) => `<li><b>${esc(b.name)}</b>${b.abv != null ? ` <span class="abv">${b.abv}%</span>` : ''}${b.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}<br>${esc(b.about)}</li>`).join('');
    return { when: `Alibi Ale Works menu, checked ${ago(e.checked)}`, html: `<ul class="tap">${items}</ul><p><a href="${esc(d.source)}" target="_blank" rel="noopener">Open Alibi's full menu</a></p>` };
  } },
  palisades: { title: 'Palisades operations', wide: true, async fill(board) {
    const n = board().palisades_notice?.data;
    if (!n?.link) return { when: '', html: missing };
    return { when: `Palisades Tahoe, ${ago(n.issued)}`, html: `<p class="openpost"><b>${esc(n.title)}</b> <a href="${esc(n.link)}" target="_blank" rel="noopener">Open in Safari</a></p><iframe src="${esc(n.link)}" title="${esc(n.title)}" referrerpolicy="no-referrer"></iframe>` };
  } },
  opensnow: { title: 'OpenSnow', wide: true, async fill(board) {
    const o = board().opensnow?.data;
    if (!o?.link) return { when: '', html: missing };
    return { when: `Bryan Allegretto, ${ago(o.issued)}`, html: `<p class="openpost"><b>${esc(o.title)}</b> <a href="${esc(o.link)}" target="_blank" rel="noopener">Open in Safari</a></p><iframe src="${esc(o.link)}" title="${esc(o.title)}" referrerpolicy="no-referrer"></iframe>` };
  } },
};

export function setupReader(board) {
  const dlg = $('reader'), body = $('reader-text');
  async function open(name) {
    const s = SOURCES[name];
    $('reader-title').textContent = s.title; $('reader-when').textContent = '';
    dlg.classList.toggle('framed', !!s.wide);
    body.innerHTML = '<p class="none">Loading...</p>'; body.scrollTop = 0;
    dlg.showModal();
    try { const r = await s.fill(board); $('reader-when').textContent = r.when; body.innerHTML = r.html; } catch { body.innerHTML = missing; }
  }
  for (const box of document.querySelectorAll('[data-reader]')) {
    box.addEventListener('click', () => open(box.dataset.reader));
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(box.dataset.reader); } });
  }
  // A tap on the dimmed area around the pop-up closes it too.
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { body.innerHTML = ''; });
}
