import * as THREE from 'three';
import { lerp, smoothstep } from './util.js';
import { v3 } from './partMesh.js';
import { along, cylinder, facingDriver, knob, rounded } from './cockpitTrim.js';

const FLOOR = 0.335;
const FIREWALL = 0.665;
const BENCH = { cushion: 0.03, back: -0.17, reach: 0.19 };
const SHELF = 0.905;
const TUNNEL = { halfWidth: 0.10, height: 0.115 };
// How far the tin round a rear wheel keeps away from the tyre.
const HOUSING = { inside: 0.180, above: 0.060 };
const DOOR_BULGE = 0.012;
// A mirror under a high roof hangs lower, where the driver sees it without looking up.
const MIRROR_SIGHT = { eye: 1.125, rises: 0.29, from: -0.17 };
export const STEERING_WHEEL = { x: 0.32, y: 0.915, z: 0.335, tilt: 0.42, radius: 0.172 };

// The room inside the sheet metal, measured from where the driver sits: how wide it is at the belt, and how high the belt is.
export class Room {
  constructor({ shape, seats: { ahead, lift, driver, dog } }) {
    Object.assign(this, { shape, ahead, lift, places: [driver, dog] });
    this.belt = shape.paneHeights[0] - 0.006 - lift;
    this.tail = shape.cabin.rear + 0.05 - ahead;
    this.top = shape.windscreen[1] - ahead;
    this.doors = shape.doors.map((z) => z - ahead);
    const bench = shape.inside.bench - ahead;
    const { arch, stance: { rearHalfTrack, axles: [, rearAxle] } } = shape;
    this.housing = { x: rearHalfTrack - HOUSING.inside, y: arch.y - lift, z: rearAxle - ahead, radius: arch.radius + HOUSING.above };
    this.bench = { z: bench + BENCH.cushion, back: bench + BENCH.back };
  }

  // The outer skin at the belt.
  skin(z) {
    return this.shape.cabinX(z + this.ahead, this.belt + this.lift);
  }

  wall(z) {
    return this.skin(z) - 0.052;
  }

  roof(z) {
    return this.shape.roofLine(z + this.ahead) - this.lift;
  }

  // A bench far enough back stands between the rear wheels, which reach past the front of its cushion.
  get isBetweenWheels() {
    return this.housing.z + this.housing.radius > this.bench.z + BENCH.reach;
  }

  get glassFoot() {
    const z = this.shape.windscreen[0] - this.ahead;
    return v3(0, this.roof(z) - 0.014, z + 0.006);
  }
}

