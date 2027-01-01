import * as THREE from 'three';
import { cardboard } from './costumes.js';
import { Kit } from './kit.js';
import { QuizBoard } from './quizBoard.js';
import { Envelope, OwnSlip, Slip } from './quizPapers.js';
import { STAGE } from './stage.js';
import { sewn } from './tailor.js';
import { makeRandom, smoothstep } from './util.js';
import { AT_EASE } from './villager.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const color = (hex) => new THREE.Color(hex);

const prefersStillness = matchMedia('(prefers-reduced-motion: reduce)');

const SITS_BELOW_FLOOR = 0.35;
const TOP = STAGE.floor + 0.74;
// The kitchen table of the play, with a cloth that hides where a jury goes when it withdraws.
const JURY = { x: -0.72, z: -4.95, width: 1.00, depth: 0.64 };
const TEAMS = { x: 1.86, z: -4.20, width: 1.50, depth: 0.50 };
const CLOTH = { jury: color(0x1f4a35), teams: color(0x6a1f24), folds: 46, deep: 0.011, off: 0.012 };
const [WOOD, DARK_WOOD, PAPER, BRASS, GLASS, PEA, LABEL, EGGCUP, PANCAKE] = [0x9a6a3c, 0x5a3118, 0xe9e2cf, 0xc99a3a, 0xa9bdb6, 0x6f8f3a, 0xf0e8d0, 0x3d63a8, 0xc8903f].map(color);
const BOARD = { x: 0.64, z: -5.16, width: 0.92, height: 0.70, middle: STAGE.floor + 1.20 };
const PEAS = { x: -0.31, z: -4.86, radius: 0.062, height: 0.165 };
const ENVELOPE_AT = v3(-0.535, TOP + 0.002, -4.800);
const ENVELOPE_LEANS = -0.20;
const BELL = v3(-0.98, TOP, -4.72);
const EGGCUP_AT = v3(-0.72, TOP, -4.70);
// As far above its own middle as a palm is above whatever it holds.
const ON_PALM = 0.150;
const EGG_AT = EGGCUP_AT.clone().add(v3(0, 0.062 - ON_PALM, 0.022));
// Where it is put down for somebody who has no hands to give it with.
const EGG_FROM_MOP = v3(1.50, TOP + 0.030 - ON_PALM, -4.06);

const SEATS = {
  rein: { x: -0.74, z: -5.42, heading: 0.10, hands: 0.19, reach: 0.33 },
  evi: { x: 1.50, z: -4.72, heading: -0.20, hands: 0.15, reach: 0.34 },
  tiiu: { x: 2.20, z: -4.72, heading: -0.30, hands: 0.15, reach: 0.34 },
};
const MILVI = { x: -0.02, z: -4.62, heading: 0.05 };
const HANDS_FOLDED = [{ forward: 0.44, out: 0.10, bend: 1.28, inward: 1.05 }, { forward: 0.48, out: 0.10, bend: 1.36, inward: 1.10 }];
const HOLDS_CHALK = 0;
const PLAYS_FOR = { evi: 'Kanad', tiiu: 'Mis?' };
// Where somebody holds up what they have written, as seen from where they sit.
const HOLDS_UP = { aside: 0.02, up: 1.10, ahead: 0.34 };
const BEHIND_TABLE = { aside: 0.12, up: 0.70, ahead: 0.30 };
const GIVES = { aside: 0.20, up: 1.30, ahead: 0.46 };
const WRITES_FOR = 0.35;
// A mop has no hands, so its slip hangs on its shoulders.
const ON_A_MOP = v3(0, 1.04, 0.14);
// It is shorter than somebody on a chair, so it stands on one.
const MOP_STANDS = 0.25;
const UNDER_TABLE = 1.05;
const MOVES_FOR = 0.8;
// What a debate does to a table with somebody under it: when a head hits it, in seconds, and which time the bell rings.
const BUMPS = { at: [1.05, 1.40, 3.05], rings: 1, high: 0.042, lasts: 0.22, again: 0.35 };
// A jury gets hungry. The pile is high enough to hide a bald head behind it, nearly.
const SNACK = { waits: 0.70, rises: 0.66, within: 0.40, feels: 0.35, shows: 0.45, from: v3(-0.80, TOP + 0.33, -5.06) };
// Chalk on a stick, so that Milvi can keep the score without taking a step.
const STICK = { length: 0.46, chalk: 0.045, from: v3(-0.42, -0.05, 0.17), follows: 9, wanders: 0.045 };
const KRINGEL_TAKES = 0.36;

