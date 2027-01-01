import * as THREE from 'three';
import { clamp, lerp, makeRandom, valueNoise } from './util.js';
import { PartMesh, v3 } from './partMesh.js';
import { textureOf } from './coachwork.js';
import { keepUpWith } from './tailor.js';
import { SILL, DRAWN } from './carShape.js';
import { skinMaterials } from './carMaterials.js';
import { CAR_SOLID } from './carVolume.js';
import { CarDoor } from './carDoor.js';
import { Windscreen } from './windscreen.js';

const GLOWING_PARTS = ['lens', 'tail', 'reverse', 'aurora', 'tube', 'marker'];
const RACK_AT = 1.335;
// Leans the other way than a real one, or its rim would show above the bonnet in the simple view from inside.
const STREET_WHEEL = { x: 0.32, y: 0.93, z: 0.31, tilt: -0.45, radius: 0.17 };
const CRATE = { x: 0, z: -0.24, w: 0.84, d: 0.80 };

// The pieces of a car that is being put together, one pile for each material.
export class Parts {
  constructor(bodywork) {
    this.bodywork = bodywork;
    this.piles = new Map();
    this.pictures = [];
  }

  of(material) {
    if (!this.piles.has(material)) this.piles.set(material, new PartMesh());
    return this.piles.get(material);
  }

  // A painted sign that follows the curve of the metal.
  picture(canvas, surface, options) {
    this.pictures.push({ canvas, part: new PartMesh().patch(24, 8, surface, { mirror: false, ...options }) });
  }

  build(materials, root) {
    for (const [material, pile] of this.piles) {
      if (pile.isEmpty) continue;
      const mesh = pile.build(materials[material]);
      if (GLOWING_PARTS.includes(material)) mesh.layers.set(1);
      root.add(mesh);
    }
    for (const { canvas, part } of this.pictures) root.add(part.build(this.bodywork.picture(textureOf(canvas))));
  }
}

// The lid runs on under the cabin. That part is a piece of its own, which is taken out for whoever sits inside.
function sheetMetal(shape) {
  const underCabin = [shape.cabin.rear + 0.06, shape.cabin.front - 0.05];
  const columns = [...shape.bodyColumns(), ...underCabin].sort((a, b) => a - b);
  const floor = [];
  const rows = 34;
  const lidFrom = 22;
  const across = (t) => (t < 0.55 ? t / 0.55 : t < 0.75 ? 1 + (t - 0.55) / 0.2 : 2 + (t - 0.75) / 0.25);
  const e = 2e-3;
  const paint = new PartMesh();
  for (const s of [1, -1]) {
    for (const z of columns) paint.stitch(() => {
      const low = shape.archLow(z);
      for (let j = 0; j <= rows; j++) {
        const u = across(j / rows);
        const p = shape.bodySection(z, u, low);
        const near = (dz, du) => (u <= 1 ? v3(shape.sideX(z + dz, p.y + du), p.y + du, z + dz) : shape.bodySection(z + dz, u + du, low));
        const du = near(0, e).sub(near(0, -e));
        const dz = near(z + e > shape.nose ? 0 : e, 0).sub(near(z - e < shape.tail ? 0 : -e, 0));
        const n = du.cross(dz).normalize();
        if (n.x < 0 && u < 2.5) n.negate();
        if (n.y < 0 && u >= 2.5) n.negate();
        paint.position.push(p.x * s, p.y, p.z);
        paint.normal.push(n.x * s, n.y, n.z);
        paint.uv.push(0, 0);
      }
    });
    for (let i = 0; i < columns.length - 1; i++) paint.stitch(() => {
      const base = paint.position.length / 3 - columns.length * (rows + 1);
      for (let j = 0; j < rows; j++) {
        const q = base + i * (rows + 1) + j;
        const r = q + rows + 1;
        const isUnderCabin = j >= lidFrom && columns[i] >= underCabin[0] && columns[i] < underCabin[1];
        const corners = s > 0 ? [q, q + 1, r, q + 1, r + 1, r] : [q, r, q + 1, q + 1, r, r + 1];
        for (const list of isUnderCabin ? [floor] : paint.corners) list.push(...corners);
      }
    });
  }
  const middle = (shape.deckHeight(shape.nose) + SILL) / 2 + 0.03;
  for (const [z, sign, flip] of [[shape.nose, 1, true], [shape.tail, -1, false]]) {
    const bulge = (k) => z + sign * 0.012 * (1 - k ** 3);
    paint.patch(8, 40, (a, b) => {
      const p = shape.bodySection(z, b * 3, shape.valanceEdge(z));
      const k = 1 - a;
      return v3(p.x * k, lerp(middle, p.y, k), bulge(k));
    }, { flip });
    paint.patch(8, 8, (a, b) => {
      const k = 1 - a;
      return v3(shape.sideX(z, shape.valanceEdge(z)) * b * k, lerp(middle, shape.valanceEdge(z), k), bulge(k));
    }, { flip });
  }
  return { paint, floor };
}

