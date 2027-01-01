import * as THREE from 'three';
import { FLESH } from './wardrobe.js';
import { Kit } from './kit.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const color = (hex) => new THREE.Color(hex);
const WAIST = 1.025;

function sewn(materials, build) {
  const kit = new Kit().setFrame(0, 0, 0, 0);
  build(kit);
  const group = new THREE.Group();
  kit.finish(group, materials);
  return group;
}

// A name on a piece of cardboard.
export function cardboard(text, width, height) {
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(width * 1600), height: Math.round(height * 1600) });
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  ctx.fillStyle = '#c9a671';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#2a1a10';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${Math.round(h * 0.62)}px "Overpass", Arial, sans-serif`;
  ctx.fillText(text, w / 2, h * 0.54, w * 0.88);
  return canvas;
}

// A constable's cap, glued together out of a shoebox and a coat.
export const cap = (materials) => sewn(materials, (kit) => {
  const [navy, black, gold] = [color(0x1a2742), color(0x0d0d10), color(0xd0a23c)];
  kit.grid('cloth', 36, 6, (u, v) => {
    const turn = u * Math.PI * 2;
    const [out, up] = [[0.094, 0.050], [0.096, 0.080], [0.128, 0.112], [0.132, 0.122], [0.112, 0.130], [0.05, 0.133], [0, 0.134]][Math.round(v * 6)];
    return v3(Math.sin(turn) * out, up + 0.16 * Math.cos(turn) * out * (up > 0.09 ? 1 : 0), Math.cos(turn) * out * 1.12 - 0.006);
  }, (p) => (p.y < 0.083 && p.y > 0.0 && Math.hypot(p.x, p.z) < 0.112 ? color(0x7c1418) : navy));
  kit.grid('polish', 20, 4, (u, v) => {
    const turn = -1.05 + u * 2.1;
    const out = 0.095 + v * 0.055 * Math.cos(turn * 1.3);
    return v3(Math.sin(turn) * out, 0.055 - v * 0.022, Math.cos(turn) * out * 1.12 - 0.006);
  }, black);
  kit.grid('polish', 20, 4, (u, v) => {
    const turn = -1.05 + u * 2.1;
    const out = 0.095 + v * 0.055 * Math.cos(turn * 1.3);
    return v3(Math.sin(turn) * out, 0.053 - v * 0.022, Math.cos(turn) * out * 1.12 - 0.006);
  }, black, { flip: true });
  kit.cylinder('metal', v3(0, 0.098, 0.128), v3(0, 0.100, 0.139), 0.019, 0.017, 7, gold);
});

// The star is off last year's spruce.
export const badge = (materials) => sewn(materials, (kit) => {
  const gold = color(0xd9a93a);
  const corner = (i) => v3(Math.sin(i * 0.6283) * (i % 2 ? 0.021 : 0.050), Math.cos(i * 0.6283) * (i % 2 ? 0.021 : 0.050), 0);
  for (let i = 0; i < 10; i++) kit.triangle('metal', v3(0, 0, 0.010), corner(i + 1), corner(i), gold);
});

const [LINEN, RED] = [color(0xe2dccb), color(0xb23b34)];

export const apronBib = (materials) => sewn(materials, (kit) => {
  const bib = (u, v) => {
    const turn = (u - 0.5) * 1.15;
    return v3(Math.sin(turn) * 0.185, 0.42 - v * 0.34, Math.cos(turn) * 0.162 + 0.022 + 0.030 * v);
  };
  for (const flip of [false, true]) kit.grid('cloth', 14, 8, bib, (p) => (p.y > 0.385 ? RED : LINEN), { flip });
  for (const s of [-1, 1]) kit.cylinder('cloth', v3(s * 0.095, 0.41, 0.165), v3(s * 0.075, 0.575, 0.075), 0.010, 0.010, 8, RED);
});

// Hangs from the waist and not from the body: whoever bows does not take it along.
export const apronSkirt = (materials) => sewn(materials, (kit) => {
  const skirt = (u, v) => {
    const turn = (u - 0.5) * (2.5 - v * 0.3);
    const out = 0.215 + v * 0.065 + 0.010 * Math.sin(turn * 11) * v;
    return v3(Math.sin(turn) * out, WAIST - v * 0.62, Math.cos(turn) * out * 0.93 + 0.012);
  };
  const isRed = ({ y }) => y > WAIST - 0.04 || (y < WAIST - 0.525 && y > WAIST - 0.565);
  for (const flip of [false, true]) kit.grid('cloth', 36, 14, skirt, (p) => (isRed(p) ? RED : LINEN), { flip });
});

// Striped from the waist down, as skirts are in every parish, and in every parish differently. These are the stripes of this one.
const striped = (threads) => threads.flatMap(([hex, many]) => Array(many).fill(color(hex)));
// Every parish has its own, and Evi and Tiiu come from two.
export const SKIRT_CLOTH = {
  evi: striped([[0x8f1d22, 5], [0xd9a63c, 1], [0x1f4f37, 3], [0xe2dccb, 1], [0x22305c, 3], [0xc4562a, 1], [0x15151a, 2], [0xd9a63c, 1]]),
  tiiu: striped([[0x22305c, 5], [0xe2dccb, 1], [0x8f1d22, 2], [0x5d83a8, 3], [0xd9a63c, 1], [0x15151a, 2], [0xe2dccb, 1], [0x1f4f37, 2]]),
};
const HEM = 0.055;

