import * as THREE from 'three';
import { THRESHING_BARN } from './layout.js';
import { villageMaterial } from './lighting.js';
import { Figure, blend, ellipsoid, step01, taperedCapsule, v3 } from './sculpt.js';
import { CHAFF_HEAP, HAT_HOLE, REHEPAPP_STANDS as STANDS, RYE_ON_FLOOR } from './threshingBarn.js';
import { clamp, damp, lerp, makeRandom, smoothstep, valueNoise, wrapAngle } from './util.js';
import { AT_EASE, HATS, Villager, bareHand, coat, longBeard, sleeve } from './villager.js';

// All places as seen from the middle of the threshing floor: x away from the road, z along the way through.
const SACK = { x: 3.86, z: -0.44 };
const THRESHES_TOWARDS = Math.atan2(RYE_ON_FLOOR.x - STANDS.x, RYE_ON_FLOOR.z - STANDS.z);
const SEAT = { x: 2.46, y: 3.87, z: 1.02 };
const DRAWN_UP_BY = 1.35;
const HAT_HELD_AT = new THREE.Vector3(HAT_HOLE.x, 1.02, HAT_HOLE.z);
const [RIM_HIGH, RIM_WIDE] = [0.045, 0.150];
const TIPPED = 0.42;
const GOLD_FROM = 3.95;

const [SKIN, SOOTY_HANDS, GREY_BEARD, CHAFF] = [[0.33, 0.175, 0.115], [0.150, 0.088, 0.060], [0.185, 0.165, 0.140], [0.62, 0.45, 0.16]];
const SHEEPSKIN = [0.058, 0.044, 0.032];
const LINEN = [0.300, 0.275, 0.230];
const ROPE = [0.33, 0.25, 0.14];
const SACKCLOTH = [0.085, 0.070, 0.058];
const RED_CORD = [0.42, 0.045, 0.035];
const FUR = [0.115, 0.085, 0.060];

// Whoever threshes finds straw in his beard until spring.
function beardWithStraws(figure, colour) {
  longBeard(figure, colour);
  for (const [x, y, z, lean, turn] of [[0.048, -0.115, 0.122, 0.9, 0.5], [-0.046, -0.170, 0.150, -0.7, -0.3], [0.020, -0.225, 0.170, 0.4, 0.2], [-0.072, -0.105, 0.112, -1.1, -0.7], [0.066, -0.190, 0.140, 1.2, 0.8], [-0.012, -0.125, 0.148, 1.4, 0]]) {
    figure.add(new THREE.CylinderGeometry(0.0022, 0.0030, 0.072, 5).rotateZ(lean).rotateY(turn).translate(x, y, z), CHAFF);
  }
  return figure;
}

// Wool side out, and a rope round it.
function sheepskin(clothes) {
  const figure = coat({ ...clothes, isShaggy: true });
  const round = (turn, y) => v3(Math.sin(turn) * 0.222, y, Math.cos(turn) * 0.182 + 0.012);
  const TURNS = 24;
  for (let i = 0; i < TURNS; i++) {
    const [from, to] = [round((i / TURNS) * Math.PI * 2, 0.150), round(((i + 1) / TURNS) * Math.PI * 2, 0.150)];
    figure.sculpt(from.clone().lerp(to, 0.5), taperedCapsule(from, to, 0.016, 0.016), ROPE, { across: 9, down: 8, reach: 0.1 });
  }
  const knot = round(0.25, 0.150);
  for (const [dx, length] of [[-0.03, 0.20], [0.035, 0.15]]) {
    const end = knot.clone().add(v3(dx, -length, 0.022));
    figure.sculpt(knot.clone().lerp(end, 0.5), taperedCapsule(knot, end, 0.013, 0.016), ROPE, { across: 9, down: 14, reach: 0.25 });
  }
  return figure.sculpt(knot, ellipsoid(knot.x, knot.y, knot.z + 0.01, 0.030, 0.024, 0.022), ROPE, { across: 12, down: 10, reach: 0.1 });
}

