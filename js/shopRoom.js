import * as THREE from 'three';
import { Showroom } from './showroom.js';
import { Villager, bareHand } from './villager.js';
import { FLESH, shopApron } from './wardrobe.js';
import { Company } from './company.js';
import { THINGS, FOR_SALE } from './things.js';
import { makeRandom } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const color = (hex) => new THREE.Color(hex);
const lit = (r, g, b) => new THREE.Color().setRGB(r, g, b);

const COUNTER = { top: 1.02, back: -0.34, front: 0.30 };
const HATCH = { half: 1.10, top: 2.12 };
const BACK = -1.75;
const LOW_SCREEN = 400;
const FONT = '"Overpass", Arial, sans-serif';
const [PINE, DARK_PINE, GREEN, PLASTER, BRASS, SNOW] = [0xa97a48, 0x5d4028, 0x2f5a46, 0xb9a780, 0xc9a24a, 0xdfe8f2].map(color);
const HAND = { towards: 0.95, y: 1.27, z: 0.30 };

const MAIRE = {
  cloth: [0.035, 0.085, 0.20], trim: [0.25, 0.060, 0.055], trousers: [0.03, 0.03, 0.04], belly: 0.030, length: 0, hat: 'kerchief', hatColor: [0.40, 0.060, 0.050], hatBand: [0.55, 0.48, 0.36], hair: [0.30, 0.165, 0.075], hand: bareHand, mitten: FLESH, wear: shopApron,
  looks: { skin: [0.55, 0.32, 0.235], hair: [0.30, 0.165, 0.075], cut: 'bald', brow: [0.17, 0.095, 0.05], browWeight: 0.85, browLift: 0.001, iris: [0.12, 0.10, 0.045], lips: [0.46, 0.12, 0.10], width: 0.98, jaw: 0.94, nose: 0.98, cheeks: 0.8, smile: 0.9, blush: 0.6 },
};

// Where the wares lie on the counter, how many of each are on show, and the step from one to the next.
const WARES = {
  kohuke: { shown: 1, at: [-0.812, 0.03], turn: 0.25 },
  sausage: { shown: 3, at: [-0.580, -0.02], turn: 1.35, step: [0, 0.042, 0.033] },
  carrot: { shown: 5, at: [-0.348, -0.03], turn: 1.45, step: [0, 0.036, 0.026] },
  mandarin: { shown: 6, at: [-0.116, -0.03], turn: 0.4, step: [0.064, 0.02, 0.048] },
  gingerbread: { shown: 3, at: [0.116, 0.00], turn: -0.1, lean: 0.95, lift: 0.045, step: [0.050, -0.012, 0.010] },
  candle: { shown: 6, at: [0.348, -0.02], turn: 1.45, step: [0, 0.029, 0.023] },
  sparkler: { shown: 5, at: [0.580, -0.02], turn: 1.45, step: [0, 0.030, 0.008] },
  lights: { shown: 2, at: [0.812, -0.01], turn: 0.4, step: [0, 0, 0.030] },
};
const TRAY = { width: 0.208, depth: 0.27, height: 0.028 };

function painted(width, height, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  draw(canvas.getContext('2d'), width, height);
  return canvas;
}

const priceTag = (cents) => painted(200, 120, (ctx, w, h) => {
  ctx.fillStyle = '#efe6cb';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#9c2f26';
  ctx.textAlign = 'center';
  ctx.font = `800 70px ${FONT}`;
  ctx.fillText((cents / 100).toFixed(2), w / 2, 86);
});

const openSign = () => painted(420, 200, (ctx, w, h) => {
  ctx.fillStyle = '#efe6cb';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = ctx.fillStyle = '#2f5a46';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.textAlign = 'center';
  ctx.font = `800 84px ${FONT}`;
  ctx.fillText('AVATUD', w / 2, 112);
  ctx.font = `500 34px ${FONT}`;
  ctx.fillText('vahel', w / 2, 160);
});

