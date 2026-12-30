import * as THREE from 'three';
import { DRAWN } from './carShape.js';

const HALF_EXTENT = [1.25, 1.05, 2.40];
const CENTRE = [0, 0.95, 0];
const CELLS = [40, 34, 76];
const REACH = 0.6;

const length3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);

function roundedBox(p, centre, half, radius) {
  const q = p.map((v, i) => Math.abs(v - centre[i]) - half[i] + radius);
  return length3(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(...q), 0) - radius;
}

function wheel([x, y, z], side, axle, { clearance, wheels: { radius, width } }) {
  const radial = Math.hypot(y - radius + clearance - DRAWN.clearance, z - axle) - radius;
  const across = Math.abs(x - side * 0.655) - width / 2;
  return Math.hypot(Math.max(radial, 0), Math.max(across, 0)) + Math.min(Math.max(radial, across), 0);
}

// Flat faces between the foot of the cabin and its roof, each leaning as far as the glass does.
function cabin([x, y, z], { front, rear, frontRun, rearRun, foot, roof, crown, halfWidths }) {
  const height = roof - foot;
  const leaning = (out, run) => (out * height + (y - foot - 0.02) * run) / Math.hypot(height, run);
  return Math.max(
    y - roof - crown, foot - 0.035 - y,
    leaning(Math.abs(x) - halfWidths[0], halfWidths[0] - halfWidths[1]),
    leaning(z - front, frontRun),
    leaning(rear - z, rearRun),
  );
}

function carDistance(p, { nose, tail, deck, cabin: upper }, dynamics) {
  const [middle, length] = [(nose + tail) / 2, (nose - tail) / 2];
  const lid = (deck.hood[1] + deck.boot[1]) / 2;
  let nearest = Math.min(
    roundedBox(p, [0, (0.215 + lid) / 2, middle], [0.76, (lid - 0.215) / 2, length], 0.10),
    roundedBox(p, [0, 0.42, middle], [0.80, 0.09, length + 0.12], 0.05),
    cabin(p, upper),
    roundedBox(p, [0, upper.roof + 0.22, -0.24], [0.43, 0.10, 0.41], 0.02),
  );
  for (const side of [-1, 1]) for (const axle of [1.16, -1.13]) nearest = Math.min(nearest, wheel(p, side, axle, dynamics));
  return nearest;
}

// How far every point around the car is from its surface, for soft shadows that turn with it.
export function carVolume(shape, dynamics) {
  const [nx, ny, nz] = CELLS;
  const data = new Uint8Array(nx * ny * nz);
  const at = (i, n, axis) => CENTRE[axis] + ((i + 0.5) / n - 0.5) * 2 * HALF_EXTENT[axis];
  let cursor = 0;
  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const distance = carDistance([at(i, nx, 0), at(j, ny, 1), at(k, nz, 2)], shape, dynamics);
        data[cursor++] = Math.round(Math.min(1, Math.max(0, distance / REACH * 0.8 + 0.2)) * 255);
      }
    }
  }
  const texture = new THREE.Data3DTexture(data, nx, ny, nz);
  texture.format = THREE.RedFormat;
  texture.type = THREE.UnsignedByteType;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

const vec3Of = (values) => `vec3(${values.map((v) => v.toFixed(4)).join(', ')})`;

export const carVolumeGlsl = /* glsl */ `
float carDistance(vec3 local) {
  return (texture(uCarVolume, (local - ${vec3Of(CENTRE)}) / ${vec3Of(HALF_EXTENT)} * 0.5 + 0.5).r - 0.2) * ${(REACH / 0.8).toFixed(4)};
}

float carShadow(vec3 worldPoint, vec3 toLight, float hardness) {
  vec3 ro = (uCarInverse * vec4(worldPoint, 1.0)).xyz - ${vec3Of(CENTRE)};
  if (dot(ro, ro) > 220.0) return 1.0;
  vec3 rd = mat3(uCarInverse) * toLight;
  vec3 inverse = 1.0 / (rd + vec3(1e-5));
  vec3 middle = -ro * inverse;
  vec3 spread = abs(inverse) * ${vec3Of(HALF_EXTENT)};
  vec3 entry = middle - spread;
  vec3 leave = middle + spread;
  float t = max(max(max(entry.x, entry.y), entry.z), 0.0);
  float end = min(min(leave.x, leave.y), leave.z);
  if (t >= end) return 1.0;
  ro += ${vec3Of(CENTRE)};
  float open = 1.0;
  t += 0.03;
  for (int i = 0; i < 20; i++) {
    float gap = carDistance(ro + rd * t);
    open = min(open, 0.5 + 0.5 * hardness * gap / (t + 0.12));
    if (open <= 0.0 || t > end) break;
    t += clamp(gap * 0.9, 0.055, 0.30);
  }
  open = clamp(open, 0.0, 1.0);
  return open * open * (3.0 - 2.0 * open);
}

float carOcclusion(vec3 worldPoint) {
  vec3 local = (uCarInverse * vec4(worldPoint, 1.0)).xyz;
  if (any(greaterThan(abs(local - ${vec3Of(CENTRE)}), ${vec3Of(HALF_EXTENT)} + vec3(-0.02, 0.4, -0.02)))) return 1.0;
  float low = clamp(carDistance(local + vec3(0.0, 0.07, 0.0)) / 0.16, 0.0, 1.0);
  float high = clamp(carDistance(local + vec3(0.0, 0.26, 0.0)) / 0.52, 0.0, 1.0);
  vec2 toEdge = ${vec3Of(HALF_EXTENT)}.xz - abs(local.xz - ${vec3Of(CENTRE)}.xz);
  float reach = smoothstep(0.02, 0.42, min(toEdge.x, toEdge.y));
  return mix(1.0, (0.35 + 0.65 * low) * (0.12 + 0.88 * high), reach);
}
`;
