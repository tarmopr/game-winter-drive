import * as THREE from 'three';
import { breakable, solidBox } from './colliders.js';
import { makeRandom, valueNoise } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const SNOW = new THREE.Color(0xffffff);
// Birch, birch that has seen a summer outdoors, and alder, which turns orange.
const SPLIT = [0xc9ad86, 0xbd9c72, 0x9c876c, 0xa8906f, 0x9a6a45].map((hex) => new THREE.Color(hex));
const BARKS = [0xb9b4aa, 0xb9b4aa, 0x9a948a, 0x4f4438].map((hex) => new THREE.Color(hex));
const STAKE = new THREE.Color(0x54483c);
const LOG_LENGTH = 0.4;
const ROW = 0.155;
const SPACING = 0.142;
const THIN_ONES = 0.16;
const BARK_RIM = 0.92;
const RIM_STANDS_BACK = 0.004;
const GROUND = 0.06;

const arc = (middle, span, steps) => Array.from({ length: steps + 1 }, (_, i) => middle + span * (i / steps - 0.5));

// One log: a quarter of a trunk lying on its bark or on its edge, or a thin one left round.
function layLog(kit, random, { x, y, z, isUpsideDown }) {
  const isThin = random() < THIN_ONES;
  const radius = isThin ? ROW * random.range(0.46, 0.52) : ROW * random.range(0.94, 1.18);
  const lean = random.range(-0.14, 0.14);
  const bark = arc((isUpsideDown ? -Math.PI / 2 : Math.PI / 2) + lean, isThin ? Math.PI * 2 * (6 / 7) : random.range(1.45, 1.8), isThin ? 6 : 3).map((angle) => ({ y: Math.sin(angle) * radius, z: Math.cos(angle) * radius, isBark: true }));
  const section = isThin ? bark : [{ y: 0, z: 0 }, ...bark];
  const base = random.range(-0.012, 0.012) + (isThin ? y + ROW / 2 : isUpsideDown ? y + ROW * 1.04 : y - ROW * 0.04);
  const sticksOut = random.range(-0.025, 0.025);
  const half = (LOG_LENGTH / 2) * random.range(0.93, 1.05);
  const at = (point, end, share = 1) => v3(x + sticksOut + end * half, base + point.y * share, z + point.z * share);
  const barkTint = random.pick(BARKS).clone().multiplyScalar(random.range(0.75, 1.1));
  const woodTint = random.pick(SPLIT).clone().multiplyScalar(random.range(0.7, 1.15));
  kit.asOneBit(() => {
    section.forEach((from, i) => {
      const to = section[(i + 1) % section.length];
      const isBark = from.isBark && to.isBark;
      kit.quad('paint', at(from, -1), at(from, 1), at(to, 1), at(to, -1), isBark ? barkTint : woodTint);
    });
    const sawn = 1 + RIM_STANDS_BACK / half;
    for (const [end, share, tint] of [[1, 1, barkTint], [sawn, BARK_RIM, woodTint], [-1, 1, barkTint], [-sawn, BARK_RIM, woodTint]]) {
      for (let i = 1; i + 1 < section.length; i++) {
        const [second, third] = end > 0 ? [section[i + 1], section[i]] : [section[i], section[i + 1]];
        kit.triangle('paint', at(section[0], end, share), at(second, end, share), at(third, end, share), tint);
      }
    }
  });
}

// A stack of split logs along a wall that stands on the side of smaller x. It rolls apart, log by log.
export function stackFirewood(kit, { x, z, length, height, house }) {
  const random = makeRandom(Math.round(house.x * 17 + house.z));
  const wall = kit.toWorld(x - LOG_LENGTH / 2 - 0.05, 0, z);
  const away = kit.directionToWorld(1, 0, 0);
  const rows = Math.round(height / ROW);
  const inRow = Math.floor(length / SPACING);
  breakable(kit, { kind: 'woodpile', house, backedBy: { x: wall.x, z: wall.z, nx: away.x, nz: away.z } }, () => {
    solidBox(kit, x, z, LOG_LENGTH / 2 + 0.06, length / 2 + 0.05);
    for (const end of [-1, 1]) for (const across of [-0.13, 0.13]) kit.cylinder('paint', v3(x + across, -0.2, z + end * (length / 2 + 0.03)), v3(x + across, height + 0.22, z + end * (length / 2 + 0.06)), 0.032, 0.026, 6, STAKE);
    for (let row = 0; row < rows; row++) {
      for (let i = 0; i < inRow; i++) layLog(kit, random, { x, y: GROUND + row * ROW, z: z + (i - (inRow - 1) / 2) * SPACING, isUpsideDown: (i + row) % 2 === 0 });
    }
    const top = GROUND + rows * ROW;
    kit.grid('snow', 5, 20, (u, v) => {
      const across = (u - 0.5) * (LOG_LENGTH + 0.14);
      const along = (v - 0.5) * (length + 0.04);
      const edge = Math.min(1, Math.min(v, 1 - v) * 10) * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2));
      return v3(x + across, top - 0.03 + 0.17 * Math.sqrt(edge) * (0.85 + 0.35 * valueNoise(along * 2.4, x)), z - along);
    }, SNOW);
  });
}
