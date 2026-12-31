import * as THREE from 'three';
import { SNOW } from './buildings.js';
import { skirtCloth } from './carCoats.js';
import { KYLGKORV } from './carKulgkorv.js';
import { textureOf } from './coachwork.js';
import { Kit } from './kit.js';
import { LanternLight } from './lanternLight.js';
import { groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { driverGoggles } from './rider.js';
import { bigShawl, shawlEnd } from './shawl.js';
import { BASKET, BESIDE, SADDLE, SEATED, STEERS_ABOUT, barsAsWheel } from './sidecarShape.js';
import { Figure, ellipsoid, mix3, step01, taperedCapsule, blend, v3 } from './sculpt.js';
import { placeOnRim } from './steeringGrips.js';
import { stormLantern } from './stormLantern.js';
import { clamp, damp, lerp, smoothLine, wrapAngle } from './util.js';
import { VehicleModel } from './vehicleModel.js';
import { AT_EASE, Villager } from './villager.js';

const [HEARD, GRIP] = [new THREE.Vector3(), new THREE.Vector3()];
const HIPS = 0.895;
const SIZE = 0.93;
const [SITS_AT, SITS_BACK] = [SADDLE.y + 0.045, -0.045];
const LEANS_FORWARD = 0.20;
const LANTERN = { at: v3(BASKET.x, 0.735, 0.36), size: 1.05 };
const DRAWN_WITHIN = 130;
const NECK_TURNS = 1.15;
const SINKS = 0.055;
const SKI_LANDS = v3(BESIDE.x, 0.03, BESIDE.z);
// How she rides without going anywhere.
const PRETENDS = { steers: 0.30, leans: 0.17, every: 1.05 };
const STANDS_FOR = { hx: 0.80, hz: 1.12 };

const PATTERN = [0.62, 0.59, 0.52];
const [NAVY, MADDER, FELT, GALOSH] = [[0.030, 0.045, 0.115], [0.40, 0.035, 0.035], [0.115, 0.105, 0.095], [0.016, 0.016, 0.017]];
const SHAWL = [[0.40, 0.045, 0.040], [0.045, 0.055, 0.100]];
const OUTFIT = {
  cloth: [0.038, 0.050, 0.095], trim: [0.42, 0.060, 0.050], length: 0.02, mitten: [0.55, 0.52, 0.46],
  hat: 'kerchief', hatColor: [0.52, 0.075, 0.050], hatBand: [0.62, 0.50, 0.24], hair: [0.60, 0.585, 0.56],
  looks: { skin: [0.52, 0.30, 0.215], hair: [0.60, 0.585, 0.56], cut: 'bald', brow: [0.46, 0.44, 0.41], browWeight: 0.8, browLift: 0.002, iris: [0.10, 0.22, 0.34], lips: [0.40, 0.13, 0.11], width: 1.02, jaw: 0.98, nose: 1.12, cheeks: 1.3, smile: 1.1, blush: 0.75, coldNose: 0.35 },
};

// The skirt of somebody who sits astride, from the waist to the hem. Along each fold: how far round from the front, where it lies on the leg and where it ends.
const WAIST = { y: 0.945, z: -0.300, wide: 0.150, deep: 0.130 };
const FOLDS = {
  over: { x: [[0, 0], [0.45, 0.165], [0.95, 0.268], [1.57, 0.280], [2.3, 0.215], [2.8, 0.115], [Math.PI, 0]], y: [[0, 0.945], [0.45, 0.905], [0.95, 0.880], [1.57, 0.850], [2.3, 0.870], [2.8, 0.900], [Math.PI, 0.905]], z: [[0, -0.080], [0.45, 0.045], [0.95, -0.030], [1.57, -0.180], [2.3, -0.370], [2.8, -0.440], [Math.PI, -0.445]] },
  hem: { x: [[0, 0], [0.45, 0.205], [0.95, 0.315], [1.57, 0.345], [2.3, 0.300], [2.8, 0.180], [Math.PI, 0]], y: [[0, 0.945], [0.45, 0.690], [0.95, 0.585], [1.57, 0.545], [2.3, 0.580], [2.8, 0.740], [Math.PI, 0.895]], z: [[0, 0.110], [0.45, 0.135], [0.95, 0.055], [1.57, -0.130], [2.3, -0.370], [2.8, -0.540], [Math.PI, -0.590]] },
};
const PLEATS = { count: 22, deep: 0.011 };
const CLOTH_REPEATS = 2.0;
const APRON = { half: 0.40, down: 0.80, above: 0.007 };

const alongFold = ({ x, y, z }, turn) => v3(Math.sign(turn) * smoothLine(x, Math.abs(turn)), smoothLine(y, Math.abs(turn)), smoothLine(z, Math.abs(turn)));

function onSkirt(turn, down) {
  const waist = v3(Math.sin(turn) * WAIST.wide, WAIST.y, WAIST.z + Math.cos(turn) * WAIST.deep);
  const [over, hem] = [alongFold(FOLDS.over, turn), alongFold(FOLDS.hem, turn)];
  const bent = over.multiplyScalar(2).addScaledVector(waist, -0.5).addScaledVector(hem, -0.5);
  const at = waist.multiplyScalar((1 - down) ** 2).addScaledVector(bent, 2 * down * (1 - down)).addScaledVector(hem, down * down);
  const pleat = PLEATS.deep * down * Math.sin(turn * PLEATS.count);
  return at.add(v3(Math.sin(turn) * pleat, 0.4 * pleat, Math.cos(turn) * pleat));
}

function clothOver(half, reaches, above, [columns, rows]) {
  const cloth = new THREE.PlaneGeometry(1, 1, columns, rows);
  const { position, uv } = cloth.attributes;
  for (let i = 0; i < position.count; i++) {
    const [turn, down] = [(uv.getX(i) - 0.5) * 2 * half, (1 - uv.getY(i)) * reaches];
    const at = onSkirt(turn, down);
    at.y += above;
    position.setXYZ(i, at.x, at.y, at.z + above * Math.cos(turn));
    uv.setXY(i, (turn / (2 * Math.PI)) * CLOTH_REPEATS, down);
  }
  cloth.computeVertexNormals();
  return cloth;
}

// Knitted stockings with a pattern below the knee, and felt boots in galoshes.
function legs() {
  const figure = new Figure();
  const knitted = (p) => (Math.sin(p.y * 118) > 0.35 && Math.sin(Math.atan2(p.x, p.z) * 9 + p.y * 60) > -0.2 ? NAVY : Math.abs(p.y - 0.640) < 0.014 ? MADDER : PATTERN);
  for (const s of [-1, 1]) {
    const [knee, ankle] = [v3(s * 0.212, 0.800, 0.040), v3(s * 0.232, 0.447, -0.180)];
    figure.sculpt(knee.clone().lerp(ankle, 0.40), taperedCapsule(knee, ankle, 0.060, 0.046), knitted, { across: 48, down: 60, reach: 0.4 });
    const boot = blend(0.04, taperedCapsule(knee.clone().lerp(ankle, 0.52), ankle, 0.064, 0.058), ellipsoid(ankle.x + s * 0.008, 0.392, ankle.z + 0.080, 0.052, 0.047, 0.118));
    figure.sculpt(v3(ankle.x, 0.440, ankle.z + 0.03), (p) => Math.max(boot(p), 0.351 - p.y), (p) => mix3(FELT, GALOSH, step01(0.402, 0.394, p.y)), { across: 34, down: 34, reach: 0.4 });
  }
  return figure;
}

// What the wind has laid against a wheel that has not turned since it snowed.
function drift(kit, { x, z, wide, long, high }) {
  kit.grid('snow', 30, 9, (u, v) => {
    const turn = u * Math.PI * 2;
    const lobed = 1 + 0.13 * Math.sin(turn * 2 + z * 5) + 0.08 * Math.sin(turn * 3 + x * 7);
    return v3(x + Math.cos(turn) * wide * lobed * v, high * (1 - v * v) ** 2 - 0.03 * v, z + Math.sin(turn) * long * lobed * v);
  }, SNOW);
}

function drifted(heaps, materials) {
  const kit = new Kit().setFrame(0, 0, 0, 0);
  for (const heap of heaps) drift(kit, heap);
  return kit.finish(new THREE.Group(), materials);
}

// Leena came from Kihnu for one evening, and sits on her machine as if she were about to leave. All places are those of the coach.
export class GrannyLeena {
  constructor(scene, village) {
    this.village = village;
    this.root = new THREE.Group();
    this.root.visible = false;
    this.machine = new VehicleModel(village.environment, KYLGKORV);
    this.machine.root.rotation.z = SINKS;
    this.bars = barsAsWheel();
    const wool = villageMaterial({ vertexColors: true, roughness: 0.94 }, { wrap: 0.3, ambient: 1.25, isVan: true });
    this.person = this.dressed(wool);
    const skirt = new THREE.Mesh(clothOver(Math.PI, 1, 0, [220, 22]), villageMaterial({ map: this.skirtPattern(), side: THREE.DoubleSide, roughness: 0.95 }, { wrap: 0.3, ambient: 1.25, isVan: true }));
    const apron = new THREE.Mesh(clothOver(APRON.half, APRON.down, APRON.above, [40, 16]), villageMaterial({ color: 0x24345c, side: THREE.DoubleSide, roughness: 0.95 }, { wrap: 0.3, ambient: 1.25, isVan: true }));
    this.lantern = stormLantern(villageMaterial({ color: 0x3a3f42, roughness: 0.5, metalness: 0.6 }, { snowCover: 0, isVan: true }));
    this.lantern.scale.setScalar(LANTERN.size);
    this.lantern.position.copy(LANTERN.at);
    this.machine.coachRoot.add(this.person.root, skirt, apron, legs().build(wool), this.lantern);
    const { axles: [front, rear] } = KYLGKORV.dynamics.stance;
    const drifts = drifted([{ x: 0.05, z: front + 0.02, wide: 0.42, long: 0.66, high: 0.17 }, { x: 0.04, z: rear - 0.06, wide: 0.48, long: 0.72, high: 0.20 }], village.materials);
    this.besideDrift = drifted([{ x: BESIDE.x - 0.05, z: BESIDE.z - 0.05, wide: 0.44, long: 0.64, high: 0.16 }], village.materials);
    this.root.add(this.machine.root, drifts, this.besideDrift);
    this.light = new LanternLight(village, this.machine.coachRoot, { at: LANTERN.at, size: LANTERN.size });
    this.body = { box: true, ...STANDS_FOR, kind: 'house' };
    this.clock = this.eagerness = this.steer = 0;
    scene.add(this.root);
  }

  skirtPattern() {
    return Object.assign(textureOf(skirtCloth()), { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  }

  dressed(wool) {
    const person = new Villager(wool, { ...OUTFIT, isSeated: true });
    person.root.scale.setScalar(SIZE);
    person.body.add(bigShawl(SHAWL).build(wool));
    for (const { side, shoulder } of person.arms) shoulder.add(shawlEnd(side, SHAWL).build(wool));
    const goggles = driverGoggles().build(wool);
    goggles.position.set(0, 0.062, -0.004);
    goggles.rotation.x = -0.42;
    goggles.scale.setScalar(1.06);
    person.head.add(goggles);
    person.placeAt(0, SITS_AT - HIPS * SIZE, SADDLE.z + SITS_BACK, 0);
    return person;
  }

  stand({ x, z, yaw }) {
    this.root.position.set(x, groundHeight(x, z), z);
    this.root.rotation.y = yaw;
    this.root.updateMatrixWorld(true);
    const middle = this.root.localToWorld(v3(-0.45, 0, 0));
    Object.assign(this.body, { x: middle.x, z: middle.z, yaw });
    this.village.physics.grid.add(this.body);
    this.standsOnSki = false;
  }

  leave() {
    this.village.physics.grid.remove(this.body);
    this.root.visible = false;
    this.light.goOut();
  }

  set standsOnSki(isOn) {
    for (const part of this.machine.coach.besideWheels.at(-1)) part.visible = isOn;
    this.machine.root.rotation.z = isOn ? 0 : SINKS;
    this.besideDrift.visible = !isOn;
  }

  get skiLandsAt() {
    return this.root.localToWorld(SKI_LANDS.clone());
  }

  get berth() {
    const { position: { x, z }, rotation: { y: yaw } } = this.root;
    return { x, z, yaw };
  }

  // rides: from 0, sitting still, to 1, taking every bend on the way to Kihnu. listener: whom she talks to.
  live(dt, { distance, rides, listener }) {
    this.root.visible = distance < DRAWN_WITHIN;
    this.clock += dt;
    if (!this.root.visible) {
      this.light.goOut();
      return;
    }
    this.eagerness = damp(this.eagerness, rides, 2.5, dt);
    this.turnBars();
    this.sit(dt, listener);
    this.machine.lightUp({ lamps: 0, brakes: 0 });
    this.machine.follow();
    this.light.burn(this.clock, distance);
  }

  turnBars() {
    const { clock, eagerness, machine } = this;
    const bends = Math.sin(clock * PRETENDS.every) * (0.6 + 0.4 * Math.sin(clock * 0.37));
    this.steer = PRETENDS.steers * eagerness * bends;
    machine.wheels[0].steer.quaternion.setFromAxisAngle(STEERS_ABOUT, this.steer);
    machine.coach.turnFork(this.steer);
  }

  sit(dt, listener) {
    const { person, bars, steer, eagerness, clock, machine: { coachRoot } } = this;
    const heard = listener && coachRoot.worldToLocal(HEARD.copy(listener));
    const turn = heard ? clamp(wrapAngle(Math.atan2(heard.x, heard.z - SADDLE.z)), -NECK_TURNS, NECK_TURNS) : steer * 0.8;
    const tilt = (steer / PRETENDS.steers) * PRETENDS.leans;
    const bounce = 0.010 * eagerness * Math.abs(Math.sin(clock * 6.3));
    person.root.position.y = SITS_AT - HIPS * SIZE + bounce;
    person.root.rotation.z = -tilt * 0.5;
    const arms = [1, -1].map((side, i) => {
      const grip = placeOnRim(bars, steer + side * bars.apart);
      return person.reachFor(i, coachRoot.localToWorld(GRIP.copy(grip).setY(grip.y + SEATED.lift + 0.015).setZ(grip.z + SEATED.ahead - 0.03)), 0.35);
    });
    person.wanted = { ...AT_EASE, lean: lerp(LEANS_FORWARD, LEANS_FORWARD + 0.10, eagerness), nod: heard ? 0.03 : 0.06, turn, tilt: heard ? 0.05 * Math.sin(clock * 0.9) : 0, arms };
    person.update(dt);
  }
}

