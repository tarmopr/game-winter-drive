import * as THREE from 'three';
import { Interior } from './interior.js';
import { Kit } from './kit.js';
import { Villager, AT_EASE } from './villager.js';
import { SAUNA_PEOPLE } from './saunaPeople.js';
import { SaunaCompany } from './saunaCompany.js';
import { Steam } from './steam.js';
import { bindWhisk } from './whisk.js';
import { damp, makeRandom } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const color = (hex) => new THREE.Color(hex);
const lit = (r, g, b) => new THREE.Color().setRGB(r, g, b);

const LEFT = -1.75;
const RIGHT = 1.70;
const BACK = -1.55;
const FRONT = 1.70;
const CEILING = 2.28;
const UPPER = { top: 0.98, depth: 0.62 };
const LOWER = { top: 0.54, depth: 0.46 };
const STOVE = { x: 1.29, z: -0.12, radius: 0.27, top: 0.80 };
const HIP_ABOVE_SEAT = 0.90 - 0.09;
const DOOR = { x: 0.62, width: 0.72, height: 1.72, opensBy: 1.35 };
const DIAL = { x: 1.36, y: 1.66, radius: 0.135, coldest: 40, hottest: 140, sweep: 2.35 };

const WINDOW = { y: 1.22, z: -0.86, width: 0.46, height: 0.38 };

const LOGS = color(0xa9774a);
const ALDER = color(0xc79a68);
const DARK_WOOD = color(0x5e3a20);
const IRON = color(0x1d1c1c);
const COPPER = color(0xb5653a);

const FROM_BENCH = [-1.24, 1.66, 0.98];
export const SAUNA_VIEWS = {
  door: { eye: [-0.35, 1.62, 1.55], aim: [0.15, 1.18, -1.0], fov: 62 },
  bench: { eye: FROM_BENCH, aim: [0.42, 1.13, -0.70], fov: 58, upright: { eye: FROM_BENCH, aim: [0.10, 1.22, -0.95], fov: 50 } },
  stove: { eye: FROM_BENCH, aim: [1.02, 0.98, -0.25], fov: 46 },
  company: { eye: FROM_BENCH, aim: [0.12, 1.60, -1.05], fov: 48, upright: { eye: FROM_BENCH, aim: [0.18, 1.84, -1.05], fov: 48 }, wide: { eye: FROM_BENCH, aim: [0.12, 1.72, -1.05], fov: 52 } },
  near: { eye: FROM_BENCH, aim: [-0.28, 1.60, -1.10], fov: 46, upright: { eye: FROM_BENCH, aim: [-0.40, 1.84, -1.10], fov: 46 }, wide: { eye: FROM_BENCH, aim: [-0.28, 1.74, -1.10], fov: 52 } },
  hens: { eye: FROM_BENCH, aim: [0.06, 1.34, -1.10], fov: 46, upright: { eye: FROM_BENCH, aim: [0.10, 1.50, -1.10], fov: 42 } },
  window: { eye: FROM_BENCH, aim: [RIGHT, 1.27, WINDOW.z], fov: 17 },
  exit: { eye: FROM_BENCH, aim: [0.62, 1.12, 1.62], fov: 58 },
};

function painted(width, height, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  draw(canvas.getContext('2d'), width, height);
  return canvas;
}

const FONT = '"Overpass", Arial, sans-serif';

function dialFace(c, w) {
  c.fillStyle = '#efe4c8';
  c.fillRect(0, 0, w, w);
  c.translate(w / 2, w / 2);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (let degrees = DIAL.coldest; degrees <= DIAL.hottest; degrees += 5) {
    const turn = turnFor(degrees);
    const isMarked = degrees % 20 === 0;
    c.save();
    c.rotate(-turn);
    c.fillStyle = degrees >= 100 ? '#a62a1c' : '#2f241a';
    c.fillRect(-2, -w * 0.44, 4, isMarked ? w * 0.07 : w * 0.035);
    c.restore();
    if (!isMarked) continue;
    c.font = `800 ${w * 0.095}px ${FONT}`;
    c.fillText(degrees, Math.sin(-turn) * w * 0.30, -Math.cos(turn) * w * 0.30);
  }
  c.fillStyle = '#6b5638';
  c.font = `700 ${w * 0.075}px ${FONT}`;
  c.fillText('LEIL', 0, w * 0.20);
}

const turnFor = (degrees) => DIAL.sweep * (1 - (2 * (degrees - DIAL.coldest)) / (DIAL.hottest - DIAL.coldest));

