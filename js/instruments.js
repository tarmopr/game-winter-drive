import * as THREE from 'three';
import { clamp, lerp } from './util.js';
import { canvasOf, textureOf } from './coachwork.js';

const PIXELS_PER_MM = 4;
const FONT = '"Overpass", "DIN Alternate", "Helvetica Neue", Arial, sans-serif';
const HUB = 0.0055;
const FLOATS_ABOVE = 0.0035;

const radians = THREE.MathUtils.degToRad;
const onCircle = (degrees, radius) => [Math.sin(radians(degrees)) * radius, -Math.cos(radians(degrees)) * radius];

// Paints a scale: figures, strokes and what is measured. All lengths are in millimetres, and angles go clockwise from the top.
export function paintScale(ctx, { x, y, r, max, step, every = 1, from = -130, to = 130, face, ink, numbers = 0.62, digits = 0.24, unit, minor = 1, red, marks, thick = 1 }) {
  ctx.save();
  ctx.translate(x, -y);
  if (face) {
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const angleOf = (value) => lerp(from, to, value / max);
  const stroke = (degrees, inner, outer, width, colour) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(...onCircle(degrees, inner * r));
    ctx.lineTo(...onCircle(degrees, outer * r));
    ctx.stroke();
  };
  if (red) {
    ctx.strokeStyle = '#d23a22';
    ctx.lineWidth = r * 0.07;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.90, radians(angleOf(red) - 90), radians(to - 90));
    ctx.stroke();
  }
  const count = Math.round(max / step);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= count; i++) {
    const at = angleOf(i * step);
    stroke(at, 0.80, 0.95, r * 0.032 * thick, ink);
    for (let k = 1; k < minor && i < count; k++) stroke(angleOf((i + k / minor) * step), 0.87, 0.95, r * 0.018 * thick, ink);
    if (i % every) continue;
    ctx.fillStyle = ink;
    ctx.font = `600 ${r * digits}px ${FONT}`;
    ctx.fillText(marks ? marks[i / every] : i * step, ...onCircle(at, r * numbers));
  }
  if (unit) {
    ctx.fillStyle = ink;
    ctx.font = `500 ${r * 0.16}px ${FONT}`;
    ctx.fillText(unit, 0, r * 0.46);
  }
  ctx.restore();
}

export function words(ctx, text, x, y, size, colour, { weight = 600, align = 'center' } = {}) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, -y);
}

export function plate(ctx, x, y, w, h, colour, radius = 2) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, -y - h / 2, w, h, radius);
  ctx.fill();
}

// Small glass lamps in a row; only the one for the handbrake or the high beam is ever lit.
export function telltales(ctx, x, y, spacing, radius, colours) {
  colours.forEach((colour, i) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x + (i - (colours.length - 1) / 2) * spacing, -y, radius, 0, Math.PI * 2);
    ctx.fill();
  });
}

// Cut out of a flat sheet, with its corners rounded off.
export function sheet(width, height, corner) {
  if (!corner) return new THREE.PlaneGeometry(width, height);
  const [x, y] = [width / 2, height / 2];
  const outline = new THREE.Shape().moveTo(x - corner, -y).absarc(x - corner, corner - y, corner, -Math.PI / 2, 0).absarc(x - corner, y - corner, corner, 0, Math.PI / 2).absarc(corner - x, y - corner, corner, Math.PI / 2, Math.PI).absarc(corner - x, corner - y, corner, Math.PI, Math.PI * 1.5);
  const geometry = new THREE.ShapeGeometry(outline, 10);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / width + 0.5, position.getY(i) / height + 0.5);
  return geometry;
}

function canvasInMillimetres(width, height) {
  const canvas = canvasOf(Math.round(width * 1000 * PIXELS_PER_MM), Math.round(height * 1000 * PIXELS_PER_MM));
  const ctx = canvas.getContext('2d');
  ctx.setTransform(PIXELS_PER_MM, 0, 0, PIXELS_PER_MM, canvas.width / 2, canvas.height / 2);
  return { canvas, ctx };
}

// Everything on a dashboard that is printed, lit from behind or moves when the car does.
export class Instruments {
  constructor(bodywork) {
    this.bodywork = bodywork;
    this.lit = [];
    this.needles = [];
    this.screens = [];
    this.hub = bodywork.inside({ color: 0x0d0d0d, roughness: 0.5 });
  }

  // glow: how much of its own light it gives when the lamps are on.
  print(root, matrix, { width, height, corner = 0, paint, glow = 0.6, resting = 0.02, readsOut }) {
    const { canvas, ctx } = canvasInMillimetres(width, height);
    const texture = textureOf(canvas);
    const material = this.bodywork.inside({ map: texture, emissive: 0xffffff, emissiveMap: texture, roughness: 0.55 });
    const mesh = new THREE.Mesh(sheet(width, height, corner), material);
    mesh.applyMatrix4(matrix);
    root.add(mesh);
    const draw = (readings) => {
      ctx.clearRect(-width * 500, -height * 500, width * 1000, height * 1000);
      paint(ctx, readings);
      texture.needsUpdate = true;
    };
    draw({});
    document.fonts.ready.then(() => draw(this.readings ?? {}));
    this.lit.push({ glow, resting, set: (level) => { material.emissiveIntensity = level; } });
    if (readsOut) this.screens.push({ readsOut, draw, shows: '' });
    return mesh;
  }

  // Reads one value between 0 and its greatest. The place is that of the middle of the scale, in millimetres.
  needle(root, matrix, { x, y, r, max, from = -130, to = 130, reads, colour = 0xd8461c, tail = 0.18, reach = 0.80, width = 0.0022, glow = 0.9 }) {
    const pivot = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({ color: colour });
    const base = material.color.clone();
    const length = (r / 1000) * (reach + tail);
    pivot.add(new THREE.Mesh(new THREE.BoxGeometry(width, length, 0.0010).translate(0, length / 2 - (r / 1000) * tail, 0), material));
    pivot.add(new THREE.Mesh(new THREE.CylinderGeometry(HUB * 0.85, HUB, 0.003, 18).rotateX(Math.PI / 2), this.hub));
    pivot.position.set(x / 1000, y / 1000, FLOATS_ABOVE);
    const frame = new THREE.Group();
    frame.applyMatrix4(matrix);
    frame.add(pivot);
    root.add(frame);
    this.needles.push({ pivot, max, from, to, reads });
    this.lit.push({ glow, resting: 0.22, set: (level) => material.color.copy(base).multiplyScalar(level) });
  }

  light(level) {
    for (const { glow, resting, set } of this.lit) set(lerp(resting, glow, level));
  }

  show(readings) {
    this.readings = readings;
    for (const { pivot, max, from, to, reads } of this.needles) pivot.rotation.z = -radians(lerp(from, to, clamp(readings[reads] / max, 0, 1.02)));
    for (const screen of this.screens) {
      const wanted = screen.readsOut(readings);
      if (wanted === screen.shows) continue;
      screen.shows = wanted;
      screen.draw(readings);
    }
  }
}
