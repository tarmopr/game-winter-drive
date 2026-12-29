import * as THREE from 'three';
import { villageMaterial } from './lighting.js';
import { makeSignMaterial } from './kit.js';
import { Figure, v3, ellipsoid, taperedCapsule } from './sculpt.js';
import { clamp, valueNoise } from './util.js';

const LENGTH = 5;
const HALF_WIDTH = 0.98;
const ROOF = 2.46;
const FLOOR = 0.42;
const BEVEL = 0.09;
const WHEEL_RADIUS = 0.36;
const AXLES = [1.55, -1.45];
const HATCH = { back: -1.78, front: 0.52, bottom: 1.20, top: 2.14 };
const SHELF_AT = 0.24;
const CREASE = Math.cos(0.7);
const CREAM = '#d8ccae';
const GREEN = '#24524a';
const RED = '#a8352a';
const FONT = '"Overpass", Arial, sans-serif';
const BULB = new THREE.Color(1.0, 0.62, 0.28);

export const VAN_BOX = { centre: v3(0, 1.45, 0), half: v3(0.92, 0.98, 2.38) };
export const HATCH_LAMP = v3(1.02, 2.06, (HATCH.back + HATCH.front) / 2);
export const KEEPER_AT = v3(0.60, 0.16, -0.42);

const speckle = (x, y) => 0.5 + 0.5 * valueNoise(x, y);
const canvasOf = (width, height) => Object.assign(document.createElement('canvas'), { width, height });

function textureOf(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// Shapes are drawn from the side with the nose to the left, so that extruding them builds towards the hatch.
function profile() {
  const shape = new THREE.Shape();
  const to = (z, y) => shape.lineTo(-z, y);
  shape.moveTo(-1.18, ROOF);
  shape.quadraticCurveTo(-1.32, ROOF, -1.36, ROOF - 0.12);
  to(1.66, 1.46);
  shape.quadraticCurveTo(-1.70, 1.38, -1.80, 1.36);
  to(2.26, 1.24);
  shape.quadraticCurveTo(-2.46, 1.20, -2.47, 1.00);
  to(2.48, 0.52);
  shape.quadraticCurveTo(-2.48, FLOOR, -2.38, FLOOR);
  for (const axle of AXLES) {
    to(axle + 0.45, FLOOR);
    shape.absarc(-axle, WHEEL_RADIUS + 0.03, 0.44, Math.PI, 0, true);
    to(axle - 0.45, FLOOR);
  }
  to(-2.38, FLOOR);
  shape.quadraticCurveTo(2.48, FLOOR, 2.48, 0.54);
  to(-2.46, ROOF - 0.20);
  shape.quadraticCurveTo(2.46, ROOF, 2.26, ROOF);
  return shape;
}

function hatchHole() {
  const { back, front, bottom, top } = HATCH;
  const r = 0.07;
  const hole = new THREE.Path();
  hole.moveTo(-front + r, bottom);
  hole.lineTo(-back - r, bottom);
  hole.absarc(-back - r, bottom + r, r, -Math.PI / 2, 0, false);
  hole.lineTo(-back, top - r);
  hole.absarc(-back - r, top - r, r, 0, Math.PI / 2, false);
  hole.lineTo(-front + r, top);
  hole.absarc(-front + r, top - r, r, Math.PI / 2, Math.PI, false);
  hole.lineTo(-front, bottom + r);
  hole.absarc(-front + r, bottom + r, r, Math.PI, Math.PI * 1.5, false);
  return hole;
}

// Rounds the shading over gentle edges and keeps the sharp ones.
function smoothGentleEdges(geometry) {
  const { position } = geometry.attributes;
  const count = position.count;
  const faces = [];
  const around = new Map();
  const keyOf = (i) => [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 2000)).join();
  const corner = (i) => v3().fromBufferAttribute(position, i);
  for (let i = 0; i < count; i += 3) {
    const a = corner(i);
    const area = corner(i + 1).sub(a).cross(corner(i + 2).sub(a));
    const face = { area, direction: area.clone().normalize() };
    faces.push(face);
    for (let k = 0; k < 3; k++) {
      const key = keyOf(i + k);
      if (!around.has(key)) around.set(key, []);
      around.get(key).push(face);
    }
  }
  const normals = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const own = faces[Math.floor(i / 3)].direction;
    const sum = v3();
    for (const { area, direction } of around.get(keyOf(i))) if (direction.dot(own) > CREASE) sum.add(area);
    sum.normalize().toArray(normals, i * 3);
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return geometry;
}

