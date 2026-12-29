import * as THREE from 'three';
import { roads, groundHeight, nearestRoad } from './layout.js';
import { shared, villageMaterial } from './lighting.js';
import { signTexture } from './buildings.js';
import { makeSignMaterial } from './kit.js';
import { clamp, damp, wrapAngle, valueNoise } from './util.js';
import { Figure } from './sculpt.js';

// Two lonely stretches of the forest road, as sample numbers of the main road.
const LONELY = [[448, 532], [652, 738]];
const STARTS_AFTER = 3;
const EDGE = 4;
const WHITE_OUT = 0.42;
const GUST = { rise: 5.5, fall: 1.5 };
const GIVES_UP_AFTER = 6;
const REVERSING_IS_SILLY_AFTER = 7;
const TUNE = { honks: 3, within: 3.2 };
const SPIN_IS_SILLY = 2.0;
const SPIN_FORGOTTEN_PER_SECOND = 0.12;
const DARK_IS_SILLY_AFTER = 4;
const TRACK_GAUGE = 0.62;
const TRACK_STEP = 0.55;
const TRACK_SLOTS = [6, 7];
const SIGN_AT = 0.52;
const SIGN_NOTICES = 26;
const WOOD = [0.115, 0.078, 0.048];
const WISP_COLOR = new THREE.Color(0.35, 0.85, 1.0);

const BOARDS = [['HÄRMAKÜLA  2', 'HÄRMAKÜLA  2'], ['HÄRMAKÜLA  3', 'HÄRMAKÜLA  3'], ['SIIASAMASSE  0', 'HÄRMAKÜLA  7'], ['TAGASI EDASI', 'EDASI TAGASI'], ['MÕTLE UUESTI', 'KÜSI KOERALT']];
const RIGHT_WAY = ['HÄRMAKÜLA  1', 'HEAD TEED!'];
const HUD = ['2 km', '3 km', '7 km', 'back ahead', 'ask the dog'];
const LAPS = {
  1: ['Need on ju meie enda jäljed.', 'But those are our own tracks.'],
  2: ['Eksitaja! Vanarahvas pööras kasuka pahupidi. Tee midagi sama rumalat.', 'The eksitaja, who leads people astray! Old folk turned their coats inside out. Do something just as silly.'],
  3: ['Sõida tagurpidi. Tee tiir. Või tuututa lugu.', 'Drive backwards. Spin round. Or honk a tune.'],
  5: ['Muri tunneb nüüd juba iga kuuske.', 'By now Muri knows every spruce by name.'],
};
const LAUGHS = {
  reverse: ['Tagurpidi! Hii-hii! Seda pole keegi enne proovinud!', 'Backwards! Hee-hee! Nobody has tried that before!'],
  tune: ['Hii-hii! Veel! … Ei, aitab. Mine juba.', 'Hee-hee! Again! … No, enough. Off you go.'],
  spin: ['Nüüd on mul endal ka pea ringi!', 'Now I have lost my own way!'],
  dark: ['Tuled kustu? Nii ei leia ma ju sind üles!', 'Lights off? Now I cannot find you!'],
  bored: ['Igav. Sa ei eksi üldse ilusti.', 'Boring. You are no fun to lead astray.'],
};
const FREE = ['Mets lasi lahti. Silt näitab jälle õigesti.', 'The forest has let go, and the sign is right again.'];

export const EKSITAJA_SURPRISES = ['eksitaja'].length;

const [mainRoad] = roads;
const said = ([estonian, english]) => [`Eksitaja: „${estonian}“`, `“${english}”`];