const noCream = () => painted(300, 220, (ctx, w, h) => {
  ctx.fillStyle = '#1b211e';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8e4d6';
  ctx.font = `700 40px ${FONT}`;
  ['HAPUKOOR:', 'homme'].forEach((line, i) => ctx.fillText(line, w / 2, 66 + i * 58));
  ctx.fillStyle = '#e08a78';
  ctx.font = `500 26px ${FONT}`;
  ctx.fillText('(alates 1997)', w / 2, 182);
});

// The hatch of the village shop at night, seen from the snow outside, with everything that is left on the counter.
export class ShopRoom extends Showroom {
  constructor(village) {
    super(village);
    this.hand = HAND;
    this.random = makeRandom(19);
    this.views = {
      counter: { eye: [0, 1.76, 1.72], aim: [0, 1.20, -0.10], fov: 46, wide: { eye: [-0.52, 1.74, 1.62], aim: [-0.52, 1.27, -0.10], fov: 45, below: LOW_SCREEN }, upright: { eye: [0, 1.86, 1.80], aim: [0, 1.00, -0.05], fov: 42 } },
    };
    this.scene.background = new THREE.Color(0x03070e);
    this.buildWall();
    this.buildCounter();
    this.buildShelves();
    this.layWares();
    this.light();
    const person = new Villager(this.materials.figure, MAIRE);
    person.root.scale.setScalar(0.96);
    person.placeAt(0.02, 0, -0.74, 0);
    this.root.add(person.root);
    this.people = { maire: person };
    this.company = new Company(this, { maire: { name: 'Poe-Maire', pitch: 205 } });
    this.maire = this.company.guests.maire;
    this.maire.resting = [v3(0.27, COUNTER.top + 0.045, COUNTER.back + 0.02), v3(-0.27, COUNTER.top + 0.045, COUNTER.back + 0.02)];
    this.settle([0, 1.5, 0.2]);
    this.castShadowsOf(person.root);
  }

  buildWall() {
    const { kit } = this;
    const { half, top } = HATCH;
    const outside = 0.16;
    for (const s of [-1, 1]) kit.quad('plaster', v3(s > 0 ? half : -4, -0.2, outside), v3(s > 0 ? 4 : -half, -0.2, outside), v3(s > 0 ? 4 : -half, 3.6, outside), v3(s > 0 ? half : -4, 3.6, outside), PLASTER);
    kit.quad('plaster', v3(-half, top, outside), v3(half, top, outside), v3(half, 3.6, outside), v3(-half, 3.6, outside), PLASTER);
    kit.quad('plaster', v3(-half, -0.2, outside), v3(half, -0.2, outside), v3(half, COUNTER.top - 0.03, outside), v3(-half, COUNTER.top - 0.03, outside), PLASTER);
    const post = { skipBottom: false };
    for (const s of [-1, 1]) {
      kit.box('paint', s * (half + 0.05), (top + COUNTER.top) / 2, outside + 0.01, 0.13, top - COUNTER.top + 0.24, 0.07, GREEN, post);
      kit.box('paint', s * (half - 0.02), (top + COUNTER.top) / 2, 0, 0.03, top - COUNTER.top, 0.34, GREEN, post);
    }
    kit.box('paint', 0, top + 0.05, outside + 0.01, half * 2 + 0.24, 0.13, 0.07, GREEN, post);
    kit.box('paint', 0, top - 0.02, 0, half * 2, 0.03, 0.34, GREEN, post);
    this.wall('boardV', [-2.6, BACK], [2.6, BACK], 0, 3, color(0x8b7452));
    for (const s of [-1, 1]) this.wall('boardV', [s * 2.6, s > 0 ? BACK : outside], [s * 2.6, s > 0 ? outside : BACK], 0, 3, color(0x8b7452));
    this.floorAndCeiling('boardH', [-2.6, BACK], [2.6, outside], 2.75, color(0xa08a68), true);
    const sign = this.picture(openSign(), half - 0.27, top - 0.22, 0.20, 0.36, 0.17, 0);
    sign.rotation.z = -0.07;
    for (const s of [-1, 1]) kit.cylinder('metal', v3(half - 0.27 + s * 0.13, top - 0.13 - s * 0.01, 0.20), v3(half - 0.27 + s * 0.05, top + 0.05, 0.20), 0.0025, 0.0025, 5, BRASS);
  }

