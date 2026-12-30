import { paintScale } from './instruments.js';
import { bezel } from './cockpitTrim.js';

export const WHITE = '#e9e6da';
export const BLACK = '#0b0b0c';
const HALF_TANK = ['0', '½', '1'];
const COLD_TO_HOT = ['50', '90', '130'];

// A round instrument with a rim of its own. Its radius is in millimetres, like everything that is printed.
export function gauge(cabin, place, { r, face = BLACK, ink = WHITE, rim = 'chrome', needle = {}, reads, ...scale }, paintMore = () => {}) {
  const size = (2 * r) / 1000;
  const dial = { x: 0, y: 0, r, ink, ...scale };
  cabin.print(place, { width: size, height: size, corner: size / 2 - 0.0002, paint(ctx) { paintScale(ctx, { ...dial, face }); paintMore(ctx); } });
  cabin.panel(place, (flat) => bezel(flat, rim, 0, 0, r / 1000, 0.0035));
  if (reads) cabin.needle(place, { ...dial, reads, ...needle });
}

// The small ones for fuel and heat, which only need three figures.
export const small = (reads, r, more = {}) => ({ r, max: 1, step: 0.5, minor: 2, from: -60, to: 60, marks: reads === 'fuel' ? HALF_TANK : COLD_TO_HOT, digits: 0.30, numbers: 0.52, reads, needle: { width: 0.0016 }, ...more });
