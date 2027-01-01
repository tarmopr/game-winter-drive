import * as THREE from 'three';
import { clamp, lerp, smoothstep, makeRandom } from './util.js';

function tileNoise(size, cells, random) {
  const lattice = Float32Array.from({ length: cells * cells }, () => random());
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells;
      const fy = (y / size) * cells;
      const ix = Math.floor(fx);
      const iy = Math.floor(fy);
      const ux = smoothstep(0, 1, fx - ix);
      const uy = smoothstep(0, 1, fy - iy);
      const at = (i, j) => lattice[(j % cells) * cells + (i % cells)];
      out[y * size + x] = lerp(lerp(at(ix, iy), at(ix + 1, iy), ux), lerp(at(ix, iy + 1), at(ix + 1, iy + 1), ux), uy);
    }
  }
  return out;
}

export function tileFbm(size, baseCells, octaves, seed) {
  const random = makeRandom(seed);
  const out = new Float32Array(size * size);
  let amplitude = 0.5;
  for (let o = 0; o < octaves; o++) {
    const layer = tileNoise(size, baseCells << o, random);
    for (let i = 0; i < out.length; i++) out[i] += layer[i] * amplitude;
    amplitude *= 0.5;
  }
  const norm = 1 / (1 - 0.5 ** octaves);
  return out.map((v) => v * norm);
}

function finish(texture, { srgb = false, repeat = true } = {}) {
  texture.wrapS = texture.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function makeBlueNoiseTexture() {
  const size = 64;
  const random = makeRandom(77);
  let field = Float32Array.from({ length: size * size }, () => random());
  const kernel = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k) => Math.exp(-(k * k) / 4.5));
  const total = kernel.reduce((a, b) => a + b, 0);
  const blur = (source, stepX, stepY) => source.map((_, i) => kernel.reduce((sum, weight, k) => {
    const x = ((i % size) + (k - 4) * stepX + size) % size;
    const y = (Math.floor(i / size) + (k - 4) * stepY + size) % size;
    return sum + (source[y * size + x] * weight) / total;
  }, 0));
  for (let pass = 0; pass < 9; pass++) {
    const smooth = blur(blur(field, 1, 0), 0, 1);
    const detail = field.map((v, i) => v - smooth[i]);
    const ranked = Array.from(detail.keys()).sort((a, b) => detail[a] - detail[b]);
    field = new Float32Array(size * size);
    ranked.forEach((texel, rank) => { field[texel] = (rank + 0.5) / ranked.length; });
  }
  const texture = new THREE.DataTexture(Uint8Array.from(field, (v) => v * 256), size, size, THREE.RedFormat);
  texture.needsUpdate = true;
  return texture;
}

export function makeNoiseTexture() {
  const size = 256;
  const layers = [tileFbm(size, 4, 5, 1), tileFbm(size, 8, 5, 2), tileFbm(size, 32, 3, 3), tileFbm(size, 64, 2, 4)];
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) layers.forEach((layer, c) => { data[i * 4 + c] = clamp(layer[i], 0, 1) * 255; });
  return finish(new THREE.DataTexture(data, size, size));
}