function sameVertices(whole, index, material) {
  const geometry = new THREE.BufferGeometry();
  keepUpWith(whole, () => {
    Object.assign(geometry, { attributes: { ...whole.attributes }, boundingSphere: whole.boundingSphere });
    geometry.setIndex(index);
  });
  return new THREE.Mesh(geometry, material);
}

function windows(shape, parts, frontGlass, windowTrim) {
  const [trim, rubber, glass] = [parts.of(windowTrim), parts.of('rubber'), parts.of('glass')];
  const screenAt = ([from, to, half]) => (a, b) => {
    const q = (b * 2 - 1) * half;
    const p = shape.cabinSection(lerp(from, to, a), 3 - Math.abs(q));
    p.x *= Math.sign(q) || 1;
    return p;
  };
  const { front, frontRun, rear, rearRun } = shape.cabin;
  const grown = ([from, to, half], outwards, upwards, sideways) => [from + Math.sign(from - to) * outwards, to - Math.sign(from - to) * upwards, half + sideways];
  for (const [clear, end, flip, scale] of [[shape.windscreen, front, true, shape.frameScale(frontRun)], [shape.rearScreen, rear, false, shape.frameScale(rearRun)]]) {
    const outer = Math.min(0.028 * scale, Math.abs(end - clear[0]) - 0.004);
    const wide = screenAt(grown(clear, outer, 0.033 * scale, Math.min(0.048, 1 - clear[2])));
    const mid = screenAt(grown(clear, outer / 2, 0.019 * scale, Math.min(0.033, (1 - clear[2]) * 0.7)));
    trim.ring(14, wide, mid, { mirror: false, offset: 0.006, flip: !flip });
    rubber.ring(14, mid, screenAt(clear), { mirror: false, offset: 0.004, flip: !flip });
    glass.patch(14, 28, screenAt(clear), { mirror: false, offset: -0.004, flip });
  }
  const [low, high] = shape.paneHeights;
  for (const [i, pane] of shape.panes.entries()) {
    const at = (grow) => (a, b) => {
      const y = lerp(low - grow, high + grow, b);
      const [back, ahead] = shape.paneEdges(pane, y);
      const z = lerp(back - grow, ahead + grow, a);
      return v3(shape.cabinX(z, y), y, z);
    };
    trim.ring(8, at(0.025), at(0.014), { offset: 0.005 });
    rubber.ring(8, at(0.014), at(0), { offset: 0.004 });
    if (i === 0) for (const [side, pane] of [[1, frontGlass.driver], [-1, frontGlass.passenger]]) pane.patch(10, 10, at(0), { sides: [side], offset: -0.004, flip: true });
    else glass.patch(10, 10, at(0), { sides: [1, -1], offset: -0.004, flip: true });
  }
}

const insideArches = ({ stance: { rearHalfTrack } }) => rearHalfTrack - 0.255;

