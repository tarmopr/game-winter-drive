import * as THREE from 'three';
import { villageMaterial } from './lighting.js';
import { Figure, v3 } from './sculpt.js';
import { lerp } from './util.js';
import { canvasOf, glowing, glowMesh, joinStill, shell, snowCap, speckle, textureOf, wheel } from './coachwork.js';

const LENGTH = 7.6;
const HEIGHT = 3;
const HALF_WIDTH = 1.18;
const ROOF = 2.86;
const FLOOR = 0.42;
const NOSE = 3.80;
const TAIL = -3.78;
const WHEEL_RADIUS = 0.45;
const OCHRE = '#b8781f';
const CREAM = '#dccfac';
const DARK_RED = '#7c241c';
const FONT = '"Overpass", Arial, sans-serif';
const DOOR = { at: 3.08, width: 0.80, bottom: 0.56, top: 2.34 };
const SILL = 1.46;
const LINTEL = 2.28;
const LEFT_WINDOWS = [-2.95, -1.93, -0.91, 0.11, 1.13, 2.15, 3.03];
const RIGHT_WINDOWS = [-2.95, -1.93, -0.91, 0.11, 1.13, 2.10];
const WINDOW_WIDTH = 0.90;
const CAB_WINDOW_WIDTH = 0.70;
const WINDSCREEN = { top: 2.24, bottom: 1.36, topAt: 3.645, bottomAt: 3.745 };
const [EMPTY, SCARF, ASLEEP, DOG, PENNANT, STAIRS, BACK, AISLE] = [0, 1, 2, 3, 4, 5, 6, 7];
const FULL_SEATS = [SCARF, EMPTY, ASLEEP, DOG, SCARF, EMPTY];
const CELL = 256;

const SEEN_IN_THE_DARK = 0.12;

export const AXLES = [2.15, -2.0];
export const BUS_BOX = { centre: v3(0, 1.60, 0), half: v3(1.10, 1.20, 3.62) };
export const BUS_BODY = { hx: 1.2, hz: 3.85 };
export const DOORSTEP = v3(-1.75, 0, DOOR.at);
export const HEADLAMPS_AT = v3(0, 0.95, 4.9);

function profile() {
  const shape = new THREE.Shape();
  const to = (z, y) => shape.lineTo(-z, y);
  const round = (cz, cy, z, y) => shape.quadraticCurveTo(-cz, cy, -z, y);
  shape.moveTo(-3.16, ROOF);
  round(3.50, ROOF, 3.57, 2.62);
  to(WINDSCREEN.topAt - 0.03, 2.28);
  to(WINDSCREEN.bottomAt - 0.01, 1.30);
  round(NOSE, 1.22, NOSE, 1.05);
  to(NOSE, 0.54);
  round(NOSE, FLOOR, 3.68, FLOOR);
  for (const axle of AXLES) {
    to(axle + 0.55, FLOOR);
    shape.absarc(-axle, WHEEL_RADIUS + 0.03, 0.54, Math.PI + 0.1, -0.1, true);
    to(axle - 0.55, FLOOR);
  }
  to(-3.66, FLOOR);
  round(TAIL, FLOOR, TAIL, 0.56);
  to(-3.70, 2.30);
  round(-3.62, ROOF, -3.12, ROOF);
  return shape;
}