export function makeSnowDetailTexture() {
  const size = 512;
  const random = makeRandom(131);
  const crust = tileFbm(size, 24, 4, 132);
  const ripple = tileFbm(size, 7, 4, 133);
  const fine = crust.map((v, i) => v * 1.5 + ripple[i] * 3.2);
  const clods = tileFbm(size, 10, 5, 134).map((v) => v * 5);
  for (let n = 0; n < 900; n++) {
    const cx = random() * size;
    const cy = random() * size;
    const r = 3 + 19 * random() ** 3.2;
    const lift = r * random.range(0.35, 0.65);
    const tiltX = random.range(-0.45, 0.45);
    const tiltY = random.range(-0.45, 0.45);
    const turn = random() * Math.PI;
    const faces = Array.from({ length: 6 }, (_, k) => {
      const angle = turn + (k + random.range(-0.32, 0.32)) * (Math.PI / 3);
      const reach = random.range(0.62, 1.0);
      return [Math.cos(angle) / reach, Math.sin(angle) / reach];
    });
    for (let y = -Math.ceil(r * 1.4); y <= r * 1.4; y++) {
      for (let x = -Math.ceil(r * 1.4); x <= r * 1.4; x++) {
        const i = ((Math.floor(cy + y) + size) % size) * size + ((Math.floor(cx + x) + size) % size);
        const edge = Math.max(...faces.map(([fx, fy]) => (x * fx + y * fy) / r)) + (crust[i] - 0.5) * 0.55;
        if (edge >= 1) continue;
        const shoulder = Math.min(1, (1 - edge) * 2.4);
        clods[i] = Math.max(clods[i], ripple[i] * 3 + lift * shoulder * (2 - shoulder) * (0.8 + (x * tiltX + y * tiltY) / r));
      }
    }
  }
  const data = new Uint8Array(size * size * 4);
  const slope = (field, x, y) => {
    const at = (a, b) => field[((b + size) % size) * size + ((a + size) % size)];
    return [(at(x + 1, y) - at(x - 1, y)) / 2, (at(x, y + 1) - at(x, y - 1)) / 2];
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      [...slope(fine, x, y).map((v) => v * 2.4), ...slope(clods, x, y).map((v) => v * 0.6)].forEach((v, c) => { data[(y * size + x) * 4 + c] = clamp(v * 0.5 + 0.5, 0, 1) * 255; });
    }
  }
  return finish(new THREE.DataTexture(data, size, size));
}

export function surfaceFromFields(size, shade, options = {}) {
  const color = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const s = shade(x / size, y / size, i);
      height[i] = s.h;
      for (let c = 0; c < 3; c++) color[i * 4 + c] = clamp(s.c[c], 0, 1) * 255;
      color[i * 4 + 3] = 255;
    }
  }
  const strength = options.strength ?? 2;
  const normal = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const at = (a, b) => height[((b + size) % size) * size + ((a + size) % size)];
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength * (size / 256);
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength * (size / 256);
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      normal[i] = (-dx * inv * 0.5 + 0.5) * 255;
      normal[i + 1] = (-dy * inv * 0.5 + 0.5) * 255;
      normal[i + 2] = (inv * 0.5 + 0.5) * 255;
      normal[i + 3] = 255;
    }
  }
  return {
    map: finish(new THREE.DataTexture(color, size, size), { srgb: true }),
    normalMap: finish(new THREE.DataTexture(normal, size, size)),
  };
}

const grey = (v) => [v, v, v];
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export function makeBoardSurface(vertical) {
  const size = 512;
  const boards = 8;
  const random = makeRandom(11);
  const tone = Array.from({ length: boards }, () => 0.82 + random() * 0.18);
  const shift = Array.from({ length: boards }, () => random());
  const grain = tileFbm(size, 4, 6, 21);
  const wear = tileFbm(size, 6, 4, 22);
  return surfaceFromFields(size, (u, v) => {
    const across = vertical ? u : v;
    const along = vertical ? v : u;
    const board = Math.floor(across * boards) % boards;
    const local = across * boards - Math.floor(across * boards);
    const gx = Math.floor(((across * 5) % 1) * size);
    const gy = Math.floor(((along * 0.5 + shift[board]) % 1) * size);
    const streak = grain[gy * size + gx];
    const w = wear[Math.floor(v * size) * size + Math.floor(u * size)];
    let h;
    if (vertical) {
      const batten = smoothstep(0.0, 0.03, local) * (1 - smoothstep(0.21, 0.24, local));
      h = 0.35 + batten * 0.6;
    } else {
      h = 0.2 + 0.8 * local - (local > 0.965 ? (local - 0.965) * 24 : 0);
    }
    const gap = vertical ? 0.55 + 0.45 * smoothstep(0.235, 0.30, local) * smoothstep(1.0, 0.965, local) + (local < 0.235 ? 0.45 : 0) : 0.45 + 0.55 * smoothstep(0, 0.07, local);
    const peel = smoothstep(0.60, 0.72, w) * 0.35;
    const base = tone[board] * (0.80 + 0.32 * streak) * Math.min(gap, 1);
    return { c: mix3(grey(base), [0.52, 0.49, 0.45], peel), h: h + (streak - 0.5) * 0.18 };
  }, { strength: 2.6 });
}

