import * as THREE from 'three';
import { Kit } from './kit.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const color = (hex) => new THREE.Color(hex);

const HEIGHT = 0.165;
const FOOT = 0.060;
const RIM = 0.050;
const STAVES = 14;
const JUNIPER = color(0xb07a45);
const DARK = color(0x4d2c14);
const FOAM = color(0xf1e2bf);

// A wooden õllekapp with a lid: the pub lends it out, full.
export class Tankard {
  constructor(materials) {
    this.root = new THREE.Group();
    this.level = 1;
    const kit = new Kit().setFrame(0, 0, 0, 0);
    const radiusAt = (y) => FOOT + (RIM - FOOT) * (y / HEIGHT);
    for (let i = 0; i < STAVES; i++) {
      const turn = (i / STAVES) * Math.PI * 2;
      const at = (y) => v3(Math.cos(turn) * (radiusAt(y) - 0.012), y, Math.sin(turn) * (radiusAt(y) - 0.012));
      kit.cylinder('varnish', at(0), at(HEIGHT), 0.0145, 0.0125, 6, JUNIPER.clone().multiplyScalar(i % 2 ? 0.92 : 1.08));
    }
    kit.cylinder('varnish', v3(0, 0.004, 0), v3(0, HEIGHT - 0.004, 0), FOOT - 0.012, RIM - 0.012, 20, DARK);
    for (const y of [0.020, 0.034, 0.118, 0.132]) kit.cylinder('varnish', v3(0, y, 0), v3(0, y + 0.010, 0), radiusAt(y) + 0.0045, radiusAt(y + 0.01) + 0.0045, 28, DARK);
    kit.cylinder('varnish', v3(0, HEIGHT - 0.010, 0), v3(0, HEIGHT + 0.002, 0), RIM + 0.004, RIM + 0.002, 36, JUNIPER, { caps: false });
    kit.cylinder('cloth', v3(0, HEIGHT - 0.010, 0), v3(0, HEIGHT + 0.002, 0), RIM - 0.008, RIM - 0.006, 36, FOAM);
    kit.blob('cloth', 0.008, HEIGHT, 0.004, 0.036, 0.010, 0.034, FOAM, 14);
    kit.finish(this.root, materials);
    this.buildHandle(materials);
    this.buildLid(materials);
  }

  buildHandle(materials) {
    const kit = new Kit().setFrame(0, 0, 0, 0);
    const bow = [[RIM, 0.150], [0.088, 0.146], [0.102, 0.112], [0.096, 0.066], [FOOT, 0.044]].map(([z, y]) => v3(0, y, -z));
    for (let i = 1; i < bow.length; i++) kit.cylinder('varnish', bow[i - 1], bow[i], 0.0095, 0.0095, 8, JUNIPER);
    kit.finish(this.root, materials);
  }

  buildLid(materials) {
    const kit = new Kit().setFrame(0, 0, 0, 0);
    kit.cylinder('varnish', v3(0, 0, RIM), v3(0, 0.012, RIM), RIM + 0.006, RIM + 0.004, 28, JUNIPER);
    kit.cylinder('varnish', v3(0, 0.012, RIM), v3(0, 0.017, RIM), 0.030, 0.026, 20, DARK);
    kit.blob('varnish', 0, 0.022, RIM, 0.011, 0.012, 0.011, JUNIPER, 10);
    kit.box('varnish', 0, 0.014, -0.004, 0.016, 0.030, 0.016, DARK, { skipBottom: false });
    this.lid = new THREE.Group();
    kit.finish(this.lid, materials);
    this.lid.position.set(0, HEIGHT, -RIM);
    this.root.add(this.lid);
  }

  // From shut, 0, to thrown back, 1.
  open(share) {
    this.lid.rotation.x = -1.75 * share;
  }
}
