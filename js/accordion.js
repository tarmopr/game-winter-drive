import * as THREE from 'three';
import { Kit } from './kit.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const color = (hex) => new THREE.Color(hex);

// As seen from whoever plays it: the keys under the right hand, the buttons under the left one, and the bellows between them.
const AT = { x: -0.155, y: 0.285, z: 0.300 };
const BOX = { wide: 0.080, high: 0.350, deep: 0.165 };
const BASS = { wide: 0.075, high: 0.310, deep: 0.155 };
const WIDTH = { shut: 0.070, open: 0.270 };
const PLEATS = 11;
const [PEARL, IVORY, EBONY, CREAM, LEATHER, BRASS] = [0x8c1a1c, 0xe9e2cf, 0x121113, 0xd8c9a2, 0x3b2214, 0xc9a24a].map(color);

// A small red one with a strap that has been mended.
export class Accordion {
  constructor(materials) {
    this.materials = materials;
    this.root = new THREE.Group();
    this.root.position.set(AT.x, AT.y, AT.z);
    this.treble = this.part((kit) => this.buildTreble(kit));
    this.bass = this.part((kit) => this.buildBass(kit));
    this.bellows = this.part((kit) => this.buildBellows(kit));
    this.squeeze(0.3);
  }

  part(build) {
    const kit = new Kit().setFrame(0, 0, 0, 0);
    build(kit);
    const group = new THREE.Group();
    kit.finish(group, this.materials);
    this.root.add(group);
    return group;
  }

  buildTreble(kit) {
    const { wide, high, deep } = BOX;
    kit.box('polish', -wide / 2, 0, 0, wide, high, deep, PEARL, { skipBottom: false });
    kit.box('metal', -wide / 2, 0.02, deep / 2 + 0.002, wide * 0.72, high * 0.72, 0.006, BRASS, { skipBottom: false });
    for (let i = 0; i < 8; i++) kit.box('cloth', -wide / 2, -0.085 + i * 0.030, deep / 2 + 0.0055, wide * 0.55, 0.008, 0.002, EBONY);
    kit.box('paint', -wide - 0.030, 0, deep * 0.22, 0.060, high * 0.96, 0.020, EBONY, { skipBottom: false });
    for (let i = 0; i < 17; i++) {
      const y = high * (0.45 - (i / 16) * 0.90);
      kit.box('paint', -wide - 0.032, y, deep * 0.22 + 0.014, 0.054, 0.0175, 0.012, IVORY, { skipBottom: false });
      if (![2, 6].includes(i % 7)) kit.box('paint', -wide - 0.016, y - 0.0098, deep * 0.22 + 0.022, 0.030, 0.0095, 0.012, EBONY, { skipBottom: false });
    }
    this.strap(kit, -wide * 0.5);
  }

  buildBass(kit) {
    const { wide, high, deep } = BASS;
    kit.box('polish', wide / 2, 0, 0, wide, high, deep, PEARL, { skipBottom: false });
    for (let row = 0; row < 6; row++) for (let i = 0; i < 3; i++) kit.blob('paint', wide + 0.003, -0.10 + row * 0.040, -0.02 + i * 0.030 + row * 0.004, 0.005, 0.006, 0.006, IVORY, 8);
    kit.box('cloth', wide + 0.022, 0, 0.045, 0.006, high * 0.9, 0.050, LEATHER, { skipBottom: false });
  }

  // Goes up over the shoulder and out of sight behind the back.
  strap(kit, x) {
    const over = [v3(x, 0.16, -0.07), v3(x + 0.02, 0.255, -0.16), v3(x + 0.035, 0.262, -0.30)];
    for (let i = 1; i < over.length; i++) kit.cylinder('cloth', over[i - 1], over[i], 0.012, 0.012, 8, LEATHER);
  }

  // One metre wide, to be pressed together.
  buildBellows(kit) {
    const ring = (half, u) => [[-half[0], -half[1]], [half[0], -half[1]], [half[0], half[1]], [-half[0], half[1]]].map(([z, y]) => v3(u, y, z));
    const halfAt = (i) => (i % 2 ? [0.076, 0.168] : [0.062, 0.152]);
    for (let i = 0; i < PLEATS * 2; i++) {
      const [from, to] = [ring(halfAt(i), i / (PLEATS * 2)), ring(halfAt(i + 1), (i + 1) / (PLEATS * 2))];
      for (let side = 0; side < 4; side++) {
        const next = (side + 1) % 4;
        kit.quad('cloth', from[side], from[next], to[next], to[side], i % 2 ? CREAM : PEARL);
        kit.quad('cloth', from[next], from[side], to[side], to[next], i % 2 ? CREAM : PEARL);
      }
    }
  }

  // open: from 0 to 1.
  squeeze(open) {
    this.width = WIDTH.shut + (WIDTH.open - WIDTH.shut) * open;
    this.bellows.scale.x = this.width;
    this.bass.position.x = this.width;
    this.bass.rotation.z = -0.10 * open;
  }

  // Where the left hand and the right one are, seen from the body it hangs on.
  handAt(index, into) {
    return index ? into.set(AT.x - BOX.wide - 0.045, AT.y + 0.01, AT.z + 0.075) : into.set(AT.x + this.width + BASS.wide + 0.035, AT.y - 0.01, AT.z + 0.030);
  }
}
