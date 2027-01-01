import * as THREE from 'three';
import { KOLHOOSNIK } from './carKolhoosnik.js';
import { KeptCar } from './keptCar.js';
import { villageMaterial } from './lighting.js';
import { Kit } from './kit.js';
import { SNOW } from './houseParts.js';
import { BED, BENCHES, STEP } from './lorryShape.js';
import { CAN, openMilkCan } from './milkCan.js';
import { foldedQuilt, quiltCloth, quiltOver } from './quilt.js';
import { Figure, v3 } from './sculpt.js';
import { stormLantern } from './stormLantern.js';
import { clamp, damp, lerp, smoothstep, valueNoise } from './util.js';
import { liftOf, VehicleModel } from './vehicleModel.js';
import { Villager } from './villager.js';
import { drifted } from './wheelDrifts.js';

const [POINT, GRIP, AWAY] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const LIFT = liftOf(KOLHOOSNIK);
const LANTERN = { at: v3(2.20, 0.02, 3.70), size: 1.15 };
const CASTS = { centre: v3(0, 1.05, 0.9), half: v3(0.95, 0.95, 1.85) };
const HEAP = { x: 0.90, wide: 0.42, long: 0.66, high: 0.24 };
const FACES_NOSE = Math.PI;
const PLACES = {
  waits: { x: 1.42, z: 2.42, heading: -0.35 },
  pours: { x: 0.26, z: 3.10, heading: FACES_NOSE, standsSquare: true },
  cranks: { x: 0.04, z: 3.42, heading: FACES_NOSE, standsSquare: true },
  aside: { x: 1.75, z: 2.95, heading: -0.15 },
};
const ASTA = {
  cloth: [0.085, 0.115, 0.105], trim: [0.060, 0.080, 0.075], trousers: [0.060, 0.058, 0.066], scarf: [[0.44, 0.30, 0.10], [0.20, 0.10, 0.06]], mitten: [0.36, 0.34, 0.30],
  hat: 'kerchief', hatColor: [0.42, 0.095, 0.045], hatBand: [0.60, 0.44, 0.20], hair: [0.46, 0.44, 0.41], belly: 0.035, length: 0.34, buttons: [0.30, 0.27, 0.20],
  looks: { skin: [0.55, 0.32, 0.235], hair: [0.46, 0.44, 0.41], cut: 'bald', brow: [0.33, 0.30, 0.27], browWeight: 0.95, browLift: 0.001, iris: [0.10, 0.19, 0.13], lips: [0.45, 0.13, 0.11], width: 1.03, jaw: 1.0, nose: 1.15, cheeks: 1.2, smile: 1.0, blush: 0.65, coldNose: 0.35 },
};
// The palm lies on the mudguard while she waits.
const HAND_ON = v3(0.90, 0.985 + LIFT, 2.14);
const FILLER = v3(0, KOLHOOSNIK.shape.hoodTop(2.42) + 0.056 + LIFT, 2.42);
// Of a whole milk can, which holds forty.
export const TEN_LITRES = 0.62;
const POUR = { lasts: 4.9, tilts: 1.5, steepest: 1.82, above: 0.15, runs: [1.35, 4.3], thick: 0.026 };
const CARRIES_AT = v3(0, 0.92, 0.34);
const PUT_DOWN_AT = v3(0.66, 0, 3.10);
const SLIPS_OFF = { in: 0.7, over: v3(-0.9, 0.25, -0.4), flakes: 22 };
const FOLDED_AT = v3(-0.86, STEP.y + LIFT + 0.012, 0.74);
const HANDLE = { y: 0.64 + LIFT, from: 2.60, to: 2.98, arm: 0.14, grip: 0.20, thick: 0.0125 };
// One turn that only coughs, and one that does not stop.
const CRANKING = [{ at: 1.1, lasts: 0.95 }, { at: 3.1, lasts: 1.05 }];
const STARTS_AT = 4.15;
const STEAM = { every: 0.05, rises: 0.95 };
// How deep she bends over the crank when it is at the side, and how much deeper when it is down. The rest is done by the knees.
const BENDS = { aside: 0.58, more: 0.10 };
const KNEES = { lower: 0.20, apart: 0.15, ahead: 0.05 };
// Until then her hands are still on their way to it.
const TAKES_HOLD_IN = 0.55;
const LAIN = { deep: 0.085, lumps: 0.050, off: { puffs: 26 } };
const IDLES = { at: 5.2, shakes: 0.006, rocks: 0.004, smokes: 0.34, heardWithin: 32 };
const LAMPS_WARM_UP_IN = 1.6;
const AT_REST = { arms: [{ forward: 0.50, out: 0.02, bend: 1.55, inward: 0.75 }, { forward: 0.45, out: 0.02, bend: 1.65, inward: 0.7 }] };
const RAISES_ARMS_FOR = 3.2;

