import * as THREE from 'three';
import { Burbot } from './burbot.js';
import { KAHLAJA } from './carKahlaja.js';
import { Cat } from './cat.js';
import { groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';
import { FLAME, flickerOf, stormLantern } from './stormLantern.js';
import { clamp, damp, lerp, smoothstep, valueNoise, wrapAngle } from './util.js';
import { VehicleModel } from './vehicleModel.js';
import { AT_EASE, Villager } from './villager.js';

// Everything as seen from the box Mall sits on, which looks towards the ice road.
const HOLE = { x: 0, z: 0.98, radius: 0.128 };
const SEAT = { top: 0.40, size: 0.96 };
const CAT = { x: -0.62, z: 1.02, turn: Math.PI / 2 };
const SHAWL = [[0.235, 0.215, 0.180], [0.085, 0.060, 0.045]];
const BLANKET = { half: { x: 0.165, z: 0.190 }, layer: 0.019, turn: 0.10 };
const LANTERN = { x: 0.60, z: 0.86, size: 1.25 };
const BOAT = { x: 2.75, z: -0.35, yaw: 0.22 };
const ROD = { hand: v3(-0.085, 0.665, 0.435), raisedBy: 0.26, length: 0.62, rests: -0.20, up: 0.80, bends: { fish: 0.17, tug: 0.10 } };
const WATERLINE = 0.014;
const SLUSH_LIES = { within: 0.18, high: 0.052 };
const FISH = { hangs: 0.13, waits: -0.85, size: 1.05 };
const LANTERN_SHINES_FROM = 0.42;

const DRAWN_WITHIN = 130;
const [SHINES_WITHIN, SHADOW_WITHIN] = [70, 60];
const GLOW = 0.26;
const CASTS = { centre: v3(0, 0.62, 0.05), half: v3(0.24, 0.50, 0.24) };
const NECK_TURNS = 1.1;

const OUTFIT = {
  cloth: [0.12, 0.24, 0.28], trim: [0.08, 0.14, 0.17], length: 0.12, trousers: [0.075, 0.080, 0.070], mitten: [0.42, 0.10, 0.08],
  hat: 'ushanka', hatColor: [0.10, 0.12, 0.09], hatBand: [0.30, 0.23, 0.16], hair: [0.34, 0.27, 0.18], scarf: [[0.62, 0.56, 0.44], [0.14, 0.32, 0.38]],
  looks: { skin: [0.55, 0.31, 0.22], hair: [0.34, 0.27, 0.18], cut: 'bald', brow: [0.24, 0.18, 0.12], browWeight: 0.65, browLift: 0.003, iris: [0.10, 0.20, 0.22], lips: [0.46, 0.12, 0.10], width: 0.95, jaw: 0.88, nose: 0.92, cheeks: 1.0, smile: 1.0, blush: 0.5, coldNose: 0.3 },
};
const [LEANS_OVER, LEANS_BACK] = [0.27, -0.02];
const SITS = { ...AT_EASE, sit: 1, knees: 1.42, lean: LEANS_OVER };
const HER_KNEE = v3(0.115, 0.605, 0.385);

const WOOD = [0.250, 0.175, 0.100];
const [STEEL, RED, WATER, ICE, ICE_WALL, SLUSH, WOOL, LINEN] = [[0.30, 0.31, 0.33], [0.36, 0.035, 0.025], [0.006, 0.010, 0.013], [0.20, 0.27, 0.31], [0.13, 0.24, 0.30], [0.52, 0.58, 0.64], [0.30, 0.055, 0.045], [0.42, 0.38, 0.30]];

const box = (figure, x, y, z, w, h, d, color, turn = 0) => figure.add(new THREE.BoxGeometry(w, h, d), color, new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z));
const stick = (figure, from, to, radius, color) => {
  const along = to.clone().sub(from);
  const turn = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), along.clone().normalize());
  figure.add(new THREE.CylinderGeometry(radius, radius, along.length(), 10), color, new THREE.Matrix4().compose(from.clone().lerp(to, 0.5), turn, v3(1, 1, 1)));
};