export function buildTub(trim, room, { doors: { ribs = 0, armrest = 'pull', crank = 'chrome' } = {} }) {
  const { belt, bench } = room;
  const wide = room.wall(0) + 0.03;
  trim.span('carpet', rounded([v3(0, SHELF, bench.back - 0.02), v3(0, FLOOR, bench.back - 0.02), v3(0, FLOOR, 0.44), v3(0, 0.56, FIREWALL), v3(0, 0.80, FIREWALL)], 0.05), [-wide, wide]);
  const ridge = (a) => TUNNEL.height * Math.min(1, 1.9 * Math.sin(Math.PI * a)) ** 0.6;
  trim.sheet('carpet', 18, 6, (a, b) => v3(lerp(-TUNNEL.halfWidth, TUNNEL.halfWidth, a), FLOOR + ridge(a) * lerp(1, 1.5, smoothstep(0.75, 1, b)), lerp(bench.z, FIREWALL, b)), { towards: v3(0, 2, 0) });

  const [front, back] = [FIREWALL, bench.back];
  const upright = (finish, low, high, nu, depth) => trim.sheet(finish, nu, 6, (a, b) => {
    const z = lerp(front, back, a);
    return v3(room.wall(z) + depth(z, b), lerp(low, high, b), z);
  }, { mirror: true, towards: v3(0, 0.6, 0) });
  upright('carpet', FLOOR, 0.44, 8, () => 0.01);
  const ribbed = (z) => (ribs && z < 0.50 && z > -0.10 ? 0.0035 * Math.abs(Math.sin(z * ribs)) : 0);
  upright('card', 0.44, belt - 0.075, ribs ? 150 : 24, (z, b) => DOOR_BULGE * Math.sin(Math.PI * b) + ribbed(z));
  const sill = (z) => [v3(0, belt - 0.075, 0), v3(-0.016, belt - 0.05, 0), v3(-0.014, belt - 0.008, 0), v3(0.014, belt + 0.002, 0), v3(room.skin(z) - 0.010 - room.wall(z), belt + 0.004, 0)];
  trim.sheet('cardTop', 24, 24, (a, b) => {
    const z = lerp(front, back, a);
    const line = rounded(sill(z), 0.012, 4);
    const at = b * (line.length - 1);
    const i = Math.min(line.length - 2, Math.floor(at));
    const p = line[i].clone().lerp(line[i + 1], at - i);
    return v3(room.wall(z) + p.x, p.y, z);
  }, { mirror: true, towards: v3(0, 1.6, 0) });

  for (const s of [1, -1]) {
    for (const z of room.doors.slice(0, 2)) trim.of('gap').box(s * (room.wall(z) + 0.004), 0.64, z, 0.016, 0.44, 0.005, 0.001);
    const at = (z) => s * (room.wall(z) + DOOR_BULGE);
    if (armrest === 'pull') trim.of('cardTop').box(at(0.05) - s * 0.012, 0.715, 0.03, 0.05, 0.036, 0.30, 0.016);
    else trim.of('cardTop').box(at(0.05) - s * 0.012, 0.70, -0.02, 0.055, 0.07, 0.46, 0.022);
    if (crank) {
      const handle = trim.of(crank);
      handle.add(cylinder(0.014, 0.020, 16).rotateY(Math.PI / 2), along(at(0.28) - s * 0.012, 0.66, 0.28));
      handle.box(at(0.25) - s * 0.022, 0.685, 0.25, 0.007, 0.012, 0.085, 0.003, [0.7, 0, 0]);
      trim.of('knob').add(cylinder(0.010, 0.026, 12).rotateY(Math.PI / 2), along(at(0.22) - s * 0.036, 0.712, 0.218));
    }
    trim.of('chrome').box(at(0.36) - s * 0.008, 0.765, 0.33, 0.010, 0.014, 0.075, 0.004);
  }

  if (room.isBetweenWheels) wheelHousings(trim, room);
  trim.span('shelf', [v3(0, SHELF, bench.back), v3(0, SHELF, Math.min(room.tail, bench.back - 0.03))], [-wide, wide], { towards: v3(0, 2, -1) });
}

function wheelHousings(trim, { housing: { x, y, z, radius } }) {
  const rim = (a, r) => v3(0, y + Math.sin(a * Math.PI) * r, z + Math.cos(a * Math.PI) * r);
  const inwards = { mirror: true, towards: v3(0, 0.9, z + 1.5) };
  trim.sheet('carpet', 24, 4, (a, b) => rim(a, radius).setX(lerp(x, x + 0.30, b)), { mirror: true, towards: v3(0.5, 3, z) });
  trim.sheet('carpet', 24, 4, (a, b) => rim(a, radius * b).setX(x), inwards);
}

// The back seat goes from wall to wall, in one piece or in several.
export function rearBench(trim, room, { seats: { pleats = 7, headrest = false }, places = 1 }) {
  const { bench } = room;
  const whole = 2 * (room.isBetweenWheels ? room.housing.x : room.wall(bench.z)) - 0.03;
  const w = whole / places;
  for (let i = 0; i < places; i++) {
    const x = (i + 0.5) * w - whole / 2;
    const seams = Math.round((pleats * 2) / places);
    trim.pad('seat', { at: [x, 0.555, bench.z - 0.03], size: [w - 0.004, 0.17, 0.44], pleats: seams, squareness: 0.32 / places });
    trim.pad('seat', { at: [x, 0.765, bench.back + 0.015], size: [w - 0.004, 0.44, 0.12], tilt: -0.16, pleats: seams, squareness: 0.32 / places });
    if (headrest) trim.pad('seat', { at: [x, 1.015, bench.back - 0.035], size: [0.23, 0.10, 0.07], tilt: -0.16 });
  }
}

