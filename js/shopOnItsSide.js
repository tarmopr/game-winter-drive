import * as THREE from 'three';
import { BOWL, GLAZES, addBowl, placedBowl } from './bowls.js';
import { CARS } from './cars.js';
import { canvasOf, textureOf } from './coachwork.js';
import { KICKSLED_BAR, modelKicksled } from './kicksled.js';
import { Kit } from './kit.js';
import { LanternLight } from './lanternLight.js';
import { groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { Rooster } from './rooster.js';
import { ContactShadows } from './contactShadows.js';
import { Figure, blend, ellipsoid, mix3, taperedCapsule, v3 } from './sculpt.js';
import { stormLantern } from './stormLantern.js';
import { Tipping } from './tipping.js';
import { clamp, damp, lerp, makeRandom, smoothstep, valueNoise, wrapAngle } from './util.js';
import { VehicleModel } from './vehicleModel.js';
import { AT_EASE, Villager } from './villager.js';

const KOLMAS = CARS.find(({ id }) => id === 'kolmas');
const [HEARD, UNDER, GRIP, GRIPPED] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion()];
const DRAWN_WITHIN = 130;
const DETAILS_WITHIN = 48;
const SEEN_FROM_AFAR = ['paint', 'glass', 'underside'];
const NECK_TURNS = 1.1;
const TURNS_TO_LISTENER = 0.55;
const WALKS = 0.9;
const OVER_LEFT_WHEELS = 1;
const [LYING, { liesAt }] = [{ at: v3(0.98, 0, 0), hx: 0.86, hz: 1.66 }, KOLMAS.dynamics.stance];
const UPRIGHT = { at: v3(0, 0, 0), hx: 0.74, hz: 1.66 };
const GOODS = { at: v3(2.75, 0, -1.30), hx: 0.42, hz: 0.75 };

// Once for practice, once in earnest, and then everybody at once.
const HEAVES = [{ from: 0.9, share: 0.07 }, { from: 2.7, share: 0.16 }];
const HEAVE_LASTS = 1.0;
const RISES = { from: 4.5, lasts: 1.0 };
const ROCKS = { by: 0.075, settles: 2.6, swings: 9 };
export const PUSH_LASTS = RISES.from + RISES.lasts;

const FACES_ROAD = Math.PI / 2;
const PLACES = {
  selling: { x: 2.52, z: 0.42, heading: FACES_ROAD },
  pushing: { x: 2.72, z: -0.12, heading: -FACES_ROAD },
  beside: { x: 1.30, z: -1.12, heading: FACES_ROAD },
  byKicksled: { x: 2.20, z: 2.42, heading: FACES_ROAD },
};
const KICKSLED = { at: v3(2.42, 0.005, 3.40), turn: 0.95, reaches: [-0.75, 1.15] };
const SIGN = { at: v3(1.35, 0, 2.72), turn: FACES_ROAD - 0.28 };
const LANTERN = { at: v3(2.62, 0.335, -0.87), size: 1.1 };
const CASTS = { centre: v3(0.95, 0.6, 0), half: v3(0.85, 0.6, 1.6) };
// His palms lie flat on the roof, and wander to its edge while the van comes up. He walks after it, and leans from his heels.
const ON_ROOF = { down: -0.22, up: 0.44, y: 1.385, apart: [-0.34, 0.10] };
const FOLLOWS_TO = 1.62;
const LEANS_IN = { waits: 0.20, heaves: 0.34 };
const STRIDE = [{ x: -0.10, z: 0.36 }, { x: 0.10, z: -0.03 }];