  buildCounter() {
    const { kit } = this;
    const middle = (COUNTER.back + COUNTER.front) / 2;
    const depth = COUNTER.front - COUNTER.back;
    kit.box('varnish', 0, COUNTER.top - 0.022, middle, HATCH.half * 2 - 0.02, 0.044, depth, PINE, { skipBottom: false });
    for (const [id, { at: [x, z] }] of Object.entries(WARES)) {
      const { width, depth: long, height } = TRAY;
      const floor = COUNTER.top + 0.005;
      kit.box('boardH', x, floor, z, width, 0.008, long, PINE, { skipBottom: false });
      for (const s of [-1, 1]) {
        kit.box('boardH', x + s * width / 2, floor + height / 2, z, 0.008, height, long, DARK_PINE);
        kit.box('boardH', x, floor + height / 2, z + s * long / 2, width + 0.008, height, 0.008, DARK_PINE);
      }
      const tag = this.picture(priceTag(THINGS[id].cents), x, COUNTER.top + 0.030, z + long / 2 + 0.040, 0.092, 0.055, 0);
      tag.rotation.x = -0.45;
    }
    this.scales(-0.98, -0.20);
    this.abacus(0.94, -0.24);
  }

  // A dial that has been a little generous since 1974.
  scales(x, z) {
    const { kit } = this;
    const y = COUNTER.top;
    kit.box('paint', x, y + 0.05, z, 0.17, 0.10, 0.20, color(0x7fa3a0));
    kit.box('paint', x, y + 0.19, z - 0.05, 0.17, 0.20, 0.07, color(0x7fa3a0));
    kit.cylinder('paint', v3(x, y + 0.20, z - 0.015), v3(x, y + 0.20, z - 0.006), 0.068, 0.068, 30, color(0xeae4d2));
    kit.box('paint', x + 0.012, y + 0.218, z - 0.003, 0.004, 0.062, 0.003, color(0x9c2f26), { tilt: new THREE.Euler(0, 0, -0.6), skipBottom: false });
    kit.cylinder('metal', v3(x, y + 0.115, z + 0.03), v3(x, y + 0.125, z + 0.03), 0.075, 0.095, 26, color(0xb9bdc0));
  }

  abacus(x, z) {
    const { kit } = this;
    const [w, h] = [0.24, 0.30];
    const centre = v3(x, COUNTER.top + 0.10, z);
    const lean = new THREE.Euler(-0.95, -0.25, 0);
    const place = (dx, dy, dz = 0) => v3(dx, dy, dz).applyEuler(lean).add(centre);
    for (const s of [-1, 1]) {
      kit.cylinder('varnish', place(s * w / 2, -h / 2), place(s * w / 2, h / 2), 0.009, 0.009, 8, DARK_PINE);
      kit.cylinder('varnish', place(-w / 2, s * h / 2), place(w / 2, s * h / 2), 0.009, 0.009, 8, DARK_PINE);
    }
    for (let i = 0; i < 8; i++) {
      const y = -h / 2 + 0.032 + i * 0.034;
      kit.cylinder('metal', place(-w / 2, y), place(w / 2, y), 0.0014, 0.0014, 5, BRASS);
      const pushed = [3, 0, 6, 0, 4, 1, 0, 2][i];
      for (let bead = 0; bead < 10; bead++) {
        const from = bead < pushed ? -w / 2 + 0.017 + bead * 0.0145 : w / 2 - 0.017 - (9 - bead) * 0.0145;
        kit.cylinder('polish', place(from - 0.0055, y), place(from + 0.0055, y), 0.0125, 0.0125, 12, [4, 5].includes(bead) ? color(0x2a1a12) : color(0xa8622a));
      }
    }
  }

