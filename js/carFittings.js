import * as THREE from 'three';
import { lerp } from './util.js';
import { v3 } from './partMesh.js';
import { SILL } from './carShape.js';
import { sheet } from './instruments.js';

const LONGEST_WRAP = 0.30;
const BESIDE_WHEEL = 0.012;

const at = (x, y, z) => new THREE.Matrix4().setPosition(x, y, z);
const squashed = (x, y, z, depth) => new THREE.Matrix4().makeScale(1, 1, depth).setPosition(x, y, z);

// A strip along both sides, between two heights.
export function sideStrip(part, shape, { from, to, low, high, offset = 0.006 }) {
  part.patch(60, 2, (a, b) => {
    const z = lerp(from, to, a);
    const y = lerp(low, high, b);
    return v3(shape.sideX(z, y), y, z);
  }, { offset, flip: true });
}

export function sillStrip(part, shape, high = 0.285) {
  const { arch: { radius }, stance: { axles: [front, rear] } } = shape;
  sideStrip(part, shape, { from: rear + radius + 0.002, to: front - radius - 0.002, low: SILL, high, offset: 0.010 });
}

// Bends round the corners as far as there is metal to bend round, and tucks its ends in behind it.
export function chromeBumper(parts, shape, { z, sign, height, width = 0.752, thickness = 0.047, overriders = 0.36 }) {
  const room = sign * z + 0.02 - (sign > 0 ? shape.nose : -shape.tail) + shape.overhang(sign) - thickness - BESIDE_WHEEL;
  const wrap = Math.min(LONGEST_WRAP, room);
  const half = [[0, 0.085], [0.45, 0.075], [width - 0.052, 0.045], [width, -wrap / 3], [width - 0.012, -wrap * 0.85], [shape.sideX(z - sign * wrap, height) - 0.03, -wrap]];
  const at = (side) => ([x, d]) => v3(side * x, height, z + sign * (0.02 + d));
  parts.of('chrome').tube([...half.slice(1).reverse().map(at(1)), ...half.map(at(-1))], thickness, 10, 1.25);
  if (overriders) for (const s of [-1, 1]) parts.of('rubber').box(s * overriders, height, z + sign * 0.148, 0.055, 0.125, 0.045, 0.015);
}

// A band of plastic wrapped round one end of the car, from one wheel to the other. It swells to its full depth over the share of it that grows.
export function mouldedBumper(part, shape, { sign, high, low, bulge = 0.035, offset = 0.012, wraps = shape.overhang(sign) - BESIDE_WHEEL, grows = 0.12 }) {
  const end = sign > 0 ? shape.nose : shape.tail;
  const start = end - sign * wraps;
  part.patch(44, 8, (a, b) => {
    const swell = bulge * Math.sqrt(Math.sin(Math.PI * Math.min(1, Math.max(0, b))));
    if (a < 0.7) {
      const z = lerp(start, end, Math.sin((a / 0.7) * Math.PI * 0.5));
      const y = lerp(Math.min(low, shape.valanceEdge(z) - 0.004), high, b);
      const grown = Math.min(1, a / grows);
      return v3(shape.sideX(z, y) + swell * grown * 0.6, y, z + sign * swell * (a / 0.7) ** 4);
    }
    const y = lerp(Math.min(low, shape.valanceEdge(end) - 0.004), high, b);
    return v3(shape.sideX(end, y) * (1 - (a - 0.7) / 0.3) + swell * 0.6 * (1 - (a - 0.7) / 0.3), y, end + sign * (swell + 0.014 * ((a - 0.7) / 0.3)));
  }, { offset, flip: sign > 0 });
}