function livery() {
  const width = 2048;
  const perMetre = width / LENGTH;
  const half = Math.round(HEIGHT * perMetre);
  const canvas = canvasOf(width, half * 2);
  const ctx = canvas.getContext('2d');
  for (const isLeft of [true, false]) {
    ctx.save();
    ctx.translate(0, isLeft ? 0 : half);
    const at = (y) => half - y * perMetre;
    const along = (z) => width * (0.5 + ((isLeft ? -1 : 1) * z) / LENGTH);
    ctx.fillStyle = CREAM;
    ctx.fillRect(0, 0, width, half);
    ctx.fillStyle = OCHRE;
    ctx.fillRect(0, at(1.16), width, half);
    ctx.fillStyle = DARK_RED;
    ctx.fillRect(0, at(1.25), width, 0.09 * perMetre);
    ctx.fillRect(0, at(0.52), width, 0.10 * perMetre);
    ctx.strokeStyle = 'rgba(28,20,12,.42)';
    ctx.lineWidth = 2;
    for (const z of [-3.2, -1.2, -0.2, 0.8]) {
      ctx.beginPath();
      ctx.moveTo(along(z), at(1.14));
      ctx.lineTo(along(z), at(0.46));
      ctx.stroke();
    }
    ctx.strokeRect(along(-3.05) - (isLeft ? 0.62 * perMetre : 0), at(1.06), 0.62 * perMetre, 0.46 * perMetre);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = CREAM;
    ctx.font = `800 ${0.27 * perMetre}px ${FONT}`;
    ctx.fillText('HÄRMAKÜLA – LINN – HÄRMAKÜLA', along(0.05), at(0.85), 3.0 * perMetre);
    for (let i = 0; i < 3200; i++) {
      const y = 0.4 + speckle(i * 1.7, 4) ** 2 * 1.5;
      const z = (speckle(i * 3.1, 21) * 7.3) % 1;
      ctx.fillStyle = `rgba(${i % 3 ? '205,212,220' : '92,76,60'},${0.02 + 0.06 * speckle(i, 40)})`;
      ctx.beginPath();
      ctx.ellipse(z * width, at(y), 6 + 26 * speckle(i * 0.9, 60), 3 + 9 * speckle(i * 1.1, 80), 0, 0, 7);
      ctx.fill();
    }
    ctx.restore();
  }
  return textureOf(canvas);
}

const disc = (ctx, x, y, rx, ry, color) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, 7);
  ctx.fill();
};
const slab = (ctx, x, y, w, h, r, color) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
};

function saloon(ctx) {
  const wall = ctx.createLinearGradient(0, 0, 0, CELL);
  wall.addColorStop(0, '#f0c98a');
  wall.addColorStop(0.35, '#b98a4e');
  wall.addColorStop(1, '#4a321c');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, CELL, CELL);
  slab(ctx, 36, 6, 184, 13, 6, '#fff2cf');
  ctx.strokeStyle = '#8f7a55';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 40);
  ctx.lineTo(CELL, 40);
  ctx.stroke();
  for (const x of [54, 190]) slab(ctx, x - 7, 40, 14, 26, 5, '#5d4a30');
}

const seats = (ctx) => {
  for (const x of [-34, 118]) {
    slab(ctx, x, 150, 128, 130, 26, '#5a1d19');
    slab(ctx, x + 14, 162, 100, 118, 18, '#75291f');
  }
};

const PASSENGERS = {
  [EMPTY]: () => {},
  [SCARF]: (ctx) => {
    slab(ctx, 76, 150, 116, 130, 44, '#4d3b52');
    disc(ctx, 134, 116, 41, 47, '#8f2f2a');
    disc(ctx, 128, 122, 25, 31, '#d3a07c');
    slab(ctx, 112, 158, 42, 20, 9, '#8f2f2a');
  },
  [ASLEEP]: (ctx) => {
    slab(ctx, 98, 156, 128, 130, 46, '#33402f');
    ctx.save();
    ctx.translate(182, 124);
    ctx.rotate(0.42);
    disc(ctx, 0, 0, 33, 39, '#cf9c78');
    slab(ctx, -38, -46, 76, 34, 16, '#3a3027');
    ctx.fillStyle = '#5e3c2a';
    ctx.fillRect(-20, 0, 15, 4);
    ctx.fillRect(6, 0, 15, 4);
    ctx.restore();
  },
  [DOG]: (ctx) => {
    slab(ctx, 104, 158, 62, 110, 28, '#2a2320');
    disc(ctx, 134, 138, 34, 31, '#2a2320');
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(134 + side * 30, 128);
      ctx.lineTo(134 + side * 27, 88);
      ctx.lineTo(134 + side * 6, 114);
      ctx.fill();
      disc(ctx, 134 + side * 12, 134, 4, 4, '#f3dfae');
    }
    disc(ctx, 134, 152, 14, 10, '#c9b492');
    disc(ctx, 134, 148, 6, 4, '#15100e');
  },
};

