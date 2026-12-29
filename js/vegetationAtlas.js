import { makeRandom, clamp } from './util.js';
import { cutoutTexture, tileFbm } from './textures.js';

export const ATLAS_SIZE = 2048;
export const cells = {
  frond: [0, 0, 1024, 512],
  curtain: [0, 512, 1024, 512],
  twig: [1024, 0, 1024, 1024],
  pine: [0, 1024, 512, 512],
  pad: [512, 1024, 1024, 256],
  grass: [512, 1280, 512, 512],
  shrub: [1024, 1280, 512, 768],
  spruceBark: [1536, 1024, 256, 512],
  pineBark: [1792, 1024, 256, 512],
  birchBark: [1536, 1536, 256, 512],
  darkBark: [1792, 1536, 256, 512],
};

export function atlasUv(cell, u, v) {
  const [x, y, w, h] = cells[cell];
  const inset = 3;
  return [(x + inset + u * (w - inset * 2)) / ATLAS_SIZE, (y + inset + v * (h - inset * 2)) / ATLAS_SIZE];
}

const random = makeRandom(404);
const needleTones = ['#26331f', '#2f3f26', '#1f2b1b', '#3a4a2c', '#33422f'];

function stroke(ctx, x0, y0, x1, y1, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function needleTwig(ctx, x, y, angle, length, needle, bend = 0) {
  const steps = Math.max(4, Math.round(length / 3.2));
  let a = angle;
  let px = x;
  let py = y;
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const nx = px + Math.cos(a) * (length / steps);
    const ny = py + Math.sin(a) * (length / steps);
    stroke(ctx, px, py, nx, ny, 2.6 * (1 - t) + 1.2, '#3a2c20');
    const size = needle * (1 - t * 0.45) * random.range(0.75, 1.15);
    for (const side of [-1, 1]) {
      const na = a + side * random.range(0.55, 1.05);
      stroke(ctx, nx, ny, nx + Math.cos(na) * size, ny + Math.sin(na) * size, 1.9, random.pick(needleTones));
    }
    if (i % 2 === 0) stroke(ctx, nx, ny, nx + Math.cos(a) * size, ny + Math.sin(a) * size, 1.8, random.pick(needleTones));
    a += bend / steps;
    px = nx;
    py = ny;
  }
}

function clipTo(ctx, cell, draw) {
  const [x, y, w, h] = cells[cell];
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x, y);
  draw(w, h);
  ctx.restore();
}

function drawFrond(ctx) {
  clipTo(ctx, 'frond', (w, h) => {
    const mid = h / 2;
    for (let i = 0; i < 46; i++) {
      const t = i / 46;
      const x = 6 + t * (w - 70);
      const spread = Math.min(1, t * 7 + 0.35) * (1 - t) ** 0.72;
      for (const side of [-1, 1]) {
        const length = h * 0.52 * spread * random.range(0.72, 1.08) + 22;
        const angle = side * random.range(0.72, 1.02);
        needleTwig(ctx, x, mid, angle, length, 13, -side * 0.35);
        const forks = Math.floor(length / 62);
        for (let f = 1; f <= forks; f++) {
          const d = (f / (forks + 1)) * length;
          needleTwig(ctx, x + Math.cos(angle) * d, mid + Math.sin(angle) * d, angle - side * 0.62, length * 0.36, 12, 0);
        }
      }
    }
    needleTwig(ctx, 0, mid, 0, w - 24, 15);
    stroke(ctx, 0, mid, w * 0.7, mid, 6, '#3b2d22');
  });
}

function drawCurtain(ctx) {
  clipTo(ctx, 'curtain', (w, h) => {
    for (let i = 0; i < 74; i++) {
      const t = i / 74;
      const x = 8 + t * (w - 40) + random.range(-5, 5);
      const length = h * random.range(0.42, 0.95) * (1 - t * 0.62) * Math.min(1, 0.5 + t * 5);
      needleTwig(ctx, x, 2, Math.PI / 2 + random.range(-0.28, 0.10), length, 12, random.range(-0.25, 0.25));
    }
  });
}