function startingHandle(metal) {
  const { from, to, arm, grip, thick } = HANDLE;
  const middle = (from + to) / 2;
  const rod = (length, x, y, z, turned) => new THREE.CapsuleGeometry(thick, length, 4, 10).applyMatrix4(turned).translate(x, y, z);
  const along = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  const figure = new Figure()
    .add(rod(to - from, 0, 0, 0, along), [0.10, 0.10, 0.11])
    .add(rod(arm, 0, -arm / 2, (to - from) / 2, new THREE.Matrix4()), [0.10, 0.10, 0.11])
    .add(rod(grip, 0, -arm, (to - from) / 2 + grip / 2, along), [0.34, 0.22, 0.12]);
  const mesh = figure.build(metal);
  const pivot = new THREE.Group();
  pivot.position.set(0, HANDLE.y, middle);
  return pivot.add(mesh);
}

// The neck of the radiator once its cap is off.
const openFiller = () => new Figure()
  .add(new THREE.CylinderGeometry(0.036, 0.036, 0.055, 20, 1, true).translate(FILLER.x, FILLER.y - 0.0275, FILLER.z), [0.34, 0.30, 0.20])
  .add(new THREE.CircleGeometry(0.036, 20).rotateX(-Math.PI / 2).translate(FILLER.x, FILLER.y - 0.004, FILLER.z), [0.012, 0.014, 0.016]);

// What has fallen on the bed, the benches and the mudguards since it last went anywhere.
function snowOnLorry(shape, materials) {
  const kit = new Kit().setFrame(0, 0, 0, 0);
  const rounded = (share) => Math.sqrt(Math.max(0, 1 - (2 * share - 1) ** 6));
  const pillow = (u, v) => rounded(u) * rounded(v);
  const depthAt = (x, z) => LAIN.deep + LAIN.lumps * valueNoise(x * 1.7 + 30, z * 1.7 + 30);
  const slab = (half, front, rear, y, share) => kit.grid('snow', 26, 30, (u, v) => {
    const [x, z] = [lerp(-half, half, u), lerp(rear, front, v)];
    return v3(x, y + LIFT - 0.01 + share * depthAt(x, z) * pillow(u, v), z);
  }, SNOW);
  slab(BED.half - 0.035, BED.front - 0.03, BED.rear + 0.03, BED.floor, 1);
  for (const z of BENCHES.at) slab(BED.half - 0.05, z + BENCHES.deep / 2, z - BENCHES.deep / 2, BENCHES.y, 0.7);
  for (const side of [-1, 1]) kit.grid('snow', 22, 10, (u, v) => {
    const at = shape.wing(lerp(0.15, 0.72, side > 0 ? 1 - u : u), lerp(0.06, 0.99, v), side);
    return at.setY(at.y + LIFT - 0.014 + 0.75 * depthAt(at.x, at.z) * Math.sin(Math.PI * u) * rounded(v));
  }, SNOW);
  return kit.finish(new THREE.Group(), materials);
}

