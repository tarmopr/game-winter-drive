import * as THREE from 'three';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';
import { GLAZES, addBowl, placedBowl } from './bowls.js';
import { ringOfSausage } from './sausages.js';
import { valueNoise, makeRandom } from './util.js';
import { villageMaterial } from './lighting.js';

const FONT = '"Overpass", Arial, sans-serif';
const turned = (x, y, z) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z));
const at = (x, y, z, turn = turned(0, 0, 0)) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(turn);
const LYING = turned(0, 0, -Math.PI / 2);
// From 0 to 1.
const noise = (x, y) => 0.5 + 0.5 * valueNoise(x, y);
const speckle = (p, scale) => noise(p.x * scale + p.y * scale * 0.7 + 300, p.z * scale + p.y * scale * 0.6 + 300);
const lathe = (profile, around = 40) => new THREE.LatheGeometry(profile.map(([radius, y]) => new THREE.Vector2(radius, y)), around);
const tube = (points, radius, sides = 7, steps = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, radius, sides);

function painted(width, height, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function withIndex(geometry) {
  if (geometry.index) return geometry;
  return geometry.setIndex(Array.from({ length: geometry.attributes.position.count }, (_, i) => i));
}

// What the things are made of: under the lamp of a room, or outdoors in the light of the village.
const FINISHES = { matte: [0.92, 0], waxy: [0.42, 0], glossy: [0.16, 0], metal: [0.34, 0.85] };
export const INDOORS = (roughness, metalness, more) => new THREE.MeshStandardMaterial({ roughness, metalness, ...more });
export const OUTDOORS = (roughness, metalness, more) => villageMaterial({ roughness, metalness: metalness * 0.4, ...more }, { wrap: 0.3, ambient: 1.6 });

class Sculpture {
  constructor(surface) {
    this.surface = surface;
    this.root = new THREE.Group();
    this.figures = new Map();
  }

  // One mesh for each finish, however many pieces it has.
  of(finish) {
    if (!this.figures.has(finish)) this.figures.set(finish, new Figure());
    return this.figures.get(finish);
  }

  printed(geometry, texture, [roughness, metalness] = FINISHES.matte) {
    const mesh = new THREE.Mesh(geometry, this.surface(roughness, metalness, { map: texture, side: THREE.DoubleSide }));
    this.root.add(mesh);
    return mesh;
  }

  finish() {
    for (const [finish, figure] of this.figures) this.root.add(figure.build(this.surface(...FINISHES[finish], { vertexColors: true })));
    return this.root;
  }
}

function wrapperPrint() {
  return painted(1024, 1216, (ctx, w, h) => {
    ctx.fillStyle = '#f3ead2';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#a8231f';
    for (const y of [0, h * 0.655]) ctx.fillRect(0, y, w, h * 0.345);
    ctx.fillStyle = '#e4b23c';
    for (const y of [h * 0.345, h * 0.655 - 10]) ctx.fillRect(0, y, w, 10);
    ctx.fillStyle = '#7a1613';
    ctx.textAlign = 'center';
    ctx.font = `800 206px ${FONT}`;
    ctx.fillText('KOHUKE', w / 2, h * 0.545);
    ctx.font = `700 58px ${FONT}`;
    ctx.fillText('VANILLI  ·  45 g', w / 2, h * 0.612);
    ctx.fillStyle = '#d9cfb6';
    for (const x of [0, w - 86]) for (let i = 0; i < 6; i++) ctx.fillRect(x + i * 15, 0, 5, h);
  });
}

// A little pillow of printed foil, pinched flat at both ends.
function wrapper(length, width, height) {
  const [along, around] = [44, 28];
  const [position, uv, index] = [[], [], []];
  for (let i = 0; i <= along; i++) {
    const t = i / along;
    const end = Math.min(1, Math.min(t, 1 - t) / 0.085);
    const full = Math.sqrt(Math.max(0, 1 - (1 - end) ** 2));
    for (let j = 0; j <= around; j++) {
      const angle = (j / around) * Math.PI * 2;
      const square = (value) => Math.sign(value) * Math.abs(value) ** 0.55;
      const crease = 0.0008 * Math.sin(t * 46 + j * 1.9) * full;
      position.push((t - 0.5) * length, height / 2 + square(Math.cos(angle)) * (height / 2 * full * 0.96 + 0.0006) + crease, square(Math.sin(angle)) * (width / 2) * (0.96 + 0.05 * (1 - full)));
      uv.push(t, (1.5 - j / around) % 1.0001);
    }
  }
  for (let i = 0; i < along; i++) for (let j = 0; j < around; j++) {
    const a = i * (around + 1) + j;
    const b = a + around + 1;
    index.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// Salt glaze the colour of the bog, with the year in blue.
const jugGlaze = () => painted(1024, 1024, (ctx, w, h) => {
  const random = makeRandom(1703);
  const glaze = ctx.createLinearGradient(0, h, 0, 0);
  for (const [at, shade] of [[0, '#4d3420'], [0.35, '#8a6238'], [0.62, '#a57a48'], [0.80, '#6e4a2a'], [1, '#2a1a10']]) glaze.addColorStop(at, shade);
  ctx.fillStyle = glaze;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = random() < 0.6 ? 'rgb(50 28 14 / .35)' : 'rgb(214 176 122 / .28)';
    ctx.beginPath();
    ctx.arc(random() * w, random() * h, 1 + random() * 4, 0, 7);
    ctx.fill();
  }
  ctx.strokeStyle = ctx.fillStyle = '#1c2c5e';
  ctx.lineWidth = 9;
  for (const y of [0.42, 0.72]) ctx.strokeRect(-20, h * y, w + 40, 0.5);
  ctx.textAlign = 'center';
  ctx.font = 'italic 700 104px Georgia, serif';
  ctx.fillText('1703', w / 2, h * 0.60);
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.ellipse(w / 2 + side * (190 + i * 34), h * (0.57 + 0.03 * Math.sin(i * 2)), 8, 24, side * 0.7, 0, 7);
    ctx.fill();
  }
});

function checkedCloth() {
  return painted(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e9e5da';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgb(158 32 28 / .62)';
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(i * 44 + 8, 0, 18, h);
      ctx.fillRect(0, i * 44 + 8, w, 18);
    }
    ctx.strokeStyle = '#8f1f1b';
    ctx.lineWidth = 16;
    ctx.strokeRect(0, 0, w, h);
  });
}

const coinFace = () => painted(256, 256, (ctx, w) => {
  ctx.fillStyle = '#a99a72';
  ctx.fillRect(0, 0, w, w);
  ctx.strokeStyle = '#5e5337';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(w / 2, w / 2, 112, 0, 7);
  ctx.stroke();
  ctx.fillStyle = '#4a4028';
  ctx.textAlign = 'center';
  ctx.font = `800 132px ${FONT}`;
  ctx.fillText('1', w / 2, 152);
  ctx.font = `800 40px ${FONT}`;
  ctx.fillText('KROON', w / 2, 200);
});

const handLabel = (name, remark) => painted(512, 256, (ctx, w, h) => {
  ctx.fillStyle = '#efe6cd';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#7d2a1c';
  ctx.lineWidth = 8;
  ctx.strokeRect(16, 16, w - 32, h - 32);
  ctx.fillStyle = '#33241a';
  ctx.textAlign = 'center';
  ctx.font = 'italic 700 104px Georgia, serif';
  ctx.fillText(name, w / 2, 142, w - 70);
  ctx.font = 'italic 500 42px Georgia, serif';
  ctx.fillText(remark, w / 2, 200);
});