function bareShoot(ctx, x, y, angle, length, width, depth) {
  const steps = 8;
  const curl = random.range(-0.045, 0.045);
  let a = angle;
  let px = x;
  let py = y;
  let side = random.sign();
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    a += curl + random.range(-0.07, 0.07);
    const nx = px + Math.cos(a) * (length / steps);
    const ny = py + Math.sin(a) * (length / steps);
    const thick = Math.max(1.5, width * (1 - t * 0.75));
    stroke(ctx, px, py, nx, ny, thick, '#4a3b38');
    stroke(ctx, px, py - thick * 0.3, nx, ny - thick * 0.3, thick * 0.5, '#8d8588');
    if (depth > 0 && i > 0) {
      side = -side;
      bareShoot(ctx, nx, ny, a + side * random.range(0.28, 0.62), length * random.range(0.34, 0.56) * (1 - t * 0.5), width * 0.5, depth - 1);
    }
    px = nx;
    py = ny;
  }
}

function drawTwigs(ctx) {
  clipTo(ctx, 'twig', (w, h) => bareShoot(ctx, 4, h * 0.5, 0, w * 0.9, 7, 2));
  clipTo(ctx, 'shrub', (w, h) => {
    for (let i = 0; i < 9; i++) bareShoot(ctx, w * (0.41 + i * 0.022), h - 2, -Math.PI / 2 + (i - 4) * 0.16, h * random.range(0.6, 0.86), 6, 2);
  });
}

function drawPine(ctx) {
  clipTo(ctx, 'pine', (w, h) => {
    const tones = ['#33452f', '#2a3a2a', '#405237', '#253325'];
    for (let c = 0; c < 15; c++) {
      const cx = w * 0.5 + random.range(-0.30, 0.30) * w;
      const cy = h * 0.52 + random.range(-0.24, 0.24) * h;
      for (let i = 0; i < 74; i++) {
        const a = random() * Math.PI * 2;
        const r = random.range(34, 72);
        stroke(ctx, cx + Math.cos(a) * 5, cy + Math.sin(a) * 5, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.85 - 5, 2.0, random.pick(tones));
      }
    }
  });
}

function drawPad(ctx) {
  const [ox, oy, w, h] = cells.pad;
  const image = ctx.createImageData(w, h);
  const lumps = tileFbm(256, 5, 4, 541);
  const crumbs = tileFbm(256, 24, 3, 542);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = x / w;
      const taper = Math.sqrt(Math.max(0, 1 - (t / 0.95) ** 2.4)) * Math.min(1, 0.25 + t * 5);
      const across = Math.abs(y / h - 0.5) * 2;
      const lump = lumps[y * 256 + (x >> 1) % 256];
      const crumb = crumbs[y * 256 + x % 256];
      const depth = 0.86 * taper - across + (lump - 0.5) * 1.9 + (crumb - 0.5) * 0.9 - 0.10;
      const i = (y * w + x) * 4;
      const tone = 0.84 + 0.16 * clamp(depth * 2.2, 0, 1);
      [223, 230, 240].forEach((c, k) => { image.data[i + k] = c * tone; });
      image.data[i + 3] = clamp(0.5 + depth * 5, 0, 1) * 255;
    }
  }
  ctx.putImageData(image, ox, oy);
}

function drawGrass(ctx) {
  clipTo(ctx, 'grass', (w, h) => {
    const tones = ['#8a7450', '#a08a60', '#6e5a3e', '#b7a57c'];
    for (let i = 0; i < 46; i++) {
      const x = w * 0.5 + random.range(-0.20, 0.20) * w;
      const lean = random.range(-0.5, 0.5);
      const height = h * random.range(0.35, 0.93);
      let px = x;
      let py = h;
      for (let k = 1; k <= 8; k++) {
        const t = k / 8;
        const nx = x + lean * height * t * t * 0.62;
        const ny = h - height * (t - 0.12 * t * t * Math.abs(lean) * 2);
        stroke(ctx, px, py, nx, ny, 5.4 - t * 2.6, random.pick(tones));
        px = nx;
        py = ny;
      }
      if (i % 3 === 0) for (let k = 0; k < 9; k++) stroke(ctx, px, py + k * 5, px + random.range(-9, 9), py + k * 5 - 11, 2.4, tones[3]);
    }
  });
}