function boardTexture(text, pointsRight) {
  const canvas = signTexture([''], { w: 640, h: 128, background: '#cfc4a8', border: false });
  const ctx = canvas.getContext('2d');
  ctx.globalAlpha = 0.35;
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = i % 2 ? '#8f8163' : '#e6dcc4';
    ctx.fillRect(0, i * 1.45, 640, 0.4 + 1.2 * valueNoise(i * 0.7, 3));
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#231a12';
  ctx.font = '800 66px "Overpass", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const [tip, back] = pointsRight ? [626, 566] : [14, 74];
  ctx.fillText(text, pointsRight ? 300 : 340, 70, 470);
  ctx.beginPath();
  ctx.moveTo(tip, 64);
  ctx.lineTo(back, 28);
  ctx.lineTo(back, 100);
  ctx.fill();
  return canvas;
}

class Guidepost {
  constructor(scene) {
    const wood = villageMaterial({ vertexColors: true, roughness: 0.92 }, { wrap: 0.15 });
    this.root = new THREE.Group();
    this.root.add(new Figure()
      .add(new THREE.CylinderGeometry(0.062, 0.075, 2.7, 12), (p) => WOOD.map((c) => c * (0.7 + 0.6 * valueNoise(p.x * 40 + 9, p.y * 5 + 9))), new THREE.Matrix4().setPosition(0, 1.05, 0))
      .add(new THREE.SphereGeometry(0.105, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), [0.62, 0.66, 0.73], new THREE.Matrix4().makeScale(1, 0.9, 1).setPosition(0, 2.39, 0)).build(wood));
    this.arms = [2.10, 1.74].map((height, i) => {
      const faces = [!i, Boolean(i)].map((pointsRight) => ({ pointsRight, material: makeSignMaterial(boardTexture('', pointsRight), true) }));
      const [front, back] = faces.map(({ material }) => material);
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.30, 0.036), [front, front, front, front, front, back]);
      board.position.x = i ? -0.80 : 0.80;
      const pivot = new THREE.Group();
      pivot.position.y = height;
      pivot.add(board);
      this.root.add(pivot);
      return { pivot, faces, turn: 0, wanted: 0 };
    });
    this.root.visible = false;
    scene.add(this.root);
  }

  write(lines) {
    this.arms.forEach((arm, i) => {
      for (const { material, pointsRight } of arm.faces) {
        material.map.image = boardTexture(lines[i], pointsRight);
        material.map.needsUpdate = true;
      }
    });
  }

  swing(turns) {
    this.arms.forEach((arm, i) => { arm.wanted = turns[i]; });
  }

  update(dt) {
    for (const arm of this.arms) {
      arm.turn = damp(arm.turn, arm.wanted, 2.6, dt);
      arm.pivot.rotation.set(0, arm.turn, 0.03 * Math.sin(arm.turn * 5));
    }
  }
}