function burntSaying(c, w, h) {
  c.fillStyle = '#a9784a';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) {
    c.fillStyle = `rgb(80 44 20 / ${0.05 + (i % 5) * 0.02})`;
    c.fillRect(0, (i * 37) % h, w, 1 + (i % 3));
  }
  c.fillStyle = '#3b1f0e';
  c.textAlign = 'center';
  c.font = `800 60px ${FONT}`;
  c.fillText('Saunas nagu kirikus', w / 2, h * 0.50);
  c.font = `600 34px ${FONT}`;
  c.fillText('tasa, tänulikult ja mütsiga', w / 2, h * 0.80);
}

function lakeByNight(c, w, h) {
  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0a1a33');
  sky.addColorStop(0.55, '#24456b');
  sky.addColorStop(0.56, '#5f7f9f');
  sky.addColorStop(1, '#8fabc4');
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#0c1c2e';
  const random = makeRandom(5);
  for (let x = 0; x < w; x += 9) c.fillRect(x, h * 0.56 - random.range(8, 34), 10, 40);
  c.fillStyle = '#5f7f9f';
  c.fillRect(0, h * 0.56, w, h * 0.06);
  c.fillStyle = '#f3efd9';
  c.beginPath();
  c.arc(w * 0.68, h * 0.22, 17, 0, 7);
  c.fill();
  c.fillStyle = '#ffd27c';
  for (const x of [0.16, 0.22, 0.47]) c.fillRect(w * x, h * 0.525, 5, 5);
}

// Horns, a farmer's shoulders and two embers for eyes.
function somebodyOutside(c, w, h) {
  const middle = w * 0.5;
  c.fillStyle = c.strokeStyle = '#05070c';
  c.beginPath();
  c.ellipse(middle, h * 1.12, w * 0.46, h * 0.36, 0, 0, 7);
  c.ellipse(middle, h * 0.60, w * 0.21, h * 0.33, 0, 0, 7);
  c.fill();
  c.lineCap = 'round';
  for (const s of [-1, 1]) {
    c.strokeStyle = '#05070c';
    c.lineWidth = 17;
    c.beginPath();
    c.moveTo(middle + s * 34, h * 0.38);
    c.quadraticCurveTo(middle + s * 72, h * 0.32, middle + s * 62, h * 0.10);
    c.stroke();
    const [x, y] = [middle + s * 25, h * 0.52];
    const eye = c.createRadialGradient(x, y, 1, x, y, 21);
    eye.addColorStop(0, '#fff0b0');
    eye.addColorStop(0.35, '#ff7a1c');
    eye.addColorStop(1, 'rgb(255 60 0 / 0)');
    c.fillStyle = eye;
    c.fillRect(x - 22, y - 22, 44, 44);
  }
  c.strokeStyle = '#ff9a40';
  c.lineWidth = 6;
  c.beginPath();
  c.arc(middle, h * 0.60, 34, 0.35, Math.PI - 0.35);
  c.stroke();
}

function snowOutside(c, w, h) {
  const air = c.createLinearGradient(0, 0, 0, h);
  air.addColorStop(0, '#0d1f3c');
  air.addColorStop(0.62, '#2d5078');
  air.addColorStop(0.64, '#86a4c2');
  air.addColorStop(1, '#a9c0d6');
  c.fillStyle = air;
  c.fillRect(0, 0, w, h);
  const random = makeRandom(9);
  c.fillStyle = 'rgb(235 243 252 / 0.8)';
  for (let i = 0; i < 90; i++) {
    c.beginPath();
    c.arc(random() * w, random() * h, 0.8 + random() * 2.2, 0, 7);
    c.fill();
  }
}

// A small log sauna by the lake: benches on two sides, the stove in the corner by the door.
export class SaunaRoom extends Interior {
  static async build(village, pause) {
    const room = new SaunaRoom(village);
    room.buildShell();
    room.buildBenches();
    room.buildStove();
    room.buildThings();
    room.buildDoor();
    room.light();
    await pause();
    for (const id of Object.keys(SAUNA_PEOPLE)) {
      room.invite(id);
      await pause();
    }
    room.settle([0.1, 1.5, 0.2]);
    room.steam = new Steam(room, { x: STOVE.x, y: STOVE.top + 0.22, z: STOVE.z }, CEILING);
    room.company = new SaunaCompany(room, { stones: v3(STOVE.x, STOVE.top + 0.20, STOVE.z), bucket: room.bucketAt });
    return room;
  }