const OUTFIT = {
  cloth: SHEEPSKIN, trim: [0.105, 0.082, 0.058], length: 0.30, wear: sheepskin, trousers: [0.065, 0.060, 0.058], mitten: SOOTY_HANDS, hand: bareHand, hat: 'none',
  sleeveShape: (length, from, to) => sleeve(length, from * 1.08, to * 1.22, LINEN), beard: GREY_BEARD, beardShape: beardWithStraws,
  looks: { skin: SKIN, sooty: 'kiln', hair: [0.13, 0.11, 0.085], cut: 'thinning', whiskers: 'bushy', whiskerColor: GREY_BEARD, brow: [0.10, 0.08, 0.06], browWeight: 1.5, browLift: 0.004, iris: [0.13, 0.10, 0.04], width: 0.96, jaw: 0.90, nose: 1.45, cheeks: 1.3, smile: 1.5, blush: 0.35 },
};
const SMALL = 0.88;
const PUSHED_BACK = { at: new THREE.Vector3(0, 0.016, -0.010), tilt: -0.20 };

const figureOf = (shape) => shape(new Figure());

const furHat = (figure) => HATS.ushanka(figure, { hat: [0.085, 0.066, 0.050], hatBand: FUR });

// The fur hat as it is held out: open, its flaps turned down outside, and with a hole where the head used to be.
const HOLE = 0.034;
function openHat(figure) {
  const outline = [[HOLE, -0.082], [0.085, -0.066], [0.118, -0.025], [0.128, 0.020], [0.152, 0.040], [0.158, 0.062], [0.142, 0.080], [0.120, 0.074], [0.110, 0.030], [0.098, -0.020], [0.066, -0.054], [HOLE, -0.066], [HOLE, -0.082]];
  const shape = new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, y)), 54);
  const { position } = shape.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const tuft = 1 + (y > 0.025 ? 0.10 : 0.03) * (valueNoise(x * 130 + 40, z * 130 + y * 70 + 40) - 0.3);
    position.setXYZ(i, x * tuft, y, z * tuft);
  }
  shape.computeVertexNormals();
  const isInside = (p) => Math.hypot(p.x, p.z) < 0.119 && p.y > -0.072 && p.y < 0.074;
  figure.add(shape, (p) => (isInside(p) ? [0.150, 0.034, 0.026] : p.y > 0.025 ? FUR : [0.085, 0.066, 0.050]));
  const fur = (p) => valueNoise(p.x * 150 + 40, p.y * 130 + p.z * 140 + 40) * 0.008;
  for (const s of [-1, 1]) {
    const flap = blend(0.02, ellipsoid(s * 0.150, 0.010, 0, 0.022, 0.052, 0.052), ellipsoid(s * 0.156, -0.050, 0, 0.017, 0.034, 0.038));
    figure.sculpt(v3(s * 0.152, -0.010, 0), (p) => flap(p) - fur(p), FUR, { across: 26, down: 26, reach: 0.2 });
  }
  return figure;
}

// What stays in it while it runs out below.
const goldInHat = (figure) => figure.sculpt(v3(0, -0.02, 0), (p) => Math.max(ellipsoid(0, -0.018, 0, 0.102, 0.034, 0.102)(p) - 0.007 * valueNoise(p.x * 210 + 30, p.z * 210 + 30), -0.045 - p.y), [1, 1, 1], { across: 48, down: 24, reach: 0.2 });

function sack(figure) {
  const bag = blend(0.10, ellipsoid(0, 0.22, 0, 0.23, 0.23, 0.20), ellipsoid(-0.06, 0.16, 0.05, 0.19, 0.17, 0.18), taperedCapsule(v3(0, 0.36, 0), v3(-0.02, 0.50, 0.01), 0.09, 0.04));
  const lumps = (p) => valueNoise(p.x * 9 + 20, p.y * 9 + p.z * 9 + 20) * 0.030;
  const weave = (p) => SACKCLOTH.map((c) => c * (0.8 + 0.4 * valueNoise(p.x * 60 + 30, p.y * 60 + p.z * 60 + 30)));
  return figure
    .sculpt(v3(0, 0.24, 0), (p) => Math.max(bag(p) - lumps(p), -p.y), weave, { across: 44, down: 40, reach: 0.6 })
    .add(new THREE.TorusGeometry(0.052, 0.013, 8, 22).rotateX(Math.PI / 2).translate(-0.02, 0.500, 0.01), RED_CORD)
    .sculpt(v3(-0.02, 0.56, 0.01), (p) => ellipsoid(-0.02, 0.56, 0.01, 0.08, 0.05, 0.07)(p) + Math.sin(Math.atan2(p.x + 0.02, p.z) * 9) * 0.010, weave, { across: 36, down: 16 });
}