const LINEN = [0.50, 0.44, 0.33];
const WOOD = [0.215, 0.140, 0.075];
const STRAW = [0.42, 0.31, 0.12];
const RAGS = [[0.34, 0.055, 0.045], [0.075, 0.120, 0.240], [0.44, 0.38, 0.27], [0.085, 0.150, 0.090], [0.36, 0.215, 0.050]];
const OUTFIT = {
  cloth: [0.205, 0.130, 0.062], trim: [0.43, 0.35, 0.235], belly: 0.035, length: 0.33, isFurTrimmed: true, trousers: [0.055, 0.050, 0.046], mitten: [0.115, 0.135, 0.080],
  hat: 'ushanka', hatColor: [0.090, 0.060, 0.038], hatBand: [0.290, 0.190, 0.100],
  looks: { skin: [0.52, 0.275, 0.19], hair: [0.115, 0.070, 0.040], cut: 'cropped', whiskers: 'moustache', whiskerColor: [0.150, 0.082, 0.042], brow: [0.095, 0.058, 0.034], browWeight: 1.25, browLift: 0.005, iris: [0.10, 0.065, 0.030], width: 1.0, jaw: 0.94, nose: 1.30, cheeks: 1.1, smile: 1.35, blush: 0.28, coldNose: 0.22 },
};
const SIZE = 0.99;
const FOOT_SHADE = { width: 0.34, length: 0.46 };
const GOODS_SHADES = [{ width: 0.95, length: 1.10, x: 2.72, z: -1.55 }, { width: 0.75, length: 0.85, x: 2.62, z: -0.87 }, { width: 0.95, length: 0.90, x: 2.18, z: -1.87 }, { width: 0.72, length: 0.68, x: 3.16, z: -1.17 }];

// As he looks from so far away that nobody can count his buttons.
function figureInTheDistance() {
  const { cloth, trousers, hatBand, looks: { skin } } = OUTFIT;
  const figure = new Figure();
  const shape = blend(0.06, taperedCapsule(v3(0, 1.34, 0), v3(0, 0.60, 0), 0.20, 0.26), ellipsoid(0, 1.66, 0, 0.13, 0.17, 0.13), taperedCapsule(v3(0, 0.55, 0), v3(0, 0.08, 0), 0.15, 0.13));
  return figure.sculpt(v3(0, 0.95, 0), shape, (p) => (p.y > 1.68 ? hatBand : p.y > 1.50 ? skin : p.y > 0.58 ? cloth : trousers), { across: 12, down: 22 });
}

// Two bowls knocked together tell whether they are whole.
const KNOCKS = { every: 5.2, at: [0, 0.34], lasts: 0.9 };
const IN_HAND = { apart: 0.190, meets: 0.116, y: 1.120, z: 0.330, tilt: 0.62, leans: 0.22, held: { out: 0.142, down: 0.030 } };
const PUT_DOWN = { at: [v3(2.745, 0.381, -0.70), v3(2.745, 0.424, -0.70)], takes: 7 };

const ON_TOP = [
  { x: 0.96, z: 0.16, glaze: 'honey' }, { x: 1.26, z: -0.06, glaze: 'moss' }, { x: 0.98, z: -0.30, glaze: 'night', size: 1.15 },
  { x: 1.32, z: -0.42, glaze: 'milk' }, { x: 1.02, z: -0.78, glaze: 'honey', size: 1.2 }, { x: 1.02, z: -0.78, glaze: 'milk', lift: 0.042, size: 1.1 }, { x: 1.34, z: -0.86, glaze: 'night' },
];
const TOP_AT = 1.420;
// They rattle while somebody heaves, slide off on the far side when the van comes up, and land in the snow there.
const SLIDES = { from: 0.25, over: -2.45, lasts: 0.55, rattles: 0.006 };
const IN_CRATE = [[-0.118, 0.165, 'moss', 0.18], [0.120, 0.172, 'honey', -0.16], [-0.116, -0.150, 'milk', -0.20], [0.122, -0.135, 'night', 0.22]];
const CRATE = { at: v3(2.72, 0, -1.55), wide: 0.52, long: 0.66, high: 0.30 };

const board = (figure, x, y, z, w, h, d, turn = 0) => figure.add(new THREE.BoxGeometry(w, h, d, 2, 2, 6), (p) => WOOD.map((c) => c * (0.80 + 0.35 * (0.5 + 0.5 * valueNoise(p.x * 60 + p.y * 60 + 9, p.z * 7 + x * 40 + 9)))), new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z));

function crate(figure, { at: { x, y, z }, wide, long, high }) {
  for (const s of [-1, 1]) {
    for (const level of [0.055, 0.155, 0.255]) {
      board(figure, x + s * wide / 2, y + level, z, 0.016, 0.082, long);
      board(figure, x, y + level, z + s * long / 2, wide, 0.082, 0.016);
    }
    for (const t of [-1, 1]) board(figure, x + s * (wide / 2 - 0.022), y + high / 2, z + t * (long / 2 - 0.022), 0.03, high, 0.03);
  }
  board(figure, x, y + 0.02, z, wide, 0.016, long);
}