// A lorry that has slept in a yard since the last morning somebody had work for it, and the woman who used to wake it.
export class WaitingLorry extends KeptCar {
  constructor(scene, village) {
    const machine = new VehicleModel(village.environment, KOLHOOSNIK);
    const wool = villageMaterial({ vertexColors: true, roughness: 0.94 }, { wrap: 0.35, ambient: 1.4 });
    const metal = villageMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 }, { snowCover: 0, ambient: 1.3 });
    const person = new Villager(wool, ASTA);
    person.root.scale.set(1.0, 0.95, 1.0);
    super(scene, village, {
      machine, person,
      lantern: { ...LANTERN, mesh: stormLantern(villageMaterial({ color: 0x3a3f42, roughness: 0.5, metalness: 0.6 }, { snowCover: 0 })) },
      bodies: [{ at: v3(0, 0, 0), box: true, hx: BED.half, hz: 2.84, kind: 'house' }, { at: v3(1.1, 0, 2.85), box: true, hx: 1.0, hz: 0.75, kind: 'soft' }],
      casts: CASTS,
      places: PLACES,
    });
    const cloth = quiltCloth();
    this.quilt = new THREE.Mesh(quiltOver(KOLHOOSNIK.shape), cloth);
    machine.coachRoot.add(this.quilt);
    this.folded = new THREE.Mesh(foldedQuilt(), cloth);
    this.folded.position.copy(FOLDED_AT);
    this.folded.rotation.y = Math.PI / 2;
    this.can = openMilkCan().build(metal);
    this.can.scale.setScalar(TEN_LITRES);
    this.water = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.55, 1, 10, 1, true).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ color: 0xd3e2e8, transparent: true, opacity: 0.85, depthWrite: false }));
    this.filler = openFiller().build(metal);
    this.handle = startingHandle(metal);
    const heaps = [-1, 1].flatMap((side) => KOLHOOSNIK.dynamics.stance.axles.map((z) => ({ ...HEAP, x: side * HEAP.x, z })));
    this.snow = drifted(heaps, village.materials);
    this.lain = snowOnLorry(KOLHOOSNIK.shape, village.materials);
    this.root.add(this.snow, this.lain, this.folded, this.can, this.water, this.filler, this.handle);
  }

  stand(berth) {
    this.standAt(berth, 'waits');
    Object.assign(this, { poursFrom: null, cranksFrom: null, unwrappedAt: null, hasPoured: false, lamps: 0, crouch: 0, smokesAt: 0, steamsAt: 0, coughed: 0 });
    this.quilt.visible = this.snow.visible = this.lain.visible = true;
    this.folded.visible = this.can.visible = this.water.visible = this.filler.visible = this.handle.visible = false;
    this.quilt.position.set(0, 0, 0);
    this.quilt.scale.setScalar(1);
    this.handle.rotation.z = 0;
    this.machine.body.position.y = 0;
    this.machine.body.rotation.z = 0;
  }

  // She has been given the can and goes round to the nose with it.
  takeCan() {
    this.does = 'pours';
    this.can.visible = true;
  }

  get isCranking() {
    return this.cranksFrom !== null;
  }

  get isRunning() {
    return this.cranksFrom !== null && this.clock > this.cranksFrom + STARTS_AT;
  }

  get pouredFor() {
    return this.poursFrom === null ? 0 : this.clock - this.poursFrom;
  }

  live(dt, { distance, listener }) {
    this.clock += dt;
    if (!this.isSeenFrom(distance)) return;
    this.act();
    this.keep(dt, listener);
    this.bendKnees(dt);
    this.slipQuiltOff();
    this.placeCan();
    this.pour(distance);
    this.turnHandle();
    this.idle(dt, distance);
    this.machine.lightUp({ lamps: this.lamps, brakes: 0 });
    this.machine.follow();
    this.light.burn(this.clock, distance);
  }

  // One thing after the other, each as soon as she stands where it is done.
  act() {
    const hasArrived = Math.hypot(this.person.root.position.x - this.places[this.does].x, this.person.root.position.z - this.places[this.does].z) < 0.05;
    if (!hasArrived) return;
    if (this.does === 'pours' && this.unwrappedAt === null) this.unwrap();
    if (this.does === 'pours' && this.poursFrom === null && this.clock > this.unwrappedAt + SLIPS_OFF.in) this.poursFrom = this.clock;
    if (this.does === 'pours' && this.pouredFor > POUR.lasts) this.fetchHandle();
    if (this.does === 'cranks' && this.cranksFrom === null && this.pouredFor > POUR.lasts) this.cranksFrom = this.clock;
    if (this.does === 'cranks' && this.isRunning) this.does = 'aside';
  }

  fetchHandle() {
    this.does = 'cranks';
    this.handle.visible = true;
    this.filler.visible = false;
  }

  bendKnees(dt) {
    const { person, person: { root } } = this;
    this.crouch = damp(this.crouch, this.does === 'cranks' && !this.isWalking ? 1 : 0, 6, dt);
    root.position.y = -KNEES.lower * this.crouch;
    if (this.isWalking || this.crouch < 0.01) return;
    root.updateWorldMatrix(true, true);
    for (const [i, side] of [1, -1].entries()) person.stepOn(i, root.localToWorld(POINT.set(side * KNEES.apart, KNEES.lower * this.crouch / root.scale.y, KNEES.ahead)));
  }

  unwrap() {
    this.unwrappedAt = this.clock;
    this.filler.visible = true;
    this.village.sound.whoosh();
    for (let i = 0; i < SLIPS_OFF.flakes; i++) {
      const from = this.root.localToWorld(POINT.set((Math.random() - 0.5) * 0.9, 1.45 + LIFT, 1.5 + Math.random() * 1.1));
      AWAY.set(-0.5 - Math.random(), 0.5 + 0.6 * Math.random(), (Math.random() - 0.5) * 0.8).applyQuaternion(this.root.quaternion);
      this.village.puffs.emit(from, AWAY, { size: 0.10 + 0.12 * Math.random(), growth: 0.6, life: 0.9 + 0.5 * Math.random(), alpha: 0.38, gravity: 2.6 });
    }
  }

  slipQuiltOff() {
    if (this.unwrappedAt === null || !this.quilt.visible) return;
    const gone = clamp((this.clock - this.unwrappedAt) / SLIPS_OFF.in, 0, 1);
    this.quilt.position.copy(SLIPS_OFF.over).multiplyScalar(smoothstep(0, 1, gone));
    this.quilt.scale.set(1 - 0.5 * gone, 1, 1 - 0.55 * gone);
    this.quilt.visible = gone < 1;
    this.folded.visible = gone === 1;
  }

  // From 0, upright, to 1, emptied out.
  get tilt() {
    const { lasts, tilts } = POUR;
    return smoothstep(0, tilts, this.pouredFor) * (1 - smoothstep(lasts - 0.5, lasts, this.pouredFor));
  }

  placeCan() {
    const { can, person, tilt } = this;
    if (!can.visible) return;
    if (this.does !== 'pours') {
      can.position.copy(PUT_DOWN_AT);
      can.rotation.set(0, 0.4, 0);
      return;
    }
    const { position, rotation: { y: heading } } = person.root;
    can.rotation.set(-tilt * POUR.steepest, 0, 0);
    can.position.copy(CARRIES_AT).applyAxisAngle(AWAY.set(0, 1, 0), heading).add(position);
    POINT.set(0, CAN.height * TEN_LITRES, -0.12 * TEN_LITRES).applyEuler(can.rotation);
    GRIP.copy(FILLER).setY(FILLER.y + POUR.above).sub(POINT);
    can.position.lerp(GRIP, tilt);
  }

  get isWaterRunning() {
    return this.pouredFor > POUR.runs[0] && this.pouredFor < POUR.runs[1];
  }

  pour(distance) {
    this.water.visible = this.isWaterRunning;
    if (!this.isWaterRunning) return;
    const { thick, above } = POUR;
    const wobble = 1 + 0.18 * Math.sin(this.clock * 31);
    this.water.position.copy(FILLER).setY(FILLER.y + above);
    this.water.scale.set(thick * wobble, above, thick * wobble);
    if (this.clock < this.steamsAt) return;
    this.steamsAt = this.clock + STEAM.every;
    this.steam(FILLER, 1);
    if (!this.hasPoured) this.village.sound.waterOnStones();
    this.hasPoured = distance < IDLES.heardWithin;
  }

  steam({ x, y, z }, strength) {
    const from = this.root.localToWorld(POINT.set(x + (Math.random() - 0.5) * 0.08, y, z + (Math.random() - 0.5) * 0.08));
    AWAY.set((Math.random() - 0.5) * 0.35, STEAM.rises * (0.7 + 0.6 * Math.random()), 0.15 * Math.random()).applyQuaternion(this.root.quaternion);
    this.village.puffs.emit(from, AWAY, { size: 0.09 * strength, growth: 0.42, life: 1.0 + 0.7 * Math.random(), alpha: 0.42, gravity: -0.20 });
  }

  turnHandle() {
    if (this.cranksFrom === null || this.coughed === CRANKING.length) return;
    const since = this.clock - this.cranksFrom;
    this.handle.rotation.z = -CRANKING.reduce((turned, { at, lasts }) => turned + Math.PI * 2 * smoothstep(at, at + lasts, since), 0);
    const coughs = CRANKING.filter(({ at, lasts }) => since > at + lasts * 0.6).length;
    if (coughs === this.coughed) return;
    this.coughed = coughs;
    if (coughs === 1) this.village.sound.oneStroke(1);
    else this.startUp();
    for (let i = 0; i < 5; i++) this.smoke(1.6);
  }

  // Everything that had settled on it in thirty winters comes off at once.
  startUp() {
    this.village.sound.startEngine();
    this.lain.visible = false;
    for (let i = 0; i < LAIN.off.puffs; i++) {
      const from = this.root.localToWorld(POINT.set((Math.random() - 0.5) * 2, BED.floor + LIFT + 0.2, lerp(BED.rear, BED.front, Math.random())));
      AWAY.set((Math.random() - 0.5) * 2.2, 0.8 + Math.random(), (Math.random() - 0.5) * 1.2).applyQuaternion(this.root.quaternion);
      this.village.puffs.emit(from, AWAY, { size: 0.16 + 0.16 * Math.random(), growth: 0.8, life: 1.1 + 0.6 * Math.random(), alpha: 0.34, gravity: 2.0 });
    }
  }

  smoke(strength) {
    const { x, y, z } = KOLHOOSNIK.pipe;
    const from = this.root.localToWorld(POINT.set(x - 0.1, y, z));
    AWAY.set(-0.7 - 0.5 * Math.random(), 0.25, -0.3 * Math.random()).applyQuaternion(this.root.quaternion);
    this.village.puffs.emit(from, AWAY, { size: 0.10 * strength, growth: 0.7, life: 1.3, alpha: 0.24, gravity: -0.12 });
  }

  // It runs on all but one of its cylinders.
  idle(dt, distance) {
    const { body } = this.machine;
    if (!this.isRunning) return;
    this.lamps = damp(this.lamps, 1, 1 / LAMPS_WARM_UP_IN, dt);
    body.position.y = IDLES.shakes * Math.sin(this.clock * IDLES.at * Math.PI * 2);
    body.rotation.z = IDLES.rocks * Math.sin(this.clock * IDLES.at * Math.PI * 1.37);
    if (this.clock < this.smokesAt) return;
    this.smokesAt = this.clock + 1 / IDLES.at;
    this.missed = ((this.missed ?? 0) + 1) % 6;
    if (!this.missed) return;
    this.smoke(0.8);
    if (distance < IDLES.heardWithin) this.village.sound.oneStroke(0.32 * (1 - distance / IDLES.heardWithin));
  }

  pose() {
    if (this.does === 'pours') return this.poseWithCan();
    if (this.isWalking) return {};
    if (this.does === 'cranks') return this.poseAtHandle();
    if (this.does === 'aside') return this.clock - this.cranksFrom < STARTS_AT + 1 + RAISES_ARMS_FOR ? { lean: -0.08, arms: [{ forward: 2.5, out: 0.35, bend: 0.5 }, { forward: 2.3, out: 0.4, bend: 0.7 }] } : AT_REST;
    return { lean: 0.03, arms: [AT_REST.arms[0], this.person.reachFor(1, this.root.localToWorld(GRIP.copy(HAND_ON)), 0.2)] };
  }

  poseWithCan() {
    const { can, person, tilt } = this;
    const grips = [-1, 1].map((side, i) => person.reachFor(i, this.root.localToWorld(GRIP.set(side * CAN.radius, lerp(0.30, 0.22, tilt), 0).multiplyScalar(TEN_LITRES).applyEuler(can.rotation).add(can.position)), 0.15));
    return { lean: 0.05 + 0.30 * tilt, nod: 0.12, arms: grips };
  }

  poseAtHandle() {
    const { person, handle } = this;
    const reaches = HANDLE.to + HANDLE.grip / 2;
    const arms = [0, 1].map((i) => person.reachFor(i, this.root.localToWorld(GRIP.set(0, -HANDLE.arm, 0).applyEuler(handle.rotation).add(AWAY.set(0, HANDLE.y, reaches + (i ? 0.05 : -0.05)))), 0.1));
    if (this.clock > this.cranksFrom + TAKES_HOLD_IN) arms.forEach((arm, i) => Object.assign(person.arms[i].now, arm));
    return { lean: BENDS.aside + BENDS.more * Math.cos(handle.rotation.z), nod: -0.25, arms };
  }
}