const HIGH = 2.06;
const QUIZ_VIEWS = {
  quiz: {
    eye: [0.42, HIGH, -0.85], aim: [0.42, 2.06, -4.8], fov: 43,
    wide: { eye: [0.42, HIGH, -0.95], aim: [0.42, 2.20, -4.8], fov: 46 },
    upright: { eye: [0.42, 2.10, 1.10], aim: [0.42, -0.10, -4.8], fov: 46 },
  },
  'quiz sign': {
    eye: [0.20, 2.20, 2.40], aim: [0, STAGE.top + 0.10, STAGE.at], fov: 40,
    wide: { eye: [0.20, 2.20, 2.40], aim: [0, STAGE.top + 0.35, STAGE.at], fov: 44 },
    upright: { eye: [0.10, 2.20, 4.20], aim: [0, 2.30, STAGE.at], fov: 30 },
  },
  'quiz milvi': {
    eye: [0.34, HIGH, -2.10], aim: [0.30, 2.16, -4.9], fov: 42,
    wide: { eye: [0.34, HIGH, -2.10], aim: [0.30, 2.28, -4.9], fov: 46 },
    upright: { eye: [0.30, HIGH, -1.60], aim: [0.30, 1.40, -4.9], fov: 28 },
  },
  'quiz rein': {
    eye: [-1.22, 2.12, -3.02], aim: [-0.66, 2.10, -5.3], fov: 36,
    wide: { eye: [-1.22, 2.12, -3.02], aim: [-0.66, 2.24, -5.3], fov: 40 },
    upright: { eye: [-1.05, 2.12, -2.80], aim: [-0.70, 1.22, -5.3], fov: 27 },
  },
  'quiz table': {
    eye: [-0.98, 2.06, -3.45], aim: [-0.68, 1.92, -4.95], fov: 36,
    wide: { eye: [-0.98, 2.06, -3.45], aim: [-0.68, 1.98, -4.95], fov: 40 },
    upright: { eye: [-0.90, 2.06, -3.10], aim: [-0.68, 1.27, -4.95], fov: 26 },
  },
  'quiz slips': {
    eye: [2.10, 2.12, -1.95], aim: [1.52, 2.04, -4.6], fov: 42,
    wide: { eye: [2.10, 2.12, -1.95], aim: [1.46, 2.16, -4.6], fov: 46 },
    upright: { eye: [2.06, 2.12, -1.60], aim: [1.86, 1.26, -4.6], fov: 20 },
  },
  'quiz board': {
    eye: [0.86, 2.12, -3.20], aim: [0.58, 2.14, -5.16], fov: 36,
    wide: { eye: [0.86, 2.12, -3.20], aim: [0.58, 2.20, -5.16], fov: 40 },
    upright: { eye: [0.80, 2.12, -2.90], aim: [0.64, 1.55, -5.16], fov: 21 },
  },
  'quiz envelope': {
    eye: [-0.78, 2.02, -3.72], aim: [-0.56, 1.92, -4.85], fov: 36,
    wide: { eye: [-0.78, 2.02, -3.72], aim: [-0.56, 1.96, -4.85], fov: 40 },
    upright: { eye: [-0.74, 2.02, -3.62], aim: [-0.55, 1.42, -4.85], fov: 22 },
  },
  'quiz evi': {
    eye: [1.72, 2.06, -2.70], aim: [1.48, 2.06, -4.7], fov: 36,
    wide: { eye: [1.72, 2.06, -2.70], aim: [1.48, 2.18, -4.7], fov: 40 },
    upright: { eye: [1.66, 2.06, -2.55], aim: [1.50, 1.44, -4.7], fov: 19 },
  },
  'quiz tiiu': {
    eye: [2.46, 2.04, -2.70], aim: [2.02, 2.00, -4.7], fov: 36,
    wide: { eye: [2.46, 2.04, -2.70], aim: [2.02, 2.12, -4.7], fov: 40 },
    upright: { eye: [2.38, 2.04, -2.55], aim: [2.18, 1.38, -4.7], fov: 19 },
  },
};