function wheelArches(shape, parts, archTrim) {
  const { arch, stance: { arched, rearHalfTrack, floor: [from, to] } } = shape;
  const inner = insideArches(shape);
  const arches = parts.of('underside');
  for (const axle of arched) {
    const round = (radius, from, to) => (a, b) => {
      const angle = lerp(0.02, Math.PI - 0.02, a);
      const r = radius + lerp(from, to, b);
      const [z, y] = [axle - Math.cos(angle) * r, arch.y + Math.sin(angle) * r];
      return v3(shape.sideX(z, y), y, z);
    };
    if (archTrim) parts.of(archTrim).patch(30, 1, round(arch.radius, 0.004, 0.018), { offset: 0.004, flip: true });
    arches.patch(24, 6, (a, b) => {
      const angle = a * Math.PI;
      const [z, y] = [axle - Math.cos(angle) * arch.radius, arch.y + Math.sin(angle) * arch.radius];
      return v3(lerp(shape.sideX(z, y) - 0.002, inner, b), y, z);
    });
    const [low, high] = [0.22, arch.y + arch.radius + 0.008];
    for (const s of [-1, 1]) arches.box(s * inner, (low + high) / 2, axle, 0.02, high - low, arch.radius * 2 + 0.036, 0.004);
  }
  arches.box(0, 0.27, (from + to) / 2, rearHalfTrack * 2 - 0.01, 0.10, to - from, 0.02);
}

// What carries the axles hangs lower than the floor, and that is where clearance is measured.
function underside(dark, { stance: { arched, axles: [front, rear] } }) {
  const y = DRAWN.clearance + 0.035;
  dark.box(0, y, rear, 0.26, 0.07, 0.24, 0.03);
  if (arched.includes(front)) dark.box(0, y, front - 0.14, 0.34, 0.07, 0.42, 0.02);
}

// Returns the windows that wind down, of which the passenger's is the one Muri looks out of, and the sheet metal that is in the way of whoever sits inside.
function buildOutside(car, materials, root, bodywork) {
  const { shape, windowTrim = 'chrome', archTrim = 'chrome' } = car;
  const { paint, floor } = sheetMetal(shape);
  const skin = paint.build(materials.paint);
  const lidUnderCabin = sameVertices(skin.geometry, floor, materials.paint);
  root.add(skin, lidUnderCabin);
  const cabin = (a, b) => shape.cabinSection(shape.cabinColumn(a), b * 3);
  root.add(new PartMesh().patch(96, 48, cabin, { flip: true, finerBy: 1 }).build(materials.cabin));
  root.add(new PartMesh().patch(96, 48, cabin, { offset: -0.016, flip: true }).build(materials.lining));

  const parts = new Parts(bodywork);
  const frontGlass = { driver: new PartMesh(), passenger: new PartMesh() };
  windows(shape, parts, frontGlass, windowTrim);
  wheelArches(shape, parts, archTrim);
  underside(parts.of('dark'), shape);
  car.fit(parts, shape);
  parts.build(materials, root);
  const [driverWindow, passengerWindow] = [frontGlass.driver, frontGlass.passenger].map((pane) => pane.build(materials.glass));
  root.add(driverWindow, passengerWindow);
  return { driverWindow, passengerWindow, lidUnderCabin };
}

// Snow that has settled on the roof and the lids since yesterday.
function buildSnow({ shape, snowOn }, material) {
  const snow = new PartMesh();
  const sections = { roof: (z, u) => shape.cabinSection(z, u), lid: (z, u) => shape.bodySection(z, u) };
  snowOn.forEach(({ on, from, to, share, depth: thickness }, i) => {
    const seed = 1 + i * 4;
    snow.patch(46, 44, (a, b) => {
      const q = b * 2 - 1;
      const z = lerp(from, to, a);
      const p = sections[on](z, 3 - Math.abs(q) * share);
      p.x *= Math.sign(q) || 1;
      const halfWidth = 0.6 * (1 - Math.abs(q));
      const length = Math.abs(to - from);
      const inset = Math.min(a * length, (1 - a) * length, halfWidth);
      const wander = (valueNoise(p.x * 4 + seed, p.z * 4) - 0.35) * 0.08 + (valueNoise(p.x * 13 + seed, p.z * 13) - 0.5) * 0.012;
      const depth = clamp((inset - Math.max(0, wander)) / 0.075, 0, 1);
      const lumps = 0.8 + 0.4 * valueNoise(p.x * 6, p.z * 6 + seed);
      p.y += thickness * Math.sqrt(1 - (1 - depth) ** 2) * lumps - 0.012 * (1 - depth) - 0.002;
      return p;
    }, { mirror: false, minUp: 0.45, finerBy: 1 });
  });
  return snow.build(material);
}