  constructor(village) {
    super(village);
    this.views = SAUNA_VIEWS;
    this.people = {};
    this.clock = 0;
    this.cracklesAt = 0;
    this.random = makeRandom(17);
  }

  buildShell() {
    const { kit } = this;
    this.floorAndCeiling('boardH', [LEFT, BACK], [RIGHT, FRONT], 0, color(0x7b5a3c));
    this.floorAndCeiling('boardH', [LEFT, BACK], [RIGHT, FRONT], CEILING, color(0xa67c50), true);
    this.wall('log', [LEFT, BACK], [RIGHT, BACK], 0, CEILING, LOGS);
    this.wall('log', [RIGHT, BACK], [RIGHT, FRONT], 0, CEILING, LOGS);
    this.wall('log', [LEFT, FRONT], [LEFT, BACK], 0, CEILING, LOGS);
    this.wall('log', [RIGHT, FRONT], [LEFT, FRONT], 0, CEILING, LOGS);
    for (const x of [-0.95, 0.35]) kit.box('log', x, CEILING - 0.06, (BACK + FRONT) / 2, 0.14, 0.12, FRONT - BACK, color(0x6e4a2c), { skipBottom: false });
    this.buildWindow();
  }

  // Low and small, so that the warmth stays in.
  buildWindow() {
    const { kit } = this;
    const { y, z, width: w, height: h } = WINDOW;
    const x = RIGHT - 0.012;
    this.picture(painted(256, 212, lakeByNight), x, y, z, w, h, -Math.PI / 2, { isLit: true, brightness: 0.5 });
    for (const s of [-1, 1]) {
      kit.box('varnish', x - 0.02, y, z + (s * w) / 2, 0.05, h + 0.10, 0.05, ALDER, { skipBottom: false });
      kit.box('varnish', x - 0.02, y + (s * h) / 2, z, 0.05, 0.05, w + 0.10, ALDER, { skipBottom: false });
    }
    kit.box('varnish', x - 0.015, y, z, 0.03, h, 0.025, ALDER);
    this.peeper = this.picture(painted(256, 212, somebodyOutside), x - 0.004, y, z, w, h, -Math.PI / 2, { isLit: true });
    this.peeper.material.transparent = true;
    this.peeper.visible = false;
  }

  buildBenches() {
    const planks = (x0, x1, z0, z1, top, isAlongX) => {
      const across = isAlongX ? z1 - z0 : x1 - x0;
      const count = Math.round(across / 0.115);
      const width = across / count;
      for (let i = 0; i < count; i++) {
        const at = (i + 0.5) * width;
        const tint = ALDER.clone().multiplyScalar(0.86 + 0.2 * this.random());
        if (isAlongX) this.kit.box('boardH', (x0 + x1) / 2, top - 0.0175, z0 + at, x1 - x0, 0.035, width - 0.012, tint, { skipBottom: false });
        else this.kit.box('boardH', x0 + at, top - 0.0175, (z0 + z1) / 2, width - 0.012, 0.035, z1 - z0, tint, { skipBottom: false });
      }
    };
    const { kit } = this;
    const [upperFront, lowerFront] = [BACK + UPPER.depth, BACK + UPPER.depth + LOWER.depth];
    const [upperSide, lowerSide] = [LEFT + UPPER.depth, LEFT + UPPER.depth + LOWER.depth];
    planks(LEFT, 1.18, BACK, upperFront, UPPER.top, true);
    planks(upperSide, 1.18, upperFront, lowerFront, LOWER.top, true);
    planks(LEFT, upperSide, upperFront + 0.01, FRONT, UPPER.top, false);
    planks(upperSide, lowerSide, lowerFront + 0.01, FRONT, LOWER.top, false);
    kit.box('boardH', (upperSide + 1.18) / 2, UPPER.top - 0.09, upperFront - 0.03, 1.18 - upperSide, 0.11, 0.035, DARK_WOOD, { skipBottom: false });
    kit.box('boardH', (lowerSide + 1.18) / 2, LOWER.top - 0.09, lowerFront - 0.03, 1.18 - lowerSide, 0.11, 0.035, DARK_WOOD, { skipBottom: false });
    kit.box('boardH', upperSide - 0.03, UPPER.top - 0.09, (upperFront + FRONT) / 2, 0.035, 0.11, FRONT - upperFront, DARK_WOOD, { skipBottom: false });
    kit.box('boardH', lowerSide - 0.03, LOWER.top - 0.09, (lowerFront + FRONT) / 2, 0.035, 0.11, FRONT - lowerFront, DARK_WOOD, { skipBottom: false });
    for (const [x, z, top] of [[1.14, upperFront - 0.05, UPPER.top], [1.14, lowerFront - 0.05, LOWER.top], [lowerSide - 0.05, lowerFront - 0.05, LOWER.top], [0.1, lowerFront - 0.05, LOWER.top]]) kit.box('boardH', x, top / 2 - 0.03, z, 0.07, top - 0.06, 0.07, DARK_WOOD);
    for (const y of [1.42, 1.56]) kit.box('boardH', (LEFT + 1.18) / 2, y, BACK + 0.035, 1.18 - LEFT, 0.085, 0.03, ALDER, { skipBottom: false });
  }