function drawBark(ctx, cell, dark, light, seed, birch = false) {
  const [ox, oy, w, h] = cells[cell];
  const image = ctx.createImageData(w, h);
  const noise = tileFbm(256, 6, 5, seed);
  const fine = tileFbm(256, 32, 3, seed + 1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const coarse = birch ? noise[((y >> 1) % 256) * 256 + ((x >> 1) % 256)] : noise[((y >> 2) % 256) * 256 + (x % 256)];
      const t = clamp((birch ? 0.75 + coarse * 0.4 : Math.abs(coarse - 0.5) * 3.2) + (fine[(y % 256) * 256 + (x % 256)] - 0.5) * 0.6, 0, 1);
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) image.data[i + c] = dark[c] + (light[c] - dark[c]) * t;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, ox, oy);
  if (!birch) return;
  clipTo(ctx, cell, () => {
    ctx.fillStyle = '#1b1714';
    for (let i = 0; i < 95; i++) {
      ctx.globalAlpha = random.range(0.4, 0.95);
      const bw = random.range(5, 60);
      ctx.beginPath();
      ctx.ellipse(random.range(0, w), random.range(0, h), bw, random.range(0.8, 3.2) + (bw > 50 ? 5 : 0), random.range(-0.08, 0.08), 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function drawPineBark(ctx) {
  const [ox, oy, w, h] = cells.pineBark;
  const columns = 11;
  const rows = 6;
  const seeds = Array.from({ length: columns * rows }, () => ({ dx: random.range(0.1, 0.9), dy: random.range(0.1, 0.9), tone: random.range(0.72, 1.0) }));
  const grain = tileFbm(256, 12, 4, 511);
  const image = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const rough = grain[(y % 256) * 256 + x];
      const u = (x / w) * columns + (rough - 0.5) * 1.5;
      const v = (y / h) * rows + (rough - 0.5) * 0.9;
      let nearest = 9;
      let second = 9;
      let tone = 1;
      for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) {
        for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++) {
          const plate = seeds[((j + rows * 2) % rows) * columns + ((i + columns * 2) % columns)];
          const d = Math.hypot(i + plate.dx - u, (j + plate.dy - v) * 0.62);
          if (d < nearest) { second = nearest; nearest = d; tone = plate.tone; } else if (d < second) second = d;
        }
      }
      const ridge = clamp((second - nearest - 0.02) / 0.30, 0, 1);
      const level = (0.48 + 0.52 * ridge) * tone * (0.62 + 0.76 * rough);
      const i = (y * w + x) * 4;
      [138, 100, 78].forEach((c, k) => { image.data[i + k] = c * level; });
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, ox, oy);
}

export function makeVegetationAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ATLAS_SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.lineCap = 'round';
  drawFrond(ctx);
  drawCurtain(ctx);
  drawTwigs(ctx);
  drawPine(ctx);
  drawPad(ctx);
  drawGrass(ctx);
  drawBark(ctx, 'spruceBark', [34, 27, 23], [96, 82, 72], 501);
  drawPineBark(ctx);
  drawBark(ctx, 'birchBark', [120, 114, 108], [226, 222, 214], 521, true);
  drawBark(ctx, 'darkBark', [30, 27, 25], [88, 80, 74], 531);
  const bareTreeRects = [cells.twig, cells.shrub, cells.birchBark, cells.darkBark].map((cell) => cell.map((texels) => texels / ATLAS_SIZE));
  return { texture: cutoutTexture(canvas, 0.45, true, bareTreeRects), canvas };
}