const clockFace = () => painted(512, 512, (ctx, w) => {
  ctx.fillStyle = '#f2ecd8';
  ctx.fillRect(0, 0, w, w);
  ctx.translate(w / 2, w / 2);
  ctx.fillStyle = ctx.strokeStyle = '#1e2226';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 62px ${FONT}`;
  for (let hour = 1; hour <= 12; hour++) ctx.fillText(hour, Math.sin((hour / 6) * Math.PI) * 182, -Math.cos((hour / 6) * Math.PI) * 182);
  for (let minute = 0; minute < 60; minute++) {
    ctx.save();
    ctx.rotate((minute / 30) * Math.PI);
    ctx.fillRect(-2, -238, minute % 5 ? 3 : 7, minute % 5 ? 12 : 20);
    ctx.restore();
  }
  for (const [turn, length, width, colour] of [[4 / 12, 100, 15, '#1e2226'], [0.80, 165, 9, '#1e2226'], [0.5, 90, 5, '#a8231f']]) {
    ctx.save();
    ctx.rotate(turn * Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fillRect(-width / 2, -length, width, length + 24);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, 7);
  ctx.fill();
});

// January, with a lake that looks better in the picture.
const calendarSheet = () => painted(720, 900, (ctx, w, h) => {
  ctx.fillStyle = '#efe8d4';
  ctx.fillRect(0, 0, w, h);
  const sky = ctx.createLinearGradient(0, 40, 0, 420);
  sky.addColorStop(0, '#3a6ea0');
  sky.addColorStop(1, '#f0b98a');
  ctx.fillStyle = sky;
  ctx.fillRect(40, 40, w - 80, 400);
  ctx.fillStyle = '#e9eef2';
  ctx.fillRect(40, 330, w - 80, 110);
  const random = makeRandom(1987);
  ctx.fillStyle = '#24402f';
  for (let i = 0; i < 26; i++) {
    const [x, tall] = [40 + random() * (w - 80), 50 + random() * 90];
    ctx.beginPath();
    ctx.moveTo(Math.max(40, x - tall * 0.24), 334);
    ctx.lineTo(x, 334 - tall);
    ctx.lineTo(Math.min(w - 40, x + tall * 0.24), 334);
    ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#a8231f';
  ctx.font = `800 118px ${FONT}`;
  ctx.fillText('1987', w / 2, 550);
  ctx.font = `700 40px ${FONT}`;
  ctx.fillStyle = '#23262b';
  ctx.fillText('JAANUAR', w / 2, 602);
  ctx.font = `600 36px ${FONT}`;
  for (let day = 1; day <= 31; day++) {
    const cell = day + 2;
    const [column, row] = [cell % 7, Math.floor(cell / 7)];
    ctx.fillStyle = column === 6 || day === 1 ? '#a8231f' : '#23262b';
    ctx.fillText(day, 96 + column * 88, 662 + row * 50);
  }
  ctx.strokeStyle = '#24407a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(96 + 2 * 88, 700, 36, 26, -0.15, 0, 7);
  ctx.stroke();
});

// Oil on board, by somebody who liked the pig.
const pigPainting = () => painted(640, 780, (ctx, w, h) => {
  const shape = (colour, x, y, rx, ry, turn = 0) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, turn, 0, 7);
    ctx.fill();
  };
  const ground = ctx.createRadialGradient(w * 0.4, h * 0.3, 40, w / 2, h / 2, h * 0.7);
  ground.addColorStop(0, '#5d7a62');
  ground.addColorStop(1, '#1f3329');
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, w, h);
  shape('#c98a78', w / 2, h * 1.02, 270, 250);
  shape('#d99c88', w / 2, h * 1.00, 230, 215);
  for (const s of [-1, 1]) {
    shape('#c07f6e', w / 2 + s * 150, h * 0.25, 62, 112, s * 0.75);
    shape('#a8604f', w / 2 + s * 146, h * 0.265, 36, 78, s * 0.75);
  }
  shape('#e2a893', w / 2, h * 0.45, 196, 206);
  shape('#ecb9a4', w / 2 - 34, h * 0.36, 118, 84, -0.3);
  for (const s of [-1, 1]) {
    shape('#d98f7c', w / 2 + s * 126, h * 0.53, 46, 40);
    shape('#f6efe2', w / 2 + s * 74, h * 0.385, 25, 21);
    shape('#2b1c16', w / 2 + s * 70, h * 0.39, 15, 17);
    shape('#ffffff', w / 2 + s * 70 - 5, h * 0.38, 5, 5);
  }
  shape('#cf8370', w / 2, h * 0.545, 94, 72);
  shape('#df9a86', w / 2, h * 0.535, 84, 60);
  for (const s of [-1, 1]) shape('#7d3f33', w / 2 + s * 30, h * 0.54, 13, 21, s * 0.15);
  ctx.strokeStyle = '#8d4a3c';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.545, 122, 0.24 * Math.PI, 0.76 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = '#a8231f';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(w / 2, h * 0.80);
    ctx.lineTo(w / 2 + s * 104, h * 0.745);
    ctx.lineTo(w / 2 + s * 104, h * 0.865);
    ctx.fill();
  }
  shape('#7a1613', w / 2, h * 0.803, 24, 27);
  for (const s of [-1, 1]) shape('#f0dfae', w * 0.86 + s * 15, h * 0.925, 12, 25, s * 0.18);
});

const programmes = () => painted(512, 512, (ctx, w) => {
  ctx.fillStyle = '#e8e6dc';
  ctx.fillRect(0, 0, w, w);
  ctx.translate(w / 2, w / 2);
  ctx.fillStyle = '#23303e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 76px ${FONT}`;
  for (let i = 1; i <= 8; i++) ctx.fillText(i, Math.sin((i / 4) * Math.PI) * 196, -Math.cos((i / 4) * Math.PI) * 196);
});

const ENAMEL = [0.035, 0.20, 0.215];
const COTTON = [0.80, 0.77, 0.68];
const GILT = [0.55, 0.36, 0.10];
const ORANGE = [0.86, 0.27, 0.025];
const LEAF = [0.09, 0.20, 0.045];
const WOOL = [0.40, 0.385, 0.35];
const WOOL_RED = [0.42, 0.035, 0.035];
const WOOL_BLUE = [0.035, 0.075, 0.20];
const STEEL = [0.55, 0.56, 0.58];
const WAX = [0.86, 0.79, 0.62];
const STRING = [0.62, 0.52, 0.36];
const DOUGH = [0.30, 0.125, 0.045];
const ICING = [0.88, 0.86, 0.82];