function straw(figure, { at: { x, y, z }, wide, long }) {
  const random = makeRandom(7);
  figure.sculpt(v3(x, y + 0.19, z), (p) => Math.max(Math.abs(p.x - x) - wide * 0.47, Math.abs(p.z - z) - long * 0.47, Math.abs(p.y - y - 0.16) - 0.065 - 0.03 * valueNoise(p.x * 30 + 9, p.z * 30 + 9)), (p) => STRAW.map((c) => c * (0.6 + 0.5 * valueNoise(p.x * 160 + 9, p.z * 50 + 9))), { across: 60, down: 40, reach: 0.6 });
  for (let i = 0; i < 46; i++) {
    const [px, pz] = [x + (random() - 0.5) * wide, z + (random() - 0.5) * long];
    const lies = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(random() * 1.1, random() * 6.3, 1.2)).setPosition(px, y + 0.235 + random() * 0.05, pz);
    figure.add(new THREE.CylinderGeometry(0.0022, 0.0022, 0.14, 3), STRAW, lies);
  }
}

// A sleeve or half a curtain, over the edge and down the side.
function hangingStrip(figure, { x, z, size, turn, colour, length }) {
  const along = [[0.10, 0.385], [0.20, 0.375], [0.262, 0.320], [0.285, 0.320 - length * 0.5], [0.280, 0.320 - length]];
  const wide = 0.036 * size;
  const middle = new THREE.CatmullRomCurve3(along.map(([out, y]) => v3(out * size, y * size, 0)));
  const strip = new THREE.PlaneGeometry(1, 1, 2, 12);
  const { position } = strip.attributes;
  for (let i = 0; i < position.count; i++) {
    const [across, share] = [position.getX(i) * 2, 0.5 - position.getY(i)];
    const at = middle.getPoint(share);
    position.setXYZ(i, at.x + 0.006 * Math.abs(across), at.y, across * wide * (1 + 0.25 * share));
  }
  strip.computeVertexNormals();
  const back = strip.clone();
  back.index.array.reverse();
  back.computeVertexNormals();
  const place = new THREE.Matrix4().makeRotationY(-turn).setPosition(x, 0, z);
  for (const side of [strip, back]) figure.add(side, (p) => mix3(colour, LINEN, Math.sin(p.y * 190) > 0.55 ? 0.4 : 0), place);
}

// Tied up in a sheet, with whatever did not fit hanging out.
function rags(figure, x, z, size) {
  const sack = ellipsoid(x, 0.17 * size, z, 0.27 * size, 0.20 * size, 0.24 * size);
  const folds = (p) => 0.016 * size * Math.sin(Math.atan2(p.x - x, p.z - z) * 7) * clamp((p.y / size - 0.10) * 6, 0, 1);
  figure.sculpt(v3(x, 0.17 * size, z), (p) => Math.max(sack(p) - folds(p), -p.y), (p) => LINEN.map((c) => c * (0.82 + 0.25 * valueNoise(p.x * 20 + 9, p.y * 20 + p.z * 20 + 9))), { across: 60, down: 36 });
  RAGS.forEach((colour, i) => {
    const turn = i * 1.256 + 0.4;
    const at = v3(x + Math.cos(turn) * 0.085 * size, 0.385 * size + 0.02 * (i % 2), z + Math.sin(turn) * 0.085 * size);
    const scrap = ellipsoid(at.x, at.y, at.z, 0.085 * size, 0.060 * size, 0.075 * size);
    figure.sculpt(at, (p) => scrap(p) - 0.014 * valueNoise(p.x * 34 + i * 9 + 9, p.z * 34 + p.y * 30 + 9), (p) => mix3(colour, LINEN, Math.sin((p.x + p.z) * 130 + i) > 0.72 ? 0.35 : 0), { across: 26, down: 20, reach: 0.2 });
    hangingStrip(figure, { x, z, size, turn: turn + 0.35, colour, length: 0.15 + 0.07 * ((i * 2) % 5) / 4 });
  });
}

function goods() {
  const figure = new Figure();
  crate(figure, CRATE);
  straw(figure, CRATE);
  crate(figure, { at: v3(2.62, 0, -0.87), wide: 0.40, long: 0.48, high: 0.30 });
  board(figure, 2.62, 0.318, -0.87, 0.42, 0.018, 0.50);
  rags(figure, 2.18, -1.87, 1.15);
  rags(figure, 3.16, -1.17, 0.85);
  for (const [x, z, glaze, tilt] of IN_CRATE) addBowl(figure, GLAZES[glaze], placedBowl(CRATE.at.x + x, 0.215, CRATE.at.z + z, { tilt, turn: x * 20 }));
  return figure;
}