export const folkSkirt = (materials, cloth) => sewn(materials, (kit) => {
  const waves = 19;
  const at = (turn, v) => {
    const out = 0.205 + 0.155 * v ** 0.85 + 0.016 * v * Math.sin(turn * waves);
    return v3(Math.sin(turn) * out, WAIST + 0.015 - v * 0.64, Math.cos(turn) * out * 0.94 + 0.010);
  };
  const stripes = cloth.length * 5;
  for (let i = 0; i < stripes; i++) {
    const [from, to] = [(i / stripes) * Math.PI * 2, ((i + 1) / stripes) * Math.PI * 2];
    const tint = cloth[i % cloth.length];
    for (const flip of [false, true]) kit.grid('cloth', 2, 9, (u, v) => at(from + (to - from) * u, v), (p) => (p.y < WAIST - 0.625 + HEM ? cloth[0] : tint), { flip });
  }
});

// In a whirl the hem flies out, and the waist stays where it is.
export function flare(skirt, share) {
  skirt.traverse(({ geometry }) => {
    if (!geometry) return;
    const { position } = geometry.attributes;
    const still = geometry.userData.still ??= position.array.slice();
    for (let i = 0; i < position.count; i++) {
      const y = still[i * 3 + 1];
      const down = Math.max(0, WAIST - y) / 0.64;
      const out = 1 + 0.36 * share * down;
      position.setXYZ(i, still[i * 3] * out, y + 0.07 * share * down ** 2, still[i * 3 + 2] * out);
    }
    position.needsUpdate = true;
  });
}

// For weddings, funerals and dancing.
export const feltHat = (materials) => sewn(materials, (kit) => {
  const [felt, ribbon] = [color(0x1a1a1d), color(0x8f1d22)];
  const rows = [[0.158, 0.046], [0.150, 0.041], [0.104, 0.048], [0.106, 0.050], [0.105, 0.078], [0.102, 0.080], [0.098, 0.150], [0.088, 0.168], [0.040, 0.160], [0, 0.158]];
  const at = (u, row) => {
    const [out, up] = rows[row];
    const turn = u * Math.PI * 2;
    return v3(Math.sin(turn) * out, up + 0.016 + 0.010 * Math.cos(turn * 2) * (row < 2 ? 1 : 0), Math.cos(turn) * out * 1.12 - 0.006);
  };
  kit.grid('cloth', 40, rows.length - 1, (u, v) => at(u, Math.round(v * (rows.length - 1))), (p) => (p.y > 0.065 && p.y < 0.095 && Math.hypot(p.x, p.z) < 0.125 ? ribbon : felt));
  kit.grid('cloth', 40, 1, (u, v) => at(u, 1 + Math.round(v)).add(v3(0, -0.004, 0)), felt, { flip: true });
});

export const shawl = (materials) => sewn(materials, (kit) => {
  const [wool, fringe] = [color(0x4a3560), color(0xc9a24a)];
  kit.grid('cloth', 40, 10, (u, v) => {
    const turn = 0.32 + u * (Math.PI * 2 - 0.64);
    const out = 0.120 + v * (0.145 + 0.035 * Math.abs(Math.sin(turn)));
    const back = 0.5 - 0.5 * Math.cos(turn);
    return v3(Math.sin(turn) * out * 1.12, 0.590 - v * (0.13 + 0.17 * back) - 0.05 * v * v, Math.cos(turn) * out * 0.88 + 0.004);
  }, (p) => (p.y < 0.36 || (Math.floor(p.y * 48) % 4 === 0) ? fringe : wool), { flip: true });
});

// Ears on a hairband.
export const catEars = (materials) => sewn(materials, (kit) => {
  const [grey, pink] = [color(0x3a3638), color(0xc98a88)];
  for (let i = 0; i < 16; i++) {
    const at = (k) => v3(Math.sin(-1.45 + (k / 16) * 2.9) * 0.103, Math.cos(-1.45 + (k / 16) * 2.9) * 0.103 + 0.038, -0.006);
    kit.cylinder('cloth', at(i), at(i + 1), 0.007, 0.007, 6, color(0x201d1f));
  }
  for (const s of [-1, 1]) {
    const [a, b, tip, back] = [v3(s * 0.020, 0.137, 0.004), v3(s * 0.088, 0.095, 0.004), v3(s * 0.077, 0.205, 0), v3(s * 0.056, 0.122, -0.034)];
    const inner = [a, b, tip].map((corner) => corner.clone().lerp(v3(s * 0.061, 0.146, 0.004), 0.36).setZ(0.0075));
    const facing = (corners) => (s > 0 ? [corners[0], corners[1], corners[2]] : [corners[1], corners[0], corners[2]]);
    kit.triangle('cloth', ...facing([a, b, tip]), grey);
    kit.triangle('cloth', ...facing(inner), pink);
    kit.triangle('cloth', ...facing([b, back, tip]), grey);
    kit.triangle('cloth', ...facing([back, a, tip]), grey);
  }
});

