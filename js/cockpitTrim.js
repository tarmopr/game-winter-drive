import * as THREE from 'three';
import { lerp } from './util.js';
import { PartMesh, v3 } from './partMesh.js';

const FACET = 0.0025;
const SEAT = v3(0, 1.1, -0.15);

// The axes of a surface that faces the driver: right, up and out of it towards the eyes. A tilt of 0 stands upright.
export function facingDriver({ x, y, z, tilt = 0 }) {
  const [s, c] = [Math.sin(tilt), Math.cos(tilt)];
  return new THREE.Matrix4().makeBasis(v3(-1, 0, 0), v3(0, c, s), v3(0, s, -c)).setPosition(x, y, z);
}

// Sharp corners of a line, rounded off with a little arc each.
export function rounded(points, radius, steps = 5) {
  const line = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [before, corner, after] = [points[i - 1], points[i], points[i + 1]];
    const reach = (end) => Math.min(radius, corner.distanceTo(end) * 0.48);
    const from = corner.clone().lerp(before, reach(before) / corner.distanceTo(before));
    const to = corner.clone().lerp(after, reach(after) / corner.distanceTo(after));
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      line.push(from.clone().multiplyScalar((1 - t) ** 2).addScaledVector(corner, 2 * t * (1 - t)).addScaledVector(to, t * t));
    }
  }
  line.push(points.at(-1));
  return line;
}

const SAMPLES_OF_PLEAT = 5;

// Points go round a square at an even pace, so that every seam on a flat side gets its share of them.
function aroundSquare(share) {
  const walked = (share - Math.floor(share)) * 4;
  const along = (walked % 1) * 2 - 1;
  return [[1, along], [-along, 1], [-1, -along], [along, -1]][Math.floor(walked)];
}

function overHalfSquare(share) {
  const walked = share * 4;
  if (walked < 1) return [walked, -1];
  return walked < 3 ? [1, walked - 2] : [4 - walked, 1];
}

function roundedSquare(x, y, squareness) {
  const power = 2 / squareness;
  const shrunk = (Math.abs(x) ** power + Math.abs(y) ** power) ** (-1 / power);
  return [x * shrunk, y * shrunk];
}

// Pieces of trim, one pile for each colour. All of them end up in one mesh for each kind of surface.
export class Trim {
  constructor(finishes) {
    this.finishes = finishes;
    this.piles = new Map();
  }

  of(finish) {
    if (!this.finishes[finish]) throw new Error(`No finish called ${finish}`);
    if (!this.piles.has(finish)) this.piles.set(finish, new PartMesh());
    return this.piles.get(finish);
  }

  // Something that was put together lying flat, and is now fixed where it belongs.
  fix(matrix, assemble) {
    const flat = new Trim(this.finishes);
    assemble(flat);
    for (const [finish, pile] of flat.piles) this.of(finish).add(pile.geometry(), matrix);
    return this;
  }

  // A sheet seen from one side only: from wherever somebody sits.
  sheet(finish, nu, nv, point, { mirror = false, towards = SEAT } = {}) {
    const [middle, right, above] = [point(0.5, 0.5), point(0.51, 0.5), point(0.5, 0.51)];
    const normal = right.sub(middle).cross(above.sub(middle));
    this.of(finish).patch(nu, nv, point, { mirror, flip: normal.dot(towards.clone().sub(middle)) < 0 });
    return this;
  }

  // A sheet that keeps the same outline from one side of the car to the other.
  span(finish, outline, [from, to], { across = 8, ...options } = {}) {
    const last = outline.length - 1;
    return this.sheet(finish, across, last, (a, b) => {
      const i = Math.min(last - 1, Math.floor(b * last));
      return outline[i].clone().lerp(outline[i + 1], b * last - i).setX(lerp(from, to, a));
    }, options);
  }