function sock(figure, x, turn, lift) {
  const place = new THREE.Matrix4().makeTranslation(x, lift, 0).multiply(turned(0, turn, 0));
  const inverse = place.clone().invert();
  const local = v3(0, 0, 0);
  const leg = taperedCapsule(v3(-0.004, 0.017, -0.062), v3(0, 0.017, 0.030), 0.047, 0.041);
  const foot = taperedCapsule(v3(0.002, 0.017, 0.038), v3(0.092, 0.017, 0.062), 0.042, 0.036);
  const flat = (shape) => (p) => {
    local.copy(p).applyMatrix4(inverse);
    local.y = 0.017 + (local.y - 0.017) * 2.1;
    return shape(local) * 0.5 - (Math.sin(local.z * 900) + Math.sin(local.x * 900)) * 0.0003;
  };
  const colour = (p) => {
    local.copy(p).applyMatrix4(inverse);
    const fuzz = 0.9 + 0.2 * speckle(p, 240);
    const from = local.z + 0.109;
    const isCuff = from < 0.030;
    const band = !isCuff && from < 0.075 ? [WOOL_RED, WOOL, WOOL_BLUE, WOOL, WOOL_RED][Math.floor((from - 0.030) / 0.009)] : WOOL;
    const isToe = local.x > 0.090 || Math.hypot(local.x + 0.034, local.z - 0.068) < 0.036;
    const ribs = isCuff ? 0.82 + 0.25 * Math.abs(Math.sin(local.x * 420)) : 1;
    return (isToe ? WOOL_RED : band).map((value) => value * fuzz * ribs);
  };
  figure.sculpt(v3(0, 0.017, -0.016).applyMatrix4(place), flat(leg), colour, { across: 96, down: 72, reach: 0.2 });
  figure.sculpt(v3(0.050, 0.017, 0.053).applyMatrix4(place), flat(foot), colour, { across: 84, down: 64, reach: 0.2 });
}

function dogBiscuit() {
  const outline = new THREE.Shape();
  outline.moveTo(0, -0.052);
  outline.bezierCurveTo(0.026, -0.052, 0.030, -0.030, 0.031, -0.010);
  outline.bezierCurveTo(0.036, -0.032, 0.050, -0.040, 0.056, -0.024);
  outline.bezierCurveTo(0.062, -0.004, 0.052, 0.034, 0.031, 0.042);
  outline.bezierCurveTo(0.018, 0.052, -0.018, 0.052, -0.031, 0.042);
  outline.bezierCurveTo(-0.052, 0.034, -0.062, -0.004, -0.056, -0.024);
  outline.bezierCurveTo(-0.050, -0.040, -0.036, -0.032, -0.031, -0.010);
  outline.bezierCurveTo(-0.030, -0.030, -0.026, -0.052, 0, -0.052);
  return withIndex(new THREE.ExtrudeGeometry(outline, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.003, bevelSegments: 4, curveSegments: 16 }));
}

function sparklerWire(work) {
  work.of('metal').add(tube([v3(-0.100, 0.004, 0), v3(0.100, 0.004, 0)], 0.0011, 6, 2), STEEL);
  const coat = (p) => taperedCapsule(v3(-0.010, 0.004, 0), v3(0.098, 0.004, 0), 0.0032, 0.0030)(p) + 0.0007 * speckle(p, 700);
  work.of('matte').sculpt(v3(0.044, 0.004, 0), coat, (p) => mix3([0.20, 0.20, 0.21], [0.36, 0.36, 0.37], speckle(p, 900)), { across: 20, down: 90, reach: 0.09 });
}

const CABLE = [0.018, 0.045, 0.026];
const BULB_GLASS = [0.90, 0.46, 0.13];
const flatly = (points, y = 0.0125) => points.map(([x, z]) => v3(x, y, -z));