// The feet reach from the slats down to whatever roof the car has; the slats stay where the parcels expect them.
function buildRackFeet(parts, { cabin: { roof, halfWidths } }) {
  const foot = halfWidths[1];
  const chrome = parts.of('chrome');
  for (const z of [-0.60, -0.24, 0.12]) chrome.tube([v3(-foot, roof - 0.045, z), v3(-foot + 0.005, roof + 0.065, z), v3(-foot + 0.055, roof + 0.112, z), v3(0, roof + 0.117, z), v3(foot - 0.055, roof + 0.112, z), v3(foot - 0.005, roof + 0.065, z), v3(foot, roof - 0.045, z)], 0.011, 7);
  for (const s of [-1, 1]) chrome.tube([v3(s * 0.50, roof + 0.127, -0.72), v3(s * 0.50, roof + 0.127, -0.24), v3(s * 0.50, roof + 0.127, 0.24)], 0.011, 7);
}

export const rackLift = ({ cabin, carriesAt = cabin.roof }) => carriesAt - RACK_AT;

// The slats, the crate and the parcels, measured from a roof of ordinary height.
export function buildRack(materials, rack) {
  const slats = new PartMesh();
  for (let i = 0; i < 7; i++) slats.box(-0.42 + i * 0.14, 1.470, -0.24, 0.075, 0.016, 0.98, 0.004);
  const boards = new PartMesh();
  for (const h of [1.522, 1.597]) {
    for (const s of [-1, 1]) {
      boards.box(CRATE.x, h, CRATE.z + (s * CRATE.d) / 2, CRATE.w, 0.058, 0.014, 0.003);
      boards.box(CRATE.x + (s * CRATE.w) / 2, h, CRATE.z, 0.014, 0.058, CRATE.d, 0.003);
    }
  }
  const crate = boards.build(materials.wood);
  const rackFloor = new THREE.Group().add(slats.build(materials.wood), crate);
  rack.add(rackFloor);

  const random = makeRandom(4);
  const spots = [[-0.27, 0.24], [0.02, 0.25], [0.28, 0.22], [-0.26, -0.06], [0.03, -0.04], [0.29, -0.07], [-0.14, -0.29], [0.14, -0.29]];
  const parcels = spots.map(([x, z]) => {
    const w = random.range(0.21, 0.26);
    const h = random.range(0.13, 0.21);
    const d = random.range(0.19, 0.25);
    const parcel = new THREE.Group();
    const paper = new PartMesh().box(0, h / 2, 0, w, h, d, 0.008);
    const ribbon = new PartMesh().box(0, h / 2, 0, w + 0.006, h + 0.006, 0.022, 0.003).box(0, h / 2, 0, 0.022, h + 0.006, d + 0.006, 0.003);
    for (const s of [-1, 1]) ribbon.box(s * 0.028, h + 0.014, 0, 0.05, 0.016, 0.026, 0.007, [0, s * 0.5, s * 0.5]);
    parcel.add(paper.build(materials.paper), ribbon.build(materials.ribbon));
    parcel.position.set(x, 1.480, CRATE.z + z);
    parcel.rotation.y = random.range(-0.2, 0.2);
    rack.add(parcel);
    return parcel;
  });
  return { rackFloor, crate, parcels };
}

