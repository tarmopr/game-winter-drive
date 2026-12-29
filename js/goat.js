import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { Villager, AT_EASE } from './villager.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend } from './sculpt.js';
import { damp, valueNoise } from './util.js';
import { RoadsideScene } from './roadsides.js';

const FLEECE = [0.42, 0.38, 0.31];
const WOOD = [0.30, 0.185, 0.095];
const HORN = [0.075, 0.055, 0.040];
const RUNS = 5.2;
const REACH = 1.75;
const CHARGE_AFTER = 1.0;
const HELLO = ['Mää-hää! Näärisokk! Ilma puksimata uut aastat ei saa!', "Baa! The New Year's goat! No butting, no new year!"];
const ANSWERS = [
  { reply: ['Anna tulla!', 'Go on, then!'], push: 3.6, verdict: ['Hoogne aasta tuleb!', 'A lively year ahead!'] },
  { reply: ['Ainult õrnalt, palun.', 'Only gently, please.'], push: 1.3, verdict: ['Nii. Tuleb pehme aasta.', 'There. A soft year for you.'] },
  { reply: ['Autot ka?', 'The car as well?'], push: 2.3, verdict: ['Autole aasta garantiid. Mää!', "One year's warranty for the car. Baa!"] },
];

const goatSays = ([estonian, english]) => [`Näärisokk: „${estonian}“`, `“${english}”`];

function carvedHead(material) {
  const grain = (p) => WOOD.map((c) => c * (0.82 + 0.34 * valueNoise(p.x * 30 + 9, p.y * 90 + p.z * 12 + 9)));
  const skull = blend(0.06, ellipsoid(0, 0, 0, 0.088, 0.098, 0.115), taperedCapsule(v3(0, -0.005, 0.06), v3(0, -0.055, 0.27), 0.076, 0.050));
  const figure = new Figure().sculpt(v3(0, 0, 0.04), (p) => Math.max(skull(p), -(p.y + 0.062 + (p.z > 0.09 ? 0 : 0.06))), grain, { across: 48, down: 40, reach: 0.5 });
  for (const s of [1, -1]) {
    const points = [v3(s * 0.045, 0.075, -0.02), v3(s * 0.075, 0.21, -0.07), v3(s * 0.13, 0.29, -0.18), v3(s * 0.20, 0.28, -0.29)];
    const curve = blend(0.02, ...points.slice(1).map((to, i) => taperedCapsule(points[i], to, 0.034 - i * 0.008, 0.026 - i * 0.008)));
    for (let i = 1; i < points.length; i++) figure.sculpt(points[i - 1].clone().lerp(points[i], 0.5), curve, HORN, { across: 14, down: 22, reach: 0.16 });
    const ear = ellipsoid(s * 0.135, 0.015, -0.03, 0.070, 0.020, 0.034);
    figure.sculpt(v3(s * 0.135, 0.015, -0.03), ear, FLEECE, { across: 18, down: 12 });
    figure.sculpt(v3(s * 0.066, 0.030, 0.075), ellipsoid(s * 0.066, 0.030, 0.075, 0.024, 0.024, 0.020), [0.72, 0.68, 0.55], { across: 16, down: 12 });
    figure.sculpt(v3(s * 0.082, 0.030, 0.088), ellipsoid(s * 0.082, 0.030, 0.088, 0.010, 0.016, 0.010), [0.01, 0.01, 0.01], { across: 10, down: 8 });
  }
  return figure.build(material);
}

function jawFigure(material) {
  const strands = (p) => valueNoise(p.x * 90 + 9, p.z * 90 + 9) * 0.012;
  const beard = blend(0.03, ellipsoid(0, -0.05, 0.15, 0.030, 0.045, 0.036), taperedCapsule(v3(0, -0.06, 0.15), v3(0, -0.24, 0.12), 0.034, 0.008));
  return new Figure()
    .sculpt(v3(0, -0.012, 0.09), taperedCapsule(v3(0, -0.012, 0.0), v3(0, -0.012, 0.19), 0.044, 0.034), WOOD.map((c) => c * 0.8), { across: 20, down: 16 })
    .sculpt(v3(0, 0.022, 0.10), ellipsoid(0, 0.022, 0.10, 0.024, 0.008, 0.075), [0.42, 0.05, 0.05], { across: 16, down: 10 })
    .sculpt(v3(0, -0.10, 0.14), (p) => beard(p) - strands(p), [0.55, 0.51, 0.44], { across: 26, down: 30 })
    .build(material);
}

function neckFigure(material) {
  const drape = blend(0.08, taperedCapsule(v3(0, 1.18, 0.12), v3(0, 1.60, 0.68), 0.215, 0.110), taperedCapsule(v3(0, 1.05, 0.30), v3(0, 1.42, 0.56), 0.10, 0.09));
  const shag = (p) => valueNoise(p.x * 48 + 40, p.y * 30 + p.z * 48 + 40) * 0.030;
  return new Figure()
    .sculpt(v3(0, 1.36, 0.38), (p) => drape(p) - shag(p), FLEECE, { across: 90, down: 80, reach: 0.8 })
    .add(new THREE.TorusGeometry(0.128, 0.013, 8, 28).rotateX(0.75).translate(0, 1.535, 0.60), [0.42, 0.04, 0.035])
    .sculpt(v3(0, 1.38, 0.70), ellipsoid(0, 1.38, 0.70, 0.042, 0.048, 0.042), [0.70, 0.48, 0.13], { across: 20, down: 14 })
    .build(material);
}