// A box that has held fish for longer than it has been a seat, and a drill as tall as the one who turns it.
function belongings() {
  const figure = new Figure();
  for (let i = 0; i < 4; i++) {
    const y = 0.050 + i * 0.088;
    for (const s of [-1, 1]) {
      box(figure, 0, y, s * 0.155, 0.50, 0.078, 0.016, WOOD.map((c) => c * (0.85 + 0.25 * Math.sin(i * 2.7 + s) ** 2)));
      box(figure, s * 0.250, y, 0, 0.016, 0.078, 0.30, WOOD.map((c) => c * (0.80 + 0.25 * Math.cos(i * 1.7 + s) ** 2)));
    }
  }
  box(figure, 0, 0.360, 0, 0.53, 0.018, 0.35, WOOD);
  figure.sculpt(v3(0, 0.378, 0), (p) => Math.max(ellipsoid(0, 0.372, 0, 0.27, 0.026, 0.19)(p) - 0.004 * valueNoise(p.x * 60 + 9, p.z * 60 + 9), 0.366 - p.y), [0.42, 0.39, 0.33], { across: 60, down: 24 });

  const [foot, top] = [v3(-1.02, -0.18, 0.22), v3(-1.10, 1.06, 0.14)];
  stick(figure, foot, top, 0.012, RED);
  const elbow = top.clone().add(v3(0.16, 0.02, 0.02));
  const [turned, knob] = [elbow.clone().add(v3(-0.012, 0.20, -0.012)), top.clone().add(v3(-0.013, 0.21, -0.013))];
  stick(figure, top, elbow, 0.011, RED);
  stick(figure, elbow, turned, 0.011, RED);
  stick(figure, turned, knob, 0.011, RED);
  stick(figure, knob, knob.clone().add(v3(-0.005, 0.06, -0.004)), 0.011, RED);
  figure.sculpt(knob.clone().add(v3(-0.006, 0.085, -0.005)), ellipsoid(knob.x - 0.006, knob.y + 0.085, knob.z - 0.005, 0.046, 0.026, 0.046), WOOD, { across: 24, down: 14 });
  figure.sculpt(foot.clone().setY(0), (p) => ellipsoid(foot.x, -0.02, foot.z, 0.19, 0.085, 0.17)(p) - 0.016 * valueNoise(p.x * 26 + 40, p.z * 26 + 40) - 0.006 * valueNoise(p.x * 90 + 40, p.z * 90 + 40), SLUSH, { across: 60, down: 40 });
  figure.sculpt(elbow.clone().add(v3(-0.006, 0.12, -0.006)), taperedCapsule(elbow.clone().add(v3(-0.003, 0.05, -0.003)), elbow.clone().add(v3(-0.011, 0.19, -0.011)), 0.019, 0.019), WOOD, { across: 12, down: 12 });
  const upright = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), top.clone().sub(foot).normalize());
  for (const lift of [0, -0.004]) figure.add(flight(lift), STEEL, new THREE.Matrix4().compose(foot, upright, v3(1, 1, 1)));
  figure.add(new THREE.CylinderGeometry(0.036, 0.036, 0.20, 18).translate(-0.36, 0.10, -0.10), [0.04, 0.13, 0.09]);
  figure.add(new THREE.CylinderGeometry(0.030, 0.034, 0.045, 18).translate(-0.36, 0.222, -0.10), STEEL);
  return figure.add(blanket(), (p) => (Math.sin((p.x - CAT.x) * 62) > 0.80 ? LINEN : WOOL), new THREE.Matrix4().makeRotationY(BLANKET.turn).setPosition(CAT.x, 0, CAT.z));
}

// Folded twice, and sat on.
function blanket() {
  const { half, layer } = BLANKET;
  const cloth = new THREE.BoxGeometry(2, 1, 2, 48, 24, 48);
  const { position } = cloth.attributes;
  for (let i = 0; i < position.count; i++) {
    const [across, up, along] = [position.getX(i), (position.getY(i) + 0.5) * 3, position.getZ(i)];
    const fold = Math.sqrt(Math.max(0, 1 - (2 * (up % 1.0001) - 1) ** 2));
    const [x, z] = [across * (half.x + 0.010 * fold), along * (half.z + 0.010 * fold + 0.004 * Math.sin(Math.floor(up) * 5))];
    const hollow = 0.30 * Math.exp(-(x * x + z * z) / 0.014);
    const rounded = 1 - 0.16 * Math.max(across ** 8, along ** 8);
    position.setXYZ(i, x, up * layer * rounded * (1 - hollow) * (0.93 + 0.14 * valueNoise(x * 13 + 9, z * 13 + 9)), z);
  }
  cloth.computeVertexNormals();
  return cloth;
}