// Everything lies on y = 0, in its own size.
const MODELS = {
  kohuke(work) {
    work.printed(wrapper(0.118, 0.042, 0.027), wrapperPrint(), [0.34, 0.15]);
  },
  coffee(work) {
    const [radius, height] = [0.038, 0.105];
    work.of('glossy').add(lathe([[0, 0.001], [radius - 0.004, 0.001], [radius, 0.006], [radius, height - 0.018], [radius - 0.007, height - 0.004], [radius - 0.007, height]]), (p) => mix3([0.018, 0.008, 0.004], [0.10, 0.12, 0.12], step01(height - 0.026, height - 0.022, p.y)));
    work.of('metal').add(lathe([[0, height + 0.012], [radius - 0.006, height + 0.012], [radius - 0.003, height + 0.009], [radius - 0.003, height - 0.004]].reverse()), [0.62, 0.20, 0.12]);
    const label = new THREE.CylinderGeometry(radius + 0.0006, radius + 0.0006, 0.046, 40, 1, true, -1.05, 2.1).translate(0, 0.048, 0);
    work.printed(label, handLabel('Kohv', 'kange'));
    work.of('matte').add(tube([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => v3(Math.sin(i / 8 * Math.PI * 2) * (radius + 0.001), 0.078, Math.cos(i / 8 * Math.PI * 2) * (radius + 0.001))), 0.0014), STRING);
    work.of('metal')
      .add(tube([v3(radius + 0.004, 0.036, 0), v3(radius + 0.005, 0.090, 0), v3(radius + 0.007, 0.138, 0.001)], 0.0024), STEEL)
      .sculpt(v3(radius + 0.006, 0.020, 0), ellipsoid(radius + 0.006, 0.020, 0, 0.0035, 0.021, 0.0125), STEEL, { across: 18, down: 14 });
  },
  socks(work) {
    const wool = work.of('matte');
    sock(wool, -0.030, 0.12, 0);
    sock(wool, 0.022, -0.20, 0.024);
  },
  egg(work) {
    const profile = Array.from({ length: 25 }, (_, i) => {
      const angle = (i / 24) * Math.PI;
      return [0.0215 * Math.sin(angle) * (1 + 0.13 * Math.cos(angle)), -0.0285 * Math.cos(angle)];
    });
    work.of('waxy').add(lathe(profile), (p) => mix3([0.60, 0.36, 0.22], [0.40, 0.20, 0.11], step01(0.62, 0.8, speckle(p, 620))), at(0, 0.0228, 0, LYING));
  },
  bolt(work) {
    const metal = work.of('metal');
    const lying = at(0, 0.012, 0, LYING);
    const thread = Array.from({ length: 34 }, (_, i) => [i % 2 ? 0.0056 : 0.0070, 0.014 + i * 0.00155]);
    metal
      .add(new THREE.CylinderGeometry(0.0135, 0.0135, 0.009, 6), STEEL, lying.clone().multiply(at(0, -0.026, 0)))
      .add(lathe([[0.0068, -0.022], [0.0068, 0.014], ...thread, [0, 0.067]], 22), (p) => mix3(STEEL, [0.30, 0.17, 0.09], step01(0.5, 0.75, speckle(p, 160))), lying)
      .add(new THREE.CylinderGeometry(0.0130, 0.0130, 0.010, 6), [0.46, 0.38, 0.22], lying.clone().multiply(at(0, 0.036, 0)));
  },
  cone(work) {
    const wood = work.of('matte');
    const [length, count] = [0.062, 84];
    wood.sculpt(v3(0, 0.024, 0), ellipsoid(0, 0.024, 0, 0.032, 0.015, 0.015), [0.12, 0.060, 0.026], { across: 18, down: 12 });
    const scale = new THREE.SphereGeometry(1, 10, 7);
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const round = Math.sin(Math.PI * (0.10 + 0.84 * t)) ** 0.75 * 0.0205;
      const angle = i * 2.39996;
      const place = at((t - 0.46) * length, 0.024, 0, turned(angle, 0, 0)).multiply(at(0, round * 0.80, 0, turned(0, 0, 0.62)));
      place.scale(v3(0.0075, 0.0021, 0.0058));
      const shade = 0.75 + 0.5 * ((i * 0.618) % 1);
      wood.add(scale, (p) => mix3([0.13, 0.062, 0.026], [0.33, 0.20, 0.105], step01(0.014, 0.0225, Math.hypot(p.y - 0.024, p.z))).map((value) => value * shade), place);
    }
  },
  apple(work) {
    const colour = (p) => {
      const streak = noise(Math.atan2(p.x, p.z) * 9 + 40, p.y * 60 + 20);
      const blush = step01(-0.035, 0.030, p.x + 0.4 * p.z + (streak - 0.5) * 0.045);
      const skin = mix3([0.50, 0.44, 0.10], [0.48, 0.030, 0.022], blush);
      return mix3(skin, [0.30, 0.22, 0.07], step01(0.016, 0.006, Math.hypot(p.x, p.z)) * step01(0.040, 0.050, p.y));
    };
    work.of('waxy').add(lathe([[0, 0.006], [0.010, 0.0015], [0.018, 0.001], [0.029, 0.010], [0.0365, 0.028], [0.0375, 0.042], [0.033, 0.056], [0.023, 0.0640], [0.013, 0.0635], [0.006, 0.0580], [0, 0.0555]], 48), colour);
    work.of('matte').add(tube([v3(0, 0.054, 0), v3(0.001, 0.066, 0.001), v3(0.005, 0.077, 0.002)], 0.0014), [0.13, 0.07, 0.03]);
  },
  kroon(work) {
    const cloth = new THREE.PlaneGeometry(0.15, 0.15, 24, 24).rotateX(-Math.PI / 2);
    const { position } = cloth.attributes;
    for (let i = 0; i < position.count; i++) position.setY(i, 0.003 + 0.0045 * Math.abs(Math.sin(position.getX(i) * 61 + position.getZ(i) * 23)) * step01(0.02, 0.07, Math.hypot(position.getX(i), position.getZ(i))));
    cloth.computeVertexNormals();
    work.printed(cloth, checkedCloth());
    work.of('metal').add(new THREE.CylinderGeometry(0.0195, 0.0195, 0.0032, 40), [0.42, 0.37, 0.24], at(0, 0.0052, 0));
    work.printed(new THREE.CircleGeometry(0.0188, 40).rotateX(-Math.PI / 2).translate(0, 0.0070, 0), coinFace(), [0.36, 0.75]);
  },
  carrot(work) {
    const body = taperedCapsule(v3(-0.060, 0.0175, 0), v3(0.078, 0.007, 0.010), 0.0165, 0.0032);
    const rings = (p) => body(p) + 0.0009 * step01(0.55, 0.9, noise(p.x * 150 + 40, Math.atan2(p.y - 0.014, p.z) * 1.2 + 20));
    work.of('waxy').sculpt(v3(0.004, 0.0128, 0.003), rings, (p) => mix3(ORANGE, [0.52, 0.17, 0.03], step01(0.55, 0.85, noise(p.x * 150 + 40, Math.atan2(p.y - 0.014, p.z) * 1.2 + 20))), { across: 40, down: 130, reach: 0.12 });
    for (const [lean, rise, z] of [[0, 0.018, 0], [0.4, 0.004, 0.010], [-0.4, 0.008, -0.010], [0.1, -0.004, 0.003]]) work.of('matte').add(tube([v3(-0.070, 0.019, 0), v3(-0.092, 0.022 + rise * 0.5, z * 0.8), v3(-0.118, 0.018 + rise, z * 2 + lean * 0.004)], 0.0019, 6, 12), LEAF);
  },
  sausage(work) {
    const middle = v3(0, 0.018, 0.080);
    const shape = (p) => {
      const turn = Math.max(-0.68, Math.min(0.68, Math.atan2(p.x, middle.z - p.z)));
      return Math.hypot(p.x - Math.sin(turn) * 0.084, p.y - middle.y, p.z - middle.z + Math.cos(turn) * 0.084) - 0.0178 + 0.0006 * speckle(p, 150);
    };
    const cut = (p) => Math.max(shape(p), p.x - 0.052);
    const colour = (p) => (p.x > 0.0515 ? mix3([0.50, 0.17, 0.12], [0.80, 0.62, 0.52], step01(0.60, 0.72, speckle(p, 420))) : mix3([0.27, 0.052, 0.022], [0.16, 0.030, 0.014], step01(0.3, 0.8, speckle(p, 130))));
    work.of('glossy').sculpt(v3(0, 0.018, -0.002), cut, colour, { across: 60, down: 90, reach: 0.12 });
    work.of('matte').add(tube([v3(-0.064, 0.018, 0.013), v3(-0.074, 0.021, 0.015), v3(-0.084, 0.010, 0.022), v3(-0.096, 0.003, 0.014)], 0.0016), STRING);
  },
  // In baking paper, because it goes into the oven next.
  bloodSausage(work) {
    const paper = new THREE.PlaneGeometry(0.235, 0.215, 18, 16).rotateX(-Math.PI / 2);
    const { position } = paper.attributes;
    for (let i = 0; i < position.count; i++) {
      const [x, z] = [position.getX(i), position.getZ(i)];
      position.setY(i, 0.0015 + 0.030 * Math.max(0, Math.hypot(x, z) - 0.098) ** 1.5 * 20 + 0.002 * Math.sin(x * 70 + z * 40));
    }
    paper.computeVertexNormals();
    work.of('matte').add(paper, [0.56, 0.50, 0.39]);
    ringOfSausage(work.of('glossy'), v3(0, 0.022, 0), 0.9, { radius: 0.076 });
  },
  mandarin(work) {
    const shape = (p) => ellipsoid(0, 0.0255, 0, 0.0335, 0.0260, 0.0335)(p) + 0.0022 * step01(0.012, 0, Math.hypot(p.x, p.z)) * step01(0.04, 0.05, p.y) + 0.0005 * speckle(p, 900);
    work.of('waxy').sculpt(v3(0, 0.0255, 0), shape, (p) => mix3([0.90, 0.30, 0.018], [0.72, 0.17, 0.010], speckle(p, 800)), { across: 64, down: 46 });
    const leaf = work.of('waxy');
    leaf.sculpt(v3(0, 0.051, 0), ellipsoid(0, 0.051, 0, 0.0055, 0.0015, 0.0055), LEAF, { across: 12, down: 8 });
    leaf.add(new THREE.SphereGeometry(1, 16, 10), (p) => mix3(LEAF, [0.16, 0.32, 0.08], step01(0, 0.006, Math.abs(p.z - p.x * 0.35 - 0.001))), at(0.021, 0.055, 0.008, turned(0.1, -0.35, 0.22)).scale(v3(0.021, 0.0013, 0.0085)));
  },
  gingerbread(work) {
    work.of('matte').add(dogBiscuit(), (p) => mix3(DOUGH, [0.20, 0.075, 0.025], step01(0.4, 0.8, speckle(p, 260))), at(0, 0.0025, 0, turned(-Math.PI / 2, 0, 0)));
    const icing = work.of('waxy');
    const pipe = (points, radius = 0.0014) => icing.add(tube(flatly(points), radius, 8, 36), ICING);
    pipe([[-0.033, 0.036], [-0.045, 0.022], [-0.052, 0], [-0.049, -0.024]]);
    pipe([[0.033, 0.036], [0.045, 0.022], [0.052, 0], [0.049, -0.024]]);
    pipe([[-0.016, -0.028], [-0.008, -0.036], [0, -0.031], [0.008, -0.036], [0.016, -0.028]]);
    pipe([[0, -0.018], [0, -0.031]]);
    pipe([[-0.022, 0.024], [-0.014, 0.028], [-0.008, 0.024]]);
    pipe([[0.022, 0.024], [0.014, 0.028], [0.008, 0.024]]);
    for (const x of [-0.014, 0.014]) icing.sculpt(v3(x, 0.0115, -0.012), ellipsoid(x, 0.0115, -0.012, 0.0042, 0.0026, 0.0042), ICING, { across: 14, down: 10 });
    for (const x of [-0.0135, 0.0145]) icing.sculpt(v3(x, 0.0138, -0.011), ellipsoid(x, 0.0138, -0.011, 0.0019, 0.0011, 0.0019), [0.03, 0.015, 0.01], { across: 12, down: 8 });
    icing.sculpt(v3(0, 0.0118, 0.015), ellipsoid(0, 0.0118, 0.015, 0.0082, 0.0032, 0.0056), [0.040, 0.018, 0.012], { across: 18, down: 12 });
  },
  candle(work) {
    const lying = at(0, 0.0125, 0, LYING);
    work.of('waxy').add(lathe([[0, -0.070], [0.0118, -0.070], [0.0125, -0.068], [0.0120, 0.056], [0.0085, 0.066], [0.003, 0.070], [0, 0.0705]], 32), (p) => mix3(WAX, [0.66, 0.50, 0.30], step01(-0.045, -0.07, p.x)), lying);
    work.of('matte').add(tube([v3(0.069, 0.0125, 0), v3(0.077, 0.0145, 0.001), v3(0.083, 0.0135, 0.003)], 0.0011), [0.10, 0.09, 0.08]);
    for (const x of [-0.040, -0.034]) work.of('waxy').add(lathe([[0.0129, -0.0022], [0.0134, 0], [0.0129, 0.0022]], 32), WOOL_RED, at(x, 0.0125, 0, LYING));
  },
  sparkler(work) {
    sparklerWire(work);
    work.of('matte').add(new THREE.BoxGeometry(0.050, 0.0065, 0.024), [0.46, 0.045, 0.05], at(-0.078, 0.0035, 0));
    work.of('matte').add(new THREE.BoxGeometry(0.010, 0.0069, 0.0244), [0.80, 0.62, 0.20], at(-0.062, 0.0035, 0));
  },
  cranberries(work) {
    const [half, deep, height] = [0.050, 0.036, 0.044];
    const bark = (p) => mix3([0.50, 0.43, 0.33], [0.10, 0.075, 0.055], step01(0.60, 0.72, noise(p.x * 60 + p.z * 60 + 40, p.y * 420 + 20)));
    for (const s of [-1, 1]) {
      work.of('matte').add(new THREE.BoxGeometry(half * 2, height, 0.003, 24, 12, 1), bark, at(0, height / 2, s * deep));
      work.of('matte').add(new THREE.BoxGeometry(0.003, height, deep * 2, 1, 12, 20), bark, at(s * half, height / 2, 0));
      work.of('matte').add(tube([v3(-half - 0.002, height, s * deep), v3(0, height + 0.001, s * (deep + 0.001)), v3(half + 0.002, height, s * deep)], 0.0026), [0.16, 0.055, 0.025]);
    }
    work.of('matte').add(new THREE.BoxGeometry(half * 2, 0.026, deep * 2), [0.09, 0.008, 0.012], at(0, 0.013, 0));
    const random = makeRandom(17);
    const berry = new THREE.SphereGeometry(1, 14, 10);
    for (let i = 0; i < 92; i++) {
      const [x, z] = [random.range(-1, 1), random.range(-1, 1)];
      const size = random.range(0.0058, 0.0078);
      const heap = 0.030 + 0.020 * (1 - x * x) * (1 - z * z) + random.range(0, 0.005);
      work.of('glossy').add(berry, mix3([0.52, 0.014, 0.018], [0.25, 0.006, 0.014], random()), at(x * (half - 0.008), heap, z * (deep - 0.008)).scale(v3(size, size, size)));
    }
  },
  // Lying on its side. The mouth is at -x, the toe points along z.
  wellington(work) {
    const [RUBBER, SOLE, LINING, PEAT] = [[0.030, 0.062, 0.034], [0.17, 0.095, 0.040], [0.42, 0.34, 0.24], [0.030, 0.018, 0.010]];
    const upright = (p) => v3(p.y - 0.050, 0.13 - p.x, p.z);
    const shaft = taperedCapsule(v3(0, 0.05, -0.035), v3(0, 0.32, -0.045), 0.046, 0.066);
    const foot = blend(0.04, ellipsoid(0, 0.045, 0.062, 0.045, 0.043, 0.088), ellipsoid(0, 0.045, -0.045, 0.040, 0.050, 0.052));
    const outside = blend(0.035, shaft, foot);
    const boot = (p) => {
      const q = upright(p);
      const rib = 0.0016 * step01(0.6, 1, Math.sin(q.y * 330)) * step01(0.075, 0.095, q.y) * step01(0.125, 0.105, q.y);
      return Math.max(outside(q) - rib, q.y - 0.275, 0.004 - q.y);
    };
    const colour = (p) => {
      const q = upright(p);
      if (q.y > 0.270 && Math.hypot(q.x, q.z + 0.045) < 0.054) return LINING;
      if (q.y < 0.022) return SOLE;
      return mix3(RUBBER, PEAT, step01(0.56, 0.74, speckle(p, 34)) * step01(0.20, 0.06, q.y));
    };
    work.of('waxy').sculpt(v3(0.02, 0.050, 0.004), boot, colour, { across: 120, down: 90, reach: 0.30 });
  },
  alarm(work) {
    const [radius, depth, up] = [0.043, 0.036, 0.054];
    const facing = at(0, up, 0, turned(Math.PI / 2, 0, 0));
    const body = [[0, -depth / 2], [radius * 0.86, -depth / 2], [radius, -depth / 2 + 0.006], [radius, depth / 2 - 0.003], [radius - 0.004, depth / 2], [radius - 0.006, depth / 2 - 0.004]];
    work.of('glossy').add(lathe(body, 48), ENAMEL, facing);
    work.of('metal').add(new THREE.TorusGeometry(radius - 0.0025, 0.0024, 10, 48), STEEL, at(0, up, depth / 2 - 0.001));
    work.printed(new THREE.CircleGeometry(radius - 0.004, 48).translate(0, up, depth / 2 - 0.0035), clockFace(), [0.5, 0]);
    for (const s of [-1, 1]) {
      const tilt = turned(0, 0, -s * 0.62);
      const bell = at(s * 0.0235, up + radius - 0.001, 0, tilt);
      work.of('metal').add(lathe([[0.0195, 0.004], [0.0188, 0.010], [0.0130, 0.0175], [0.005, 0.0205], [0, 0.021]], 28), [0.62, 0.46, 0.20], bell);
      work.of('metal').add(lathe([[0, 0.0045], [0.0185, 0.0045]], 28), [0.20, 0.14, 0.06], bell);
      work.of('metal').add(new THREE.CylinderGeometry(0.002, 0.002, 0.012, 8), STEEL, bell.clone().multiply(at(0, 0.001, 0)));
      work.of('metal').add(tube([v3(s * 0.024, up - 0.034, 0.004), v3(s * 0.033, 0.010, 0.010), v3(s * 0.036, 0.003, 0.012)], 0.0032, 9, 12), STEEL);
      work.of('metal').add(new THREE.SphereGeometry(0.0042, 12, 8), STEEL, at(s * 0.036, 0.0042, 0.012));
    }
    work.of('metal').add(tube([v3(-0.0235, up + 0.062, 0), v3(-0.012, up + 0.077, 0), v3(0.012, up + 0.077, 0), v3(0.0235, up + 0.062, 0)], 0.0019, 8, 30), STEEL);
    work.of('metal').add(new THREE.CylinderGeometry(0.0016, 0.0016, 0.020, 8), STEEL, at(0, up + 0.051, 0)).add(new THREE.SphereGeometry(0.0046, 12, 8), STEEL, at(0, up + 0.060, 0));
  },
  // It stands by itself, like a tent.
  calendar(work) {
    const [width, height, lean] = [0.118, 0.148, 0.30];
    for (const s of [1, -1]) {
      const leaf = at(0, 0, s * Math.sin(lean) * height, turned(-s * lean, 0, 0));
      if (s > 0) work.printed(new THREE.PlaneGeometry(width, height).translate(0, height / 2, 0.0012).applyMatrix4(leaf), calendarSheet());
      work.of('matte').add(new THREE.BoxGeometry(width, height, 0.002).translate(0, height / 2, 0), [0.60, 0.55, 0.44], leaf);
    }
    const top = Math.cos(lean) * height;
    for (let i = 0; i < 13; i++) work.of('metal').add(new THREE.TorusGeometry(0.0055, 0.0008, 6, 18).rotateY(Math.PI / 2), [0.75, 0.75, 0.76], at((i - 6) * 0.0082, top, 0));
  },
  // Six rounds of loops, starched.
  doily(work) {
    const cotton = work.of('matte');
    const up = 0.0022;
    const thread = (points, radius = 0.0013) => cotton.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), points.length * 3, radius, 5, true), COTTON);
    const petals = (count, inner, outer, sway) => thread(Array.from({ length: count * 6 }, (_, i) => {
      const [turn, wave] = [(i / (count * 6)) * Math.PI * 2, (i / 6) * Math.PI * 2];
      const radius = (inner + outer) / 2 - ((outer - inner) / 2) * Math.cos(wave);
      return v3(Math.sin(turn + sway * Math.sin(wave)) * radius, up + 0.0012 * Math.sin(wave * 2), Math.cos(turn + sway * Math.sin(wave)) * radius);
    }));
    const ring = (radius, thick = 0.0016) => thread(Array.from({ length: 40 }, (_, i) => v3(Math.sin(i / 20 * Math.PI) * radius, up, Math.cos(i / 20 * Math.PI) * radius)), thick);
    ring(0.006, 0.0022);
    petals(8, 0.007, 0.022, 0.24);
    ring(0.0225);
    petals(16, 0.0225, 0.036, 0.10);
    ring(0.0365, 0.0020);
    petals(12, 0.0365, 0.056, 0.17);
    petals(24, 0.040, 0.057, 0.05);
    ring(0.0575);
    petals(20, 0.057, 0.074, 0.13);
  },
  pigPortrait(work) {
    const [width, height, lean] = [0.112, 0.137, 0.22];
    const place = at(0, 0.0065, 0.012, turned(-lean, 0, 0));
    work.printed(new THREE.PlaneGeometry(width, height).translate(0, height / 2, 0.002).applyMatrix4(place), pigPainting(), [0.45, 0]);
    work.of('matte').add(new THREE.BoxGeometry(width, height, 0.003).translate(0, height / 2, 0), [0.16, 0.10, 0.06], place);
    const carved = (p) => mix3(GILT, [0.26, 0.14, 0.04], speckle(p, 190));
    for (const s of [-1, 1]) {
      work.of('waxy').add(new THREE.CylinderGeometry(0.0075, 0.0075, width + 0.018, 12, 20).rotateZ(Math.PI / 2).translate(0, height / 2 + s * height / 2, 0), carved, place);
      work.of('waxy').add(new THREE.CylinderGeometry(0.0075, 0.0075, height + 0.004, 12, 20).translate(s * width / 2, height / 2, 0), carved, place);
      for (const t of [-1, 1]) work.of('waxy').add(new THREE.SphereGeometry(0.0095, 14, 10).translate(s * width / 2, height / 2 + t * height / 2, 0), carved, place);
    }
    work.of('matte').add(new THREE.BoxGeometry(0.022, 0.115, 0.0025).translate(0, 0.0575, 0), [0.16, 0.10, 0.06], at(0, 0.001, -0.056, turned(0.26, 0, 0)));
  },
  knob(work) {
    work.of('glossy').add(lathe([[0, 0.0005], [0.0330, 0.0005], [0.0345, 0.002], [0.0345, 0.006], [0.0335, 0.0075], [0, 0.0075]], 56), [0.70, 0.69, 0.64]);
    work.printed(new THREE.CircleGeometry(0.0332, 56).rotateX(-Math.PI / 2).translate(0, 0.0078, 0), programmes(), [0.3, 0]);
    work.of('metal').add(lathe([[0.0200, 0.0076], [0.0200, 0.0105], [0.0190, 0.0112], [0, 0.0112]], 48), STEEL);
    work.of('glossy').add(new THREE.BoxGeometry(0.0095, 0.015, 0.0385, 2, 4, 8), [0.030, 0.034, 0.042], at(0, 0.0185, 0));
    work.of('glossy').add(new THREE.BoxGeometry(0.0022, 0.0006, 0.013), [0.75, 0.10, 0.06], at(0, 0.0262, -0.012));
  },
  sourCream(work) {
    const [cream, glass, lid] = [[0.80, 0.77, 0.68], [0.60, 0.68, 0.66], [0.50, 0.055, 0.045]];
    work.of('glossy').add(lathe([[0, 0.001], [0.036, 0.001], [0.040, 0.005], [0.041, 0.084], [0, 0.084]], 48), cream);
    work.of('glossy').add(lathe([[0.041, 0.084], [0.041, 0.096], [0.034, 0.106], [0.034, 0.112], [0, 0.112]], 48), glass);
    work.of('waxy').add(lathe([[0.0372, 0.106], [0.0380, 0.108], [0.0380, 0.121], [0.0365, 0.123], [0, 0.123]], 48), lid);
    work.printed(new THREE.CylinderGeometry(0.0416, 0.0416, 0.046, 24, 1, true, -0.95, 1.9).translate(0, 0.048, 0), handLabel('Hapukoor', 'rekvisiit'));
  },
  bowl(work) {
    addBowl(work.of('glossy'), GLAZES.honey, placedBowl(0, 0.001, 0, { size: 0.78 }), 72);
  },
  // A grain as anybody knows it, only far too large.
  goldenGrain(work) {
    const body = ellipsoid(0, 0.021, 0, 0.021, 0.021, 0.046);
    const shape = (p) => body(p) + 0.006 * step01(0.0045, 0, Math.abs(p.x)) * step01(0.022, 0.034, p.y) + 0.0006 * Math.sin(p.z * 700 + 3 * noise(p.x * 90, p.z * 60));
    work.of('metal').sculpt(v3(0, 0.021, 0), shape, (p) => mix3([0.95, 0.58, 0.12], [0.62, 0.30, 0.05], step01(0.034, 0.046, p.z)), { across: 72, down: 48, reach: 0.1 });
  },
  // Something in a cloth. What it is has to be told.
  bundle(work) {
    const body = ellipsoid(0, 0.040, 0, 0.066, 0.042, 0.060);
    const gathers = (p) => 0.0055 * Math.sin(Math.atan2(p.x, p.z) * 11 + 2 * noise(p.y * 60, 4)) * step01(0.030, 0.080, p.y);
    const neck = taperedCapsule(v3(0, 0.060, 0), v3(0, 0.092, 0), 0.034, 0.013);
    const cloth = (p) => {
      const [u, w] = [Math.atan2(p.x, p.z) * 0.075, p.y + 0.4 * Math.hypot(p.x, p.z)];
      const stripe = (v) => (((v * 78) % 1) + 1) % 1 < 0.5;
      return stripe(u) && stripe(w) ? [0.34, 0.035, 0.035] : stripe(u) || stripe(w) ? [0.50, 0.26, 0.24] : [0.60, 0.56, 0.48];
    };
    work.of('matte').sculpt(v3(0, 0.045, 0), (p) => Math.max(blend(0.03, body, neck)(p) - gathers(p), -p.y), cloth, { across: 110, down: 60, reach: 0.2 });
    for (const [x, z] of [[1, 0.35], [-1, -0.25], [0.3, -1], [-0.35, 1]]) {
      const tip = v3(x * 0.058, 0.112, z * 0.050);
      const ear = blend(0.008, taperedCapsule(v3(0, 0.094, 0), v3(x * 0.030, 0.116, z * 0.026), 0.009, 0.013), taperedCapsule(v3(x * 0.030, 0.116, z * 0.026), tip, 0.013, 0.004));
      work.of('matte').sculpt(v3(x * 0.030, 0.114, z * 0.026), (p) => ear(p) + 0.0015 * Math.sin(p.x * 260 + p.z * 190), cloth, { across: 24, down: 20, reach: 0.1 });
    }
  },
  rye(work) {
    const bag = blend(0.02, ellipsoid(0, 0.040, 0, 0.050, 0.044, 0.042), ellipsoid(0.012, 0.022, 0.008, 0.052, 0.026, 0.044));
    const weave = (p) => mix3([0.34, 0.27, 0.17], [0.23, 0.175, 0.105], speckle(p, 420));
    const mouth = (p) => Math.hypot(p.x, p.z) < 0.030 && p.y > 0.058;
    work.of('matte').sculpt(v3(0, 0.040, 0), (p) => Math.max(bag(p) - 0.0035 * noise(p.x * 60, p.y * 60 + p.z * 40), -p.y, p.y - 0.074), (p) => (mouth(p) ? [0.20, 0.15, 0.08] : weave(p)), { across: 64, down: 44, reach: 0.15 });
    work.of('matte').add(new THREE.TorusGeometry(0.031, 0.0085, 8, 30).rotateX(Math.PI / 2).scale(1, 0.8, 0.94), weave, at(0, 0.074, 0));
    const random = makeRandom(1905);
    const grain = new THREE.SphereGeometry(1, 7, 5);
    for (let i = 0; i < 130; i++) {
      const spilled = i < 22;
      const [turn, out] = [random() * Math.PI * 2, Math.sqrt(random()) * 0.027];
      const [x, y, z] = spilled ? [0.055 + random() * 0.04, 0.0016, -0.015 + random() * 0.055] : [Math.cos(turn) * out, 0.079 - out * 0.16 + random() * 0.002, Math.sin(turn) * out];
      work.of('matte').add(grain, mix3([0.42, 0.30, 0.15], [0.27, 0.20, 0.11], random()), at(x, y, z, turned(0, random() * 6, 0)).scale(v3(0.0014, 0.0014, 0.0036)));
    }
  },
  // Round, and not quite the shape of coins.
  devilsGold(work) {
    const fur = (p) => 0.007 * noise(p.x * 170 + 20, p.y * 150 + p.z * 160);
    const brim = (p) => Math.hypot(Math.hypot(p.x, p.z) - 0.060, (p.y - 0.040) * 0.75) - 0.013;
    const crown = ellipsoid(0, 0.034, 0, 0.062, 0.036, 0.062);
    work.of('matte').sculpt(v3(0, 0.034, 0), (p) => Math.max(crown(p), -p.y, p.y - 0.046), [0.085, 0.066, 0.050], { across: 48, down: 26, reach: 0.15 });
    const RING = 30;
    for (let i = 0; i < RING; i++) {
      const turn = (i / RING) * Math.PI * 2;
      const middle = v3(Math.cos(turn) * 0.060, 0.044, Math.sin(turn) * 0.060);
      const tuft = ellipsoid(middle.x, middle.y, middle.z, 0.013, 0.016, 0.013);
      work.of('matte').sculpt(middle, (p) => Math.min(tuft(p), brim(p) + 0.006) - fur(p), [0.125, 0.092, 0.064], { across: 14, down: 10, reach: 0.05 });
    }
    const random = makeRandom(13);
    const lump = new THREE.SphereGeometry(1, 16, 12);
    for (let i = 0; i < 17; i++) {
      const turn = i * 2.4;
      const out = i < 3 ? 0.014 : i < 10 ? 0.026 : 0.042;
      const y = i < 3 ? 0.073 : i < 10 ? 0.062 : 0.050;
      const size = random.range(0.0125, 0.0155);
      work.of('metal').add(lump, mix3([0.98, 0.62, 0.14], [0.66, 0.35, 0.06], random()), at(Math.cos(turn) * out, y, Math.sin(turn) * out, turned(random() * 3, random() * 3, 0)).scale(v3(size, size * 0.86, size * 1.08)));
    }
  },
  jug(work) {
    const profile = [[0, 0.001], [0.044, 0.001], [0.050, 0.005], [0.066, 0.040], [0.073, 0.074], [0.069, 0.106], [0.053, 0.136], [0.041, 0.156], [0.039, 0.176], [0.044, 0.196], [0.046, 0.200], [0.043, 0.202], [0.036, 0.194], [0.033, 0.170], [0.034, 0.150], [0, 0.146]];
    const curve = new THREE.CatmullRomCurve3(profile.map(([radius, y]) => v3(radius, y, 0)));
    const turnedOnWheel = new THREE.LatheGeometry(curve.getPoints(90).map(({ x, y }) => new THREE.Vector2(Math.max(0, x), y)), 72).rotateY(Math.PI);
    work.printed(turnedOnWheel, jugGlaze(), [0.24, 0]);
    work.of('glossy').add(tube([v3(0.040, 0.182, 0), v3(0.066, 0.190, 0), v3(0.094, 0.166, 0), v3(0.098, 0.122, 0), v3(0.082, 0.088, 0), v3(0.066, 0.078, 0)], 0.0085, 12, 60), (p) => mix3([0.20, 0.105, 0.045], [0.10, 0.048, 0.022], speckle(p, 90)));
  },
  // Wound up by somebody who meant well.
  lights(work) {
    const random = makeRandom(5);
    const loops = 4;
    const around = (t) => {
      const angle = t * loops * Math.PI * 2;
      const radius = 0.056 + 0.010 * Math.sin(t * 37) + 0.006 * Math.sin(angle * 2 + t * 9);
      return v3(Math.cos(angle) * radius * 1.15, 0.006 + 0.020 * t + 0.004 * Math.sin(angle * 3), Math.sin(angle) * radius);
    };
    work.of('waxy').add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 90 }, (_, i) => around(i / 89))), 260, 0.0021, 6), CABLE);
    work.of('waxy').add(tube([around(1), v3(0.088, 0.018, 0.022), v3(0.100, 0.006, 0.048), v3(0.082, 0.004, 0.066)], 0.0021, 6), CABLE);
    work.of('waxy').add(new THREE.CylinderGeometry(0.0085, 0.0065, 0.022, 16), CABLE, at(0.076, 0.0085, 0.074, turned(Math.PI / 2, 0, 0.9)));
    for (let i = 0; i < 13; i++) {
      const foot = around((i + 0.4) / 13);
      const out = v3(foot.x, 0.012 + random.range(-0.02, 0.05), foot.z).normalize().multiplyScalar(i % 3 ? 1 : -0.8).setY(random.range(0.2, 0.9)).normalize();
      const upright = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), out));
      work.of('waxy').add(lathe([[0, 0], [0.0042, 0], [0.0046, 0.011], [0, 0.011]], 14), CABLE, at(foot.x, foot.y, foot.z, upright));
      work.of('glossy').add(lathe([[0.0038, 0.010], [0.0062, 0.016], [0.0078, 0.023], [0.0066, 0.030], [0.0034, 0.034], [0, 0.0348]], 18), (p) => mix3(BULB_GLASS, [0.95, 0.66, 0.26], step01(0.6, 1, speckle(p, 90))), at(foot.x, foot.y, foot.z, upright));
    }
  },
  // Out of its packet, in somebody's hand.
  bareSparkler: sparklerWire,
};