// The näärisokk: a neighbour under a fleece with a wooden goat's head on a stick. Its butting brings luck.
export class NewYearGoat extends RoadsideScene {
  constructor(scene, application) {
    super(application, { radius: 0.55, eyeHeight: 1.25 });
    const wool = villageMaterial({ vertexColors: true, roughness: 0.95 }, { wrap: 0.3, ambient: 1.2 });
    this.person = new Villager(wool, { cloth: FLEECE, trim: FLEECE, isShaggy: true, hat: 'none', mitten: WOOD, length: 0.40, belly: 0.05 });
    this.person.head.visible = false;
    this.head = new THREE.Group();
    this.head.position.set(0, 1.63, 0.74);
    this.jaw = new THREE.Group();
    this.jaw.position.set(0, -0.082, 0.055);
    this.jaw.add(jawFigure(wool));
    this.head.add(carvedHead(wool), this.jaw);
    this.head.scale.setScalar(1.35);
    this.bodyParts = new THREE.Group();
    this.bodyParts.add(this.person.root, neckFigure(wool), this.head);
    this.root.add(this.bodyParts);
    scene.add(this.root);
    this.snap = 0;
    this.nod = 0;
  }

  say(lines, seconds) {
    this.sound.bleat();
    this.game.say(...goatSays(lines), seconds);
  }

  greet() {
    this.state = 'asking';
    this.surprises.found.add('näärisokk');
    this.passenger.perform('startle');
    this.asksAt = this.clock + 3.8;
    this.say(HELLO, 3.8);
  }

  asking(dt) {
    this.perform(dt);
    if (this.isLeftBehind) {
      this.choice.close();
      this.state = 'content';
      return;
    }
    if (this.clock < this.asksAt || this.choice.isOpen) return;
    this.choice.ask(ANSWERS.map(({ reply }) => reply), (index) => {
      this.chosen = ANSWERS[index];
      this.state = 'charging';
      this.startsAt = this.clock + CHARGE_AFTER;
      this.sound.bleat();
    });
  }

  charging(dt) {
    const isScraping = this.clock < this.startsAt;
    this.perform(dt, isScraping ? 0 : RUNS);
    if (isScraping) return;
    const { x, z } = this.root.position;
    const dx = this.car.x - x;
    const dz = this.car.z - z;
    const left = Math.hypot(dx, dz);
    if (left < REACH) {
      this.butt(dx / left, dz / left);
      return;
    }
    if (left > 30) {
      this.state = 'content';
      return;
    }
    this.moveTo(x + (dx / left) * RUNS * dt, z + (dz / left) * RUNS * dt, Math.atan2(dx, dz));
  }

  butt(dx, dz) {
    const { car } = this;
    const { push, verdict } = this.chosen;
    car.vx += dx * push;
    car.vz += dz * push;
    car.rollRate += push * 0.55 * Math.sign(dx * Math.cos(car.yaw) - dz * Math.sin(car.yaw));
    this.chase.shake = 0.25 * push;
    this.sound.thump(push);
    this.passenger.perform('startle');
    for (let i = 0; i < 14; i++) this.puffs.emit({ x: car.x - dx * 0.8, y: car.y + 0.5 + Math.random(), z: car.z - dz * 0.8 }, { x: (Math.random() - 0.5) * 2, y: Math.random() * 1.4, z: (Math.random() - 0.5) * 2 }, { size: 0.22, growth: 1.1, life: 0.9, alpha: 0.25, gravity: 2 });
    this.recoil = 1;
    this.state = 'proud';
    this.speaksAt = this.clock + 1.1;
  }

  proud(dt) {
    this.recoil = Math.max(0, this.recoil - dt * 2.2);
    this.perform(dt, -1.4 * this.recoil);
    const { x, z } = this.root.position;
    const heading = this.root.rotation.y;
    this.moveTo(x - Math.sin(heading) * 1.4 * this.recoil * dt, z - Math.cos(heading) * 1.4 * this.recoil * dt, heading);
    if (this.clock < this.speaksAt) return;
    this.say(this.chosen.verdict, 4.6);
    this.state = 'content';
  }

  perform(dt, speed = 0) {
    const isScraping = this.state === 'charging' && !speed;
    const chatters = Math.sin(this.clock * 1.3) > 0.35 || this.state === 'asking';
    this.snap = damp(this.snap, chatters ? Math.max(0, Math.sin(this.clock * 15)) : 0.05, 22, dt);
    const isClosing = this.jaw.rotation.x > 0.22 && this.snap < 0.35;
    if (isClosing && this.distance < 30) this.sound.clack();
    this.jaw.rotation.x = this.snap * 0.55;
    this.nod = damp(this.nod, isScraping || speed > 1 ? 0.85 : 0.14 * Math.sin(this.clock * 2.1), 8, dt);
    this.head.rotation.set(this.nod, 0.35 * Math.sin(this.clock * 0.9) * (speed || isScraping ? 0 : 1), 0.12 * Math.sin(this.clock * 1.7));
    this.bodyParts.position.y = speed > 1 ? 0.07 * Math.abs(Math.sin(this.clock * 13)) : isScraping ? 0.03 * Math.abs(Math.sin(this.clock * 16)) : 0.025 * Math.abs(Math.sin(this.clock * 3));
    this.person.wanted = { ...AT_EASE, lean: 0.62, arms: [{ forward: 1.55, out: 0.05, bend: 0.5 }, { forward: 1.55, out: 0.05, bend: 0.5 }] };
    this.person.update(dt, speed || (isScraping ? 1.2 : 0));
    this.root.position.y = groundHeight(this.root.position.x, this.root.position.z);
  }
}