const stripe = (at) => step01(0.62, 0.86, Math.sin(at * 78)) * 0.55;
const checked = (p) => mix3(SHAWL[0], SHAWL[1], Math.max(stripe(p.x + 0.4 * p.z), stripe(p.y * 1.1)));

// Checked and as large as a blanket, as it was worn over the coat in her grandmother's day.
function bigShawl() {
  const drape = blend(0.08, ...[-1, 1].map((s) => taperedCapsule(v3(s * 0.045, 0.565, -0.004), v3(s * 0.185, 0.490, -0.004), 0.080, 0.088)), ellipsoid(0, 0.440, 0.010, 0.190, 0.140, 0.160));
  const hem = (p) => 0.345 - 0.32 * Math.max(0, 0.16 - Math.abs(p.x)) + 0.008 * Math.sin(Math.atan2(p.x, p.z) * 16);
  const folds = (p) => 0.006 * Math.sin(Math.atan2(p.x, p.z) * 11) * step01(0.56, 0.42, p.y);
  return new Figure().sculpt(v3(0, 0.490, 0), (p) => Math.max(drape(p) - folds(p), hem(p) - p.y), checked, { across: 150, down: 80, reach: 0.4 });
}

// What hangs down over an arm and goes wherever the arm goes.
function shawlEnd(side) {
  const over = taperedCapsule(v3(-side * 0.012, 0.004, 0), v3(side * 0.010, -0.170, 0.004), 0.080, 0.079);
  const around = (p) => Math.atan2(p.x * side, p.z);
  const hem = (p) => -0.165 - 0.050 * Math.cos(around(p) - 2.0);
  const fringe = (p) => 0.016 * Math.abs(Math.sin(around(p) * 14));
  const colour = (p) => (p.y < hem(p) + 0.018 ? SHAWL[1] : checked(p));
  return new Figure().sculpt(v3(0, -0.08, 0), (p) => Math.max(over(p) - 0.005 * Math.sin(around(p) * 6) * step01(-0.02, -0.14, p.y), hem(p) - fringe(p) - p.y), colour, { across: 90, down: 60, reach: 0.4 });
}

// One plait, over the shoulder that has no scarf on it.
function plait(hair) {
  const strands = [v3(-0.075, 0.665, 0.050), v3(-0.108, 0.555, 0.098), v3(-0.100, 0.330, 0.158)];
  const rope = blend(0.02, taperedCapsule(strands[0], strands[1], 0.021, 0.023), taperedCapsule(strands[1], strands[2], 0.023, 0.014));
  const crossing = (p) => 0.0045 * Math.abs(Math.sin(p.y * 70 + Math.sign(p.x - strands[1].x) * 0.8));
  return new Figure().sculpt(v3(-0.103, 0.49, 0.116), (p) => rope(p) - crossing(p), (p) => (p.y < 0.352 && p.y > 0.338 ? RED : hair.map((c) => c * (0.7 + 60 * crossing(p)))), { across: 26, down: 90 });
}

// The blade that winds up the lower half of the drill.
function flight(lift) {
  const sheet = new THREE.PlaneGeometry(1, 1, 1, 120);
  const { position } = sheet.attributes;
  for (let i = 0; i < position.count; i++) {
    const [out, up] = [0.012 + 0.088 * (position.getX(i) + 0.5), position.getY(i) + 0.5];
    const turn = up * 7 * Math.PI;
    position.setXYZ(i, Math.cos(turn) * out, 0.05 + up * 0.56 + lift, Math.sin(turn) * out);
  }
  if (lift < 0) sheet.index.array.reverse();
  sheet.computeVertexNormals();
  return sheet;
}