// Just enough for whoever looks in from the street. The shelf hides what is below the windows, until somebody winds one down and leans over.
function buildInside(shape, seats, materials) {
  const { arch, stance: { axles: [, rear] }, inside: { bench, halfWidth, backrest = 0, firewall = 0.56, soft = [], hard = [] } } = shape;
  const wheelhouse = { front: rear + arch.radius, top: arch.y + arch.radius + 0.01, inner: insideArches(shape) - 0.01 };
  const { ahead, lift } = seats;
  const at = (x, y, z, tilt) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, 0, 0)).setPosition(x, y, z);
  const dark = new PartMesh();
  const shelf = new PartMesh().box(0, 0.914 + lift, (ahead + bench + firewall - 0.11) / 2, halfWidth * 2, 0.02, ahead - bench + firewall + 0.13, 0.004);
  dark.box(0, 0.30 + lift, (ahead + bench + firewall - 0.11) / 2, halfWidth * 2, 0.03, ahead - bench + firewall + 0.21, 0.004).box(0, 0.62 + lift, ahead + firewall, halfWidth * 2 - 0.04, 0.60, 0.05, 0.01);
  dark.box(0, 0.935 + lift, ahead + (firewall + 0.44) / 2, halfWidth * 2 - 0.08, 0.07, firewall - 0.36, 0.03);
  dark.add(new THREE.TorusGeometry(STREET_WHEEL.radius, 0.012, 8, 36), at(seats.driver, STREET_WHEEL.y + lift, STREET_WHEEL.z + ahead, STREET_WHEEL.tilt));
  const mirrorAt = shape.windscreen[1] - 0.055;
  const mirrorHeight = shape.roofLine(mirrorAt) - 0.052;
  dark.box(0, mirrorHeight, mirrorAt, 0.17, 0.046, 0.018, 0.009).box(0, mirrorHeight + 0.028, mirrorAt + 0.012, 0.014, 0.05, 0.012, 0.004);
  const mirror = new PartMesh().box(0, mirrorHeight, mirrorAt - 0.009, 0.158, 0.036, 0.004, 0.002);

  const seat = new PartMesh();
  for (const x of [seats.driver, -seats.driver]) {
    seat.box(x, 0.965 + lift, ahead - 0.21 - backrest, 0.44, 0.19, 0.10, 0.045, [-0.2, 0, 0]).box(x, 0.70 + lift, ahead - 0.155 - backrest, 0.46, 0.50, 0.09, 0.04, [-0.2, 0, 0]);
    seat.box(x, 0.43 + lift, ahead + 0.09 - backrest / 2, 0.46, 0.13, 0.46 + backrest, 0.05);
    for (const [from, to, low] of [[wheelhouse.front, ahead + firewall, 0.34 + lift], [bench - 0.11, wheelhouse.front, wheelhouse.top]]) {
      seat.box(Math.sign(x) * (halfWidth + 0.005), (low + 0.90 + lift) / 2, (from + to) / 2, 0.03, 0.90 + lift - low, to - from, 0.01);
    }
  }
  for (const [pile, boxes] of [[seat, soft], [dark, hard]]) for (const [x, y, z, w, h, d] of boxes) pile.box(x, y + lift, z + ahead, w, h, d, 0.02);
  seat.box(0, 0.94 + lift, bench, halfWidth * 2 - 0.16, 0.14, 0.12, 0.05, [-0.25, 0, 0]);
  for (const [low, high, half] of [[0.31 + lift, wheelhouse.top, wheelhouse.inner], [wheelhouse.top, 0.93 + lift, halfWidth + 0.01]]) seat.box(0, (low + high) / 2, bench - 0.12, half * 2, high - low, 0.05, 0.01);
  return { shelf: shelf.build(materials.dashboard), rest: [dark.build(materials.dashboard), mirror.build(materials.mirror), seat.build(materials.seat)] };
}

// How every car is put together that has a bonnet, a cabin and a boot.
export const SALOON = {
  solid: CAR_SOLID,
  Door: CarDoor,
  materials: skinMaterials,
  buildRackFeet,
  assemble(car, materials, root, bodywork) {
    const { driverWindow, passengerWindow, lidUnderCabin } = buildOutside(car, materials, root, bodywork);
    const { shelf, rest } = buildInside(car.shape, car.seats, materials);
    const [low, high] = car.shape.paneHeights;
    root.add(shelf, ...rest, buildSnow(car, materials.snow));
    return { driverWindow, passengerWindow, coversInside: [lidUnderCabin, shelf], hasDome: true, wheelSeenFromStreet: { ...STREET_WHEEL, x: car.seats.driver }, seenFromStreet: [lidUnderCabin, shelf, ...rest], windscreen: new Windscreen(car.shape.screen, bodywork, materials.dark, root), windsDown: v3(0.045, low - high - 0.012, 0), light: () => bodywork.cabinLight.value.setScalar(0) };
  },
};
