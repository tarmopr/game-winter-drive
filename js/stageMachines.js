import * as THREE from 'three';
import { Kit } from './kit.js';
import { damp, makeRandom } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const color = (hex) => new THREE.Color(hex);
const TIN = { width: 0.62, height: 1.30, top: 3.05 };
const CREASE = { across: 0.55, folds: 0.21 };
const FLASHES = [[0.00, 0.10], [0.17, 0.24], [0.33, 0.42]];

// Bright and dark in bands, as tin is, with rust where the nails of the dairy were.
function tinSkin() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 512 });
  const ctx = canvas.getContext('2d');
  const shine = ctx.createLinearGradient(0, 0, 256, 60);
  for (const [at, tone] of [[0, 92], [0.10, 168], [0.20, 104], [0.34, 78], [0.46, 214], [0.52, 240], [0.60, 146], [0.74, 84], [0.86, 176], [1, 98]]) shine.addColorStop(at, `rgb(${tone} ${tone + 5} ${tone + 9})`);
  ctx.fillStyle = shine;
  ctx.fillRect(0, 0, 256, 512);
  const random = makeRandom(1961);
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = `rgb(${random() < 0.5 ? '255 255 255' : '20 26 32'} / .07)`;
    ctx.fillRect(random.range(-20, 250), random.range(0, 512), random.range(10, 90), random.range(1, 3));
  }
  for (const [x, y] of [[18, 26], [238, 26], [128, 22], [16, 260], [240, 268], [20, 486], [236, 490], [126, 492]]) {
    const rust = ctx.createRadialGradient(x, y, 1, x, y + 8, 26);
    rust.addColorStop(0, 'rgb(92 38 14 / .95)');
    rust.addColorStop(0.35, 'rgb(150 74 30 / .7)');
    rust.addColorStop(1, 'rgb(150 74 30 / 0)');
    ctx.fillStyle = rust;
    ctx.fillRect(x - 30, y - 20, 60, 70);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// Thunder: a sheet of tin on two ropes, off the roof of the old dairy.
export class TinSheet {
  constructor(room, parent, { x, z }) {
    this.swing = 0;
    this.clock = 0;
    this.sinceFlash = Infinity;
    const steel = new THREE.MeshStandardMaterial({ map: tinSkin(), roughness: 0.38, metalness: 0.45, side: THREE.DoubleSide });
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(TIN.width, TIN.height, 8, 20).translate(0, -TIN.height / 2, 0), steel);
    this.sheet.position.set(x, TIN.top, z);
    this.sheet.rotation.y = -0.62;
    this.bendCorner();
    this.flat = this.sheet.geometry.attributes.position.clone();
    const kit = new Kit().setFrame(x, 0, z, -0.62);
    for (const s of [-1, 1]) kit.cylinder('cloth', v3(s * 0.24, TIN.top - 0.02, 0), v3(s * 0.24, 4.0, 0), 0.006, 0.006, 6, color(0xb09a70));
    kit.box('varnish', 0, TIN.top + 0.005, 0, TIN.width + 0.06, 0.035, 0.035, color(0x8a5c33), { skipBottom: false });
    const grip = new Kit().setFrame(0, 0, 0, 0);
    grip.box('varnish', 0, 0, 0, 0.30, 0.045, 0.040, color(0xa87a48), { skipBottom: false });
    this.grip = new THREE.Group();
    grip.finish(this.grip, room.materials);
    this.grip.position.set(-0.06, 0.04 - TIN.height, 0);
    this.sheet.add(this.grip);
    const frame = new THREE.Group();
    kit.finish(frame, room.materials);
    parent.add(this.sheet, frame);
  }

  // Somebody once stood on it.
  bendCorner() {
    const { position } = this.sheet.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const past = position.getX(i) / TIN.width + 0.5 - CREASE.across - (1 + position.getY(i) / TIN.height) * 3;
      if (past > 0) position.setZ(i, past * CREASE.folds);
    }
    this.sheet.geometry.computeVertexNormals();
  }

  shake() {
    this.swing = 1;
    this.sinceFlash = 0;
  }

  // Somebody flicks the light switch as well.
  get flash() {
    return FLASHES.some(([from, to]) => this.sinceFlash >= from && this.sinceFlash < to) ? 1.1 : 0;
  }

  update(dt) {
    this.sinceFlash += dt;
    if (this.swing < 0.002) return;
    this.clock += dt;
    this.swing = damp(this.swing, 0, 1.5, dt);
    const { position } = this.sheet.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const down = -this.flat.getY(i) / TIN.height;
      const wave = Math.sin(this.clock * 31 - down * 7 + this.flat.getX(i) * 2.2) * 0.62 + Math.sin(this.clock * 47 - down * 13) * 0.38;
      position.setZ(i, this.flat.getZ(i) + wave * 0.17 * down * this.swing);
    }
    this.grip.position.z = Math.sin(this.clock * 31 - 7) * 0.12 * this.swing;
    position.needsUpdate = true;
    this.sheet.geometry.computeVertexNormals();
  }
}

