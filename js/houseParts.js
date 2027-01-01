import * as THREE from 'three';
import { clamp, lerp, valueNoise } from './util.js';
import { solidBox } from './colliders.js';

// What houses are put together from: roofs and the snow on them, windows, doors, steps, lamps, chimneys and firewood.
export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const color = (hex, gain = 1) => new THREE.Color(hex).multiplyScalar(gain);
export const WHITE_TRIM = color(0xcfcabd);
export const SNOW = color(0xffffff);
export const ROOF_GREY = color(0x8f8d88);
const WARM = [1.0, 0.60, 0.27];

export const smokeSources = [];

export function litWindowLight(lights, kit, x, y, z, facing, strength, group = kit.windowGroup, tone = WARM) {
  const p = kit.toWorld(x + facing.x * 0.25, y - 0.1, z + facing.z * 0.25);
  const d = kit.directionToWorld(facing.x, -0.32, facing.z);
  lights.add({ position: p.toArray(), color: tone.map((c) => c * strength * 2.2), radius: 12, direction: d.toArray(), cosOuter: -0.05, cosInner: 0.85, group });
}

export function addWindow(kit, spec) {
  const { x, y, z, facing, w, h, trim = WHITE_TRIM, bars = 'cross' } = spec;
  const across = v3(facing.z, 0, -facing.x);
  const place = (a, b, out, bw, bh, bd, tint, material = 'paint') => {
    const p = v3(x, y, z).addScaledVector(across, a).add(v3(facing.x * out, b, facing.z * out));
    if (Math.abs(facing.z) > 0.5) kit.box(material, p.x, p.y, p.z, bw, bh, bd, tint, { skipBottom: false });
    else kit.box(material, p.x, p.y, p.z, bd, bh, bw, tint, { skipBottom: false });
  };
  kit.pane(x + facing.x * 0.012, y, z + facing.z * 0.012, facing, w, h, spec);
  const casing = 0.11;
  place(0, h / 2 + casing / 2, 0.03, w + casing * 2.6, casing * 1.25, 0.09, trim);
  place(0, -h / 2 - casing / 2, 0.045, w + casing * 2.6, casing * 0.8, 0.13, trim);
  place(-w / 2 - casing / 2, 0, 0.025, casing, h, 0.07, trim);
  place(w / 2 + casing / 2, 0, 0.025, casing, h, 0.07, trim);
  const thin = 0.038;
  if (bars === 'cross' || bars === 'tall') {
    place(0, 0, 0.022, thin * 1.4, h, 0.045, trim);
    place(0, bars === 'cross' ? h * 0.19 : h * 0.24, 0.022, w, thin, 0.04, trim);
  } else if (bars === 'six') {
    place(0, 0, 0.022, thin * 1.3, h, 0.045, trim);
    place(0, h / 6, 0.02, w, thin * 0.8, 0.04, trim);
    place(0, -h / 6, 0.02, w, thin * 0.8, 0.04, trim);
  } else if (bars === 'side') {
    place(w * 0.16, 0, 0.022, thin * 1.4, h, 0.045, trim);
  }
  for (const [a, sw] of [[-w * 0.21, w * 0.42], [w * 0.24, w * 0.36]]) place(a, -h / 2 - 0.005, 0.07, sw, 0.06, 0.07, SNOW, 'snow');
}

function roofBlanket(kit, { length, depth, eave, rise, overhang, gableOver, thickness, seed }) {
  const halfSpan = depth / 2 + overhang;
  const slope = rise / (depth / 2);
  const totalLength = length + gableOver * 2;
  const top = (q) => {
    const z = q * halfSpan;
    const peak = eave + rise + 0.07;
    return { z, y: peak - Math.sqrt((Math.abs(z) * slope) ** 2 + 0.012) };
  };
  const nu = Math.max(14, Math.round(totalLength / 0.42));
  const nv = 26;
  kit.grid('snow', nu, nv, (u, v) => {
    const q = clamp((v - 0.08) / 0.84, 0, 1) * 2 - 1;
    const endFade = Math.min(1, Math.min(u, 1 - u) * nu / 1.6);
    const roundEnd = Math.sqrt(1 - (1 - endFade) ** 2);
    const x = lerp(-0.5, 0.5, u) * (totalLength + 0.05 * roundEnd);
    const { z, y } = top(q);
    const edge = Math.min(1, (1 - Math.abs(q)) * halfSpan / 0.34);
    const swell = Math.sqrt(1 - (1 - edge) ** 2);
    const lump = 0.86 + 0.24 * valueNoise(x * 0.55 + seed, z * 0.6) + 0.10 * valueNoise(x * 1.9, z * 1.7 + seed);
    const lift = thickness * lump * (0.30 + 0.70 * swell) * (0.35 + 0.65 * roundEnd);
    const under = v < 0.08 || v > 0.92;
    const droop = edge < 1 ? (1 - edge) * 0.06 * (1 + valueNoise(x * 1.1, seed + Math.sign(q) * 3)) : 0;
    const out = Math.sign(q) * droop;
    const tuck = under ? Math.min(1, v < 0.08 ? (0.08 - v) / 0.08 : (v - 0.92) / 0.08) : 0;
    return v3(x, y + lift * (1 - tuck) - droop - tuck * 0.01, z + out * (1 - tuck));
  }, SNOW, { flip: true });
  for (const end of [-1, 1]) {
    kit.grid('snow', nv, 1, (u, v) => {
      const q = u * 2 - 1;
      const { z, y } = top(q);
      return v3(end * (totalLength / 2 + 0.004), y + (v === 0 ? 0 : thickness * 0.34), z);
    }, SNOW, { flip: end > 0 });
  }
}