const BOTTLE = [[0, 0], [0.033, 0], [0.033, 0.150], [0.028, 0.178], [0.013, 0.205], [0.012, 0.262], [0.015, 0.264], [0.015, 0.276], [0, 0.276]].map(([radius, height]) => new THREE.Vector2(radius, height));

// A van has no back seat. Whatever the band needs stands on bare planks.
export function loadArea(trim, room) {
  const { bench } = room;
  const wide = room.wall(bench.z) - 0.01;
  const deck = 0.60;
  for (let i = 0; i < 4; i++) trim.of('plank').box(0, deck, bench.back + 0.05 + i * 0.112, wide * 2, 0.022, 0.104, 0.003);
  trim.of('plank').box(0, deck - 0.13, bench.back + 0.445, wide * 2, 0.25, 0.018, 0.003);
  trim.of('hollow').box(0.36, deck + 0.11, bench.z, 0.42, 0.18, 0.28, 0.002);
  for (const y of [0.04, 0.12, 0.20]) {
    for (const z of [0.15, -0.15]) trim.of('plank').box(0.36, deck + y, bench.z + z, 0.45, 0.062, 0.014, 0.003);
    for (const s of [1, -1]) trim.of('plank').box(0.36 + s * 0.225, deck + y, bench.z, 0.014, 0.062, 0.30, 0.003);
  }
  for (let i = 0; i < 6; i++) trim.of('bottle').add(new THREE.LatheGeometry(BOTTLE, 16), along(0.23 + (i % 3) * 0.13, deck + 0.05, bench.z + (i < 3 ? 0.07 : -0.07)));
  trim.of('quilt').box(-0.34, deck + 0.18, bench.z, 0.40, 0.34, 0.24, 0.040);
  trim.of('chrome').box(-0.34, deck + 0.37, bench.z, 0.13, 0.014, 0.016, 0.004);
  for (const x of [-0.48, -0.20]) trim.of('chrome').box(x, deck + 0.27, bench.z + 0.122, 0.030, 0.045, 0.006, 0.002);
}

export function buildSeats(trim, { places }, { w = 0.46, top = 1.0, pleats = 7, sides = null, headrest = false }) {
  const [low, tilt] = [0.56, -0.17];
  for (const x of places) {
    trim.pad('seat', { at: [x, 0.530, -0.085], size: [w - (sides ? 0.10 : 0), 0.15, 0.47], pleats });
    trim.pad('seat', { at: [x, (low + top) / 2, -0.380], size: [w - (sides ? 0.10 : 0), top - low, 0.115], tilt, pleats });
    trim.of('carpet').box(x, 0.415, -0.10, w - 0.08, 0.13, 0.38, 0.02);
    if (sides) {
      for (const s of [1, -1]) {
        trim.pad(sides, { at: [x + s * (w / 2 - 0.04), 0.540, -0.085], size: [0.09, 0.165, 0.47] });
        trim.pad(sides, { at: [x + s * (w / 2 - 0.04), (low + top) / 2, -0.365], size: [0.09, top - low, 0.13], tilt });
      }
    }
    if (headrest) {
      trim.pad(sides ?? 'seat', { at: [x, top + 0.095, -0.435], size: [0.24, 0.13, 0.085], tilt });
      for (const s of [1, -1]) trim.of('chrome').box(x + s * 0.05, top + 0.02, -0.425, 0.010, 0.06, 0.010, 0.004);
    }
  }
}