// The livery holds the hatch side in its upper half and the other side in its lower half.
function paintUv(geometry) {
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i += 3) {
    const isHatchSide = position.getX(i) + position.getX(i + 1) + position.getX(i + 2) > 0;
    for (let k = i; k < i + 3; k++) {
      const along = 0.5 + ((isHatchSide ? -1 : 1) * position.getZ(k)) / LENGTH;
      uv.setXY(k, along, clamp(position.getY(k) / 2.5, 0.002, 0.998) * 0.5 + (isHatchSide ? 0.5 : 0));
    }
  }
  return geometry;
}

function shell(shape, from, to) {
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: to - from - BEVEL * 2, bevelThickness: BEVEL, bevelSize: BEVEL, bevelOffset: -BEVEL, bevelSegments: 4, curveSegments: 10 });
  geometry.translate(0, 0, from + BEVEL).rotateY(Math.PI / 2);
  return paintUv(smoothGentleEdges(geometry));
}

function livery() {
  const width = 2048;
  const half = 1024;
  const canvas = canvasOf(width, half * 2);
  const ctx = canvas.getContext('2d');
  const perMetre = half / 2.5;
  for (const isHatchSide of [true, false]) {
    ctx.save();
    ctx.translate(0, isHatchSide ? 0 : half);
    const at = (y) => half - y * perMetre;
    const along = (z) => width * (0.5 + ((isHatchSide ? -1 : 1) * z) / LENGTH);
    ctx.fillStyle = CREAM;
    ctx.fillRect(0, 0, width, half);
    ctx.fillStyle = GREEN;
    ctx.fillRect(0, at(1.06), width, half);
    ctx.fillStyle = RED;
    ctx.fillRect(0, at(1.12), width, 0.035 * perMetre);
    ctx.strokeStyle = 'rgba(20,24,22,.55)';
    ctx.lineWidth = 3;
    const [doorBack, doorFront] = [along(0.72), along(1.62)];
    ctx.strokeRect(Math.min(doorBack, doorFront), at(2.24), Math.abs(doorFront - doorBack), at(0.50) - at(2.24));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = CREAM;
    ctx.font = `800 ${0.20 * perMetre}px ${FONT}`;
    ctx.fillText('LEIB · PIIM · SAI · VORST', along(-0.62), at(0.90), 2.5 * perMetre);
    if (!isHatchSide) {
      ctx.fillStyle = GREEN;
      ctx.font = `800 ${0.44 * perMetre}px ${FONT}`;
      ctx.fillText('KAUPLUSAUTO', along(-0.88), at(1.86), 2.7 * perMetre);
      ctx.fillStyle = RED;
      ctx.font = `700 ${0.19 * perMetre}px ${FONT}`;
      ctx.fillText('Kes ees, see mees!', along(-0.88), at(1.42), 2.6 * perMetre);
    }
    for (let i = 0; i < 2600; i++) {
      const y = 0.4 + speckle(i * 1.7, 4) ** 2 * 1.3;
      const z = (speckle(i * 3.1, 21) * 7.3) % 1;
      ctx.fillStyle = `rgba(${i % 3 ? '196,204,214' : '84,72,60'},${0.02 + 0.06 * speckle(i, 40)})`;
      ctx.beginPath();
      ctx.ellipse(z * width, at(y), 6 + 26 * speckle(i * 0.9, 60), 3 + 9 * speckle(i * 1.1, 80), 0, 0, 7);
      ctx.fill();
    }
    ctx.restore();
  }
  return textureOf(canvas);
}

const JARS = ['#8e2f20', '#5f7a2c', '#b9742a', '#7a1f38', '#c9b27a'];
const PACKETS = ['#c84a35', '#2f6f96', '#e0b33e', '#e6e0cf', '#4d8a52', '#8b4a7a'];

