import * as THREE from 'three';
import { DRAWN, tyreMiddle } from './carShape.js';

const CELLS = [40, 34, 76];
const REACH = 0.6;

const length3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);

function roundedBox(p, centre, half, radius) {
  const q = p.map((v, i) => Math.abs(v - centre[i]) - half[i] + radius);
  return length3(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(...q), 0) - radius;
}

function wheel([x, y, z], place, dynamics) {
  const { clearance } = dynamics;
  const { radius, width } = dynamics.tyreOf(place);
  const radial = Math.hypot(y - radius + clearance - DRAWN.clearance, z - place.z) - radius;
  const across = Math.abs(x - tyreMiddle(dynamics, place)) - width / 2;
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

const toWheels = (p, dynamics) => Math.min(...dynamics.stance.wheels.map((place) => wheel(p, place, dynamics)));
const toParcels = (p, { cabin: { roof }, carriesAt = roof, luggageBack = 0, aside = 0 }) => roundedBox(p, [aside, carriesAt + 0.22, luggageBack - 0.24], [0.43, 0.10, 0.41], 0.02);

function carDistance(p, { nose, tail, deck, plan: { halfWidth }, cabin: upper }) {
  const [middle, length] = [(nose + tail) / 2, (nose - tail) / 2];
  const lid = (deck.hood[1] + deck.boot[1]) / 2;
  return Math.min(
    roundedBox(p, [0, (0.215 + lid) / 2, middle], [halfWidth - 0.01, (lid - 0.215) / 2, length], 0.10),
    roundedBox(p, [0, 0.42, middle], [halfWidth + 0.03, 0.09, length + 0.12], 0.05),
    cabin(p, upper),
  );
}

const busDistance = (p, { nose }) => Math.min(roundedBox(p, [0, 1.27, 0], [1.12, 0.83, nose], 0.32), roundedBox(p, [0, 1.95, 0], [1.02, 0.79, nose - 0.32], 0.55));

const TRACTOR_BOXES = [
  { at: [0, 0.77, 0.75], half: [0.21, 0.30, 0.67] },
  { at: [0, 0.62, -0.45], half: [0.25, 0.45, 0.35] },
  { at: [0, 0.63, -1.80], half: [0.66, 0.16, 0.46] },
  { at: [0, 1.77, -0.39], half: [0.65, 0.03, 0.73] },
  ...[-1, 1].map((side) => ({ at: [side * 0.70, 0.77, -0.65], half: [0.14, 0.29, 0.60] })),
];
const RACER_BOXES = [
  { at: [0, 0.40, 0.02], half: [0.25, 0.23, 0.48] },
  { at: [0, 0.33, 0.95], half: [0.21, 0.15, 0.50] },
  { at: [0, 0.24, 1.62], half: [0.28, 0.06, 0.28] },
  { at: [0, 0.40, -0.92], half: [0.20, 0.24, 0.48] },
  { at: [0, 0.94, -1.64], half: [0.50, 0.06, 0.15] },
  ...[-1, 1].map((side) => ({ at: [side * 0.44, 0.37, -0.27], half: [0.18, 0.17, 0.51] })),
];
const WADER_BOXES = [
  { at: [0, 0.48, -0.55], half: [0.52, 0.27, 1.15] },
  { at: [0, 0.54, 0.85], half: [0.40, 0.27, 0.40] },
  { at: [0, 0.72, 1.45], half: [0.22, 0.20, 0.35] },
  { at: [0, 0.97, -1.35], half: [0.44, 0.02, 0.39] },
  { at: [0, 1.02, 0.71], half: [0.43, 0.22, 0.02] },
  ...[-1, 1].flatMap((side) => [{ at: [side * 0.805, 0.93, -0.925], half: [0.18, 0.02, 0.41] }, { at: [side * 0.60, 0.445, 0.035], half: [0.12, 0.11, 0.30] }]),
];
const SIDECAR_BOXES = [
  { at: [0, 0.55, 0.02], half: [0.14, 0.32, 0.50] },
  { at: [0, 0.98, 0.34], half: [0.33, 0.04, 0.09] },
  { at: [0, 0.80, 0.56], half: [0.09, 0.14, 0.12] },
  { at: [-0.72, 0.54, -0.22], half: [0.26, 0.22, 0.68] },
  { at: [-0.72, 0.52, 0.42], half: [0.14, 0.14, 0.22] },
  { at: [-0.46, 0.26, -0.18], half: [0.40, 0.03, 0.40] },
];
const LORRY_BOXES = [
  { at: [0, 0.98, 2.02], half: [0.38, 0.34, 0.60] },
  { at: [0, 1.28, 0.85], half: [0.72, 0.72, 0.55] },
  { at: [0, 0.66, 0.0], half: [0.44, 0.09, 2.60] },
  { at: [0, 0.52, 2.80], half: [0.94, 0.07, 0.04] },
  { at: [0, 1.07, -1.34], half: [1.05, 0.06, 1.50] },
  { at: [0, 1.50, 0.15], half: [1.05, 0.38, 0.03] },
  { at: [0, 1.40, -2.84], half: [1.05, 0.27, 0.02] },
  ...[-1, 1].flatMap((side) => [
    { at: [side * 0.72, 0.99, 2.12], half: [0.27, 0.06, 0.42] },
    { at: [side * 0.72, 0.72, 2.62], half: [0.27, 0.24, 0.05] },
    { at: [side * 0.84, 0.54, 0.80], half: [0.16, 0.03, 0.66] },
    { at: [side * 1.04, 1.40, -1.34], half: [0.02, 0.27, 1.50] },
  ]),
];
const toBoxes = (boxes) => (p) => Math.min(...boxes.map(({ at, half }) => roundedBox(p, at, half, 0.02)));

// An egg, a suitcase behind it and two ears.
function bubbleDistance([x, y, z], { cabin: { roof }, plan: { halfWidth } }) {
  const [across, up, along] = [x / halfWidth, (y - 0.62) / (y > 0.62 ? roof - 0.62 : 0.46), (z - 0.05) / (z > 0.05 ? 1.07 : 1.19)];
  const egg = (length3(across, up, along) ** 0.9 - 1) * 0.55;
  const ear = length3(Math.abs(x) - 0.742, y - 0.69, (z - 0.68) * 0.7) - 0.09;
  return Math.min(egg, ear, roundedBox([x, y, z], [0, 0.64, -1.29], [0.39, 0.14, 0.20], 0.02));
}

// The box in which distances are measured, and how far a point is from the metal.
export const CAR_SOLID = { centre: [0, 0.95, 0], half: [1.25, 1.05, 2.40], distance: carDistance };
export const LONG_CAR_SOLID = { centre: [0, 0.95, -0.08], half: [1.40, 1.05, 3.20], distance: carDistance };
export const BUS_SOLID = { centre: [0, 1.55, 0], half: [1.70, 1.70, 4.0], distance: busDistance };

export const BUBBLE_SOLID = { centre: [0, 0.95, -0.15], half: [1.15, 1.05, 1.95], distance: bubbleDistance };
export const TRACTOR_SOLID = { centre: [0, 1.05, -0.40], half: [1.30, 1.20, 2.40], distance: toBoxes(TRACTOR_BOXES) };
export const LORRY_SOLID = { centre: [0, 1.12, 0], half: [1.45, 1.35, 3.25], distance: toBoxes(LORRY_BOXES) };
export const WADER_SOLID = { centre: [0, 0.85, 0.05], half: [1.50, 1.20, 2.40], distance: toBoxes(WADER_BOXES) };
export const RACER_SOLID = { centre: [0, 0.80, 0], half: [1.20, 0.95, 2.35], distance: toBoxes(RACER_BOXES) };

export const SIDECAR_SOLID = { centre: [-0.42, 0.90, -0.10], half: [1.25, 1.05, 1.85], distance: toBoxes(SIDECAR_BOXES) };

// How far every point around the car is from its surface, for soft shadows that turn with it.
export function carVolume({ shape, dynamics, coachwork: { solid } }) {
  const { centre, half } = solid;
  const [nx, ny, nz] = CELLS;
  const data = new Uint8Array(nx * ny * nz);
  const at = (i, n, axis) => centre[axis] + ((i + 0.5) / n - 0.5) * 2 * half[axis];
  let cursor = 0;
  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const p = [at(i, nx, 0), at(j, ny, 1), at(k, nz, 2)];
        const distance = Math.min(solid.distance(p, shape), toWheels(p, dynamics), toParcels(p, shape));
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
  return { texture, centre, half };
}

export const carVolumeGlsl = /* glsl */ `
float carDistance(vec3 local) {
  return (texture(uCarVolume, (local - uCarVolumeCentre) / uCarVolumeHalf * 0.5 + 0.5).r - 0.2) * ${(REACH / 0.8).toFixed(4)};
}

float carShadow(vec3 worldPoint, vec3 toLight, float reach, float hardness) {
  vec3 ro = (uCarInverse * vec4(worldPoint, 1.0)).xyz - uCarVolumeCentre;
  if (dot(ro, ro) > 220.0) return 1.0;
  vec3 rd = mat3(uCarInverse) * toLight;
  vec3 inverse = 1.0 / (rd + vec3(1e-5));
  vec3 middle = -ro * inverse;
  vec3 spread = abs(inverse) * uCarVolumeHalf;
  vec3 entry = middle - spread;
  vec3 leave = middle + spread;
  float t = max(max(max(entry.x, entry.y), entry.z), 0.0);
  float end = min(min(min(leave.x, leave.y), leave.z), reach);
  if (t >= end) return 1.0;
  ro += uCarVolumeCentre;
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
  // A car that lies on its side is above the ground with its doors.
  vec3 up = mat3(uCarInverse) * vec3(0.0, 1.0, 0.0);
  vec3 toEdge = uCarVolumeHalf - abs(local - uCarVolumeCentre) + abs(up);
  float nearest = min(min(toEdge.x, toEdge.y), toEdge.z);
  if (nearest < 0.02) return 1.0;
  float low = clamp(carDistance(local + up * 0.07) / 0.16, 0.0, 1.0);
  float high = clamp(carDistance(local + up * 0.26) / 0.52, 0.0, 1.0);
  float reach = smoothstep(0.02, 0.42, nearest);
  return mix(1.0, (0.35 + 0.65 * low) * (0.12 + 0.88 * high), reach);
}
`;
