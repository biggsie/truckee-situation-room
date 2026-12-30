// The two places the board can show. The choice rides in the address (?loc=serene-lakes),
// so a home-screen bookmark opens straight to it.
export const PLACES = {
  'tahoe-donner': {
    name: 'Tahoe Donner', resort: 'Palisades',
    from: 'The Lodge at Tahoe Donner, 12850 Northwoods Blvd, Truckee, CA 96161',
    to: 'Palisades Tahoe, 1960 Olympic Valley Rd, Olympic Valley, CA 96146',
    sides: [['palisades', 'Palisades'], ['alpine', 'Alpine']],
    radar: { center: [-120.33, 39.29], home: 'Truckee' },
    manifest: 'manifest.webmanifest', short: 'Truckee',
  },
  'serene-lakes': {
    name: 'Serene Lakes', resort: 'Sugar Bowl',
    from: 'Serene Lakes beach club, 7305 Short Rd, Soda Springs, CA 95728',
    to: 'Sugar Bowl Resort, 629 Sugar Bowl Rd, Norden, CA 95724',
    sides: [['judah', 'Judah'], ['village', 'Village']],
    radar: { center: [-120.48, 39.27], home: 'Serene Lakes' },
    manifest: 'manifest-serene-lakes.webmanifest', short: 'Serene Lakes',
  },
};
const asked = new URLSearchParams(location.search).get('loc');
export const KEY = PLACES[asked] ? asked : 'tahoe-donner';
export const HERE = PLACES[KEY];

/** The board as this place sees it: shared sources, with this place's own readings on top. */
export function view(board) {
  const { places, ...rest } = board;
  if (KEY === 'tahoe-donner') return rest;
  const own = places?.[KEY] ?? {};
  return { ...rest, lifts: own.lifts, forecast: own.forecast, current: own.current, alerts: own.alerts, old_40: own.road };
}

export function go(key) {
  const u = new URL(location.href);
  if (key === 'tahoe-donner') u.searchParams.delete('loc'); else u.searchParams.set('loc', key);
  location.replace(u.toString());
}