// Built when somebody first wants to see one, and copied from then on.
export class ThingModels {
  constructor(surface) {
    this.surface = surface;
    this.built = new Map();
  }

  of(id) {
    if (!this.built.has(id)) {
      const work = new Sculpture(this.surface);
      MODELS[id](work);
      this.built.set(id, work.finish());
    }
    return this.built.get(id).clone();
  }
}

// Laid on the snow, which is never quite level.
export function napkin(surface, size = 0.46) {
  const work = new Sculpture(surface);
  const cloth = new THREE.PlaneGeometry(size, size, 30, 30).rotateX(-Math.PI / 2);
  const { position } = cloth.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, z] = [position.getX(i), position.getZ(i)];
    position.setY(i, 0.010 * noise(x * 14 + 20, z * 14 + 20) - 0.030 * step01(0.16, 0.33, Math.hypot(x, z)));
  }
  cloth.computeVertexNormals();
  work.printed(cloth, checkedCloth());
  return work.finish();
}

export function tyre(surface, radius = 0.285, width = 0.155) {
  const work = new Sculpture(surface);
  const half = width / 2;
  const rubber = [0.011, 0.011, 0.012];
  work.of('matte').add(lathe([[radius * 0.60, -half * 0.80], [radius * 0.80, -half], [radius * 0.955, -half * 0.86], [radius, -half * 0.55], [radius, half * 0.55], [radius * 0.955, half * 0.86], [radius * 0.80, half], [radius * 0.60, half * 0.80]], 72), rubber);
  for (let i = 0; i < 60; i++) for (const s of [-1, 1]) work.of('matte').add(new THREE.BoxGeometry(0.010, half * 0.60, 0.016), rubber, turned(0, (i + (s > 0) / 2) / 60 * Math.PI * 2, 0).multiply(at(radius + 0.001, s * half * 0.42, 0, turned(s * 0.35, 0, 0))));
  work.of('waxy').add(lathe([[radius * 0.62, half * 0.84], [radius * 0.55, half * 0.72], [radius * 0.52, half * 0.18], [radius * 0.42, half * 0.40], [0.075, half * 0.52], [0.060, half * 0.34], [0.020, half * 0.30]], 64), (p) => mix3([0.30, 0.31, 0.32], [0.20, 0.10, 0.05], step01(0.68, 0.84, speckle(p, 46))));
  for (let i = 0; i < 4; i++) work.of('metal').add(new THREE.CylinderGeometry(0.009, 0.009, 0.014, 6), STEEL, at(Math.cos(i * Math.PI / 2 + 0.4) * 0.047, half * 0.40, Math.sin(i * Math.PI / 2 + 0.4) * 0.047));
  for (let i = 0; i < 8; i++) work.of('matte').add(new THREE.CylinderGeometry(0.0125, 0.0125, 0.002, 18), [0.012, 0.012, 0.012], at(Math.cos(i * Math.PI / 4) * radius * 0.435, half * 0.40, Math.sin(i * Math.PI / 4) * radius * 0.435));
  return work.finish();
}