// The top of the windscreen: visors folded up, and the mirror between them.
export function buildHeader(trim, room, { mirror = 'dark', visor = 'visor' }) {
  const z = room.top;
  const roof = room.roof(z - 0.03) - 0.028;
  for (const x of [0.31, -0.31]) trim.of(visor).box(x, room.roof(z - 0.10) - 0.026, z - 0.090, 0.31, 0.010, 0.095, 0.005, [-0.06, 0, 0]);
  const at = v3(0, Math.min(roof - 0.050, MIRROR_SIGHT.eye + MIRROR_SIGHT.rises * (z - MIRROR_SIGHT.from)), z - 0.045);
  trim.of(mirror).box(at.x, at.y, at.z, 0.200, 0.052, 0.016, 0.008).tube([v3(0, at.y, at.z + 0.012), v3(0, roof + 0.010, at.z + 0.032)], 0.006, 8);
  return at.add(v3(0, 0, -0.0088));
}

export function buildPedals(trim, { places: [driver] }) {
  const rubber = trim.of('rubber');
  for (const [x, w, h] of [[0.10, 0.055, 0.050], [0, 0.055, 0.050], [-0.105, 0.042, 0.11]]) rubber.box(driver + x, 0.455, 0.515, w, h, 0.016, 0.005, [-0.6, 0, 0]).box(driver + x, 0.56, 0.575, 0.012, 0.20, 0.010, 0.003, [-0.45, 0, 0]);
}

// How the wheel is made: a rim, whatever holds it, and what the driver presses to be heard.
export function buildWheel(trim, { radius, rim = 'rubber', thickness = 0.0115, spokes, spoke = 'rubber', spokeWidth = 0.018, dished = 0.034, holes = 0, hub, ring, pad, yoke }) {
  if (yoke) trim.of(rim).tube(yoke.map(([x, y]) => v3(x, y, 0)), thickness, 12);
  else trim.of(rim).add(new THREE.TorusGeometry(radius, thickness, 14, 72));
  for (const degrees of spokes) {
    const angle = THREE.MathUtils.degToRad(degrees);
    const place = new THREE.Matrix4().makeRotationZ(angle);
    const [from, to] = [hub.radius * 0.7, radius - thickness * 0.5];
    const length = Math.hypot(to - from, dished);
    trim.fix(place, (flat) => {
      flat.of(spoke).box((from + to) / 2, 0, -dished / 2, length, spokeWidth, 0.007, 0.003, [0, -Math.atan2(dished, to - from), 0]);
      for (let i = 0; i < holes; i++) {
        const share = lerp(0.36, 0.84, holes > 1 ? i / (holes - 1) : 0.5);
        flat.of('hollow').add(cylinder(spokeWidth * lerp(0.30, 0.20, share), 0.0085, 16), new THREE.Matrix4().makeRotationY(-Math.atan2(dished, to - from)).setPosition(lerp(from, to, share), 0, lerp(-dished, 0, share)));
      }
    });
  }
  trim.of(hub.finish).add(cylinder(hub.radius, 0.030, 36, hub.radius * 0.9), along(0, 0, -dished - 0.002));
  if (hub.cap) trim.of(hub.cap).add(cylinder(hub.radius * 0.55, 0.012, 28, hub.radius * 0.48), along(0, 0, -dished + 0.016));
  if (ring) {
    const [from, to] = ring.arc.map(THREE.MathUtils.degToRad);
    trim.of('chrome').add(new THREE.TorusGeometry(ring.radius, 0.0042, 8, 48, to - from).rotateZ(from), along(0, 0, -dished * 0.55));
  }
  if (pad) trim.of(pad.finish).box(0, pad.y ?? 0, -dished + 0.012, pad.w, pad.h, 0.030, 0.010);
}

export function buildColumn(trim, { finish = 'rubber', stalks = ['rubber', 'rubber'] }) {
  trim.of(finish).add(cylinder(0.036, 0.22, 24, 0.031), along(0, 0, -0.165)).box(0, -0.012, -0.125, 0.082, 0.090, 0.11, 0.018);
  for (const [i, stalk] of stalks.entries()) {
    const s = i ? 1 : -1;
    trim.of(stalk).tube([v3(s * 0.035, 0.004, -0.085), v3(s * 0.085, 0.012, -0.080), v3(s * 0.135, 0.020, -0.070)], 0.0046, 8).add(new THREE.SphereGeometry(0.0085, 12, 8), along(s * 0.137, 0.020, -0.070));
  }
}

