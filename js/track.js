// Google Analytics events for taps on the board. The Google tag itself is in index.html.
import { KEY } from './places.js';

/** Send one GA4 event, tagged with the place the board is showing. Does nothing without the tag. */
export function track(name, params = {}) {
  try { window.gtag?.('event', name, { place: KEY, ...params }); } catch { /* analytics never breaks the board */ }
}

// What each tap is called in Analytics. The first match wins.
const TAPS = [
  ['#ask-open', () => ['ask_open']],
  ['#radar', () => ['radar_open']],
  ['#place', () => ['place_menu_open']],
  ['[data-loc]', (el) => ['place_switch', { to: el.dataset.loc }]],
  ['[data-reader]', (el) => ['popup_open', { popup: el.dataset.reader }]],
  ['#mic', () => ['ask_mic']],
  ['#hush', () => ['ask_mute']],
  ['#ask-settings', () => ['settings_open', { from: 'ask' }]],
  ['.traffic', (el) => ['traffic_tap', { way: el.dataset.way }]],
  ['dialog .close', (el) => ['popup_close', { popup: el.closest('dialog').id }]],
];

document.addEventListener('click', (e) => {
  for (const [sel, name] of TAPS) {
    const el = e.target.closest(sel);
    if (el) { const [n, p] = name(el); track(n, p); return; }
  }
  if (e.target.closest('.now') && !e.target.closest('button')) track('settings_open', { from: 'clock' });
}, true);
