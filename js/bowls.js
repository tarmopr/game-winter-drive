import * as THREE from 'three';
import { mix3, step01 } from './sculpt.js';
import { valueNoise } from './util.js';

const CLAY = [0.300, 0.130, 0.062];
const SLIP = [0.640, 0.560, 0.400];
export const GLAZES = { honey: [0.330, 0.140, 0.030], moss: [0.075, 0.120, 0.040], milk: [0.520, 0.450, 0.320], night: [0.030, 0.055, 0.120] };
export const BOWL = { radius: 0.120, height: 0.097 };

const OUTSIDE = [[0, 0], [0.046, 0], [0.050, 0.006], [0.049, 0.013], [0.080, 0.030], [0.106, 0.060], [0.118, 0.092]];
const INSIDE = [[0.1195, 0.0965], [0.1130, 0.0945], [0.1000, 0.0650], [0.0760, 0.0390], [0.0400, 0.0230], [0, 0.0200]];
const RINGS = [{ at: 0.1065, wide: 0.0070 }, { at: 0.0920, wide: 0.0030 }, { at: 0.0360, wide: 0.0045 }];
const EDGE = 0.0005;
const DIPPED_TO = 0.036;

// How high a profile is so far from the middle. It runs outwards.
function heightOn(profile, radius) {
  const next = profile.findIndex(([r]) => r >= radius);
  if (next < 1) return profile.at(next)[1];
  const [[inner, low], [outer, high]] = [profile[next - 1], profile[next]];
  return low + ((high - low) * (radius - inner)) / (outer - inner);
}

const WALL = OUTSIDE.slice(3);
const THINNEST = 0.005;
const isUnderBrush = (radius) => RINGS.some(({ at, wide }) => Math.abs(radius - at) < wide / 2);

// The potter holds the brush still and lets the wheel turn. Each ring has corners of its own on both edges, or it would run.
const PAINTED = (() => {
  const edges = RINGS.flatMap(({ at, wide }) => [1, -1].flatMap((side) => [at + side * (wide / 2 + EDGE), at + side * (wide / 2 - EDGE)]));
  const fromMiddle = INSIDE.toReversed();
  return [...INSIDE, ...edges.map((radius) => [radius, heightOn(fromMiddle, radius)])].sort(([a], [b]) => b - a);
})();

const turnedOnWheel = (around) => new THREE.LatheGeometry([...OUTSIDE, ...PAINTED].map(([radius, y]) => new THREE.Vector2(radius, y)), around);

// around: how many corners it has for a round rim.
export function addBowl(figure, glaze, place, around = 26) {
  const back = place.clone().invert();
  const p = new THREE.Vector3();
  return figure.add(turnedOnWheel(around), (at) => {
    p.copy(at).applyMatrix4(back);
    const [radius, turn] = [Math.hypot(p.x, p.z), Math.atan2(p.x, p.z)];
    const isInside = p.y > heightOn(WALL, radius) + THINNEST;
    const pooled = mix3(glaze, [0.02, 0.012, 0.008], 0.25 * step01(0.07, 0.02, radius) + 0.10 * valueNoise(p.x * 40 + 9, p.z * 40 + 9));
    if (isInside) return isUnderBrush(radius) ? SLIP : pooled;
    return mix3(CLAY, pooled, step01(-0.003, 0.003, p.y - DIPPED_TO - 0.007 * Math.sin(turn * 3 + 1)));
  }, place);
}

export const placedBowl = (x, y, z, { tilt = 0, turn = 0, size = 1 } = {}) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, turn, 0, 'YXZ')), new THREE.Vector3(size, size, size));