export function buildGearLever(trim, { x = 0, z = 0.13, height = 0.23, lean = 0.05, boot = 'rubber', stick = 'chrome', top = 'knob' }) {
  const y = FLOOR + TUNNEL.height;
  const end = v3(x, y + height, z - lean);
  trim.of(boot).add(new THREE.CylinderGeometry(0.018, 0.055, 0.075, 24, 1), along(x, y + 0.03, z));
  trim.of(stick).tube([v3(x, y + 0.03, z), v3(x, y + height * 0.55, z - lean * 0.3), end], 0.0062, 10);
  trim.of(top).add(new THREE.SphereGeometry(0.021, 20, 14).scale(1, 1.15, 1), along(end.x, end.y, end.z));
  return end;
}

export function buildHandbrake(trim, { x = 0, z = -0.18 }) {
  const y = FLOOR + TUNNEL.height;
  trim.of('chrome').tube([v3(x, y, z - 0.12), v3(x, y + 0.055, z), v3(x, y + 0.085, z + 0.07)], 0.008, 8);
  trim.of('rubber').tube([v3(x, y + 0.075, z + 0.045), v3(x, y + 0.097, z + 0.095), v3(x, y + 0.119, z + 0.145)], 0.013, 12);
}

// A raised hood around what the driver reads, open towards the eyes. Below: how far a rim that goes all round stands out there.
export function cowl(trim, finish, { x, y, z, tilt }, { w, h, depth, radius = 0.02, lip = 0.010, below = 0 }) {
  trim.fix(facingDriver({ x, y, z, tilt }), (flat) => {
    const [side, top] = [w / 2, h / 2];
    const over = [v3(-side, -top, 0), v3(-side, top, 0), v3(side, top, 0), v3(side, -top, 0)];
    const edge = rounded(below ? [v3(0, -top, 0), ...over, v3(0, -top, 0)] : over, radius, 6);
    const last = edge.length - 1;
    const at = (a, grow, out) => {
      const i = Math.min(last - 1, Math.floor(a * last));
      const p = edge[i].clone().lerp(edge[i + 1], a * last - i);
      const reach = Math.min(1, (p.y + h / 2) / (h * 0.5));
      return v3(p.x * (1 + (2 * grow) / w), p.y * (1 + (2 * grow) / h), out * lerp(below || 0.35, 1, reach));
    };
    flat.sheet(finish, last, 6, (a, b) => at(a, 0.002, lerp(-0.01, depth, b)), { towards: v3(0, 0, 0.01) });
    flat.sheet(finish, last, 3, (a, b) => at(a, lerp(0.002, lip, b), depth), { towards: v3(0, 0, 1) });
    flat.sheet(finish, last, 6, (a, b) => at(a, lip, lerp(depth, -0.10, b)), { towards: v3(0, 0.6, 0.4) });
  });
}

// Everything that the makers of one car had in common with all the others.
export function furnishCar(cabin, style) {
  const { trim } = cabin;
  cabin.room = new Room(cabin.car);
  buildTub(trim, cabin.room, style);
  buildSeats(trim, cabin.room, style.seats);
  (style.behind ?? rearBench)(trim, cabin.room, style);
  style.leaves?.(trim);
  buildPedals(trim, cabin.room);
  cabin.hangMirror(buildHeader(trim, cabin.room, style), 0.188, 0.042);
  style.fit(cabin);
}

// Most of the inside of a bus can be seen from the street, so it is there already. What is missing is the driver's own corner.
export function furnishBus(cabin, style) {
  cabin.hangMirror(v3(0, 1.375, 0.80), 0.30, 0.072);
  cabin.trim.of('dark').box(0, 1.375, 0.810, 0.32, 0.088, 0.016, 0.010).box(0, 1.435, 0.835, 0.016, 0.06, 0.014, 0.004);
  style.fit(cabin);
}