  buildShelves() {
    const { kit, random } = this;
    const pick = (list) => list[Math.floor(random() * list.length)];
    for (const y of [0.92, 1.30, 1.68, 2.06]) {
      kit.box('varnish', 0, y, BACK + 0.15, 3.6, 0.03, 0.30, PINE, { skipBottom: false });
      for (let x = -1.65; x < 1.65;) x += this.stock(x, y + 0.015, BACK + 0.13, pick(['tin', 'tin', 'jar', 'packet', 'packet', 'loaf', 'gap']));
    }
    for (const x of [-1.8, -0.62, 0.62, 1.8]) kit.box('varnish', x, 1.45, BACK + 0.14, 0.035, 1.35, 0.28, DARK_PINE);
    this.picture(noCream(), -0.72, 1.86, BACK + 0.31, 0.27, 0.20, 0.05);
  }

  // Puts one kind of goods on the shelf and returns how much room it takes.
  stock(x, y, z, kind) {
    const { kit, random } = this;
    const shade = (...list) => color(list[Math.floor(random() * list.length)]);
    const deep = z + random.range(-0.02, 0.05);
    if (kind === 'tin') {
      const tint = shade(0x9c2f26, 0x35598a, 0xc9a24a, 0x3f6f4d);
      const high = 1 + Math.floor(random() * 2);
      for (let i = 0; i < high; i++) {
        kit.cylinder('paint', v3(x + 0.05, y + i * 0.108, deep), v3(x + 0.05, y + 0.105 + i * 0.108, deep), 0.040, 0.040, 18, tint);
        kit.cylinder('metal', v3(x + 0.05, y + 0.100 + i * 0.108, deep), v3(x + 0.05, y + 0.107 + i * 0.108, deep), 0.0415, 0.0415, 18, color(0xb9bdc0));
      }
      return 0.10;
    }
    if (kind === 'jar') {
      kit.cylinder('polish', v3(x + 0.055, y, deep), v3(x + 0.055, y + 0.13, deep), 0.044, 0.044, 18, shade(0x6b1420, 0xa8541a, 0x5c6e22, 0x7e1d2c));
      kit.cylinder('paint', v3(x + 0.055, y + 0.13, deep), v3(x + 0.055, y + 0.15, deep), 0.040, 0.040, 18, shade(0xeae4d2, 0xc9a24a));
      return 0.115;
    }
    if (kind === 'packet') {
      const [w, h] = [random.range(0.09, 0.13), random.range(0.14, 0.24)];
      kit.box('paint', x + w / 2 + 0.005, y + h / 2, deep, w, h, 0.07, shade(0xe2d6b6, 0xb0402e, 0x4a6fa0, 0xd8b35a, 0x8fae7a));
      kit.box('paint', x + w / 2 + 0.005, y + h * 0.56, deep + 0.036, w * 0.7, h * 0.24, 0.002, shade(0xefe8d6, 0x5d2a1c));
      return w + 0.012;
    }
    if (kind === 'loaf') {
      kit.blob('cloth', x + 0.11, y + 0.045, deep, 0.105, 0.052, 0.062, color(0x4a2814), 16);
      return 0.23;
    }
    return random.range(0.10, 0.26);
  }

  layWares() {
    const places = Object.fromEntries(Object.entries(WARES).map(([id, { at: [x, z], lift = 0.010, ...place }]) => [id, { ...place, at: [x, COUNTER.top + lift, z] }]));
    this.layOut(FOR_SALE.map((id) => [id, WARES[id].shown]), places);
  }

  light() {
    this.scene.add(new THREE.HemisphereLight(0x5a78a8, 0x2a2620, 0.55));
    this.kit.blob('glow', 0, 2.42, -0.70, 0.050, 0.062, 0.050, lit(7, 4.4, 1.9), 14);
    this.shadowLight(0.55, 2.75, 1.35, [0, 1.1, -0.35], 0xffd6a0, 25, { angle: 0.62, softness: 4, distance: 6, size: 1024 });
    this.pointLight(0, 2.30, -1.15, 0xffca92, 3.6, 5);
    this.pointLight(-0.5, 1.45, 1.40, 0xffd9ae, 3.2, 5);
    this.halo(0, 2.42, -0.70, [0.08, 0.050, 0.022]);
  }

  // It goes from her hand into yours, and the next one comes from under the counter.
  sell(id) {
    this.held = null;
    this.layWares();
    this.pickUp(id);
  }

  update(dt) {
    super.update(dt);
    this.company.update(dt);
  }
}