function shelves() {
  const canvas = canvasOf(1536, 640);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#7c5a38';
  ctx.fillRect(0, 0, 1536, 640);
  for (let x = 0; x < 1536; x += 48) {
    ctx.fillStyle = x % 96 ? 'rgba(0,0,0,.10)' : 'rgba(255,230,190,.07)';
    ctx.fillRect(x, 0, 46, 640);
  }
  const random = (i, k) => speckle(i * 1.37 + 3, k * 7.7 + 5);
  const shelfAt = [205, 410, 625];
  const jar = (x, base, i) => {
    ctx.fillStyle = JARS[i % JARS.length];
    ctx.beginPath();
    ctx.roundRect(x, base - 104, 62, 104, 12);
    ctx.fill();
    ctx.fillStyle = '#d9d2bf';
    ctx.fillRect(x + 6, base - 116, 50, 16);
    ctx.fillRect(x + 6, base - 70, 50, 34);
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.fillRect(x + 8, base - 96, 7, 84);
  };
  const packet = (x, base, i) => {
    const height = 84 + 62 * random(i, 2);
    ctx.fillStyle = PACKETS[(i * 5) % PACKETS.length];
    ctx.fillRect(x, base - height, 58, height);
    ctx.fillStyle = 'rgba(255,250,235,.8)';
    ctx.fillRect(x + 8, base - height * 0.72, 42, height * 0.26);
  };
  const loaf = (x, base) => {
    ctx.fillStyle = '#4a2814';
    ctx.beginPath();
    ctx.roundRect(x, base - 72, 128, 72, [34, 34, 6, 6]);
    ctx.fill();
    ctx.fillStyle = 'rgba(214,160,96,.5)';
    for (let k = 0; k < 3; k++) ctx.fillRect(x + 24 + k * 32, base - 66, 6, 32);
  };
  shelfAt.forEach((base, row) => {
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.fillRect(0, base - 178, 1536, 26);
    for (let x = 20, i = row * 31; x < 1480; i++) {
      const isEmptyShelf = row === 1 && x > 930;
      if (isEmptyShelf) break;
      if (row === 0) { jar(x, base, i); x += 72 + 18 * random(i, 1); }
      else if (row === 1) { packet(x, base, i); x += 66 + 14 * random(i, 3); }
      else { loaf(x, base); x += 142; }
    }
    ctx.fillStyle = '#c79a62';
    ctx.fillRect(0, base, 1536, 15);
  });
  ctx.fillStyle = '#efe6cf';
  ctx.fillRect(985, 262, 480, 96);
  ctx.fillStyle = '#8b2318';
  ctx.font = `800 62px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('KOHUKE: OTSAS', 1225, 333, 440);
  return textureOf(canvas);
}

function rearDoors() {
  const canvas = canvasOf(832, 896);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, 832, 896);
  ctx.fillStyle = GREEN;
  ctx.fillRect(0, 598, 832, 298);
  ctx.fillStyle = RED;
  ctx.fillRect(0, 584, 832, 15);
  ctx.strokeStyle = 'rgba(20,24,22,.7)';
  ctx.lineWidth = 5;
  ctx.strokeRect(12, 12, 808, 872);
  ctx.beginPath();
  ctx.moveTo(416, 12);
  ctx.lineTo(416, 884);
  ctx.stroke();
  ctx.fillStyle = '#10151c';
  for (const x of [80, 476]) {
    ctx.beginPath();
    ctx.roundRect(x, 90, 276, 220, 26);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(416, 440);
  ctx.rotate(-0.045);
  ctx.fillStyle = '#efe6cf';
  ctx.fillRect(-250, -62, 500, 124);
  ctx.fillStyle = '#231a12';
  ctx.font = `800 78px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KOHE TAGASI', 0, 6, 460);
  ctx.restore();
  ctx.fillStyle = '#eceae2';
  ctx.fillRect(256, 700, 320, 74);
  ctx.fillStyle = '#101010';
  ctx.font = `800 62px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('100 LEB', 416, 759);
  return canvas;
}

function awningCloth() {
  const canvas = canvasOf(512, 64);
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 ? '#e2d8bf' : RED;
    ctx.fillRect(i * 32, 0, 32, 64);
  }
  return textureOf(canvas);
}

// Cloth that hangs from the top of the hatch and ends in scallops.
function awning(width) {
  const columns = 64;
  const rows = 9;
  const geometry = new THREE.PlaneGeometry(1, 1, columns, rows);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const across = position.getX(i);
    const down = 0.5 - position.getY(i);
    const isValance = down > 0.80;
    const out = isValance ? 0.80 : down;
    const scallop = 0.55 + 0.45 * Math.abs(Math.sin(across * Math.PI * 8));
    const drop = isValance ? ((down - 0.80) / 0.20) * 0.12 * scallop : 0;
    position.setXYZ(i, out * 0.98, -0.12 * out - 0.025 * Math.sin(out * 4) - drop, -across * width);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function snowCap() {
  const geometry = new THREE.PlaneGeometry(1, 1, 26, 54).rotateX(-Math.PI / 2);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i) * 2;
    const v = position.getZ(i) * 2;
    const edge = Math.max(0, 1 - Math.max(Math.abs(u), Math.abs(v)) ** 7);
    const lumps = 0.8 + 0.45 * speckle(u * 3 + 11, v * 6 + 11);
    position.setXYZ(i, u * 0.94, ROOF - 0.03 + 0.15 * Math.sqrt(edge) * lumps, -0.55 + v * 1.86);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function goods() {
  const figure = new Figure();
  const crust = (p) => [0.20, 0.085, 0.030].map((c) => c * (0.75 + 0.5 * speckle(p.x * 50 + 9, p.z * 50 + 9)));
  for (const [z, turn] of [[-1.50, 0], [-1.28, 0.03], [0.22, -0.02]]) figure.sculpt(v3(0.84 + turn, 1.31, z), ellipsoid(0.84 + turn, 1.31, z, 0.150, 0.075, 0.085), crust, { across: 24, down: 14 });
  for (const z of [0.02, 0.12, 0.23, 0.35]) figure.sculpt(v3(0.46, 1.93, z), taperedCapsule(v3(0.46, 2.06, z), v3(0.46, 1.80 + 0.04 * Math.sin(z * 40), z), 0.026, 0.030), [0.26, 0.045, 0.030], { across: 12, down: 18 });
  figure.add(new THREE.BoxGeometry(0.24, 0.10, 0.20).translate(0.82, 1.285, -1.02), [0.30, 0.31, 0.32]);
  figure.add(new THREE.CylinderGeometry(0.10, 0.12, 0.025, 20).translate(0.82, 1.355, -1.02), [0.42, 0.43, 0.44]);
  return figure;
}

function fittings() {
  const steel = [0.26, 0.27, 0.28];
  const dark = [0.018, 0.019, 0.021];
  const box = (w, h, d, x, y, z, color) => [new THREE.BoxGeometry(w, h, d).translate(x, y, z), color];
  const figure = new Figure();
  const parts = [
    box(1.90, 0.15, 0.14, 0, 0.50, 2.53, steel),
    box(1.90, 0.13, 0.12, 0, 0.50, -2.53, steel),
    box(1.04, 0.34, 0.03, 0, 0.86, 2.485, dark),
    box(1.70, 0.30, 4.5, 0, 0.36, 0, dark),
    box(0.34, 0.035, 2.36, 0.94, 1.215, -0.63, [0.28, 0.17, 0.085]),
    ...[0, 1, 2, 3].map((i) => box(1.00, 0.022, 0.02, 0, 0.74 + i * 0.08, 2.505, steel)),
    ...[1, -1].map((side) => box(0.05, 0.24, 0.13, side * 1.16, 1.62, 1.56, dark)),
    ...[1, -1].map((side) => box(0.16, 0.02, 0.02, side * 1.07, 1.62, 1.54, dark)),
  ];
  for (const [geometry, color] of parts) figure.add(geometry, color);
  for (const side of [1, -1]) figure.add(new THREE.TorusGeometry(0.135, 0.020, 10, 28).translate(side * 0.72, 0.86, 2.49), steel);
  return figure;
}

function wheel(material) {
  const outline = [[0, 0.02], [0.10, 0.035], [0.20, 0.02], [0.215, 0.05], [0.225, 0.075], [0.30, 0.095], [0.345, 0.075], [WHEEL_RADIUS, 0.03], [WHEEL_RADIUS, -0.09], [0.2, -0.10]];
  const geometry = new THREE.LatheGeometry(outline.map(([radius, x]) => new THREE.Vector2(radius, x)), 30).rotateZ(-Math.PI / 2);
  const colorAt = (p) => {
    const radius = Math.hypot(p.y, p.z);
    if (radius > 0.212) return [0.016, 0.016, 0.017];
    return radius < 0.06 ? [0.25, 0.26, 0.27] : [0.58, 0.52, 0.40];
  };
  return new Figure().add(geometry, colorAt).build(material);
}

const glassAt = (geometry, material, position, turn) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(position);
  mesh.rotation.set(...turn);
  return mesh;
};

function windows(environment) {
  const glass = villageMaterial({ color: 0x07090c, roughness: 0.08, metalness: 0, envMap: environment, envMapIntensity: 1.3 }, { isVan: true, wrap: 0 });
  const slope = Math.atan2(0.88, 0.30);
  return [
    glassAt(new THREE.PlaneGeometry(1.62, 0.74), glass, v3(0, 1.90, 1.525), [slope - Math.PI / 2, 0, 0]),
    ...[1, -1].map((side) => glassAt(new THREE.PlaneGeometry(0.62, 0.56), glass, v3(side * (HALF_WIDTH + 0.004), 1.82, 1.04), [0, (side * Math.PI) / 2, 0])),
  ];
}

const glowing = (color) => new THREE.MeshBasicMaterial({ color });

function glowMesh(geometry, material, position) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(position);
  mesh.layers.set(1);
  return mesh;
}

// A village shop on wheels: hatch open to its left, over the counter and the shelves.
export class VanModel {
  constructor(environment) {
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    const paint = villageMaterial({ map: livery(), roughness: 0.42, envMap: environment, envMapIntensity: 0.5 }, { isVan: true, snowCover: 0.7, wrap: 0.04 });
    const matt = villageMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }, { isVan: true, wrap: 0.12 });
    const snow = villageMaterial({ color: 0xdfe6ee, roughness: 0.85 }, { isVan: true, wrap: 0.35 });
    const opened = profile();
    opened.holes.push(hatchHole());
    this.body.add(new THREE.Mesh(shell(opened, SHELF_AT - 0.22, HALF_WIDTH), paint), new THREE.Mesh(shell(profile(), -HALF_WIDTH, SHELF_AT), paint), new THREE.Mesh(snowCap(), snow));
    this.body.add(fittings().build(matt), goods().build(matt), ...windows(environment));

    const shelfTexture = shelves();
    this.shelf = villageMaterial({ map: shelfTexture, emissiveMap: shelfTexture, emissive: 0xffd9a0, roughness: 0.8 }, { isVan: true });
    const width = HATCH.front - HATCH.back;
    this.body.add(glassAt(new THREE.PlaneGeometry(width, HATCH.top - HATCH.bottom), this.shelf, v3(SHELF_AT + 0.006, (HATCH.top + HATCH.bottom) / 2, HATCH_LAMP.z), [0, Math.PI / 2, 0]));

    const doors = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 1.78), makeSignMaterial(rearDoors(), false));
    doors.position.set(0, 1.36, -2.484);
    doors.rotation.y = Math.PI;
    this.body.add(doors);

    this.flap = new THREE.Group();
    this.flap.position.set(HALF_WIDTH + 0.005, HATCH.top + 0.13, HATCH_LAMP.z);
    this.flap.add(new THREE.Mesh(awning(width + 0.16), villageMaterial({ map: awningCloth(), roughness: 0.9, side: THREE.DoubleSide }, { isVan: true, wrap: 0.35, snowCover: 0.35 })));
    this.bulb = glowing(BULB.clone());
    for (let i = 0; i < 7; i++) this.flap.add(glowMesh(new THREE.SphereGeometry(0.028, 10, 8), this.bulb, v3(0.77, -0.155 - 0.03 * Math.sin((i / 6) * Math.PI), (i / 6 - 0.5) * (width - 0.1))));
    this.body.add(this.flap);

    this.lens = glowing(new THREE.Color());
    this.tail = glowing(new THREE.Color());
    for (const side of [1, -1]) {
      this.body.add(glowMesh(new THREE.SphereGeometry(0.125, 18, 8, 0, Math.PI * 2, 0, 0.9).rotateX(Math.PI / 2), this.lens, v3(side * 0.72, 0.86, 2.415)));
      this.body.add(glowMesh(new THREE.BoxGeometry(0.08, 0.13, 0.03), this.tail, v3(side * 0.90, 0.80, -2.49)));
    }

    this.wheels = [1, -1].flatMap((side) => AXLES.map((z) => {
      const holder = new THREE.Group();
      holder.position.set(side * 0.86, WHEEL_RADIUS, z);
      if (side < 0) holder.rotation.y = Math.PI;
      const spin = wheel(matt);
      holder.add(spin);
      this.root.add(holder);
      return { spin, side };
    }));
    this.show({ openness: 1, headlamps: 0 });
  }

  // openness: 1 while the shop serves, 0 with the awning folded down over the hatch.
  show({ openness, headlamps }) {
    this.flap.rotation.z = (openness - 1) * 1.42;
    this.shelf.emissiveIntensity = 0.55 * openness;
    this.bulb.color.copy(BULB).multiplyScalar(0.05 + 9 * openness);
    this.lens.color.setRGB(1, 0.86, 0.62).multiplyScalar(0.10 + 14 * headlamps);
    this.tail.color.setRGB(1, 0.03, 0.012).multiplyScalar(0.6 + 1.6 * headlamps);
  }

  roll(metres) {
    for (const { spin, side } of this.wheels) spin.rotation.x += (side * metres) / WHEEL_RADIUS;
  }
}