// Old ice: cloudy here, clear and dark there, with cracks that have frozen shut again.
function sweptIce({ x, z }) {
  const cloudy = 0.5 + 0.5 * valueNoise(x * 7 + 40, z * 7 + 40);
  const crackAt = (across, along) => Math.abs(across + 0.05 * valueNoise(along * 9 + 40, 3) + 0.016 * valueNoise(along * 40 + 40, 7));
  const crack = Math.min(crackAt(x * 0.8 + (z - HOLE.z) * 0.6 + 0.24, z), crackAt((z - HOLE.z) * 0.9 - x * 0.35 + 0.30, x));
  return mix3(mix3(ICE.map((c) => c * 0.55), ICE.map((c) => c * 1.15), cloudy), SLUSH, step01(0.010, 0.002, crack) * 0.7);
}

// Swept ice, a hole with black water in it, and what the drill has brought up.
function hole() {
  const { x, z, radius } = HOLE;
  const figure = new Figure();
  const ring = (inner, outer, segments, rings, heightAt, color) => {
    const sheet = new THREE.RingGeometry(inner, outer, segments, rings).rotateX(-Math.PI / 2);
    const { position } = sheet.attributes;
    for (let i = 0; i < position.count; i++) position.setY(i, heightAt(position.getX(i), position.getZ(i)));
    sheet.computeVertexNormals();
    figure.add(sheet, color, new THREE.Matrix4().setPosition(x, 0, z));
  };
  const edge = (px, pz) => 0.60 + 0.12 * valueNoise(px * 4 + 20, pz * 4 + 20);
  ring(radius - 0.01, 0.75, 180, 60, (px, pz) => 0.022 - 0.09 * smoothstep(edge(px, pz) - 0.08, edge(px, pz) + 0.06, Math.hypot(px, pz)), sweptIce);
  const wall = (p) => mix3(WATER, ICE_WALL, step01(0.66, 1.0, Math.hypot(p.x - x, p.z - z) / radius) ** 1.6);
  figure.add(new THREE.RingGeometry(0.0005, radius + 0.01, 48, 14).rotateX(-Math.PI / 2), wall, new THREE.Matrix4().setPosition(x, WATERLINE, z));
  ring(radius, radius + SLUSH_LIES.within, 110, 26, (px, pz) => {
    const out = clamp((Math.hypot(px, pz) - radius) / SLUSH_LIES.within, 0, 1);
    const thrown = 0.35 + 0.95 * step01(-0.5, 0.9, Math.sin(Math.atan2(pz, px) * 1 - 0.9)) + 0.5 * valueNoise(px * 9 + 30, pz * 9 + 30);
    const heap = Math.sin(Math.PI * Math.min(1, out + 0.12)) * thrown;
    const grains = 0.012 * valueNoise(px * 95 + 50, pz * 95 + 50) + 0.007 * valueNoise(px * 210 + 50, pz * 210 + 50);
    return WATERLINE - 0.002 + SLUSH_LIES.high * heap + grains * step01(0, 0.25, out) - 0.03 * step01(0.75, 1, out);
  }, SLUSH);
  return figure;
}

function rod() {
  const figure = new Figure();
  figure.sculpt(v3(0, 0, 0), taperedCapsule(v3(0, 0, -0.075), v3(0, 0, 0.075), 0.016, 0.013), [0.42, 0.27, 0.13], { across: 14, down: 18 });
  figure.add(new THREE.CylinderGeometry(0.032, 0.032, 0.022, 20).rotateZ(Math.PI / 2).translate(0, -0.040, 0.045), [0.05, 0.05, 0.055]);
  return figure;
}

const FROM_HANDLE = 0.07;

// The part of the rod that gives.
class Blank {
  constructor(material) {
    this.mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0050, ROD.length - FROM_HANDLE, 8, 12).rotateX(Math.PI / 2).translate(0, 0, (ROD.length + FROM_HANDLE) / 2), material);
    const { position } = this.mesh.geometry.attributes;
    position.setUsage(THREE.DynamicDrawUsage);
    this.straight = position.array.slice();
  }

  // by: how far its tip hangs down.
  bend(by) {
    const { position } = this.mesh.geometry.attributes;
    const { straight } = this;
    for (let i = 0; i < straight.length; i += 3) position.array[i + 1] = straight[i + 1] - by * ((straight[i + 2] - FROM_HANDLE) / (ROD.length - FROM_HANDLE)) ** 2;
    position.needsUpdate = true;
  }
}