export function makeLogSurface() {
  const size = 512;
  const logs = 6;
  const grain = tileFbm(size, 4, 6, 31);
  const random = makeRandom(5);
  const tone = Array.from({ length: logs }, () => 0.72 + random() * 0.28);
  return surfaceFromFields(size, (u, v) => {
    const row = Math.floor(v * logs) % logs;
    const local = v * logs - Math.floor(v * logs);
    const round = Math.sqrt(Math.max(0, 1 - (local * 2 - 1) ** 2));
    const streak = grain[Math.floor(((v * 6 + row * 0.17) % 1) * size) * size + Math.floor(((u + row * 0.31) % 1) * size)];
    const crack = smoothstep(0.66, 0.72, streak) * 0.45;
    const moss = local < 0.07 || local > 0.93 ? 0.35 : 1;
    return { c: mix3(grey(tone[row] * (0.65 + 0.5 * streak) * moss * (0.55 + 0.45 * round)), [0.22, 0.2, 0.18], crack), h: round * 1.6 - crack * 0.4 + streak * 0.2 };
  }, { strength: 4 });
}

// Reeds and straw, one bundle beside the other, combed downhill and grey with age.
export function makeThatchSurface() {
  const size = 512;
  const fine = tileFbm(size, 8, 6, 73);
  const wide = tileFbm(size, 4, 4, 74);
  const stalks = (u, v, times, stretch, strays) => fine[Math.floor(((v * stretch + times * 0.13) % 1) * size) * size + Math.floor((((u * times + strays) % 1 + 1) % 1) * size)];
  return surfaceFromFields(size, (u, v, i) => {
    const strays = (wide[i] - 0.5) * 0.35;
    const stalk = stalks(u, v, 6, 0.25, strays) * 0.55 + stalks(u, v, 11, 0.5, strays) * 0.45;
    const tuft = smoothstep(0.52, 0.70, stalks(u, v, 2, 1, strays));
    const tone = (0.30 + 1.05 * stalk) * (0.72 + 0.56 * wide[i]) * (1 - 0.28 * tuft);
    return { c: [tone, tone * 0.93, tone * 0.80], h: stalk * 1.6 - tuft * 0.7 };
  }, { strength: 4 });
}

// Trodden clay under chaff: short pieces of straw that lie whichever way they fell.
export function makeChaffSurface() {
  const size = 512;
  const clay = tileFbm(size, 6, 5, 81);
  const straws = new Float32Array(size * size);
  const random = makeRandom(82);
  for (let i = 0; i < 2600; i++) {
    const [x, y, turn, long, tone] = [random() * size, random() * size, random() * Math.PI, random.range(8, 34), random.range(0.35, 1)];
    for (let step = 0; step < long; step += 0.7) {
      const at = (Math.floor(y + Math.sin(turn) * step) % size + size) % size * size + (Math.floor(x + Math.cos(turn) * step) % size + size) % size;
      straws[at] = Math.max(straws[at], tone);
    }
  }
  return surfaceFromFields(size, (u, v, i) => ({ c: mix3(grey(0.55 + 0.40 * clay[i]), [1.0, 0.90, 0.66], straws[i]), h: clay[i] * 0.7 + straws[i] * 0.5 }), { strength: 2 });
}