// The quiz behind the red curtain: a jury, a blackboard and two teams in the kitchen of the play.
export class QuizStand {
  constructor(company, room) {
    Object.assign(this, { company, room, isOpen: false, gaze: v3(), conferredFor: null, drawing: null, chalkAt: v3(), chalkHand: v3(), chalkTip: v3() });
    this.toYou = () => company.you;
    this.toGaze = () => this.gaze;
    Object.assign(room.views, QUIZ_VIEWS);
  }

  build() {
    const { room, company } = this;
    this.root = new THREE.Group();
    room.stage.set.add(this.root);
    const kit = new Kit().setFrame(0, 0, 0, 0);
    this.clothe(kit, JURY, CLOTH.jury);
    this.clothe(kit, TEAMS, CLOTH.teams);
    this.easel(kit);
    kit.finish(this.root, room.materials);
    this.onTable = new THREE.Group();
    const small = new Kit().setFrame(0, 0, 0, 0);
    this.peas(small);
    this.bell(small);
    this.eggcup(small);
    small.finish(this.onTable, room.materials);
    this.sign('Žürii', JURY.x - 0.10, JURY, 0.36);
    this.sign(PLAYS_FOR.evi, SEATS.evi.x, TEAMS, 0.42);
    this.sign(PLAYS_FOR.tiiu, SEATS.tiiu.x, TEAMS, 0.34);
    this.board = new QuizBoard(BOARD.width, BOARD.height);
    this.board.mesh.position.set(BOARD.x, BOARD.middle, BOARD.z + 0.008);
    this.envelope = new Envelope();
    this.envelope.root.position.copy(ENVELOPE_AT);
    this.envelope.root.rotation.x = ENVELOPE_LEANS;
    const egg = room.models.of('egg');
    egg.rotation.x = -Math.PI / 2;
    egg.position.y = ON_PALM;
    this.egg = { root: new THREE.Group().add(egg) };
    this.onTable.add(this.envelope.root, this.egg.root);
    this.snack = { root: new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.100, 0.009, 24).rotateX(1.15).translate(0, ON_PALM + 0.025, 0.02), new THREE.MeshStandardMaterial({ color: PANCAKE, roughness: 0.85 })) };
    this.stick = this.chalkOnStick();
    this.slips = { evi: new Slip('evi'), tiiu: new Slip('tiiu') };
    this.root.add(this.onTable, this.board.mesh, this.snack.root, this.stick, ...Object.values(this.slips).map(({ root }) => root));
    room.castShadowsOf(this.root);
    this.expect();
    sewn(this.ownSlip.root);
  }

  expect() {
    this.ownSlip ??= new OwnSlip(this.room, this.company.floor.mittens);
  }

  // Down to the floor on the three sides that can be seen, in folds.
  clothe(kit, { x, z, width, depth }, cloth) {
    const [w, d] = [width / 2 + CLOTH.off, depth / 2 + CLOTH.off];
    const round = 2 * d + 2 * w;
    const shade = (p, n) => cloth.clone().multiplyScalar(0.70 + 0.40 * Math.max(0, n.z) + 0.10 * Math.max(0, n.x));
    const along = (u) => {
      const at = u * round;
      if (at < d * 2) return [x - w, z - d + at, -1, 0];
      if (at < d * 2 + w * 2) return [x - w + at - d * 2, z + d, 0, 1];
      return [x + w, z + d, 1, 0];
    };
    const hang = (from, to, steps) => kit.grid('cloth', steps, 6, (u, v) => {
      const [px, pz, nx, nz] = along(from + (to - from) * u);
      const fold = CLOTH.deep * (0.15 + 0.85 * v) * Math.sin((from + (to - from) * u) * round * CLOTH.folds);
      return v3(px + nx * fold, TOP + 0.004 - v * 0.735, pz + nz * fold);
    }, shade, { flip: true });
    const corner = (2 * d) / round;
    hang(0, corner - 1e-4, 50);
    hang(corner, 1 - 1e-4, 130);
    kit.grid('cloth', 50, 6, (u, v) => v3(x + w + CLOTH.deep * (0.15 + 0.85 * v) * Math.sin(u * 2 * d * CLOTH.folds), TOP + 0.004 - v * 0.735, z + d - u * 2 * d), shade, { flip: true });
    kit.box('cloth', x, TOP + 0.001, z, w * 2, 0.008, d * 2, cloth);
  }

  sign(text, x, table, width) {
    const sign = this.room.picture(cardboard(text.toUpperCase(), width, 0.13), x, TOP - 0.20, table.z + table.depth / 2 + CLOTH.off + CLOTH.deep + 0.010, width, 0.13, 0);
    sign.rotation.z = 0.02 * Math.sin(x * 9);
    this.root.add(sign);
  }

  easel(kit) {
    const { x, z, width, height, middle } = BOARD;
    const { floor } = STAGE;
    kit.box('varnish', x, middle, z - 0.010, width + 0.07, height + 0.07, 0.030, WOOD, { skipBottom: false });
    for (const s of [-1, 1]) kit.cylinder('varnish', v3(x + s * 0.42, floor, z + 0.02), v3(x + s * 0.24, middle + height / 2 + 0.14, z - 0.06), 0.017, 0.015, 8, DARK_WOOD);
    kit.cylinder('varnish', v3(x, floor, z - 0.34), v3(x, middle + height / 2 + 0.10, z - 0.07), 0.016, 0.015, 8, DARK_WOOD);
    kit.box('varnish', x, middle - height / 2 - 0.045, z + 0.045, width + 0.07, 0.022, 0.075, DARK_WOOD, { skipBottom: false });
    kit.cylinder('paint', v3(x - 0.10, middle - height / 2 - 0.028, z + 0.055), v3(x - 0.03, middle - height / 2 - 0.028, z + 0.060), 0.006, 0.006, 8, PAPER);
  }

  chalkOnStick() {
    const kit = new Kit().setFrame(0, 0, 0, 0);
    kit.cylinder('varnish', v3(0, 0, -0.06), v3(0, 0, STICK.length - STICK.chalk), 0.008, 0.006, 10, WOOD);
    kit.cylinder('paint', v3(0, 0, STICK.length - STICK.chalk), v3(0, 0, STICK.length), 0.008, 0.007, 10, PAPER);
    const stick = new THREE.Group();
    kit.finish(stick, this.room.materials);
    return stick;
  }

  // Nobody has ever counted them, although Rein has begun.
  peas(kit) {
    const { x, z, radius, height } = PEAS;
    const random = makeRandom(1987);
    kit.cylinder('polish', v3(x, TOP + 0.005, z), v3(x, TOP + height, z), radius, radius, 28, GLASS);
    kit.cylinder('polish', v3(x, TOP + height, z), v3(x, TOP + height + 0.012, z), radius * 0.92, radius * 0.92, 28, GLASS);
    for (let i = 0; i < 190; i++) {
      const turn = random.range(0, Math.PI * 2);
      const up = 0.012 + random.range(0, 1) * (height * 0.80);
      kit.blob('polish', x + Math.cos(turn) * (radius - 0.004), TOP + up, z + Math.sin(turn) * (radius - 0.004), 0.0088, 0.0084, 0.0088, PEA.clone().multiplyScalar(random.range(0.75, 1.15)), 6);
    }
    kit.grid('paint', 14, 1, (u, v) => v3(x + Math.sin((u - 0.5) * 1.6) * (radius + 0.006), TOP + 0.115 - v * 0.055, z + Math.cos((u - 0.5) * 1.6) * (radius + 0.006)), LABEL, { flip: true });
  }

  bell(kit) {
    const { x, y, z } = BELL;
    kit.cylinder('varnish', v3(x, y, z), v3(x, y + 0.014, z), 0.050, 0.046, 24, DARK_WOOD);
    kit.grid('metal', 28, 8, (u, v) => v3(x + Math.sin(u * Math.PI * 2) * 0.042 * Math.cos(v * Math.PI / 2), y + 0.018 + 0.036 * Math.sin(v * Math.PI / 2), z + Math.cos(u * Math.PI * 2) * 0.042 * Math.cos(v * Math.PI / 2)), BRASS);
    kit.cylinder('metal', v3(x, y + 0.052, z), v3(x, y + 0.064, z), 0.006, 0.008, 12, BRASS);
  }

  eggcup(kit) {
    const { x, y, z } = EGGCUP_AT;
    kit.cylinder('polish', v3(x, y, z), v3(x, y + 0.006, z), 0.024, 0.021, 24, EGGCUP);
    kit.cylinder('polish', v3(x, y + 0.006, z), v3(x, y + 0.026, z), 0.009, 0.010, 16, EGGCUP);
    kit.cylinder('polish', v3(x, y + 0.026, z), v3(x, y + 0.050, z), 0.012, 0.0235, 24, EGGCUP);
  }

  // Everybody takes their seat while it is dark. pencilled: what has been put right on the envelope. Returns who could not come.
  gather(team, pencilled) {
    if (!this.root) this.build();
    const { company } = this;
    const { villagers } = company.troupe;
    this.isOpen = this.root.visible = true;
    const missing = Object.keys(villagers).filter((id) => !company.isHere(id));
    for (const id of missing) company.guests[id] = company.troupe.mopFor(id);
    for (const guest of Object.values(company.guests)) Object.assign(guest, { busy: null, speed: 0, holding: null, hands: [null, null], pose: {} });
    for (const [id, seat] of Object.entries(SEATS)) this.seat(company.guests[id], seat);
    this.standBeforeBoard(company.guests.milvi);
    this.board.wipe([PLAYS_FOR.evi, PLAYS_FOR.tiiu, team]);
    this.writeOnEnvelope(pencilled);
    this.egg.root.visible = this.snack.root.visible = this.stick.visible = false;
    this.conferredFor = this.drawing = null;
    this.onTable.position.y = 0;
    for (const id of Object.keys(this.slips)) this.slips[id].root.visible = false;
    return missing;
  }

  layEgg() {
    const { root } = this.egg;
    root.visible = true;
    root.position.copy(EGG_AT);
    root.rotation.set(0, 0, 0);
  }

  giveEgg() {
    const { egg, company: { guests: { evi } } } = this;
    if (!evi.take) return egg.root.position.copy(EGG_FROM_MOP);
    evi.hold(egg, 0);
    evi.put(0, this.beforeGuest(evi, GIVES));
  }

  takeEgg() {
    const { egg, company: { guests: { evi } } } = this;
    egg.root.visible = false;
    if (!evi.take) return;
    evi.letGo();
    evi.put(0, null);
  }

  seat(guest, { x, z, heading, hands, reach }) {
    guest.root.position.set(x, STAGE.floor - SITS_BELOW_FLOOR, z);
    Object.assign(guest, { heading, wantedHeading: heading });
    if (!guest.take) {
      guest.root.position.y += MOP_STANDS;
      return;
    }
    guest.pose = { sit: 1, lean: 0.06, knees: 1.42 };
    guest.resting = [1, -1].map((side) => v3(x + side * hands * Math.cos(heading) + reach * Math.sin(heading), TOP + 0.035, z + reach * Math.cos(heading) - side * hands * Math.sin(heading)));
  }

  standBeforeBoard(milvi) {
    milvi.root.position.set(MILVI.x, STAGE.floor, MILVI.z);
    Object.assign(milvi, { heading: MILVI.heading, wantedHeading: MILVI.heading, resting: HANDS_FOLDED });
  }

  disperse() {
    if (!this.isOpen) return;
    const { company, root, ownSlip } = this;
    const { guests, troupe: { villagers } } = company;
    this.isOpen = root.visible = false;
    ownSlip.putAway();
    for (const id of Object.keys(villagers)) {
      if (guests[id] !== villagers[id]) guests[id].root.visible = false;
      guests[id] = villagers[id];
    }
  }

  watchedBy(guest) {
    const { company } = this;
    const { speaker } = company;
    if (!speaker || guest === speaker) return this.toYou;
    const { x, y, z } = speaker.root.position;
    this.gaze.set(x, y + 1.60, z);
    return this.toGaze;
  }

  // answers: what each of the teams has written, in two languages.
  raiseSlips({ you, ...written }) {
    const { company, slips, ownSlip } = this;
    ownSlip.say(you[0]);
    for (const [id, [estonian]] of Object.entries(written)) {
      const [slip, guest] = [slips[id], company.guests[id]];
      slip.say(estonian);
      if (guest.take) guest.do(this.holdingUp(guest, slip));
      else this.hangOn(guest, slip);
    }
  }

  hangOn({ root }, slip) {
    slip.root.visible = true;
    slip.root.position.copy(root.position).add(ON_A_MOP);
    slip.root.rotation.set(0, root.rotation.y, 0.04);
  }

  *holdingUp(guest, slip) {
    const from = (place) => this.beforeGuest(guest, place);
    for (const index of [0, 1]) guest.put(index, from(BEHIND_TABLE));
    yield* guest.wait(WRITES_FOR);
    slip.root.visible = true;
    guest.hold(slip, 0);
    guest.put(0, from(HOLDS_UP));
    guest.put(1, null);
  }

  beforeGuest({ root: { position }, heading }, { aside, up, ahead }) {
    return v3(position.x + aside * Math.cos(heading) + ahead * Math.sin(heading), position.y + up, position.z + ahead * Math.cos(heading) - aside * Math.sin(heading));
  }

  lowerYours() {
    this.ownSlip.lower();
  }

  lowerSlips() {
    const { company, slips, ownSlip } = this;
    ownSlip.lower();
    for (const [id, slip] of Object.entries(slips)) {
      const guest = company.guests[id];
      if (guest.take && slip.root.visible) guest.do(this.puttingDown(guest, slip));
      else slip.root.visible = false;
    }
  }

  *puttingDown(guest, slip) {
    guest.put(0, this.beforeGuest(guest, BEHIND_TABLE));
    yield* guest.wait(WRITES_FOR);
    slip.root.visible = false;
    guest.letGo();
    guest.put(0, null);
  }

  // Under the table, where nobody can hear a jury.
  withdrawJury() {
    const { rein } = this.company.guests;
    rein.do(rein.take ? this.conferring(rein) : this.moving(rein, -UNDER_TABLE));
    this.conferredFor = 0;
  }

  *conferring(rein) {
    const { snack } = this;
    this.onTableTop = rein.resting;
    rein.resting = AT_EASE.arms;
    yield* this.moving(rein, -UNDER_TABLE);
    yield* rein.wait(SNACK.waits);
    rein.put(0, SNACK.from);
    yield* this.moving(rein, SNACK.rises, SNACK.within);
    yield* rein.wait(SNACK.feels);
    snack.root.visible = true;
    rein.hold(snack, 0);
    yield* rein.wait(SNACK.shows);
    yield* this.moving(rein, -SNACK.rises, SNACK.within);
    rein.put(0, null);
  }

  returnJury() {
    const { rein } = this.company.guests;
    rein.do(rein.take ? this.returning(rein) : this.moving(rein, UNDER_TABLE));
    this.conferredFor = null;
    this.onTable.position.y = 0;
  }

  *returning(rein) {
    this.snack.root.visible = false;
    rein.letGo();
    rein.put(0, null);
    yield* this.moving(rein, UNDER_TABLE);
    rein.resting = this.onTableTop;
  }

  *moving({ root: { position } }, by, seconds = MOVES_FOR) {
    const from = position.y;
    for (let share = 0; share < 1;) {
      share = Math.min(1, share + (yield) / seconds);
      position.y = from + by * smoothstep(0, 1, share);
    }
  }

  writeOnEnvelope(words) {
    this.envelope.correctedTo(words);
  }

  turnToBoard(round) {
    const { milvi } = this.company.guests;
    milvi.wantedHeading = 1.1;
    this.stick.visible = true;
    this.chalkAt.copy(this.placeOnBoard(round, 0));
    this.chalkTo = this.chalkAt.clone();
    milvi.put(HOLDS_CHALK, () => this.chalkHand.copy(this.chalkAt).add(STICK.from));
  }

  turnFromBoard() {
    const { milvi } = this.company.guests;
    milvi.wantedHeading = MILVI.heading;
    milvi.put(HOLDS_CHALK, null);
    this.stick.visible = false;
  }

  placeOnBoard(round, team) {
    const { across, up } = this.board.placeOf(round, team);
    return v3(BOARD.x + across, BOARD.middle + up, BOARD.z + 0.012);
  }

  chalk(round, team) {
    this.chalkTo = this.placeOnBoard(round, team);
    this.drawing = { round, team, strokes: 0, time: 0 };
  }

  draw(dt) {
    const { board, drawing } = this;
    drawing.time += dt;
    while (drawing.strokes < board.strokes && drawing.time > ((drawing.strokes + 0.5) / board.strokes) * KRINGEL_TAKES) board.draw(drawing.round, drawing.team, drawing.strokes++);
    if (drawing.strokes === board.strokes) this.drawing = null;
  }

  // The stick goes from the hand to wherever the chalk is.
  holdStick(dt) {
    const { company: { guests: { milvi } }, stick, chalkAt, chalkTo, chalkHand, drawing } = this;
    chalkAt.lerp(chalkTo, 1 - Math.exp(-STICK.follows * dt));
    const turn = drawing ? (drawing.time / KRINGEL_TAKES) * Math.PI * 2 : 0;
    const { side, elbow } = milvi.person.arms[HOLDS_CHALK];
    milvi.root.updateWorldMatrix(true, true);
    stick.parent.worldToLocal(elbow.localToWorld(milvi.person.palmPoint(stick.position.set(-side * 0.02, 0, 0))));
    const wanders = drawing ? STICK.wanders : 0;
    this.chalkTip.set(chalkAt.x + wanders * Math.sin(turn), chalkAt.y - wanders * Math.cos(turn), chalkAt.z);
    stick.parent.localToWorld(this.chalkTip);
    stick.lookAt(this.chalkTip);
  }

  update(dt) {
    if (!this.isOpen) return;
    this.ownSlip.update(dt);
    if (this.drawing) this.draw(dt);
    if (this.stick.visible) this.holdStick(dt);
    if (this.conferredFor !== null) this.confer(dt);
  }

  confer(dt) {
    const { room: { village: { sound } }, onTable } = this;
    const before = this.conferredFor;
    this.conferredFor += dt;
    let hop = 0;
    BUMPS.at.forEach((at, i) => {
      const since = (this.conferredFor - at) / BUMPS.lasts;
      if (before < at && since >= 0) {
        sound.thump(1.2);
        if (i === BUMPS.rings) sound.barBell(0.05);
      }
      if (since > 0 && since < 2) hop = BUMPS.high * (since < 1 ? 1 : BUMPS.again) * Math.sin((since % 1) * Math.PI);
    });
    onTable.position.y = prefersStillness.matches ? 0 : hop;
  }
}