// Mall and the cat, out on the lake for a burbot.
export class AnglersCamp {
  constructor(scene, village) {
    this.village = village;
    this.root = new THREE.Group();
    this.root.visible = false;
    const wool = villageMaterial({ vertexColors: true, roughness: 0.94 }, { wrap: 0.35, ambient: 1.3, isVan: true });
    const wet = villageMaterial({ vertexColors: true, roughness: 0.28 }, { wrap: 0.2 });
    this.mall = new Villager(wool, OUTFIT);
    this.mall.root.scale.setScalar(SEAT.size);
    this.mall.body.add(bigShawl().build(wool), plait(OUTFIT.hair).build(wool));
    for (const { side, shoulder } of this.mall.arms) shoulder.add(shawlEnd(side).build(wool));
    this.mall.placeAt(0, SEAT.top + 0.075 - 0.90 * SEAT.size, -0.02, 0);
    this.cat = new Cat();
    this.cat.root.position.set(CAT.x, 0.058, CAT.z);
    this.cat.root.rotation.y = CAT.turn;
    this.rod = rod().build(wool);
    this.blank = new Blank(villageMaterial({ color: 0xbc5a30, roughness: 0.4 }, { isVan: true }));
    this.rod.add(this.blank.mesh);
    this.line = new THREE.Mesh(new THREE.CylinderGeometry(0.0013, 0.0013, 1, 5).translate(0, -0.5, 0), villageMaterial({ color: 0xb8c0c4, roughness: 0.4 }, { ambient: 1.4, isVan: true }));
    this.fish = new Burbot();
    this.fish.root.scale.setScalar(FISH.size);
    this.boat = new VehicleModel(village.environment, KAHLAJA);
    this.boat.root.position.set(BOAT.x, 0, BOAT.z);
    this.boat.root.rotation.y = BOAT.yaw;
    this.lantern = stormLantern(this.boat.materials.rust);
    this.lantern.scale.setScalar(LANTERN.size);
    this.lantern.position.set(LANTERN.x, 0.012, LANTERN.z);
    this.root.add(this.mall.root, this.cat.root, this.rod, this.line, this.fish.root, this.boat.root, this.lantern, belongings().build(wool), hole().build(wet));
    this.bodies = [{ box: true, hx: 1.12, hz: 1.86, kind: 'house' }, { r: 0.95, kind: 'house' }];
    this.glow = { position: v3(0, -99, 0), color: new THREE.Color(0, 0, 0) };
    village.post.lamps.push(this.glow);
    this.clock = this.raised = this.tugs = 0;
    scene.add(this.root);
  }

  pitchAt({ x, z, yaw }) {
    this.root.position.set(x, groundHeight(x, z), z);
    this.root.rotation.y = yaw;
    this.root.updateMatrixWorld(true);
    const [boat, people] = this.bodies;
    const spotOf = (at) => this.root.localToWorld(at);
    const beside = spotOf(v3(BOAT.x, 0, BOAT.z));
    const middle = spotOf(v3(0, 0, 0.45));
    Object.assign(boat, { x: beside.x, z: beside.z, yaw: yaw + BOAT.yaw });
    Object.assign(people, { x: middle.x, z: middle.z });
    for (const body of this.bodies) this.village.physics.grid.add(body);
    Object.assign(this, { raised: 0, tugs: 0 });
    this.mall.wanted = SITS;
    this.mall.update(9);
  }

  strike() {
    for (const body of this.bodies) this.village.physics.grid.remove(body);
    this.root.visible = false;
    this.glow.color.setScalar(0);
  }

  // Where the boat stands, for whoever drives it away.
  get berth() {
    const { x, z } = this.bodies[0];
    return { x, z, yaw: this.root.rotation.y + BOAT.yaw };
  }

  get holeAt() {
    return this.root.localToWorld(v3(HOLE.x, 0, HOLE.z));
  }