function drawSaloon() {
  const canvas = canvasOf(CELL * 4, CELL * 2);
  const ctx = canvas.getContext('2d');
  const inCell = (cell, draw) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect((cell % 4) * CELL, Math.floor(cell / 4) * CELL, CELL, CELL);
    ctx.clip();
    ctx.translate((cell % 4) * CELL, Math.floor(cell / 4) * CELL);
    draw();
    ctx.restore();
  };
  for (const cell of [EMPTY, SCARF, ASLEEP, DOG]) {
    inCell(cell, () => {
      saloon(ctx);
      PASSENGERS[cell](ctx);
      if (cell !== EMPTY) ctx.globalAlpha = 0.97;
      seats(ctx);
    });
  }
  inCell(PENNANT, () => {
    saloon(ctx);
    slab(ctx, -20, 118, 150, 190, 30, '#33291f');
    ctx.fillStyle = '#8d1f1c';
    ctx.beginPath();
    ctx.moveTo(176, 42);
    ctx.lineTo(228, 42);
    ctx.lineTo(202, 122);
    ctx.fill();
  });
  inCell(STAIRS, () => {
    saloon(ctx);
    for (const [i, shade] of ['#6b5232', '#584226', '#45331d'].entries()) {
      ctx.fillStyle = shade;
      ctx.fillRect(0, 172 + i * 28, CELL, 28);
      ctx.fillStyle = '#c9a24a';
      ctx.fillRect(0, 172 + i * 28, CELL, 4);
    }
    slab(ctx, 196, 60, 10, 130, 4, '#d8c9a0');
  });
  inCell(AISLE, () => saloon(ctx));
  inCell(BACK, () => {
    saloon(ctx);
    slab(ctx, -10, 160, 276, 130, 20, '#5a1d19');
  });
  return textureOf(canvas);
}

const CAB_CELL = 512;
const [PASSENGER_SIDE, NOBODY, DRIVES, GREETS] = [0, 1, 2, 3];