  // A stuffed cushion with seams sewn into it, from front to back.
  pad(finish, { at, size: [w, h, d], tilt = 0, pleats = 0, depth = 0.010, squareness = 0.32 }) {
    const place = new THREE.Matrix4().makeRotationX(tilt).setPosition(...at);
    const part = new PartMesh().patch(pleats ? pleats * SAMPLES_OF_PLEAT * 4 : 32, 24, (a, b) => {
      const [x, z] = roundedSquare(...aroundSquare(a), squareness);
      const [flat, y] = roundedSquare(...overHalfSquare(b), squareness);
      const seam = pleats ? Math.abs(Math.sin((x * flat * 0.5 + 0.5) * Math.PI * pleats)) ** 0.5 : 1;
      return v3((x * flat * w) / 2, y * (h / 2 - depth * (1 - seam)), z * flat * (d / 2 - depth * (1 - seam)));
    }, { mirror: false, flip: true });
    this.of(finish).add(part.geometry(), place);
    return this;
  }

  build(surfaces) {
    const bySurface = new Map();
    for (const [finish, pile] of this.piles) {
      const { on, colour } = this.finishes[finish];
      if (!bySurface.has(on)) bySurface.set(on, { all: new PartMesh(), colours: [] });
      const { all, colours } = bySurface.get(on);
      all.add(pile.geometry());
      const { r, g, b } = new THREE.Color(colour);
      for (let i = 0; i < pile.position.length; i += 3) colours.push(r, g, b);
    }
    return [...bySurface].map(([on, { all, colours }]) => {
      const mesh = all.build(surfaces[on]);
      mesh.geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
      return mesh;
    });
  }
}

export const cylinder = (radius, length, sides = 20, top = radius) => new THREE.CylinderGeometry(top, radius, length, sides).rotateX(Math.PI / 2);
export const along = (x, y, z) => new THREE.Matrix4().setPosition(x, y, z);

// Everything below lies flat in front of the driver: right, up, and out towards the eyes.
export function knob(trim, finish, x, y, radius = 0.011, height = 0.018) {
  trim.of(finish).add(cylinder(radius, height, 18, radius * 0.86), along(x, y, height / 2)).add(cylinder(radius * 1.3, FACET, 18), along(x, y, FACET / 2));
}

export function bezel(trim, finish, x, y, radius, thickness = 0.004) {
  trim.of(finish).add(new THREE.TorusGeometry(radius, thickness, 8, 40), along(x, y, thickness * 0.6));
}

export function slattedVent(trim, { frame, slats, hollow }, x, y, w, h, count = 5) {
  trim.of(frame).box(x, y, 0, w + 0.012, h + 0.012, 0.012, 0.004);
  trim.of(hollow).box(x, y, 0.005, w, h, 0.006, 0.002);
  for (let i = 0; i < count; i++) trim.of(slats).box(x, y + ((i + 0.5) / count - 0.5) * h, 0.010, w - 0.004, h / count * 0.34, 0.010, 0.001, [0.5, 0, 0]);
}

export function roundVent(trim, { frame, slats, hollow }, x, y, radius) {
  trim.of(hollow).add(cylinder(radius, 0.012, 28), along(x, y, 0.004));
  trim.of(frame).add(new THREE.TorusGeometry(radius, 0.005, 8, 40), along(x, y, 0.014));
  for (const across of [-0.6, -0.2, 0.2, 0.6]) trim.of(slats).box(x, y + across * radius, 0.0145, 2 * radius * Math.sqrt(1 - across * across), 0.0040, 0.007, 0.001, [0.3, 0, 0]);
  trim.of(slats).add(cylinder(radius * 0.16, 0.010, 14), along(x, y, 0.018));
}

// The lid of the glove compartment: a thin gap all round, and a lock.
export function lid(trim, { panel, gap, lock }, x, y, w, h) {
  trim.of(gap).box(x, y, 0.0006, w + 0.006, h + 0.006, 0.003, 0.001);
  trim.of(panel).box(x, y, 0.003, w, h, 0.006, 0.005);
  trim.of(lock).add(cylinder(0.009, 0.008, 16), along(x, y + h * 0.28, 0.008));
}