const [THIGH, SHIN] = [0.48, 1.16];
const TROUSERS = [0.150, 0.140, 0.150];
const PATCH = [0.42, 0.10, 0.06];

const thigh = (figure) => figure.sculpt(v3(0, -THIGH / 2, 0), blend(0.05, taperedCapsule(v3(0, 0.04, 0), v3(0, -THIGH, 0), 0.105, 0.078), ellipsoid(0, 0.04, -0.03, 0.15, 0.12, 0.15)), TROUSERS, { across: 26, down: 26, reach: 0.5 });

function trouserLeg(figure, { to, patchAt }) {
  const leg = taperedCapsule(v3(0, 0, 0), v3(0, -to, 0), 0.080, 0.070);
  const folds = (p) => 0.007 * Math.sin(p.y * 31 + 2 * Math.sin(Math.atan2(p.x, p.z) * 2));
  const isPatch = (p) => patchAt !== null && Math.abs(p.y + patchAt) < 0.085 && p.z > 0.035 && Math.abs(p.x) < 0.055;
  return figure.sculpt(v3(0, -to / 2, 0), (p) => Math.max(leg(p) - folds(p), -to - p.y), (p) => (isPatch(p) ? PATCH : TROUSERS), { across: 40, down: 46, reach: 0.9 });
}

// Grey felt, as everybody wears it in winter.
function inFeltBoot(figure) {
  const foot = -SHIN;
  const boot = blend(0.045, taperedCapsule(v3(0, foot + 0.50, 0), v3(0, foot + 0.05, 0), 0.096, 0.080), ellipsoid(0, foot, 0.075, 0.074, 0.062, 0.155));
  const felt = (p) => [0.42, 0.40, 0.37].map((c) => c * (0.86 + 0.28 * valueNoise(p.x * 50 + 3, p.y * 50 + p.z * 50)));
  return trouserLeg(figure, { to: SHIN - 0.44, patchAt: 0.02 })
    .sculpt(v3(0, foot + 0.22, 0.02), (p) => Math.max(boot(p), foot - 0.058 - p.y, p.y - foot - 0.50), felt, { across: 40, down: 44, reach: 0.6 });
}

// The other boot would not go on.
function onHoof(figure) {
  const foot = -SHIN;
  const shank = blend(0.04, taperedCapsule(v3(0, -SHIN + 0.52, 0), v3(0, foot + 0.18, -0.015), 0.060, 0.034), ellipsoid(0, foot + 0.15, 0, 0.056, 0.060, 0.058));
  const shag = (p) => 0.020 * Math.max(0, valueNoise(p.x * 75 + 9, p.y * 24 + p.z * 60)) + 0.022 * step01(foot + 0.24, foot + 0.11, p.y);
  const hoof = taperedCapsule(v3(0, foot + 0.09, 0.005), v3(0, foot - 0.02, 0.035), 0.050, 0.074);
  const cleft = (p) => 0.020 - Math.abs(p.x) - 0.25 * Math.max(0, 0.05 - p.z);
  return trouserLeg(figure, { to: SHIN - 0.50, patchAt: null })
    .sculpt(v3(0, foot + 0.34, 0), (p) => Math.max(shank(p) - shag(p), foot + 0.085 - p.y), (p) => [0.20, 0.135, 0.085].map((c) => c * (0.7 + 0.6 * valueNoise(p.x * 60, p.y * 20 + p.z * 60))), { across: 44, down: 46, reach: 0.5 })
    .sculpt(v3(0, foot + 0.03, 0.02), (p) => Math.max(hoof(p), foot - 0.055 - p.y, cleft(p)), [0.075, 0.062, 0.052], { across: 44, down: 26, reach: 0.3 });
}