// The view into the cab through each half of the windscreen, as somebody on the road sees it.
function drawCab() {
  const canvas = canvasOf(CAB_CELL * 4, CAB_CELL);
  const ctx = canvas.getContext('2d');
  const cabin = () => {
    const depth = ctx.createLinearGradient(0, 0, 0, CAB_CELL);
    depth.addColorStop(0, '#c9a365');
    depth.addColorStop(0.5, '#6d5130');
    depth.addColorStop(1, '#20160d');
    ctx.fillStyle = depth;
    ctx.fillRect(0, 0, CAB_CELL, CAB_CELL);
    slab(ctx, 0, 440, CAB_CELL, 80, 0, '#171210');
  };
  const steeringWheel = () => {
    ctx.strokeStyle = '#0e0c0b';
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.ellipse(262, 420, 136, 62, 0, 0, 7);
    ctx.stroke();
  };
  const arvo = () => {
    const lit = (from, to, light, dark) => {
      const shade = ctx.createLinearGradient(from, 90, to, 420);
      shade.addColorStop(0, light);
      shade.addColorStop(1, dark);
      return shade;
    };
    slab(ctx, 106, 268, 312, 290, 104, lit(150, 400, '#4a5038', '#191b13'));
    slab(ctx, 190, 246, 144, 52, 24, lit(190, 340, '#8f6f30', '#33230f'));
    disc(ctx, 262, 198, 59, 73, lit(210, 330, '#cf9871', '#5f3a27'));
    disc(ctx, 263, 206, 13, 19, '#bd8060');
    for (const x of [238, 288]) {
      slab(ctx, x - 16, 175, 32, 7, 3, '#5b5147');
      disc(ctx, x, 192, 5, 4, '#1a1310');
    }
    ctx.strokeStyle = '#7d746a';
    ctx.lineWidth = 17;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(224, 244);
    ctx.quadraticCurveTo(263, 214, 302, 244);
    ctx.stroke();
    slab(ctx, 180, 88, 164, 80, 38, lit(180, 340, '#5c4631', '#2a1d13'));
    for (const x of [168, 320]) slab(ctx, x, 118, 38, 122, 17, lit(160, 360, '#463528', '#1c1410'));
  };
  const mittens = () => {
    for (const x of [140, 384]) disc(ctx, x, 404, 32, 28, '#2c2825');
  };
  const finger = () => slab(ctx, 372, 318, 19, 84, 9, '#2c2825');
  const scenes = {
    [PASSENGER_SIDE]: () => {
      slab(ctx, 330, 60, 14, 380, 6, '#d8c9a0');
      slab(ctx, 60, 360, 160, 90, 14, '#2a2019');
      ctx.fillStyle = '#efe6cf';
      ctx.fillRect(84, 376, 110, 54);
      ctx.fillStyle = DARK_RED;
      ctx.font = `800 30px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('1994', 139, 414);
    },
    [NOBODY]: steeringWheel,
    [DRIVES]: () => [arvo, steeringWheel, mittens].forEach((draw) => draw()),
    [GREETS]: () => [arvo, steeringWheel, mittens, finger].forEach((draw) => draw()),
  };
  for (const [cell, draw] of Object.entries(scenes)) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(cell * CAB_CELL, 0, CAB_CELL, CAB_CELL);
    ctx.clip();
    ctx.translate(cell * CAB_CELL, 0);
    cabin();
    draw();
    ctx.restore();
  }
  return textureOf(canvas);
}

function destination() {
  const canvas = canvasOf(1024, 176);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0c0b0a';
  ctx.fillRect(0, 0, 1024, 176);
  ctx.fillStyle = '#ffe9b8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 118px ${FONT}`;
  ctx.fillText('94  HÄRMAKÜLA', 512, 96, 960);
  return textureOf(canvas);
}

function apology() {
  const canvas = canvasOf(768, 176);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#efe6cf';
  ctx.fillRect(0, 0, 768, 176);
  ctx.strokeStyle = DARK_RED;
  ctx.lineWidth = 10;
  ctx.strokeRect(9, 9, 750, 158);
  ctx.fillStyle = '#231a12';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 62px ${FONT}`;
  ctx.fillText('VABANDAME VIIVITUSE', 384, 62, 700);
  ctx.fillText('PÄRAST', 384, 124, 700);
  return textureOf(canvas);
}

function plate() {
  const canvas = canvasOf(320, 80);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#eceae2';
  ctx.fillRect(0, 0, 320, 80);
  ctx.fillStyle = '#101010';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 62px ${FONT}`;
  ctx.fillText('094 BUS', 160, 44);
  return textureOf(canvas);
}

// A rounded pane with its share of a picture sheet of so many columns and rows.
function pane({ width, height, cell, columns, rows, radius = 0.07 }) {
  const [w, h] = [width / 2, height / 2];
  const shape = new THREE.Shape();
  shape.moveTo(-w + radius, -h);
  shape.lineTo(w - radius, -h);
  shape.absarc(w - radius, -h + radius, radius, -Math.PI / 2, 0, false);
  shape.lineTo(w, h - radius);
  shape.absarc(w - radius, h - radius, radius, 0, Math.PI / 2, false);
  shape.lineTo(-w + radius, h);
  shape.absarc(-w + radius, h - radius, radius, Math.PI / 2, Math.PI, false);
  shape.lineTo(-w, -h + radius);
  shape.absarc(-w + radius, -h + radius, radius, Math.PI, Math.PI * 1.5, false);
  const geometry = new THREE.ShapeGeometry(shape, 6);
  const { position, uv } = geometry.attributes;
  const column = cell % columns;
  const row = Math.floor(cell / columns);
  for (let i = 0; i < position.count; i++) uv.setXY(i, (column + 0.5 + position.getX(i) / width) / columns, 1 - (row + 0.5 - position.getY(i) / height) / rows);
  return geometry;
}

const saloonPane = (width, height, cell) => pane({ width, height, cell, columns: 4, rows: 2 });
const cabPane = (cell) => pane({ width: 1.02, height: Math.hypot(WINDSCREEN.top - WINDSCREEN.bottom, WINDSCREEN.bottomAt - WINDSCREEN.topAt), cell, columns: 4, rows: 1, radius: 0.09 });

// Rubber round a pane, a little proud of the paint.
function seal(width, height) {
  const [w, h] = [width / 2 + 0.032, height / 2 + 0.032];
  const outline = new THREE.Shape([[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ShapeGeometry(outline);
}

const enamel = (map) => villageMaterial({ map, roughness: 0.6 }, { isVan: true, wrap: 0.1 });
const facing = { left: Math.PI / 2, right: -Math.PI / 2 };

function fittings() {
  const steel = [0.30, 0.31, 0.32];
  const dark = [0.018, 0.019, 0.021];
  const cream = [0.62, 0.55, 0.38];
  const box = (w, h, d, x, y, z, color) => [new THREE.BoxGeometry(w, h, d).translate(x, y, z), color];
  const figure = new Figure();
  const parts = [
    box(2.34, 0.20, 0.13, 0, 0.52, NOSE + 0.05, steel),
    box(2.34, 0.18, 0.13, 0, 0.54, TAIL - 0.05, steel),
    box(1.10, 0.20, 0.03, 0, 0.90, NOSE + 0.008, dark),
    box(2.02, 0.30, 7.1, 0, 0.36, 0, dark),
    box(1.74, 0.34, 0.03, 0, 2.47, 3.60, dark),
    ...[0, 1, 2].map((i) => box(1.04, 0.024, 0.02, 0, 0.84 + i * 0.06, NOSE + 0.026, steel)),
    ...[1, -1].map((side) => box(0.06, 0.34, 0.16, side * 1.42, 1.86, 3.72, dark)),
    ...[1, -1].map((side) => box(0.28, 0.024, 0.024, side * 1.28, 2.02, 3.70, dark)),
    ...[1, -1].map((side) => box(0.02, 0.62, 0.02, side * 0.42, 1.66, 3.755, dark)),
  ];
  for (const [geometry, color] of parts) figure.add(geometry, color);
  for (const side of [1, -1]) figure.add(new THREE.TorusGeometry(0.150, 0.022, 10, 28).translate(side * 0.84, 0.90, NOSE + 0.012), steel);
  figure.add(new THREE.BoxGeometry(0.12, 0.10, 0.05).translate(0, 1.15, NOSE - 0.005), cream);
  return figure;
}

// The county bus of 1994: door on its right, every lamp still working.
export class BusModel {
  constructor(environment) {
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    const paint = villageMaterial({ map: livery(), roughness: 0.40, envMap: environment, envMapIntensity: 0.5 }, { isVan: true, snowCover: 0.55, wrap: 0.04 });
    const matt = villageMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }, { isVan: true, wrap: 0.12 });
    const rubber = villageMaterial({ color: 0x08090a, roughness: 0.8 }, { isVan: true });
    const snow = villageMaterial({ color: 0xdfe6ee, roughness: 0.85 }, { isVan: true, wrap: 0.35 });
    this.saloon = this.lit(drawSaloon(), environment);
    this.cab = this.lit(drawCab(), environment);
    this.sign = this.lit(destination(), environment);
    this.body.add(new THREE.Mesh(shell(profile(), -HALF_WIDTH, HALF_WIDTH, LENGTH, HEIGHT), paint));
    this.body.add(new THREE.Mesh(snowCap({ halfWidth: 1.10, roof: ROOF, middle: -0.08, halfLength: 3.36 }), snow), fittings().build(matt));

    this.empty = new THREE.Group();
    this.full = new THREE.Group();
    this.body.add(this.empty, this.full);
    const height = LINTEL - SILL;
    const middle = (LINTEL + SILL) / 2;
    const place = (parent, geometry, material, x, y, z, turn) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.rotation.set(...turn);
      parent.add(mesh);
      return mesh;
    };
    for (const [side, windows] of [[1, LEFT_WINDOWS], [-1, RIGHT_WINDOWS]]) {
      const turn = [0, side > 0 ? facing.left : facing.right, 0];
      windows.forEach((z, i) => {
        const isCab = i === 6;
        const width = isCab ? CAB_WINDOW_WIDTH : WINDOW_WIDTH;
        place(this.body, seal(width, height), rubber, side * (HALF_WIDTH + 0.003), middle, z, turn);
        const glassX = side * (HALF_WIDTH + 0.007);
        if (isCab) {
          place(this.body, saloonPane(width, height, PENNANT), this.saloon, glassX, middle, z, turn);
          return;
        }
        place(this.empty, saloonPane(width, height, EMPTY), this.saloon, glassX, middle, z, turn);
        place(this.full, saloonPane(width, height, FULL_SEATS[(i + (side > 0 ? 0 : 2)) % FULL_SEATS.length]), this.saloon, glassX, middle, z, turn);
      });
    }

    const slope = -Math.atan2(WINDSCREEN.bottomAt - WINDSCREEN.topAt, WINDSCREEN.top - WINDSCREEN.bottom);
    const screenY = (WINDSCREEN.top + WINDSCREEN.bottom) / 2;
    const screenZ = (WINDSCREEN.topAt + WINDSCREEN.bottomAt) / 2;
    const inScreen = (cell, x) => place(this.body, cabPane(cell), this.cab, x, screenY, screenZ + 0.012, [slope, 0, 0]);
    place(this.body, seal(2.12, 0.90), rubber, 0, screenY, screenZ + 0.004, [slope, 0, 0]);
    inScreen(PASSENGER_SIDE, -0.53);
    place(this.body, new THREE.PlaneGeometry(1.62, 0.27), this.sign, 0, 2.47, 3.618, [-0.05, 0, 0]);

    place(this.body, seal(1.5, 0.66), rubber, 0, 1.92, -3.727, [0.05, Math.PI, 0]);
    place(this.body, saloonPane(1.5, 0.66, BACK), this.saloon, 0, 1.92, -3.733, [0.05, Math.PI, 0]);
    place(this.body, new THREE.PlaneGeometry(1.12, 0.257), enamel(apology()), 0, 1.33, -3.765, [0.03, Math.PI, 0.02]);
    place(this.body, new THREE.PlaneGeometry(0.52, 0.13), enamel(plate()), 0, 0.80, TAIL - 0.004, [0, Math.PI, 0]);

    this.buildDoor(place, paint, rubber);
    for (const group of [this.body, this.empty, this.full]) joinStill(group);
    this.drivers = new Map([NOBODY, DRIVES, GREETS].map((cell) => [cell, inScreen(cell, 0.53)]));
    this.buildLamps();
    this.wheels = [1, -1].flatMap((side) => AXLES.map((z) => {
      const holder = new THREE.Group();
      holder.position.set(side * 1.03, WHEEL_RADIUS, z);
      if (side < 0) holder.rotation.y = Math.PI;
      const spin = wheel(matt, WHEEL_RADIUS);
      holder.add(spin);
      this.root.add(holder);
      return { spin, side };
    }));
    this.show({ lamps: 0, openness: 0, isFull: false, driver: null });
  }

  lit(texture, environment) {
    return villageMaterial({ map: texture, emissiveMap: texture, emissive: 0xffe0b0, roughness: 0.12, envMap: environment, envMapIntensity: 0.9 }, { isVan: true, wrap: 0 });
  }

  buildDoor(place, paint, rubber) {
    const { at, width, bottom, top } = DOOR;
    const height = top - bottom;
    const middle = (top + bottom) / 2;
    place(this.body, seal(width, height), rubber, -HALF_WIDTH - 0.003, middle, at, [0, facing.right, 0]);
    place(this.body, saloonPane(width, height, STAIRS), this.saloon, -HALF_WIDTH - 0.006, middle, at, [0, facing.right, 0]);
    const panel = villageMaterial({ color: new THREE.Color(OCHRE), roughness: 0.45 }, { isVan: true, wrap: 0.05 });
    this.leaves = [1, -1].map((side) => {
      const hinge = new THREE.Group();
      hinge.position.set(-HALF_WIDTH - 0.018, middle, at + (side * width) / 2);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.022, height, width / 2 - 0.008), panel);
      leaf.position.z = (-side * width) / 4;
      hinge.add(leaf);
      place(hinge, saloonPane(width / 2 - 0.12, height * 0.70, AISLE), this.saloon, -0.0125, height * 0.09, leaf.position.z, [0, facing.right, 0]);
      this.body.add(hinge);
      return { hinge, side };
    });
  }

  buildLamps() {
    this.lens = glowing(new THREE.Color());
    this.tail = glowing(new THREE.Color());
    this.marker = glowing(new THREE.Color());
    for (const side of [1, -1]) {
      this.body.add(glowMesh(new THREE.SphereGeometry(0.140, 18, 8, 0, Math.PI * 2, 0, 0.9).rotateX(Math.PI / 2), this.lens, v3(side * 0.84, 0.90, NOSE - 0.075)));
      this.body.add(glowMesh(new THREE.BoxGeometry(0.10, 0.24, 0.03), this.tail, v3(side * 1.00, 0.92, TAIL - 0.008)));
      this.body.add(glowMesh(new THREE.BoxGeometry(0.10, 0.045, 0.04), this.marker, v3(side * 0.94, 2.66, 3.545)));
    }
  }

  // lamps from 0 (asleep) to 1, openness of the door from 0 to 1, driver one of null, 'drives', 'greets'.
  show({ lamps, openness, isFull, driver }) {
    for (const [glass, brightness] of [[this.saloon, 0.62], [this.cab, 0.42]]) {
      glass.emissiveIntensity = brightness * lamps;
      glass.color.setScalar(lerp(SEEN_IN_THE_DARK, 1, lamps));
    }
    this.sign.emissiveIntensity = 1.5 * lamps;
    this.lens.color.setRGB(1, 0.86, 0.62).multiplyScalar(0.10 + 14 * lamps);
    this.tail.color.setRGB(1, 0.03, 0.012).multiplyScalar(0.25 + 1.9 * lamps);
    this.marker.color.setRGB(1, 0.55, 0.12).multiplyScalar(0.06 + 3 * lamps);
    this.full.visible = isFull;
    this.empty.visible = !isFull;
    const shown = { drives: DRIVES, greets: GREETS }[driver] ?? NOBODY;
    for (const [cell, mesh] of this.drivers) mesh.visible = cell === shown;
    for (const { hinge, side } of this.leaves) hinge.rotation.y = side * 1.45 * openness;
  }

  roll(metres) {
    for (const { spin, side } of this.wheels) spin.rotation.x += (side * metres) / WHEEL_RADIUS;
  }
}