  // raises: from 0, watching the hole, to 1, with the fish in the air. tugs: how hard it pulls. listener: whom she talks to.
  live(dt, { distance, raises, tugs, listener }) {
    this.root.visible = distance < DRAWN_WITHIN;
    this.clock += dt;
    if (!this.root.visible) {
      this.glow.color.setScalar(0);
      return;
    }
    this.raised = damp(this.raised, raises, 3.2, dt);
    this.tugs = damp(this.tugs, tugs, 14, dt);
    this.fishFor();
    this.look(dt, listener);
    this.boat.lightUp({ lamps: 0, brakes: 0 });
    this.boat.follow();
    this.shine(distance);
  }

  fishFor() {
    const { raised, clock } = this;
    const nods = this.tugs * (0.10 + 0.10 * Math.sin(clock * 15) * Math.sin(clock * 5.3)) * (1 - 0.6 * raised);
    const jigs = 0.035 * Math.max(0, Math.sin(clock * 0.9)) ** 8 * Math.sin(clock * 12);
    const angle = lerp(ROD.rests, ROD.up, raised) - nods + jigs * (1 - this.tugs);
    this.rod.position.copy(ROD.hand).setY(ROD.hand.y + ROD.raisedBy * raised);
    const turn = Math.atan2(HOLE.x - ROD.hand.x, HOLE.z - ROD.hand.z);
    this.rod.rotation.set(-angle, turn, 0, 'YXZ');
    const lifted = smoothstep(0.05, 1, raised);
    const bent = ROD.bends.fish * lifted + ROD.bends.tug * this.tugs * (1 - lifted);
    this.blank.bend(bent);
    const tip = v3(0, -bent, ROD.length).applyEuler(this.rod.rotation).add(this.rod.position);
    const inHole = v3(HOLE.x, FISH.waits, HOLE.z);
    const mouth = inHole.lerp(v3(tip.x, tip.y - FISH.hangs, tip.z), lifted);
    const isUp = raised > 0.04;
    this.fish.root.visible = isUp;
    this.fish.root.position.copy(mouth);
    this.fish.root.rotation.y = 1.0 + 0.45 * Math.sin(clock * 0.8);
    this.fish.wriggle(clock, 0.35 + 0.65 * this.tugs);
    const end = isUp ? mouth : v3(HOLE.x, WATERLINE, HOLE.z);
    const down = end.sub(tip);
    this.line.position.copy(tip);
    this.line.scale.y = down.length();
    this.line.quaternion.setFromUnitVectors(v3(0, -1, 0), down.normalize());
  }

  look(dt, listener) {
    const { mall, cat, raised } = this;
    const heard = listener ? this.root.worldToLocal(listener.clone()) : null;
    const turn = heard ? clamp(wrapAngle(Math.atan2(heard.x, heard.z)), -NECK_TURNS, NECK_TURNS) : 0;
    const nod = heard ? 0.02 : lerp(0.42, 0.06, raised);
    this.root.updateMatrixWorld(true);
    const [knee, grip] = [HER_KNEE, this.rod.position].map((at) => this.root.localToWorld(at.clone()));
    mall.wanted = { ...SITS, lean: lerp(LEANS_OVER, LEANS_BACK, raised), nod, turn, arms: [mall.reachFor(0, knee, 0.5), mall.reachFor(1, grip, 0.5)] };
    mall.update(dt);
    const isCurious = heard && Math.sin(this.clock * 0.5) > 0.55;
    const catTurn = isCurious ? clamp(wrapAngle(Math.atan2(heard.x - CAT.x, heard.z - CAT.z) - CAT.turn), -1.2, 1.2) : 0.05;
    cat.update(dt, { turn: catTurn, nod: isCurious ? -0.15 : lerp(0.48, -0.42, raised), cares: Math.max(this.tugs, raised) });
  }

  shine(distance) {
    const color = FLAME.light.clone().multiplyScalar(1.35 * flickerOf(this.clock));
    this.glow.color.copy(color).multiplyScalar(GLOW);
    this.glow.position.copy(this.root.localToWorld(v3(LANTERN.x, FLAME.up * LANTERN.size, LANTERN.z)));
    const { limelight } = this.village;
    const position = this.glow.position.clone().setY(this.glow.position.y + LANTERN_SHINES_FROM);
    if (distance < SHINES_WITHIN) limelight.askForLamp(this, { position, color, distance });
    if (distance < SHADOW_WITHIN) limelight.askForShadow(this, { ...CASTS, root: this.root, distance });
  }
}