const FALLS_IN = 0.55;
const CLIMBS_IN = 1.5;

// Somebody sits up there. All one ever gets to see of him is his legs.
class LegsOnBeam {
  constructor(root, material) {
    this.hips = new THREE.Group();
    root.add(this.hips);
    this.legs = [inFeltBoot, onHoof].map((shin, i) => {
      const side = i ? -1 : 1;
      const hip = new THREE.Group();
      hip.position.x = side * 0.15;
      const knee = new THREE.Group();
      knee.position.y = -THIGH;
      hip.add(figureOf(thigh).build(material), knee);
      knee.add(figureOf(shin).build(material));
      this.hips.add(hip);
      return { side, hip, knee };
    });
    this.reset();
  }

  reset() {
    Object.assign(this, { clock: 0, place: 'beam', since: 0, drawnUp: 0 });
  }

  fall() {
    Object.assign(this, { place: 'falling', since: 0 });
  }

  climbBack() {
    Object.assign(this, { place: 'climbing', since: 0 });
  }

  get isOnBeam() {
    return this.place === 'beam';
  }

  // hides: whether something large is coming through below. isTalking: then they swing along.
  update(dt, { hides, isTalking }) {
    this.clock += dt;
    this.since += dt;
    if (this.place === 'falling' && this.since > FALLS_IN) Object.assign(this, { place: 'heap', since: 0 });
    if (this.place === 'climbing' && this.since > CLIMBS_IN) Object.assign(this, { place: 'beam', since: 0 });
    this.drawnUp = damp(this.drawnUp, hides ? 1 : 0, hides ? 9 : 2.5, dt);
    const inHeap = { beam: 0, falling: clamp(this.since / FALLS_IN, 0, 1) ** 2, heap: 1, climbing: 1 - smoothstep(0, CLIMBS_IN, this.since) }[this.place];
    this.pose(inHeap, isTalking ? 1 : 0.35);
  }

  pose(inHeap, liveliness) {
    const { clock, drawnUp, hips } = this;
    hips.position.set(lerp(SEAT.x, CHAFF_HEAP.x, inHeap), lerp(SEAT.y + DRAWN_UP_BY * drawnUp, CHAFF_HEAP.high - 0.18, inHeap), lerp(SEAT.z, CHAFF_HEAP.z, inHeap));
    // Head first, over the edge of the hatch.
    hips.rotation.set(inHeap * Math.PI, -Math.PI / 2, 0, 'YXZ');
    for (const { side, hip, knee } of this.legs) {
      const swing = Math.sin(clock * (1.5 + 2.2 * liveliness) + (side > 0 ? 0 : 2.1));
      const kick = Math.sin(clock * 13 + (side > 0 ? 0 : Math.PI));
      hip.rotation.set(lerp(lerp(-1.42, -2.2, drawnUp), 0.10 + 0.34 * kick, inHeap), 0, side * lerp(0.10, 0.20, inHeap));
      knee.rotation.x = lerp(lerp(1.38 + 0.26 * liveliness * swing, 2.6, drawnUp), 0.45 + 0.42 * kick, inHeap);
    }
  }
}

const GRAINS = 150;
// Two handfuls, and then there is no holding it.
const POURS = [[0, 0.45], [1.5, 2.0], [3.2, 10.5]];
const POURED = POURS.at(-1)[1];
const isPoured = (at) => POURS.some(([from, until]) => at >= from && at < until);
const FALLS_FOR = Math.sqrt(GOLD_FROM / 4.9);
const [AT, TURN, SIZE, MATRIX] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Matrix4()];
const TILT = new THREE.Euler();