export function makeBrickSurface() {
  const size = 512;
  const rows = 14;
  const columns = 6;
  const noise = tileFbm(size, 16, 4, 41);
  const random = makeRandom(9);
  const tone = Array.from({ length: rows * columns }, () => 0.78 + random() * 0.22);
  return surfaceFromFields(size, (u, v, i) => {
    const row = Math.floor(v * rows);
    const shifted = u * columns + (row % 2) * 0.5;
    const column = Math.floor(shifted) % columns;
    const lx = shifted - Math.floor(shifted);
    const ly = v * rows - row;
    const edge = Math.min(smoothstep(0, 0.04, lx) * smoothstep(1, 0.96, lx), smoothstep(0, 0.1, ly) * smoothstep(1, 0.9, ly));
    return { c: mix3(grey(0.55 + noise[i] * 0.1), grey(tone[row * columns + column] * (0.86 + noise[i] * 0.25)), edge), h: edge * 0.8 + noise[i] * 0.3 };
  }, { strength: 1.8 });
}

export function makePlasterSurface() {
  const size = 512;
  const noise = tileFbm(size, 6, 6, 51);
  const stain = tileFbm(size, 3, 4, 52);
  return surfaceFromFields(size, (u, v, i) => ({ c: grey(0.86 + noise[i] * 0.16 - smoothstep(0.55, 0.75, stain[i]) * 0.13), h: noise[i] * 0.6 }), { strength: 2.2 });
}

export function makeStoneSurface() {
  const size = 512;
  const cells = 6;
  const random = makeRandom(61);
  const seeds = Array.from({ length: cells * cells }, () => ({ x: 0.2 + random() * 0.6, y: 0.2 + random() * 0.6, tone: random(), warm: random() }));
  const noise = tileFbm(size, 12, 5, 62);
  return surfaceFromFields(size, (u, v, i) => {
    const gx = u * cells + (noise[i] - 0.5) * 0.25;
    const gy = v * cells + (noise[(i * 7) % noise.length] - 0.5) * 0.02;
    let first = 9;
    let second = 9;
    let owner = seeds[0];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = Math.floor(gx) + dx;
        const cy = Math.floor(gy) + dy;
        const seed = seeds[((cy % cells) + cells) % cells * cells + ((cx % cells) + cells) % cells];
        const d = Math.hypot(cx + seed.x - gx, cy + seed.y - gy);
        if (d < first) { second = first; first = d; owner = seed; } else if (d < second) second = d;
      }
    }
    const edge = smoothstep(0.03, 0.17, second - first);
    const stone = mix3([0.42, 0.41, 0.40], [0.52, 0.42, 0.37], owner.warm);
    const tone = 0.6 + owner.tone * 0.55 + (noise[i] - 0.5) * 0.5;
    return { c: mix3([0.22, 0.21, 0.20], stone.map((c) => c * tone), edge), h: edge * (1.1 - first * 0.7) + noise[i] * 0.25 };
  }, { strength: 5 });
}

export function makeEternitSurface() {
  const size = 256;
  const noise = tileFbm(size, 8, 5, 71);
  return surfaceFromFields(size, (u, v, i) => ({ c: grey(0.62 + noise[i] * 0.4), h: Math.sin(u * Math.PI * 2 * 8) * 1.0 + noise[i] * 0.2 }), { strength: 3 });
}