export function roundLamps(parts, { x, y, radius, z }) {
  for (const s of [-1, 1]) {
    parts.of('chrome')
      .add(new THREE.TorusGeometry(radius * 0.99, 0.0145, 10, 36), at(s * x, y, z + 0.040))
      .add(new THREE.CylinderGeometry(radius * 1.065, radius * 1.14, 0.06, 32, 1, true).rotateX(Math.PI / 2), at(s * x, y, z + 0.012));
    parts.of('lens').add(new THREE.SphereGeometry(radius * 1.033, 24, 12, 0, Math.PI * 2, 0, 1.15).rotateX(Math.PI / 2), squashed(s * x, y, z + 0.023, 0.42));
  }
}

export function squareLamps(parts, { x, y, halfWidth, halfHeight, z, frame = 'chrome' }) {
  for (const s of [-1, 1]) {
    parts.of(frame).box(s * x, y, z + 0.006, halfWidth * 2 + 0.030, halfHeight * 2 + 0.030, 0.050, 0.016);
    parts.of('lens').box(s * x, y, z + 0.022, halfWidth * 2, halfHeight * 2, 0.034, 0.012);
  }
}

export function grilleBars(parts, { y, z, width, height, bars, bar = 0.0065, frame = 0.014 }) {
  parts.of('dark').box(0, y, z + 0.020, width, height, 0.05, 0.012);
  const chrome = parts.of('chrome');
  for (let i = 0; i < bars; i++) chrome.box(0, y + ((i + 0.5) / bars - 0.5) * height * 0.88, z + 0.046, width, bar, 0.012, 0.003);
  if (frame) for (const s of [-1, 1]) chrome.box(0, y + s * height * 0.505, z + 0.046, width + 0.04, frame, 0.018, 0.005);
}

export function doorHandles(part, places, { y = 0.755, x = 0.772 } = {}) {
  for (const s of [-1, 1]) for (const z of places) part.box(s * x, y, z, 0.020, 0.020, 0.125, 0.008);
}

export function doorMirrors(parts, frame, shape, { z = 0.605, x = 0.865, y = 0.955 } = {}) {
  for (const s of [-1, 1]) {
    parts.of(frame)
      .tube([v3(s * (shape.cabinX(z - 0.02, y - 0.087) - 0.012), y - 0.087, z - 0.02), v3(s * (x - 0.130), y - 0.040, z - 0.01), v3(s * (x - 0.030), y - 0.010, z - 0.005)], 0.0085, 8)
      .box(s * x, y, z, 0.135, 0.082, 0.045, 0.022);
    parts.of('mirror').add(sheet(0.106, 0.056, 0.015).rotateY(Math.PI), at(s * x, y, z - 0.0234));
    parts.of('dark').add(sheet(0.112, 0.062, 0.018).rotateY(Math.PI), at(s * x, y, z - 0.0230));
  }
}

export function mudFlaps(parts, { arch, stance: { rearHalfTrack, axles: [, rear] } }) {
  for (const s of [-1, 1]) parts.of('rubber').box(s * rearHalfTrack, 0.385, rear - arch.radius - 0.020, 0.18, 0.06, 0.010, 0.004);
}

export function exhaust(parts, shape) {
  parts.of('chrome').tube([v3(-0.42, 0.245, shape.stance.axles[1] - 0.32), v3(-0.42, 0.235, shape.tail + 0.10), v3(-0.42, 0.230, shape.tail - 0.06)], 0.021, 9);
}

export const aerial = (parts, shape) => {
  const foot = shape.deckPoint(0.80, 0.85);
  parts.of('chrome').tube([v3(0.60, foot.y - 0.01, 0.80), v3(0.61, foot.y + 0.32, 0.66), v3(0.62, foot.y + 0.74, 0.48)], 0.0035, 5);
};

export function plateHolder(parts, { y, z }) {
  parts.of('dark').box(0, y, z - 0.026, 0.60, 0.135, 0.014, 0.004);
  parts.of('chrome').box(0, y + 0.093, z - 0.040, 0.16, 0.022, 0.034, 0.008);
}

// What no car in the village goes without.
export function commonFittings(parts, shape, { plate }) {
  mudFlaps(parts, shape);
  exhaust(parts, shape);
  plateHolder(parts, { y: plate.rear.y, z: shape.tail });
}