// Through the hat, and on into the hole.
class GoldRain {
  constructor(root, material) {
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.019, 1).scale(0.75, 0.75, 1.35), material, GRAINS);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    root.add(this.mesh);
    const random = makeRandom(77);
    this.grains = Array.from({ length: GRAINS }, (_, i) => ({ born: (i / GRAINS) * FALLS_FOR, aside: random.range(-1, 1), along: random.range(-1, 1), spin: random.range(4, 12) }));
    this.stop();
  }

  stop() {
    this.clock = 0;
    this.mesh.visible = false;
  }

  pour() {
    this.clock = 0;
    this.mesh.visible = true;
  }

  get isFlowing() {
    return this.mesh.visible && isPoured(this.clock);
  }

  update(dt) {
    if (!this.mesh.visible) return;
    this.clock += dt;
    this.grains.forEach(({ born, aside, along, spin }, i) => {
      const round = Math.floor((this.clock - born) / FALLS_FOR);
      const fallen = this.clock - born - round * FALLS_FOR;
      const leftBeamAt = born + round * FALLS_FOR;
      const isFalling = round >= 0 && isPoured(leftBeamAt);
      const height = GOLD_FROM - 4.9 * fallen ** 2;
      const spread = height > HAT_HELD_AT.y ? 0.075 : 0.022;
      AT.set(HAT_HOLE.x + aside * spread, height, HAT_HOLE.z + along * spread);
      this.mesh.setMatrixAt(i, MATRIX.compose(AT, TURN.setFromEuler(TILT.set(fallen * spin, aside * 3, along * 3)), SIZE.setScalar(isFalling ? 1 : 0)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.clock > POURED + FALLS_FOR) this.stop();
  }
}

const STROKE = 1.26;
const FULL_SACK = 1.32;
const [HAND, LISTENER] = [new THREE.Vector3(), new THREE.Vector3()];
const TURNS_NECK = 0.9;

export class BarnCompany {
  constructor(scene) {
    const { x, z, yaw, floor } = THRESHING_BARN;
    this.root = new THREE.Group();
    this.root.position.set(x, floor, z);
    this.root.rotation.y = yaw;
    const wool = villageMaterial({ vertexColors: true, roughness: 0.94 }, { wrap: 0.3, ambient: 1.3 });
    this.person = new Villager(wool, OUTFIT);
    this.person.root.scale.setScalar(SMALL);
    this.hat = figureOf(furHat).build(wool);
    this.hat.position.copy(PUSHED_BACK.at);
    this.hat.rotation.set(PUSHED_BACK.tilt, 0, 0.05);
    this.person.head.add(this.hat);
    const gold = villageMaterial({ color: 0xffb52e, roughness: 0.35, metalness: 0.35, emissive: 0x7a3c04, emissiveIntensity: 1.0 }, { wrap: 0.4, ambient: 1.6 });
    this.heldHat = figureOf(openHat).build(wool);
    this.goldInHat = figureOf(goldInHat).build(gold);
    this.heldHat.add(this.goldInHat);
    this.heldHat.position.copy(HAT_HELD_AT);
    this.heldHat.rotation.order = 'YXZ';
    this.sack = figureOf(sack).build(wool);
    this.sack.position.set(SACK.x, 0.03, SACK.z);
    this.flail = this.makeFlail();
    this.root.add(this.person.root, this.sack, this.heldHat);
    this.legs = new LegsOnBeam(this.root, wool);
    this.gold = new GoldRain(this.root, gold);
    scene.add(this.root);
    this.reset();
  }

  makeFlail() {
    const wood = villageMaterial({ color: 0x9a7c54, roughness: 0.85 }, { wrap: 0.3, ambient: 1.3 });
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.021, 1.5, 7).translate(0, 0.62, 0), wood);
    this.swingel = new THREE.Group().add(new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.028, 0.75, 8).translate(0, 0.40, 0), wood));
    this.swingel.position.y = 1.37;
    const flail = new THREE.Group().add(staff, this.swingel);
    this.root.add(flail);
    return flail;
  }

  reset() {
    Object.assign(this, { clock: 0, heading: THRESHES_TOWARDS, holdsOutHat: false, isMoodInSack: false });
    this.legs.reset();
    this.gold.stop();
    this.wearHat();
    this.person.placeAt(STANDS.x, 0.03, STANDS.z, this.heading);
  }

  wearHat() {
    this.holdsOutHat = this.heldHat.visible = this.goldInHat.visible = false;
    this.hat.visible = true;
  }

  // What is wrong with it cannot be seen from above.
  holdOutHat() {
    this.holdsOutHat = this.heldHat.visible = true;
    this.hat.visible = false;
  }

  // listener: whom he looks at, or null while he thinks himself alone with his flail.
  update(dt, { isNear, listener, hides, speaker }) {
    this.clock += dt;
    const isThreshing = !listener;
    this.legs.update(dt, { hides: hides || isThreshing, isTalking: speaker === 'above' });
    this.gold.update(dt);
    if (this.gold.isFlowing) this.goldInHat.visible = true;
    if (!isNear) return;
    this.sack.scale.setScalar(damp(this.sack.scale.x, this.isMoodInSack ? FULL_SACK : 1, 3, dt));
    this.sack.rotation.z = this.isMoodInSack ? 0.05 * Math.max(0, Math.sin(this.clock * 1.3)) * Math.sin(this.clock * 21) : 0;
    this.flail.visible = isThreshing;
    if (isThreshing) this.thresh(dt, (this.clock % STROKE) / STROKE);
    else this.listen(dt, listener, speaker);
  }

  thresh(dt, share) {
    const { person, flail } = this;
    this.turnTo(dt, THRESHES_TOWARDS);
    const lifted = Math.sin(Math.PI * share) ** 1.5;
    const arms = { forward: 0.95 + 1.25 * lifted, out: -0.02, bend: 0.75 };
    const grip = flail.localToWorld(HAND.set(0, 0.34, 0));
    person.wanted = { ...AT_EASE, lean: 0.34 - 0.30 * lifted, arms: [person.reachFor(0, grip, 0.3), arms] };
    person.update(dt);
    person.root.updateWorldMatrix(true, true);
    flail.position.copy(this.root.worldToLocal(person.arms[1].elbow.localToWorld(HAND.set(0, -0.30, 0))));
    flail.rotation.set(1.62 - 1.45 * lifted, this.heading, 0, 'YXZ');
    this.swingel.rotation.x = lerp(0.05, -2.1, lifted) + 0.5 * Math.sin(2 * Math.PI * share);
  }

  listen(dt, listener, speaker) {
    const { person } = this;
    const heard = this.root.worldToLocal(LISTENER.copy(listener));
    const toListener = Math.atan2(heard.x - STANDS.x, heard.z - STANDS.z);
    const toHole = Math.atan2(HAT_HOLE.x - STANDS.x, HAT_HOLE.z - STANDS.z);
    this.turnTo(dt, this.holdsOutHat ? toHole : lerp(-Math.PI / 2, toListener, 0.6));
    this.heldHat.rotation.set(TIPPED, Math.atan2(heard.x - HAT_HOLE.x, heard.z - HAT_HOLE.z), 0);
    const looksUp = speaker === 'above' || this.holdsOutHat;
    person.wanted = { ...AT_EASE, lean: this.holdsOutHat ? 0.30 : 0, turn: clamp(wrapAngle((looksUp ? toHole : toListener) - this.heading), -TURNS_NECK, TURNS_NECK), nod: looksUp ? -0.42 : 0, arms: this.armsFor(speaker) };
    person.update(dt);
  }

  armsFor(speaker) {
    if (this.holdsOutHat) return this.person.arms.map(({ side }, i) => this.person.reachFor(i, this.root.localToWorld(HAND.copy(HAT_HELD_AT).add(LISTENER.set(Math.cos(this.heading) * side * RIM_WIDE, RIM_HIGH, -Math.sin(this.heading) * side * RIM_WIDE))), 0.35));
    const talks = speaker === 'papp' ? 0.22 * Math.sin(this.clock * 3.1) : 0;
    return [{ forward: 0.30 + talks, out: 0.14, bend: 1.15 + talks }, { forward: 0.12, out: 0.12, bend: 0.35 }];
  }

  turnTo(dt, goal) {
    this.heading += wrapAngle(goal - this.heading) * (1 - Math.exp(-5 * dt));
    this.person.root.rotation.y = this.heading;
  }
}