  buildStove() {
    const { kit, random } = this;
    const { x, z, radius, top } = STOVE;
    kit.box('stone', x, 0.03, z, 0.80, 0.06, 0.78, color(0x4a4643));
    kit.cylinder('paint', v3(x, 0.14, z), v3(x, top, z), radius, radius, 40, IRON);
    for (const y of [0.15, 0.46, top - 0.01]) kit.cylinder('metal', v3(x, y - 0.014, z), v3(x, y + 0.014, z), radius + 0.012, radius + 0.012, 40, color(0x3b3735));
    for (let i = 0; i < 4; i++) {
      const turn = Math.PI / 4 + (i * Math.PI) / 2;
      kit.cylinder('paint', v3(x + Math.cos(turn) * 0.2, 0.05, z + Math.sin(turn) * 0.2), v3(x + Math.cos(turn) * 0.2, 0.16, z + Math.sin(turn) * 0.2), 0.022, 0.022, 8, IRON);
    }
    const mouth = x - radius;
    kit.box('metal', mouth - 0.005, 0.34, z, 0.05, 0.27, 0.32, color(0x2b2827), { skipBottom: false });
    kit.box('glow', mouth - 0.032, 0.34, z, 0.004, 0.19, 0.24, lit(0.55, 0.10, 0.012), { skipBottom: false });
    for (let i = -2; i <= 2; i++) kit.box('paint', mouth - 0.050, 0.34, z + i * 0.05, 0.010, 0.21, 0.014, IRON, { skipBottom: false });
    this.fire(mouth - 0.040, 0.25, z, 0.24, 0.20, -Math.PI / 2, 2);
    this.fireLight = this.pointLight(mouth - 0.30, 0.42, z, 0xff7428, 1.9, 4);

    for (let i = 0; i < 12; i++) {
      const turn = (i / 12) * Math.PI * 2;
      kit.cylinder('paint', v3(x + Math.cos(turn) * (radius + 0.004), top, z + Math.sin(turn) * (radius + 0.004)), v3(x + Math.cos(turn) * (radius + 0.03), top + 0.17, z + Math.sin(turn) * (radius + 0.03)), 0.008, 0.008, 6, IRON);
    }
    kit.cylinder('metal', v3(x, top + 0.165, z), v3(x, top + 0.185, z), radius + 0.034, radius + 0.034, 40, color(0x3b3735), { caps: false });
    for (let i = 0; i < 46; i++) {
      const [turn, layer] = [i * 2.4, Math.floor(i / 16)];
      const out = (radius - 0.035) * Math.sqrt(((i % 16) + 0.4) / 16) * (1 - layer * 0.14);
      const size = random.range(0.048, 0.068);
      kit.blob('stone', x + Math.cos(turn) * out, top + 0.045 + layer * 0.062, z + Math.sin(turn) * out, size * random.range(0.9, 1.25), size * 0.78, size, color(0x6d6863).multiplyScalar(random.range(0.65, 1.15)), 9);
    }
    kit.blob('glow', x, top + 0.02, z, radius * 0.8, 0.03, radius * 0.8, lit(0.9, 0.13, 0.015), 14);
    kit.cylinder('paint', v3(x + 0.13, top + 0.05, z + 0.10), v3(x + 0.13, CEILING, z + 0.10), 0.062, 0.062, 24, color(0x242222));
    kit.box('stone', RIGHT - 0.03, 0.75, z, 0.05, 1.5, 0.84, color(0x6b655f));

    for (const [i, y] of [0.075, 0.165, 0.255].entries()) for (let j = 0; j < 4 - i; j++) kit.cylinder('log', v3(x - 0.18, y, z + 0.66 + j * 0.10 + i * 0.05), v3(x + 0.28, y, z + 0.66 + j * 0.10 + i * 0.05), 0.046, 0.044, 12, color(0xcfc8b8).multiplyScalar(random.range(0.75, 1)));
  }