const DRUM = { radius: 0.27, length: 0.46, up: 0.72, slats: 14 };

// Wind: a drum of slats that rubs against a piece of sailcloth.
export class WindMachine {
  constructor(room, parent, { x, y, z }) {
    this.speed = 0;
    const [wood, dark] = [color(0xa87a48), color(0x5a3118)];
    const stand = new Kit().setFrame(x, y, z, 0.62);
    for (const s of [-1, 1]) {
      const at = s * (DRUM.length / 2 + 0.05);
      for (const f of [-1, 1]) stand.cylinder('varnish', v3(at, 0, f * 0.27), v3(at, DRUM.up, f * 0.02), 0.022, 0.022, 8, dark);
      stand.box('varnish', at, 0.22, 0, 0.03, 0.04, 0.42, dark, { skipBottom: false });
    }
    stand.grid('cloth', 6, 20, (u, v) => {
      const turn = -1.5 + v * 3.5;
      const under = turn > 1.55 ? turn - 1.55 : 0;
      const out = DRUM.radius + 0.012;
      return v3((u - 0.5) * (DRUM.length - 0.06), DRUM.up + out * Math.cos(Math.min(turn, 1.55)) - under * out, out * Math.sin(Math.min(turn, 1.55)));
    }, color(0xcabf9f), { flip: true });
    const root = new THREE.Group();
    stand.finish(root, room.materials);
    const turning = new Kit().setFrame(0, 0, 0, 0);
    for (const s of [-1, 1]) turning.cylinder('varnish', v3(s * DRUM.length / 2 - 0.012, 0, 0), v3(s * DRUM.length / 2 + 0.012, 0, 0), DRUM.radius - 0.02, DRUM.radius - 0.02, 28, wood);
    for (let i = 0; i < DRUM.slats; i++) {
      const turn = (i / DRUM.slats) * Math.PI * 2;
      turning.box('varnish', 0, Math.cos(turn) * DRUM.radius, Math.sin(turn) * DRUM.radius, DRUM.length, 0.022, 0.036, i % 2 ? wood : color(0x94683a), { tilt: new THREE.Euler(turn, 0, 0), skipBottom: false });
    }
    turning.cylinder('metal', v3(-DRUM.length / 2 - 0.08, 0, 0), v3(DRUM.length / 2 + 0.13, 0, 0), 0.013, 0.013, 10, color(0x8a8e92));
    turning.box('metal', DRUM.length / 2 + 0.13, 0.075, 0, 0.014, 0.17, 0.026, color(0x8a8e92), { skipBottom: false });
    turning.cylinder('varnish', v3(DRUM.length / 2 + 0.13, 0.15, 0), v3(DRUM.length / 2 + 0.24, 0.15, 0), 0.016, 0.018, 12, dark);
    this.drum = new THREE.Group();
    this.drum.position.set(x, y + DRUM.up, z);
    this.drum.rotation.order = 'YXZ';
    this.drum.rotation.y = 0.62;
    turning.finish(this.drum, room.materials);
    parent.add(root, this.drum);
  }

  crank() {
    this.speed = 9;
  }

  update(dt) {
    this.speed = damp(this.speed, 0, 0.75, dt);
    this.drum.rotation.x += this.speed * dt;
  }
}