export function ropeCoil(surface) {
  const work = new Sculpture(surface);
  const random = makeRandom(8);
  const points = Array.from({ length: 78 }, (_, i) => {
    const turn = (i / 13) * Math.PI * 2;
    const radius = 0.070 + 0.014 * Math.sin(i * 0.31) + random.range(-0.003, 0.003);
    return v3(Math.cos(turn) * radius * 1.25, 0.010 + 0.0072 * Math.floor(i / 13) + random.range(0, 0.003), Math.sin(turn) * radius);
  });
  points.push(v3(0.13, 0.016, 0.05), v3(0.165, 0.009, 0.085));
  work.of('matte').add(tube(points, 0.0072, 8, 620), (p) => (Math.sin(Math.atan2(p.z, p.x) * 46 + Math.hypot(p.x, p.z) * 260 + p.y * 300) > 0.1 ? [0.05, 0.13, 0.36] : [0.55, 0.52, 0.45]));
  work.of('metal').add(new THREE.TorusGeometry(0.017, 0.0042, 9, 24, 4.6), STEEL, at(0.178, 0.009, 0.097, turned(-Math.PI / 2, 0, 0.6)));
  return work.finish();
}

export function oneMitten(surface) {
  const work = new Sculpture(surface);
  const shape = (p) => {
    const flat = v3(p.x, 0.016 + (p.y - 0.016) * 2.3, p.z);
    return blend(0.018, taperedCapsule(v3(0, 0.016, 0.055), v3(0, 0.016, -0.045), 0.034, 0.038), taperedCapsule(v3(0.026, 0.016, 0.015), v3(0.056, 0.016, -0.020), 0.014, 0.013))(flat) * 0.45;
  };
  const colour = (p) => {
    const fuzz = 0.85 + 0.3 * speckle(p, 260);
    const isStar = (Math.abs((p.x * 95) % 1) + Math.abs((p.z * 95) % 1)) % 1 < 0.42;
    const base = p.z > 0.052 ? (Math.sin(p.z * 520) > 0 ? WOOL_BLUE : ICING.map((value) => value * 0.6)) : isStar ? ICING.map((value) => value * 0.62) : WOOL_RED;
    return base.map((value) => value * fuzz);
  };
  work.of('matte').sculpt(v3(0, 0.016, 0), shape, colour, { across: 110, down: 80, reach: 0.16 });
  return work.finish();
}