  buildThings() {
    const { kit } = this;
    this.bucketAt = v3(1.05, LOWER.top, BACK + UPPER.depth + 0.33);
    this.bucket(this.bucketAt);
    kit.box('varnish', RIGHT - 0.02, 1.80, -0.92, 0.03, 0.20, 0.98, DARK_WOOD, { skipBottom: false });
    this.picture(painted(760, 140, burntSaying), RIGHT - 0.037, 1.80, -0.92, 0.94, 0.172, -Math.PI / 2);

    kit.cylinder('metal', v3(DIAL.x, DIAL.y, BACK + 0.01), v3(DIAL.x, DIAL.y, BACK + 0.05), DIAL.radius + 0.012, DIAL.radius + 0.012, 40, COPPER);
    const face = this.picture(painted(256, 256, dialFace), DIAL.x, DIAL.y, BACK + 0.0515, DIAL.radius * 2, DIAL.radius * 2, 0);
    face.geometry = new THREE.CircleGeometry(DIAL.radius, 40);
    this.needle = this.add(new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.115, 0.003).translate(0, 0.043, 0), new THREE.MeshStandardMaterial({ color: 0xa62a1c, roughness: 0.5 })), DIAL.x, DIAL.y, BACK + 0.057);

    for (const z of [-0.66, -0.40]) bindWhisk(kit, this.random, { x: LEFT + 0.10, y: 1.98, z }, 170);
    kit.cylinder('varnish', v3(LEFT, 1.99, -0.75), v3(LEFT + 0.05, 1.99, -0.75), 0.012, 0.012, 8, DARK_WOOD);
    kit.grid('cloth', 8, 12, (u, v) => v3(LEFT + 0.05 + 0.012 * Math.sin(u * 14), 1.98 - v * 0.52, -0.20 + (u - 0.5) * 0.24 * (0.4 + 0.6 * v)), color(0xe7e0cf), { flip: true });
  }

  buildDoor() {
    const { x, width, height } = DOOR;
    this.picture(painted(256, 600, snowOutside), x, height / 2 + 0.06, FRONT - 0.012, width, height, Math.PI, { isLit: true, brightness: 0.55 });
    for (const side of [-1, 1]) this.kit.box('varnish', x + side * (width / 2 + 0.05), height / 2 + 0.06, FRONT - 0.03, 0.10, height + 0.12, 0.07, DARK_WOOD, { skipBottom: false });
    this.kit.box('varnish', x, height + 0.11, FRONT - 0.03, width + 0.20, 0.10, 0.07, DARK_WOOD, { skipBottom: false });
    this.kit.box('boardH', x, 0.03, FRONT - 0.05, width + 0.1, 0.06, 0.12, DARK_WOOD);
    const planks = new Kit().setFrame(0, 0, 0, 0);
    for (let i = 0; i < 5; i++) planks.box('boardV', -(i + 0.5) * (width / 5), height / 2, 0, width / 5 - 0.006, height, 0.035, ALDER.clone().multiplyScalar(0.72 + 0.16 * this.random()), { skipBottom: false });
    for (const y of [0.30, height - 0.30]) planks.box('varnish', -width / 2, y, -0.03, width * 0.9, 0.10, 0.025, DARK_WOOD, { skipBottom: false });
    planks.cylinder('log', v3(-width + 0.10, height * 0.46, -0.055), v3(-width + 0.10, height * 0.60, -0.055), 0.014, 0.014, 8, color(0xcfc0a0));
    this.door = new THREE.Group();
    planks.finish(this.door, this.materials);
    this.castShadowsOf(this.door);
    this.add(this.door, x + width / 2, 0.06, FRONT - 0.045);
    this.doorOpenFor = 0;
    this.coldLight = this.pointLight(x, 1.1, FRONT - 0.35, 0x86b4ff, 0, 3);
  }

  // Somebody looks in from the dark, from 0 for nobody to 1.
  showPeeper(share) {
    this.peeper.visible = share > 0;
    this.peeper.material.opacity = share;
  }

  // Somebody goes out: the door swings into the room, lets the cold in, and slams.
  swingDoor(seconds) {
    this.doorOpenFor = seconds;
    this.village.sound.creak();
  }

  moveDoor(dt) {
    if (this.doorOpenFor <= 0) {
      this.door.rotation.y = damp(this.door.rotation.y, 0, 14, dt);
    } else {
      this.doorOpenFor -= dt;
      this.door.rotation.y = damp(this.door.rotation.y, DOOR.opensBy, 5, dt);
      if (this.doorOpenFor <= 0) this.village.sound.slam();
    }
    this.coldLight.intensity = 1.6 * (this.door.rotation.y / DOOR.opensBy);
  }

  bucket({ x, y, z }) {
    const { kit } = this;
    const staves = 16;
    for (let i = 0; i < staves; i++) {
      const turn = (i / staves) * Math.PI * 2;
      const at = (r, up) => v3(x + Math.cos(turn) * r, y + up, z + Math.sin(turn) * r);
      kit.cylinder('varnish', at(0.095, 0), at(0.112, 0.20), 0.021, 0.024, 6, ALDER.clone().multiplyScalar(0.8 + 0.25 * this.random()));
    }
    for (const up of [0.045, 0.155]) kit.cylinder('metal', v3(x, y + up, z), v3(x, y + up + 0.016, z), 0.122 + up * 0.08, 0.122 + up * 0.08, 36, COPPER, { caps: false });
    kit.cylinder('polish', v3(x, y + 0.12, z), v3(x, y + 0.165, z), 0.098, 0.100, 28, color(0x23323a));
  }

  light() {
    const { kit } = this;
    this.scene.add(new THREE.HemisphereLight(0xffdcb4, 0x6b4124, 0.55));
    const lamp = v3(-1.58, 1.98, BACK + 0.17);
    kit.blob('glow', lamp.x, lamp.y, lamp.z, 0.045, 0.060, 0.045, lit(5.4, 2.9, 1.0), 14);
    for (let i = -3; i <= 3; i++) kit.box('varnish', lamp.x + 0.10 + i * 0.012, lamp.y, lamp.z + 0.10 - i * 0.036 + 0.02, 0.010, 0.26, 0.026, DARK_WOOD, { skipBottom: false });
    this.halo(lamp.x + 0.05, lamp.y, lamp.z + 0.05, [0.085, 0.048, 0.018]);
    this.pointLight(lamp.x + 0.26, lamp.y - 0.10, lamp.z + 0.30, 0xffb878, 2.2, 5);
    this.shadowLight(-0.55, CEILING - 0.06, 1.25, [0.15, 1.05, -1.1], 0xffcf9c, 11, { angle: 0.95, softness: 6 });
    this.pointLight(0.55, 1.95, 0.55, 0xffb070, 1.2, 4);
    this.pointLight(RIGHT - 0.35, 1.25, -0.86, 0x6f9ad8, 0.55, 2);
    this.stoneLight = this.pointLight(STOVE.x - 0.05, STOVE.top + 0.42, STOVE.z, 0xff8a40, 0.5, 2.5);
  }

  invite(id) {
    const { outfit, scale } = SAUNA_PEOPLE[id];
    const person = new Villager(this.materials.figure, outfit);
    const { x, yaw } = { ants: { x: -0.60, yaw: 0.02 }, pekka: { x: 0.06, yaw: -0.05 }, kaja: { x: 0.70, yaw: 0.10 } }[id];
    person.root.scale.set(...scale);
    this.root.add(person.root);
    this.castShadowsOf(person.root);
    person.placeAt(x, UPPER.top - HIP_ABOVE_SEAT * scale[1], BACK + 0.30, yaw);
    person.now.sit = 1;
    person.wanted = { ...AT_EASE, sit: 1 };
    this.people[id] = person;
  }

  get contactShade() {
    return 1 - 0.9 * Math.min(1, this.steam.density * 1.3);
  }

  showDegrees(degrees) {
    this.needle.rotation.z = turnFor(Math.min(DIAL.hottest, degrees));
  }

  update(dt) {
    this.clock += dt;
    this.steam.update(dt);
    this.moveDoor(dt);
    this.company.update(dt);
    this.fireLight.intensity = 1.9 * (1 + 0.18 * Math.sin(this.clock * 11.3) + 0.12 * Math.sin(this.clock * 17.9 + 1));
    if (this.clock < this.cracklesAt) return;
    this.cracklesAt = this.clock + 0.2 + Math.random() * 1.6;
    this.village.sound.crackle();
  }
}