// Painted on with soot. The white is sour cream.
export const whiskers = (materials) => sewn(materials, (kit) => {
  const [soot, cream] = [color(0x17130f), color(0xf6f2e6)];
  kit.blob('polish', 0, -0.026, 0.123, 0.0125, 0.0095, 0.008, soot, 12);
  for (const s of [-1, 1]) for (const [i, up] of [0.008, 0, -0.009].entries()) kit.cylinder('paint', v3(s * 0.026, -0.044 + up * 0.5, 0.103), v3(s * 0.098, -0.044 + up * 2.4, 0.085 - i * 0.004), 0.0013, 0.0008, 5, i === 1 ? cream : soot);
});

export const tail = (materials) => sewn(materials, (kit) => {
  const [grey, light] = [color(0x3a3638), color(0xd8d2c6)];
  const path = new THREE.CatmullRomCurve3([v3(0.02, 0.02, -0.16), v3(0.08, -0.13, -0.32), v3(0.25, -0.10, -0.40), v3(0.36, 0.12, -0.36), v3(0.33, 0.33, -0.34), v3(0.42, 0.44, -0.34)]);
  const points = path.getPoints(26);
  for (let i = 0; i < 26; i++) kit.cylinder('cloth', points[i], points[i + 1], 0.026, 0.026, 10, i > 22 || i % 6 === 5 ? light : grey, { caps: i === 25 });
  kit.blob('cloth', ...points[26].toArray(), 0.028, 0.028, 0.028, light, 10);
});

// Below the elbow, where the first finger begins.
const KNUCKLES = -0.355;
export const pointingFinger = (materials) => sewn(materials, (kit) => {
  const skin = new THREE.Color(...FLESH);
  const [knuckle, bend, tip] = [v3(0, KNUCKLES + 0.030, 0.022), v3(0, KNUCKLES - 0.030, 0.020), v3(0, KNUCKLES - 0.085, 0.016)];
  kit.cylinder('cloth', knuckle, bend, 0.0125, 0.0115, 12, skin);
  kit.cylinder('cloth', bend, tip, 0.0115, 0.0095, 12, skin);
  kit.blob('cloth', ...tip.toArray(), 0.0098, 0.0098, 0.0098, skin, 10);
});

// Half a litre, with a label in Milvi's hand, and nothing inside but a smear. A Guest can hold it.
export class Jar {
  constructor(materials) {
    this.root = sewn(materials, (kit) => {
      const outside = [[0.0400, 0], [0.0425, 0.012], [0.0425, 0.098], [0.0360, 0.112], [0.0365, 0.128]];
      const inside = [[0.0365, 0.128], [0.0325, 0.127], [0.0325, 0.112], [0.0385, 0.097], [0.0385, 0.010], [0, 0.008]];
      const round = (rings, flip, tint) => kit.grid('polish', 32, rings.length - 1, (u, v) => {
        const [out, up] = rings[Math.round(v * (rings.length - 1))];
        return v3(Math.sin(u * Math.PI * 2) * out, up, Math.cos(u * Math.PI * 2) * out);
      }, tint, { flip });
      round(outside, false, ({ y }) => (y < 0.022 ? color(0xe9ece2) : color(0x7d9592)));
      round(inside, false, ({ x, y, z }) => (y < 0.020 + 0.012 * Math.sin(Math.atan2(x, z) * 3) || (y > 0.12 && x > 0.01) ? color(0xf2efe2) : color(0x2c3a3a)));
      kit.grid('paint', 12, 1, (u, v) => v3(Math.sin((u - 0.5) * 1.9) * 0.0428, 0.078 - v * 0.046, Math.cos((u - 0.5) * 1.9) * 0.0428), color(0xf0e8d0), { flip: true });
      for (const [up, wide] of [[0.066, 0.9], [0.054, 0.6], [0.043, 0.75]]) kit.grid('paint', 10, 1, (u, v) => v3(Math.sin((u - 0.5) * wide) * 0.0434, up - v * 0.0042, Math.cos((u - 0.5) * wide) * 0.0434), color(0x27395c), { flip: true });
    });
  }
}

// Lies beside the jar, because there is nothing to keep in.
export class JarLid {
  constructor(materials) {
    this.root = sewn(materials, (kit) => {
      kit.cylinder('paint', v3(0, 0, 0), v3(0, 0.014, 0), 0.039, 0.039, 28, color(0xb23b34));
      kit.cylinder('paint', v3(0, 0.014, 0), v3(0, 0.016, 0), 0.036, 0.030, 28, color(0xc9574e));
    });
  }

  lieOn({ position: { x, y, z } }) {
    this.root.position.set(x + 0.115, y, z + 0.01);
  }
}