export function gableRoof(kit, options) {
  const { length, depth, eave, rise, overhang = 0.5, gableOver = 0.42, trim = WHITE_TRIM, tint = ROOF_GREY } = options;
  const halfSpan = depth / 2 + overhang;
  const slope = rise / (depth / 2);
  const halfLength = length / 2 + gableOver;
  const peak = eave + rise;
  for (const s of [-1, 1]) {
    const lowY = peak - halfSpan * slope;
    const ridge = [v3(-halfLength, peak + 0.05, 0), v3(halfLength, peak + 0.05, 0)];
    const low = [v3(-halfLength, lowY + 0.05, s * halfSpan), v3(halfLength, lowY + 0.05, s * halfSpan)];
    if (s > 0) kit.quad('eternit', low[0], low[1], ridge[1], ridge[0], tint);
    else kit.quad('eternit', low[1], low[0], ridge[0], ridge[1], tint);
    const under = [low[0].clone().add(v3(0, -0.07, 0)), low[1].clone().add(v3(0, -0.07, 0)), ridge[1].clone().add(v3(0, -0.07, 0)), ridge[0].clone().add(v3(0, -0.07, 0))];
    if (s > 0) kit.quad('paint', under[3], under[2], under[1], under[0], color(0x6a5c4a));
    else kit.quad('paint', under[2], under[3], under[0], under[1], color(0x6a5c4a));
    kit.box('paint', 0, lowY - 0.005, s * (halfSpan - 0.015), halfLength * 2, 0.13, 0.035, trim, { skipBottom: false });
    const run = Math.hypot(halfSpan, peak - lowY);
    const pitch = Math.atan2(peak - lowY, halfSpan);
    for (const e of [-1, 1]) {
      kit.box('paint', e * (halfLength - 0.02), (peak + lowY) / 2 - 0.02, s * halfSpan * 0.5, 0.04, 0.19, run + 0.03, trim, { tilt: new THREE.Euler(s * pitch, 0, 0), skipBottom: false });
    }
  }
  roofBlanket(kit, { length, depth, eave, rise, overhang, gableOver, thickness: options.snow ?? 0.30, seed: options.seed });
}

export function icicles(kit, random, length, y, z, count) {
  for (let i = 0; i < count; i++) {
    const cluster = Math.sin(i * 1.7) * 0.5;
    const x = random.range(-0.5, 0.5) * length + cluster;
    if (Math.abs(x) > length / 2) continue;
    const drop = random.range(0.07, 0.42) * (0.4 + 0.6 * random());
    kit.cylinder('ice', v3(x, y, z), v3(x, y - drop, z), 0.016 + drop * 0.022, 0.001, 5, color(0xffffff), { caps: false });
  }
}

export function chimney(kit, x, ridgeY, z, { smoke = true, tall = 1.05, tint = 0x8a4a36, material = 'brick' } = {}) {
  kit.box(material, x, ridgeY + tall / 2 - 0.5, z, 0.62, tall + 1, 0.62, color(tint));
  kit.box(material, x, ridgeY + tall + 0.02, z, 0.74, 0.12, 0.74, color(tint, 0.85));
  kit.box('paint', x, ridgeY + tall + 0.10, z, 0.40, 0.06, 0.40, color(0x0a0908));
  for (const [dx, dz, w, d] of [[-0.28, 0, 0.15, 0.68], [0.28, 0, 0.14, 0.68], [0, 0.28, 0.5, 0.14]]) kit.box('snow', x + dx, ridgeY + tall + 0.12, z + dz, w, 0.09, d, SNOW);
  if (smoke) smokeSources.push(Object.assign(kit.toWorld(x, ridgeY + tall + 0.2, z), { group: kit.lightGroup }));
}

