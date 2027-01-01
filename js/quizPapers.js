import * as THREE from 'three';
import { FORE, forearm, mitten } from './cockpitArms.js';
import { HAND } from './noticePapers.js';
import { soon } from './tailor.js';
import { damp } from './util.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const PIXELS = 1400;

// A sheet that gets something else written on it while it is in the room.
class Sheet {
  constructor(width, height) {
    this.canvas = Object.assign(document.createElement('canvas'), { width: Math.round(width * PIXELS), height: Math.round(height * PIXELS) });
    this.map = new THREE.CanvasTexture(this.canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 8;
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(width, height).translate(0, height / 2, 0), new THREE.MeshStandardMaterial({ map: this.map, roughness: 0.95, side: THREE.DoubleSide }));
    this.root = new THREE.Group().add(this.sheet);
  }

  write(draw) {
    const { canvas: { width, height }, map } = this;
    draw(this.canvas.getContext('2d'), width, height);
    map.needsUpdate = true;
  }
}

// The Hens write in blue and are sure. Tiiu presses hard. You have borrowed a pen.
const PENS = {
  evi: { ink: '#1f3f9a', font: `700 {}px ${HAND}`, slants: -0.03 },
  tiiu: { ink: '#3a3a3e', font: '800 {}px "Courier New", monospace', slants: 0.05 },
  you: { ink: '#76130c', font: `700 {}px ${HAND}`, slants: -0.02 },
};
const SLIP = { width: 0.46, height: 0.215, written: 0.50, lifted: 0.07 };

const squared = (ctx, w, h) => {
  ctx.fillStyle = '#efece0';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#b9c8dc';
  ctx.lineWidth = 1.5;
  for (let at = 26; at < w; at += 26) {
    ctx.strokeRect(at, -5, 0.1, h + 10);
    ctx.strokeRect(-5, at, w + 10, 0.1);
  }
};

const onOneLine = (ctx, font, text, size, most) => {
  ctx.font = font.replace('{}', size);
  const wide = ctx.measureText(text).width;
  if (wide > most) ctx.font = font.replace('{}', (size * most) / wide);
};

// An answer on squared paper. Whoever holds it has it by its lower edge.
export class Slip extends Sheet {
  constructor(writer) {
    super(SLIP.width, SLIP.height);
    this.pen = PENS[writer];
    this.sheet.position.y = SLIP.lifted;
    this.root.visible = false;
  }

  say(text) {
    const { ink, font, slants } = this.pen;
    this.write((ctx, w, h) => {
      squared(ctx, w, h);
      ctx.save();
      ctx.translate(w / 2, h * 0.53);
      ctx.rotate(slants);
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      onOneLine(ctx, font, text, h * SLIP.written, w * 0.88);
      ctx.fillText(text, 0, 0);
      ctx.restore();
    });
  }
}

const ENVELOPE = { width: 0.34, height: 0.235 };

// Sealed in 1987. What has been put right since then stands on the outside, because nobody may look inside.
export class Envelope extends Sheet {
  constructor() {
    super(ENVELOPE.width, ENVELOPE.height);
    this.correctedTo([]);
  }

  correctedTo(words) {
    this.write((ctx, w, h) => {
      ctx.fillStyle = '#c3a06a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgb(90 60 25 / .55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w / 2, h * 0.47);
      ctx.lineTo(w, 0);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#2a1a10';
      ctx.font = `800 ${h * 0.21}px "Overpass", Arial, sans-serif`;
      ctx.fillText('1987', w / 2, h * 0.17);
      ctx.fillStyle = '#a3241c';
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.47, h * 0.085, 0, 7);
      ctx.fill();
      words.forEach((word, i) => {
        ctx.save();
        ctx.translate(w * (i % 2 ? 0.74 : 0.27), h * (i < 2 ? 0.66 : 0.87));
        ctx.rotate(-0.05 + 0.03 * i);
        ctx.fillStyle = '#26262c';
        onOneLine(ctx, `700 {}px ${HAND}`, word, h * 0.17, w * 0.44);
        ctx.fillText(word, 0, 0);
        ctx.restore();
      });
    });
  }
}

const AHEAD = 0.62;
// Of half the picture: how far to the left, and how high, while it is up and while it is not.
const HELD = { aside: -0.68, up: -0.52, rests: -1.75 };
const HELD_UPRIGHT = { aside: -0.16, up: -0.52, rests: -1.5 };
const SIZE = 0.42;
const ELBOW = v3(-0.10, -0.30, 0.16);
const WRIST = v3(-0.030, -0.050, 0.052);
const FOLLOWS = 8;
const ALONG_Z = v3(0, 0, 1);

// Your own slip, in your own mitten, before your own eyes.
export class OwnSlip {
  constructor(room, { wool }) {
    this.room = room;
    this.slip = new Slip('you');
    this.slip.root.visible = true;
    this.slip.root.scale.setScalar(SIZE);
    this.slip.root.rotation.set(-0.10, 0.10, 0.04);
    this.fist = new THREE.Group().add(mitten(wool));
    this.fist.scale.x = -1;
    this.fist.rotation.set(0.25, 0, Math.PI / 2 - 0.14, 'YXZ');
    this.fore = soon(() => forearm(room.materials.figure));
    this.root = new THREE.Group().add(this.slip.root, this.fist, this.fore);
    this.root.visible = false;
    room.root.add(this.root);
    this.along = v3();
    this.lower();
  }

  say(text) {
    this.slip.say(text);
    this.isWanted = this.root.visible = true;
  }

  lower() {
    this.isWanted = false;
  }

  putAway() {
    this.lower();
    this.up = HELD.rests;
    this.root.visible = false;
  }

  update(dt) {
    const { root, room, slip, fist, fore, along } = this;
    if (!root.visible) return;
    const { camera } = room.village;
    const { aside, up, rests } = camera.aspect < 1 ? HELD_UPRIGHT : HELD;
    this.up = damp(this.up ?? rests, this.isWanted ? up : rests, FOLLOWS, dt);
    if (!this.isWanted && this.up < rests + 0.05) root.visible = false;
    room.root.worldToLocal(root.position.copy(camera.position));
    root.quaternion.copy(camera.quaternion);
    const tall = AHEAD * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    fist.position.set(aside * tall * camera.aspect, this.up * tall, -AHEAD);
    slip.root.position.copy(fist.position).y -= 0.002;
    slip.root.position.z -= 0.004;
    const wrist = fore.position.copy(fist.position).add(WRIST);
    along.copy(fist.position).add(ELBOW).sub(wrist).negate().normalize();
    fore.quaternion.setFromUnitVectors(ALONG_Z, along);
    wrist.addScaledVector(along, -FORE);
  }
}
