import * as THREE from 'three';
import { Kit } from './kit.js';
import { damp } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const color = (hex) => new THREE.Color(hex);
const SIZE = { width: 0.62, height: 0.46 };
const PIXELS = 512;
const STICK = 2.1;
const COMES_AFTER = 1.0;
const PUSHED_IN = 4.2;
const [CARD, INK] = ['#c9a671', '#1f1712'];

const oval = (ctx, colour, x, y, rx, ry = rx, turn = 0) => {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, turn, 0, 7);
  ctx.fill();
};
const stroke = (ctx, colour, wide, ...points) => {
  ctx.strokeStyle = colour;
  ctx.lineWidth = wide;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const point of points) ctx.lineTo(...point);
  ctx.stroke();
};
const box = (ctx, colour, x, y, w, h, corner) => {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, corner);
  ctx.fill();
};
const letters = (ctx, text, x, y, size, colour = INK) => {
  ctx.fillStyle = colour;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${size}px "Overpass", Arial, sans-serif`;
  ctx.fillText(text, x, y);
};

// Painted by whoever had time, on a sheet of 512 by 380. All of them are too large.
const PAINTED = {
  paw(ctx) {
    oval(ctx, '#f6f1e4', 256, 262, 92, 72);
    for (const [x, y, turn] of [[132, 176, -0.5], [212, 104, -0.15], [302, 104, 0.15], [380, 176, 0.5]]) oval(ctx, '#f6f1e4', x, y, 36, 50, turn);
  },
  button(ctx) {
    oval(ctx, '#d9a93a', 256, 190, 150);
    oval(ctx, '#b98622', 256, 190, 116);
    oval(ctx, '#e3bb55', 256, 190, 104);
    for (const [x, y] of [[222, 156], [290, 156], [222, 224], [290, 224]]) oval(ctx, INK, x, y, 17);
    stroke(ctx, '#1a2742', 10, [222, 156], [290, 224], [340, 318]);
  },
  floor(ctx) {
    box(ctx, '#a8713e', 46, 92, 420, 190, 6);
    for (const y of [140, 188, 236]) stroke(ctx, '#6b4020', 6, [50, y], [462, y + 3]);
    letters(ctx, 'PÕRAND', 256, 190, 92, '#fbf3dc');
  },
  suitcase(ctx) {
    stroke(ctx, INK, 20, [206, 96], [212, 58], [300, 58], [306, 96]);
    box(ctx, '#7a4524', 62, 94, 388, 236, 22);
    for (const x of [132, 352]) box(ctx, '#d9a93a', x, 94, 28, 236, 0);
    box(ctx, '#f4ead0', 182, 168, 148, 88, 6);
    letters(ctx, 'KIIRE', 256, 214, 50, '#a3241c');
  },
  needle(ctx) {
    stroke(ctx, '#c4c9cc', 20, [70, 318], [404, 92]);
    oval(ctx, '#b23b34', 66, 321, 34);
    oval(ctx, '#fbf8ee', 412, 86, 50, 38, -0.6);
    oval(ctx, '#fbf8ee', 372, 142, 20, 32);
    stroke(ctx, '#4a3560', 13, [150, 262], [196, 306], [276, 262], [322, 312], [420, 290]);
  },
  mouse(ctx) {
    stroke(ctx, '#d99a92', 13, [118, 268], [58, 246], [44, 176], [92, 138]);
    oval(ctx, '#8d8f94', 246, 236, 138, 88);
    oval(ctx, '#8d8f94', 378, 206, 74, 56, 0.25);
    oval(ctx, '#8d8f94', 332, 134, 46);
    oval(ctx, '#e2aaa2', 332, 136, 28);
    oval(ctx, INK, 398, 188, 11);
    oval(ctx, '#d99a92', 450, 226, 14);
    stroke(ctx, INK, 5, [408, 232], [428, 238], [440, 232]);
  },
};

// What was whispered turns up on the floor, a little late: painted on cardboard, and pushed in from the wing on a slat.
export class ClueOnStick {
  constructor(room, parent, { x, y, z }) {
    this.at = v3(x, y, z);
    this.canvas = Object.assign(document.createElement('canvas'), { width: PIXELS, height: Math.round((PIXELS * SIZE.height) / SIZE.width) });
    this.map = new THREE.CanvasTexture(this.canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.card = new THREE.Mesh(new THREE.PlaneGeometry(SIZE.width, SIZE.height).translate(0, SIZE.height / 2, 0), new THREE.MeshStandardMaterial({ map: this.map, roughness: 0.95, alphaTest: 0.5, side: THREE.DoubleSide }));
    const kit = new Kit().setFrame(0, 0, 0, 0);
    const [raw, dark] = [color(0xb99a68), color(0x8a6a42)];
    kit.box('varnish', -STICK / 2 + 0.1, 0.030, -0.022, STICK, 0.034, 0.018, raw, { skipBottom: false });
    kit.box('varnish', 0, 0.16, -0.014, 0.030, 0.30, 0.014, dark, { skipBottom: false });
    this.root = new THREE.Group().add(this.card);
    kit.finish(this.root, room.materials);
    parent.add(this.root);
    this.takeAway();
  }

  takeAway() {
    this.root.visible = false;
    this.waits = Infinity;
  }

  comesIn(kind) {
    this.paint(PAINTED[kind]);
    this.waits = COMES_AFTER;
    this.away = STICK;
    this.root.visible = true;
    this.place();
  }

  // Cut out along the picture, with a rim of bare cardboard.
  paint(draw) {
    const { canvas } = this;
    const { width, height } = canvas;
    const picture = Object.assign(document.createElement('canvas'), { width, height });
    draw(picture.getContext('2d'));
    const rim = Object.assign(document.createElement('canvas'), { width, height });
    const onRim = rim.getContext('2d');
    for (let i = 0; i < 24; i++) onRim.drawImage(picture, Math.cos(i * 0.2618) * 13, Math.sin(i * 0.2618) * 13);
    onRim.globalCompositeOperation = 'source-in';
    onRim.fillStyle = CARD;
    onRim.fillRect(0, 0, width, height);
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(rim, 0, 0);
    ctx.drawImage(picture, 0, 0);
    this.map.needsUpdate = true;
  }

  // In jerks, because whoever pushes cannot see where it goes.
  update(dt) {
    if (!this.root.visible || this.away < 0.002) return;
    this.waits -= dt;
    if (this.waits > 0) return;
    this.away = damp(this.away, 0, PUSHED_IN * (0.35 + 0.65 * Math.max(0, Math.sin(this.waits * 9))), dt);
    this.place();
  }

  place() {
    const { at, away, root } = this;
    root.position.set(at.x - away, at.y, at.z);
    root.rotation.z = 0.10 * Math.sin(away * 14) * Math.min(1, away * 3);
  }
}