export function doorPart(kit, x, y, z, facing) {
  const across = v3(facing.z, 0, -facing.x);
  const horizontal = Math.abs(facing.z) > 0.5;
  return (a, b, out, bw, bh, bd, c, m = 'paint') => {
    const p = v3(x, y + b, z).addScaledVector(across, a).add(v3(facing.x * out, 0, facing.z * out));
    kit.box(m, p.x, p.y, p.z, horizontal ? bw : bd, bh, horizontal ? bd : bw, c, { skipBottom: false });
  };
}

export function doorFrame(put, trim, w, h) {
  for (const s of [-1, 1]) put(s * (w / 2 + 0.06), h / 2, 0.035, 0.12, h + 0.08, 0.10, trim);
  put(0, h + 0.07, 0.035, w + 0.26, 0.14, 0.11, trim);
}

export const doorPane = (kit, x, y, z, facing, w, h, seed, group) => kit.pane(x, y + h * 0.74, z, facing, w * 0.5, h * 0.3, { seed, level: 0.7, type: 3, group, tint: color(0xc9a878) });

export function door(kit, x, y, z, facing, tint, trim, { w = 0.95, h = 2.02, glass = false } = {}) {
  const put = doorPart(kit, x, y, z, facing);
  put(0, h / 2, 0.02, w, h, 0.06, tint, 'boardV');
  doorFrame(put, trim, w, h);
  put(w * 0.36, h * 0.48, 0.075, 0.035, 0.14, 0.05, color(0x777777), 'metal');
  if (glass) doorPane(kit, x + facing.x * 0.058, y, z + facing.z * 0.058, facing, w, h, x * 3.1 + z, kit.windowGroup);
}

export function steps(kit, x, z, facing, floorY, w) {
  const horizontal = Math.abs(facing.z) > 0.5;
  for (let i = 0; i < 2; i++) {
    const h = floorY * (1 - i * 0.5);
    const out = 0.45 + i * 0.34;
    kit.box('stone', x + facing.x * out, h / 2 - 0.05, z + facing.z * out, horizontal ? w : 0.4 + (1 - i) * 0.3, h, horizontal ? 0.4 + (1 - i) * 0.3 : w, color(0xb0aca4));
  }
  solidBox(kit, x + facing.x * 0.5, z + facing.z * 0.5, horizontal ? w / 2 : 0.5, horizontal ? 0.5 : w / 2);
}

export function porchLamp(kit, lights, x, y, z, facing, strength = 3.2) {
  kit.box('paint', x + facing.x * 0.05, y, z + facing.z * 0.05, 0.09, 0.14, 0.09, color(0x222222));
  kit.blob('glow', x + facing.x * 0.15, y - 0.04, z + facing.z * 0.15, 0.055, 0.075, 0.055, new THREE.Color(9, 5.6, 2.5), 8);
  const p = kit.toWorld(x + facing.x * 0.32, y - 0.06, z + facing.z * 0.32);
  lights.add({ position: p.toArray(), color: [1.0 * strength, 0.62 * strength, 0.28 * strength], radius: 12, direction: kit.directionToWorld(facing.x, -0.5, facing.z).toArray(), cosOuter: -0.6, cosInner: 0.2, group: kit.lightGroup });
}

export function woodpile(kit, x, z, length, height, alongX = true) {
  const d = 0.42;
  kit.box('logEnds', x, height / 2 + 0.06, z, alongX ? length : d, height, alongX ? d : length, color(0xffffff));
  kit.grid('snow', 12, 5, (u, v) => {
    const a = (u - 0.5) * (length + 0.12);
    const b = (v - 0.5) * (d + 0.16);
    const edge = Math.min(1, Math.min(u, 1 - u) * 9) * Math.sqrt(Math.max(0, 1 - (2 * v - 1) ** 2));
    const y = height + 0.05 + 0.17 * Math.sqrt(edge) * (0.9 + 0.3 * valueNoise(a * 2, x));
    return alongX ? v3(x + a, y, z - b) : v3(x + b, y, z + a);
  }, SNOW);
  solidBox(kit, x, z, (alongX ? length : d) / 2 + 0.05, (alongX ? d : length) / 2 + 0.05);
}

// Turned by a quarter, for a roof whose ridge runs from front to back.
export function crosswise(kit, x, z, build) {
  const saved = kit.frame.clone();
  kit.frame.multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x, 0, z));
  kit.rotation.setFromMatrix4(kit.frame);
  build();
  kit.frame.copy(saved);
  kit.rotation.setFromMatrix4(kit.frame);
}

export function signTexture(lines, { w = 512, h = 128, background = '#1c4f9c', ink = '#ffffff', border = true, font = '700 84px "Overpass", "Helvetica Neue", Arial, sans-serif' } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  if (border) {
    ctx.lineWidth = h * 0.035;
    ctx.beginPath();
    ctx.roundRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12, h * 0.1);
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = font;
  lines.forEach((line, i) => ctx.fillText(line, w / 2, (h * (i + 0.5)) / lines.length + h * 0.03, w * 0.9));
  return canvas;
}