function bowlsOnTop() {
  const figure = new Figure();
  for (const { x, z, glaze, size = 1, lift = 0 } of ON_TOP) addBowl(figure, GLAZES[glaze], placedBowl(x, TOP_AT + lift, z, { size, turn: z * 9 }));
  return figure;
}

// Painted by hand on the lid of a crate.
function signboard() {
  const canvas = canvasOf(512, 384);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#4c3520';
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = 'rgb(14 9 5 / .7)';
  for (const y of [96, 192, 288]) {
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  for (const [text, size, y, ink] of [['AVATUD', 116, 160, '#f4ead2'], ['ka külili', 84, 292, '#f0bf55']]) {
    ctx.font = `italic 800 ${size}px "Overpass", Arial, sans-serif`;
    ctx.fillStyle = ink;
    ctx.fillText(text, 256, y);
  }
  return textureOf(canvas);
}

// A shop that missed the bend, and a trader who sees no reason to close it. All places are those of the van once it stands on its wheels.
export class ShopOnItsSide {
  constructor(scene, village) {
    this.village = village;
    this.root = new THREE.Group();
    this.root.visible = false;
    this.machine = new VehicleModel(village.environment, KOLMAS);
    this.machine.materials.snow.visible = false;
    this.details = this.detailsOf(this.machine);
    this.tilted = new THREE.Group();
    this.tilted.add(this.machine.root);
    this.tipping = new Tipping();
    const wool = villageMaterial({ vertexColors: true, roughness: 0.94 }, { wrap: 0.3, ambient: 1.3 });
    const glazed = villageMaterial({ vertexColors: true, roughness: 0.34 }, { wrap: 0.25, ambient: 1.3 });
    this.person = new Villager(wool, OUTFIT);
    this.person.root.scale.setScalar(SIZE);
    this.person.root.rotation.order = 'YXZ';
    this.inHand = ['honey', 'milk'].map((glaze, i) => {
      const bowl = addBowl(new Figure(), GLAZES[glaze], placedBowl(0, -BOWL.height / 2, 0)).build(glazed);
      const side = i ? -1 : 1;
      bowl.held = new THREE.Quaternion().setFromEuler(new THREE.Euler(IN_HAND.tilt, 0, -side * IN_HAND.leans));
      this.root.add(bowl);
      return Object.assign(bowl, { side });
    });
    this.sled = this.kicksled();
    this.personFarOff = figureInTheDistance().build(wool);
    this.onTop = bowlsOnTop().build(glazed);
    this.lantern = stormLantern(villageMaterial({ color: 0x3a3f42, roughness: 0.5, metalness: 0.6 }, { snowCover: 0 }));
    this.lantern.scale.setScalar(LANTERN.size);
    this.lantern.position.copy(LANTERN.at);
    this.rooster = new Rooster(this.root, wool);
    this.goods = goods().build(glazed);
    const shade = new ContactShadows(GOODS_SHADES).mesh;
    this.goods.add(shade);
    this.feet = new ContactShadows(STRIDE.map(() => ({ ...FOOT_SHADE, x: 0, z: 0 })));
    this.board = this.sign();
    this.root.add(this.tilted, this.goods, this.onTop, this.person.root, this.feet.mesh, this.personFarOff, this.lantern, this.board, this.sled);
    this.details.push(shade, this.feet.mesh, this.lantern, this.board, this.sled, ...this.inHand);
    this.light = new LanternLight(village, this.root, { at: LANTERN.at, size: LANTERN.size, casts: CASTS });
    this.bodies = { van: { box: true, kind: 'house' }, goods: { box: true, kind: 'house' } };
    this.clock = 0;
    scene.add(this.root);
  }

  // Everything that is lost in the dark from across a field.
  detailsOf({ root, materials, contact }) {
    const details = [];
    const large = SEEN_FROM_AFAR.map((name) => materials[name]);
    root.traverse((part) => part.isMesh && part !== contact && !large.includes(part.material) && details.push(part));
    return details;
  }

  sign() {
    const sign = new THREE.Group();
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.45, 0.018), villageMaterial({ map: signboard(), roughness: 0.85 }, { wrap: 0.3, ambient: 1.3 }));
    lid.position.y = 0.46;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.70, 0.022), villageMaterial({ color: 0x6a4c2c, roughness: 0.9 }));
    post.position.set(0, 0.30, -0.02);
    sign.add(lid, post);
    sign.position.copy(SIGN.at);
    sign.rotation.set(-0.10, SIGN.turn, 0.03, 'YXZ');
    return sign;
  }

  kicksled() {
    const kit = new Kit().setFrame(0, 0, 0, 0);
    modelKicksled(kit);
    const sled = kit.finish(new THREE.Group(), this.village.materials);
    sled.position.copy(KICKSLED.at);
    sled.rotation.y = KICKSLED.turn;
    return sled;
  }

  stand({ x, z, yaw }) {
    this.root.position.set(x, groundHeight(x, z), z);
    this.root.rotation.y = yaw;
    this.root.updateMatrixWorld(true);
    Object.assign(this, { pushedAt: null, does: 'selling', isVanGone: false });
    this.layOnSnow();
    this.rooster.visible = false;
    this.tilted.visible = true;
    this.slideOff(0);
    this.block('goods', GOODS);
    this.lean(liesAt);
    this.block('van', LYING);
    const { selling } = PLACES;
    Object.assign(this.person.root.position, { x: selling.x, z: selling.z });
    this.grip = 1;
    this.heading = selling.heading;
  }

  // How far the snow lies above the middle of the place, or below it.
  snowAt(x, z) {
    const spot = this.root.localToWorld(UNDER.set(x, 0, z));
    return groundHeight(spot.x, spot.z) - this.root.position.y;
  }

  layOnSnow() {
    const { goods: heap, lantern, board: lid, sled } = this;
    heap.position.y = this.snowAt(GOODS.at.x, GOODS.at.z);
    lantern.position.copy(LANTERN.at).y += heap.position.y;
    lid.position.y = this.snowAt(SIGN.at.x, SIGN.at.z);
    const { at, turn, reaches } = KICKSLED;
    const [behind, ahead] = reaches.map((along) => this.snowAt(at.x + Math.sin(turn) * along, at.z + Math.cos(turn) * along));
    const climbs = Math.atan2(ahead - behind, reaches[1] - reaches[0]);
    sled.rotation.set(-climbs, turn, 0, 'YXZ');
    sled.position.copy(at).y += behind - reaches[0] * Math.tan(climbs);
    this.perch = Object.assign(KICKSLED_BAR.clone().applyEuler(sled.rotation).add(sled.position), { heading: FACES_ROAD });
  }

  block(name, { at, hx, hz }) {
    const { physics: { grid } } = this.village;
    const body = this.bodies[name];
    grid.remove(body);
    const middle = this.root.localToWorld(at.clone());
    grid.add(Object.assign(body, { x: middle.x, z: middle.z, yaw: this.root.rotation.y, hx, hz }));
  }

  leave() {
    for (const body of Object.values(this.bodies)) this.village.physics.grid.remove(body);
    this.root.visible = false;
    this.light.goOut();
  }

  // Somebody drives off in it, and the trader stays with the rest.
  partWithVan() {
    this.isVanGone = true;
    this.tilted.visible = false;
    this.village.physics.grid.remove(this.bodies.van);
  }

  get berth() {
    const { position: { x, z }, rotation: { y: yaw } } = this.root;
    return { x, z, yaw };
  }

  push() {
    Object.assign(this, { pushedAt: this.clock, does: 'pushing', strain: 0 });
  }

  standUpright() {
    this.pushedAt = -Infinity;
    this.slideOff(1);
    this.does = 'beside';
    this.lean(0);
    this.block('van', UPRIGHT);
  }

  goTo(place) {
    this.does = place;
  }

  lean(angle) {
    const { tipping, tilted, machine } = this;
    Object.assign(tipping, { angle: Math.abs(angle), side: angle < 0 ? -OVER_LEFT_WHEELS : OVER_LEFT_WHEELS });
    tipping.lean(KOLMAS.dynamics.stance);
    tilted.quaternion.copy(tipping.turned);
    tilted.position.copy(tipping.moved).y += this.snowAt(LYING.at.x, LYING.at.z) * Math.min(1, Math.abs(angle));
    machine.contact.visible = !angle;
  }

  // Returns how far the van is down, from liesAt to 0 and a little beyond while it rocks.
  leanAfter(since) {
    if (since < RISES.from) {
      const heave = HEAVES.find(({ from }) => since > from && since < from + HEAVE_LASTS);
      return liesAt * (1 - (heave ? heave.share * Math.sin((Math.PI * (since - heave.from)) / HEAVE_LASTS) : 0));
    }
    const up = (since - RISES.from) / RISES.lasts;
    if (up < 1) return liesAt * (1 - up * up);
    const rocking = since - PUSH_LASTS;
    return rocking > 2.5 ? 0 : ROCKS.by * Math.exp(-ROCKS.settles * rocking) * -Math.sin(ROCKS.swings * rocking);
  }

  // listener: whom he looks at while he talks.
  live(dt, distance, listener) {
    this.root.visible = distance < DRAWN_WITHIN;
    this.clock += dt;
    if (!this.root.visible) {
      this.light.goOut();
      return;
    }
    this.showDetails(distance < DETAILS_WITHIN);
    if (this.pushedAt !== null && !this.isVanGone) this.rise();
    if (this.areDetailsShown) this.keep(dt, listener);
    this.personFarOff.position.copy(this.person.root.position);
    if (distance < DRAWN_WITHIN / 4) this.knock();
    this.machine.lightUp({ lamps: 0, brakes: 0 });
    this.machine.follow();
    this.light.burn(this.clock, distance);
  }

  // How far the bowls are on their way from the van into the snow behind it, from 0 to 1.
  slideOff(share, rattles = 0) {
    const { onTop, clock } = this;
    const lies = this.snowAt(SLIDES.over / 2, 0) - TOP_AT;
    onTop.position.set(SLIDES.over * share + rattles * Math.sin(clock * 47), lies * share ** 2 + rattles * Math.abs(Math.sin(clock * 61)), rattles * Math.sin(clock * 39));
  }

  showDetails(areNear) {
    if (areNear === this.areDetailsShown) return;
    this.areDetailsShown = areNear;
    const { details, person, personFarOff } = this;
    for (const part of details) part.visible = areNear;
    person.root.visible = areNear;
    personFarOff.visible = !areNear;
  }

  rise() {
    const since = this.clock - this.pushedAt;
    this.lean(since > PUSH_LASTS + 3 ? 0 : this.leanAfter(since));
    this.slideOff(clamp((since - RISES.from - SLIDES.from) / SLIDES.lasts, 0, 1), since < RISES.from ? SLIDES.rattles * this.strain : 0);
    if (since < PUSH_LASTS || this.does !== 'pushing') return;
    this.does = 'beside';
    this.block('van', UPRIGHT);
  }

  get isHoldingBowls() {
    return !this.isWalking && ['selling', 'beside'].includes(this.does);
  }

  get knocking() {
    const since = this.clock % KNOCKS.every;
    return since < KNOCKS.lasts ? Math.max(...KNOCKS.at.map((at) => Math.exp(-(((since - 0.25 - at) / 0.075) ** 2)))) : 0;
  }

  knock() {
    const isTouching = this.isHoldingBowls && this.knocking > 0.9;
    if (isTouching && !this.wasTouching) this.village.sound.bowlRings();
    this.wasTouching = isTouching;
  }

  keep(dt, listener) {
    const { person } = this;
    const { x, z } = person.root.position;
    const heard = listener && this.does !== 'pushing' ? this.root.worldToLocal(HEARD.copy(listener)) : null;
    const away = heard ? wrapAngle(Math.atan2(heard.x - x, heard.z - z) - PLACES[this.does].heading) : 0;
    this.walk(dt, away * TURNS_TO_LISTENER);
    const turn = heard ? clamp(wrapAngle(PLACES[this.does].heading + away - this.heading), -NECK_TURNS, NECK_TURNS) : 0;
    person.wanted = { ...AT_EASE, turn, ...this.pose(dt) };
    this.carryBowls(dt);
  }

  walk(dt, turnsBy) {
    const { person, person: { root } } = this;
    const goal = this.goal;
    const [dx, dz] = [goal.x - root.position.x, goal.z - root.position.z];
    const left = Math.hypot(dx, dz);
    this.isWalking = left > 0.02;
    const step = Math.min(left, WALKS * dt);
    if (this.isWalking) {
      root.position.x += (dx / left) * step;
      root.position.z += (dz / left) * step;
    }
    const isOnTheWay = this.isWalking && left > 0.25 && this.does !== 'pushing';
    this.heading += wrapAngle((isOnTheWay ? Math.atan2(dx, dz) : goal.heading + turnsBy) - this.heading) * (1 - Math.exp(-7 * dt));
    root.position.y = this.snowAt(root.position.x, root.position.z);
    root.rotation.y = this.heading;
    root.rotation.x = damp(root.rotation.x, this.does === 'pushing' ? lerp(LEANS_IN.waits, LEANS_IN.heaves, this.strain) * this.leansBy : 0, 6, dt);
    person.update(dt, this.isWalking ? WALKS : 0);
    if (this.does === 'pushing') this.braceLegs();
    this.shadeFeet();
  }

  // While he pushes, he walks after the roof.
  get goal() {
    const place = PLACES[this.does];
    return this.does === 'pushing' ? { ...place, x: lerp(FOLLOWS_TO, place.x, this.leansBy) } : place;
  }

  // From 1, when the van lies, to 0.
  get leansBy() {
    return clamp(this.tipping.angle / liesAt, 0, 1);
  }

  braceLegs() {
    const { person, person: { root } } = this;
    STRIDE.forEach(({ x, z }, i) => {
      const spot = HEARD.set(x, 0, z * this.leansBy).applyAxisAngle(root.up, this.heading).add(root.position);
      spot.y = this.snowAt(spot.x, spot.z);
      person.stepOn(i, this.root.localToWorld(spot));
    });
  }

  shadeFeet() {
    const { root: { position: { x, y, z } } } = this.person;
    const [sin, cos] = [Math.sin(this.heading), Math.cos(this.heading)];
    const apart = this.does === 'pushing' ? this.leansBy : 0;
    this.feet.mesh.position.y = y;
    STRIDE.forEach((foot, i) => this.feet.lay(i, FOOT_SHADE.width, FOOT_SHADE.length, x + cos * foot.x + sin * foot.z * apart, z - sin * foot.x + cos * foot.z * apart));
  }

  pose(dt) {
    if (this.does === 'pushing') return this.poseUnderRoof(dt);
    if (this.isHoldingBowls) return this.poseWithBowls();
    return {};
  }

  poseWithBowls() {
    const { person, knocking } = this;
    const { apart, meets, y, z, held } = IN_HAND;
    const arms = this.inHand.map(({ side, held: turned }, i) => {
      GRIP.set(side * held.out, -held.down, 0).applyQuaternion(turned).add(HEARD.set(side * (apart - (apart - meets) * knocking), y, z));
      return person.reachFor(i, person.root.localToWorld(GRIP), 0.45);
    });
    return { nod: 0.05 + 0.05 * knocking, arms };
  }

  // From the lid of the crate into his hands, and back whenever he needs them for something else.
  carryBowls(dt) {
    const { person: { root }, knocking } = this;
    const { apart, meets, y, z } = IN_HAND;
    this.grip = damp(this.grip, this.isHoldingBowls ? 1 : 0, PUT_DOWN.takes, dt);
    const isHeld = smoothstep(0, 1, this.grip);
    this.inHand.forEach((bowl, i) => {
      bowl.position.set(bowl.side * (apart - (apart - meets) * knocking), y, z).multiplyScalar(SIZE).applyQuaternion(root.quaternion).add(root.position);
      bowl.position.lerp(HEARD.copy(PUT_DOWN.at[i]).setY(PUT_DOWN.at[i].y + this.goods.position.y), 1 - isHeld);
      bowl.quaternion.identity().slerp(GRIPPED.copy(root.quaternion).multiply(bowl.held), isHeld);
    });
  }

  poseUnderRoof(dt) {
    const since = this.clock - this.pushedAt;
    const strains = HEAVES.some(({ from }) => since > from && since < from + HEAVE_LASTS) || since > RISES.from;
    this.strain = damp(this.strain, strains ? 1 : 0, 8, dt);
    const { down, up, y, apart } = ON_ROOF;
    const arms = apart.map((z, i) => this.person.reachFor(i, this.tilted.localToWorld(GRIP.set(lerp(up, down, this.leansBy), y, z)), 0.1));
    return { lean: 0.10 + 0.08 * this.strain, nod: -0.05 + 0.2 * this.strain, arms };
  }
}