// A spirit of Estonian forests who leads people round in circles, until they do something it does not expect.
export class Eksitaja {
  constructor(scene, { physics, game, sound, surprises, passenger, puffs, sparks, tracks, chase, stories, post }) {
    Object.assign(this, { car: physics, game, sound, surprises, passenger, puffs, sparks, tracks, chase, stories });
    this.sign = new Guidepost(scene);
    this.signBody = { x: 0, z: 0, r: 0.12, kind: 'post' };
    this.wisp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), new THREE.MeshBasicMaterial({ color: WISP_COLOR.clone().multiplyScalar(9) }));
    this.wisp.layers.set(1);
    this.glow = { position: new THREE.Vector3(0, -99, 0), color: new THREE.Color(0, 0, 0) };
    post.lamps.push(this.glow);
    scene.add(this.wisp);
    this.clock = 0;
    this.reset();
  }

  reset() {
    this.hasMet = false;
    this.haze = 0;
    this.release();
  }

  save() {
    return { hasMet: this.hasMet };
  }

  restore({ hasMet }) {
    this.hasMet = hasMet;
  }

  release() {
    this.stretch = null;
    this.gust = null;
    this.game.misdirection = null;
    this.farewell = null;
    this.sign.root.visible = false;
    this.wisp.visible = false;
    this.glow.color.setScalar(0);
    this.car.grid.remove(this.signBody);
  }

  get spectacle() {
    if (!this.wisp.visible) return [];
    const { x, z } = this.wisp.position;
    return [{ x, z, distance: Math.hypot(x - this.car.x, z - this.car.z), seen: true, isHushed: true }];
  }

  update(dt, headlights) {
    this.clock += dt;
    this.blow(dt);
    const hit = nearestRoad(this.car.x, this.car.z);
    if (!this.stretch) {
      this.lookForTraveller(hit);
      return;
    }
    this.sign.update(dt);
    this.turnSign();
    this.flitAbout(dt);
    if (this.farewell) {
      this.sayFarewell();
      return;
    }
    this.leaveOldTracks();
    this.watchForNonsense(dt, headlights);
    if (hit.road === mainRoad) this.keepInside(hit);
  }

  lookForTraveller(hit) {
    const { game, car } = this;
    const isTime = !this.hasMet && game.state === 'driving' && game.delivered.size >= STARTS_AFTER && car.speed > 4;
    if (!isTime || hit.road !== mainRoad || hit.distance > mainRoad.halfWidth || this.stories.moose.isHere || this.stories.shopVan.isHere) return;
    const stretch = LONELY.find(([from, to]) => hit.index > from + 6 && hit.index < to - 6);
    if (!stretch) return;
    const isForward = Math.sin(car.yaw) * hit.tx + Math.cos(car.yaw) * hit.tz > 0;
    const left = isForward ? stretch[1] - hit.index : hit.index - stretch[0];
    if (left > 40) this.enchant(stretch, isForward);
  }

  enchant(stretch, isForward) {
    this.hasMet = true;
    this.stretch = stretch;
    this.laps = 0;
    this.direction = isForward ? 1 : -1;
    this.path = [];
    this.oldTracks = [];
    this.backwards = 0;
    this.spun = 0;
    this.dark = 0;
    this.honks = [];
    this.placeSign();
    this.showLap();
    this.sound.whisper(0.2);
    this.wisp.visible = true;
    this.wisp.position.set(this.car.x, this.car.y + 5, this.car.z);
  }

  placeSign() {
    const [from, to] = this.stretch;
    const index = Math.round(this.direction > 0 ? from + (to - from) * SIGN_AT : to - (to - from) * SIGN_AT);
    const { x, z } = mainRoad.samples[index];
    const next = mainRoad.samples[index + this.direction];
    const length = Math.hypot(next.x - x, next.z - z);
    const tx = (next.x - x) / length;
    const tz = (next.z - z) / length;
    const aside = mainRoad.halfWidth + 1.5;
    const at = { x: x - tz * aside, z: z + tx * aside };
    this.sign.root.position.set(at.x, groundHeight(at.x, at.z), at.z);
    this.sign.root.rotation.y = Math.atan2(-tx, -tz);
    this.sign.root.visible = true;
    Object.assign(this.signBody, at);
    this.car.grid.remove(this.signBody);
    this.car.grid.add(this.signBody);
  }

  showLap() {
    const lap = Math.min(this.laps, BOARDS.length - 1);
    this.sign.write(BOARDS[lap]);
    this.sign.swing([0, 0]);
    this.hasTurned = false;
    this.game.misdirection = { info: HUD[lap], turn: 0 };
  }

  // The boards swap directions just as you are reading them.
  turnSign() {
    const { position } = this.sign.root;
    const near = Math.hypot(position.x - this.car.x, position.z - this.car.z) < SIGN_NOTICES;
    if (near && !this.hasTurned && !this.farewell) {
      this.hasTurned = true;
      this.sign.swing(this.laps % 2 ? [Math.PI * 0.86, -Math.PI * 1.1] : [-Math.PI * 1.05, Math.PI * 0.9]);
      this.sound.creak(0.1);
    }
    if (this.game.misdirection) this.game.misdirection.turn = Math.sin(this.clock * 0.7) * (1.2 + this.laps) + this.clock * (this.laps > 1 ? 1.4 : 0);
  }

  keepInside(hit) {
    if (this.gust) return;
    const [from, to] = this.stretch;
    const isLeaving = (hit.index > to - EDGE && hit.index < to + 40) || (hit.index < from + EDGE && hit.index > from - 40);
    if (!isLeaving) return;
    this.gust = { isLeavingForward: hit.index > to - EDGE };
    this.sound.whoosh();
    this.sound.whisper(0.3);
  }

  blow(dt) {
    const isRising = Boolean(this.gust);
    this.haze = damp(this.haze, isRising ? WHITE_OUT * 1.15 : 0, isRising ? GUST.rise : GUST.fall, dt);
    if (!isRising && this.haze < 0.0004) this.haze = 0;
    shared.uHaze.value = this.haze;
    if (!isRising) return;
    const { x, y, z, vx, vz } = this.car;
    for (let i = 0; i < 2; i++) this.puffs.emit({ x: x + (Math.random() - 0.5) * 9, y: y + Math.random() * 2.6, z: z + (Math.random() - 0.5) * 9 }, { x: vx * 0.6 + (Math.random() - 0.5) * 7, y: Math.random() * 1.5, z: vz * 0.6 + (Math.random() - 0.5) * 7 }, { size: 0.6, growth: 2.6, life: 0.8, alpha: 0.22, gravity: 0.5 });
    if (this.haze > WHITE_OUT) this.turnBack();
  }

  turnBack() {
    const { car } = this;
    const [from, to] = this.stretch;
    const hit = nearestRoad(car.x, car.z, ['main']);
    const aside = clamp((car.x - hit.x) * -hit.tz + (car.z - hit.z) * hit.tx, -2.6, 2.6);
    const angle = wrapAngle(car.yaw - Math.atan2(hit.tx, hit.tz));
    const index = this.gust.isLeavingForward ? from + EDGE + 2 : to - EDGE - 2;
    const there = mainRoad.samples[index];
    const next = mainRoad.samples[index + 1];
    const length = Math.hypot(next.x - there.x, next.z - there.z);
    const tx = (next.x - there.x) / length;
    const tz = (next.z - there.z) / length;
    const before = { yaw: car.yaw, y: car.y };
    car.moveTo(there.x - tz * aside, there.z + tx * aside, Math.atan2(tx, tz) + angle);
    this.chase.follow(car.yaw - before.yaw, car.y - before.y);
    this.gust = null;
    this.oldTracks.push(...this.path);
    this.path = [];
    this.laps++;
    this.showLap();
    if (this.laps >= GIVES_UP_AFTER) this.letGo('bored');
    else if (LAPS[this.laps]) this.speakAt = { at: this.clock + 1.3, lines: LAPS[this.laps] };
  }

  // The marks of the last lap lie ahead, as they would if the road really were a ring.
  leaveOldTracks() {
    const { car, path } = this;
    const last = path.at(-1);
    if (!last || Math.hypot(last.x - car.x, last.z - car.z) > TRACK_STEP) path.push({ x: car.x, z: car.z, yaw: car.yaw });
    const isAhead = ({ x, z }) => {
      const dx = x - car.x;
      const dz = z - car.z;
      return Math.hypot(dx, dz) < 27 && dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw) > 2;
    };
    let stamped = 0;
    while (this.oldTracks.length && stamped < 8 && isAhead(this.oldTracks[0])) {
      const { x, z, yaw } = this.oldTracks.shift();
      TRACK_SLOTS.forEach((slot, i) => {
        const side = (i ? 1 : -1) * TRACK_GAUGE;
        this.tracks.stampWheel(slot, x + Math.cos(yaw) * side, z - Math.sin(yaw) * side, 0.17, 0.75);
      });
      stamped++;
    }
    if (this.oldTracks.length && Math.hypot(this.oldTracks[0].x - car.x, this.oldTracks[0].z - car.z) < 6) this.oldTracks.shift();
    if (this.speakAt && this.clock > this.speakAt.at && !this.game.isTalking) {
      this.game.say(...this.speakAt.lines, 6);
      this.speakAt = null;
    }
  }

  watchForNonsense(dt, headlights) {
    if (!this.laps) return;
    const { car } = this;
    this.backwards = car.speed < -0.6 ? this.backwards - car.speed * dt : Math.max(0, this.backwards - dt);
    this.spun = damp(this.spun + car.yawRate * dt, 0, SPIN_FORGOTTEN_PER_SECOND, dt);
    this.dark = headlights || Math.abs(car.speed) < 2 ? 0 : this.dark + dt;
    if (this.backwards > REVERSING_IS_SILLY_AFTER) this.letGo('reverse');
    else if (Math.abs(this.spun) > SPIN_IS_SILLY) this.letGo('spin');
    else if (this.dark > DARK_IS_SILLY_AFTER) this.letGo('dark');
  }

  hearHorn() {
    if (!this.stretch || this.farewell) return false;
    this.honks = [...this.honks, this.clock].filter((at) => this.clock - at < TUNE.within);
    if (this.laps && this.honks.length >= TUNE.honks) this.letGo('tune');
    else this.sound.horn({ delay: 0.5, strength: 0.5, far: true });
    return true;
  }

  letGo(reason) {
    if (this.farewell) return;
    this.gust = null;
    this.speakAt = null;
    this.farewell = { at: this.clock, step: 0 };
    this.game.misdirection = null;
    this.surprises.found.add('eksitaja');
    this.sound.giggle();
    this.sound.giggle(1.1);
    this.game.say(...said(LAUGHS[reason]), 5);
    this.passenger.perform('perk');
    this.sign.write(RIGHT_WAY);
    this.sign.swing([this.direction > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, 0.2]);
  }

  sayFarewell() {
    const age = this.clock - this.farewell.at;
    if (age > 5.2 && this.farewell.step === 0 && !this.game.isTalking) {
      this.farewell.step = 1;
      this.game.say(...FREE, 4.5);
    }
    const { position } = this.sign.root;
    const isFar = Math.hypot(position.x - this.car.x, position.z - this.car.z) > 75;
    if (age > 8 && (isFar || age > 60)) this.release();
  }

  flitAbout(dt) {
    const { car, wisp, glow } = this;
    const t = this.clock;
    const leaving = this.farewell ? this.clock - this.farewell.at : 0;
    const side = Math.sin(t * 0.33) > 0 ? 1 : -1;
    const ahead = 11 + 4 * Math.sin(t * 0.7);
    const aside = side * (7.5 + 2 * Math.sin(t * 1.1));
    const goal = new THREE.Vector3(car.x + Math.sin(car.yaw) * ahead + Math.cos(car.yaw) * aside, 0, car.z + Math.cos(car.yaw) * ahead - Math.sin(car.yaw) * aside);
    goal.y = groundHeight(goal.x, goal.z) + 1.7 + 0.6 * Math.sin(t * 2.3) + leaving ** 2 * 1.2;
    wisp.position.lerp(goal, 1 - Math.exp(-1.9 * dt));
    const flicker = 0.75 + 0.25 * Math.sin(t * 13) * Math.sin(t * 7.1);
    const level = flicker * clamp(1 - (leaving - 3) / 2, 0, 1);
    wisp.scale.setScalar(0.6 + 0.5 * level);
    wisp.visible = level > 0.02;
    glow.position.copy(wisp.position);
    glow.color.copy(WISP_COLOR).multiplyScalar(5 * level);
    if (this.farewell && leaving < 3.5) this.sparks.emit(wisp.position, { x: (Math.random() - 0.5) * 2, y: Math.random(), z: (Math.random() - 0.5) * 2 }, { size: 0.03 + Math.random() * 0.03, life: 0.7 });
  }
}