export function coverageMipmaps(canvas, threshold, hazeRects = []) {
  const context = canvas.getContext('2d');
  const levels = [context.getImageData(0, 0, canvas.width, canvas.height)];
  const hazeMask = ({ width: w, height: h }) => {
    const mask = new Uint8Array(w * h);
    for (const [u, v, spanU, spanV] of hazeRects) {
      for (let y = Math.floor(v * h); y < (v + spanV) * h; y++) mask.fill(1, y * w + Math.floor(u * w), y * w + Math.ceil((u + spanU) * w));
    }
    return mask;
  };
  const coverage = (image, scale, haze) => {
    let hits = 0;
    for (let i = 3; i < image.data.length; i += 4) if (image.data[i] * scale >= threshold * 255 && !haze[i >> 2]) hits++;
    return hits / (image.data.length / 4);
  };
  const wanted = coverage(levels[0], 1, hazeMask(levels[0]));
  let { width, height } = canvas;
  while (width > 1 || height > 1) {
    const source = levels[levels.length - 1];
    const nw = Math.max(1, width >> 1);
    const nh = Math.max(1, height >> 1);
    const next = new ImageData(nw, nh);
    for (let y = 0; y < nh; y++) {
      for (let x = 0; x < nw; x++) {
        const sum = [0, 0, 0, 0];
        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            const i = (Math.min(height - 1, y * 2 + dy) * width + Math.min(width - 1, x * 2 + dx)) * 4;
            const a = source.data[i + 3] + 0.5;
            for (let c = 0; c < 3; c++) sum[c] += source.data[i + c] * a;
            sum[3] += a;
          }
        }
        const j = (y * nw + x) * 4;
        for (let c = 0; c < 3; c++) next.data[j + c] = sum[c] / sum[3];
        next.data[j + 3] = sum[3] / 4 - 0.5;
      }
    }
    levels.push(next);
    width = nw;
    height = nh;
  }
  for (let l = 1; l < levels.length; l++) {
    const haze = hazeMask(levels[l]);
    let lo = 0.5;
    let hi = 6;
    for (let k = 0; k < 12; k++) {
      const mid = (lo + hi) / 2;
      if (coverage(levels[l], mid, haze) < wanted) lo = mid; else hi = mid;
    }
    const data = levels[l].data;
    for (let i = 3; i < data.length; i += 4) if (!haze[i >> 2]) data[i] = Math.min(255, data[i] * hi);
  }
  return levels;
}

export function cutoutTexture(canvas, threshold = 0.5, srgb = true, hazeRects) {
  const levels = coverageMipmaps(canvas, threshold, hazeRects);
  const texture = new THREE.DataTexture(new Uint8Array(levels[0].data.buffer), canvas.width, canvas.height);
  texture.mipmaps = levels.map((l) => ({ data: new Uint8Array(l.data.buffer), width: l.width, height: l.height }));
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 8;
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function makeCrackTexture() {
  const size = 512;
  const random = makeRandom(77);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#fff';
  ctx.lineCap = 'round';
  const run = (x, y, heading, length, width) => {
    const steps = Math.ceil(length / 13);
    for (let i = 0; i < steps; i++) {
      const nx = x + Math.cos(heading) * 13;
      const ny = y + Math.sin(heading) * 13;
      if (Math.hypot(nx - size / 2, ny - size / 2) > size * 0.47) return;
      ctx.lineWidth = Math.max(0.8, width * (1 - i / steps));
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      if (width > 1.6 && random() < 0.28) run(nx, ny, heading + (random() < 0.5 ? -1 : 1) * random.range(0.5, 1.1), length * random.range(0.25, 0.5), width * 0.6);
      heading += random.range(-0.34, 0.34);
      x = nx;
      y = ny;
    }
  };
  const spokes = 8;
  for (let i = 0; i < spokes; i++) run(size / 2, size / 2, ((i + random.range(-0.3, 0.3)) / spokes) * Math.PI * 2, size * random.range(0.24, 0.46), 3.4);
  for (const radius of [0.11, 0.21]) {
    const start = random() * 6;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i <= 15; i++) {
      const turn = start + i * 0.27;
      const reach = size * radius * random.range(0.9, 1.12);
      ctx[i ? 'lineTo' : 'moveTo'](size / 2 + Math.cos(turn) * reach, size / 2 + Math.sin(turn) * reach);
    }
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}
