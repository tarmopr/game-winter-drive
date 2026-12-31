import * as THREE from 'three';
import { lerp } from './util.js';

const FULL_TURN = Math.PI * 2;
const RESTS_AT = -1.50;
const TURNS_BACK_AT = 0.16;
const PIVOT_BELOW = 0.030;
const CLEAR_ABOVE = 0.055;
const BLADE_FROM = 0.20;
const SIDES = 4;
// How far along the wiper, how high over the glass, how wide and how thick: first the arm, then the rubber blade.
const ARM = [[-0.04, 0.012, 0.020, 0.016], [0.06, 0.020, 0.018, 0.013], [0.25, 0.024, 0.013, 0.008], [0.48, 0.020, 0.010, 0.007], [0.62, 0.014, 0.008, 0.007]];
const BLADE = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.88, 1].map((share) => [lerp(BLADE_FROM, 1, share), 0.006, 0.007, 0.014 - 0.007 * Math.abs(share - 0.5)]);

const glsl = (value) => value.toFixed(4);
const angleAt = (phase) => lerp(RESTS_AT, TURNS_BACK_AT, 0.5 - 0.5 * Math.cos(phase));

const snowPars = /* glsl */ `
uniform float uPhase, uTurned, uPerTurn, uBefore, uResting, uFalling, uMost;
varying vec2 vPane;
varying vec2 vPart;
uniform mat4 uBodyInverse;
float flakeHash(vec2 p) { return fract(sin(dot(p, vec2(41.7, 289.3))) * 43758.5453); }
float flakes(vec2 at, float size, float amount) {
  vec2 cell = floor(at / size);
  vec2 middle = vec2(flakeHash(cell + 3.1), flakeHash(cell + 7.7)) * 0.5 + 0.25;
  float isThere = step(flakeHash(cell), amount);
  float radius = 0.12 + 0.20 * flakeHash(cell + 1.3);
  float distance = length(at / size - cell - middle);
  float soft = max(fwidth(at.x) / size, 0.05) + 0.05;
  return isThere * smoothstep(radius + soft, radius - soft, distance);
}
`;

// What has settled since a blade last came by. Before its first sweep is over, the rest of the glass still wears the old snow.
const snowColor = (pivots, reach, frosts) => /* glsl */ `
vec2 onGlass = vPane;
float amount = 0.75;
float turnsAt[${pivots.length}] = float[](${pivots.map(glsl).join(', ')});
for (int i = 0; i < ${pivots.length}; i++) {
  vec2 fromPivot = onGlass - vec2(turnsAt[i], ${glsl(-PIVOT_BELOW)});
  float along = length(fromPivot);
  float share = (atan(fromPivot.x, fromPivot.y) - (${glsl(RESTS_AT)})) / ${glsl(TURNS_BACK_AT - RESTS_AT)};
  if (along < ${glsl(reach * BLADE_FROM)} || along > ${glsl(reach)} || share < 0.0 || share > 1.0) continue;
  float passes = acos(1.0 - 2.0 * share);
  float since = min(mod(uPhase - passes, ${glsl(FULL_TURN)}), mod(uPhase + passes, ${glsl(FULL_TURN)}));
  amount = min(amount, uTurned < passes ? uBefore : min(uMost, (since * uPerTurn + uResting) * uFalling));
}
vec2 sagging = onGlass + vec2(0.0, 0.004 * sin(onGlass.x * 40.0));
float settled = max(0.7 * flakes(sagging, 0.021, amount * 0.35), max(flakes(sagging + 4.3, 0.012, amount * 0.55), 0.8 * flakes(sagging + 9.1, 0.007, amount * 0.7)));
vec2 rim = min(vPart, 1.0 - vPart);
float ferns = texture2D(uNoise, onGlass * 2.1).g * 0.6 + texture2D(uNoise, onGlass * 5.3).g * 0.4;
float speckle = texture2D(uNoise, onGlass * 7.0).r;
float frost = smoothstep(0.10, 0.0, min(rim.x * 1.6, rim.y) + (ferns - 0.5) * 0.20) * (0.35 + 0.55 * speckle) * ${glsl(frosts)};
// three.js draws the pane once for each side. From outside, single flakes are too small to see, so there it is a film with thinner and thicker places.
#ifdef FLIP_SIDED
settled = max(settled * 0.42, frost);
vec3 flakeColor = vec3(1.25, 1.30, 1.38);
#else
float film = amount * (0.16 + 0.62 * smoothstep(0.36, 0.66, texture2D(uNoise, onGlass * vec2(0.9, 1.1)).r));
settled = max(film, 0.55 * flakes(sagging, 0.045, amount * 0.45));
vec3 flakeColor = vec3(0.80, 0.86, 0.94);
#endif
diffuseColor = vec4(flakeColor, settled);
`;

// The glass in front of the driver, its wipers, and the snow on it.
// glass: point(across, up) in metres on the outside, height, and panes: how wide each is at a given height.
// frosts: how much ice clings to its rim, from 0 to 1.
export class Windscreen {
  constructor({ glass, pivots, reach, frosts = 1 }, bodywork, wiperMaterial, root) {
    this.glass = glass;
    Object.assign(this, { pivots, frosts });
    this.reach = Math.min(reach, glass.height + PIVOT_BELOW - CLEAR_ABOVE);
    this.uniforms = { uPhase: { value: 0 }, uTurned: { value: 0 }, uPerTurn: { value: 0 }, uBefore: { value: 0.62 }, uMost: { value: 0.62 }, uResting: { value: 0 }, uFalling: { value: 0 } };
    this.wipers = new THREE.Mesh(this.wiperGeometry(), wiperMaterial);
    this.wipers.frustumCulled = false;
    this.snow = new THREE.Mesh(this.paneGeometry(), this.snowMaterial(bodywork));
    this.snow.renderOrder = 1;
    root.add(this.snow, this.wipers);
    this.pose(0);
  }

  snowMaterial(bodywork) {
    return bodywork.onGlass({
      vertexPars: 'attribute vec2 pane;\nvarying vec2 vPane;\nvarying vec2 vPart;',
      vertexAfter: 'vPart = uv; vPane = pane;',
      fragmentPars: snowPars,
      fragmentColor: snowColor(this.pivots, this.reach, this.frosts),
      uniforms: this.uniforms,
    });
  }

  paneGeometry() {
    const { height, panes } = this.glass;
    const [columns, rows] = [20, 10];
    const [position, normal, uv, pane, index] = [[], [], [], [], []];
    for (const widthAt of panes) {
      const base = position.length / 3;
      for (let j = 0; j <= rows; j++) {
        const share = j / rows;
        const [from, to] = widthAt(share);
        for (let i = 0; i <= columns; i++) {
          const across = lerp(from, to, i / columns);
          const { at, out } = this.onGlass(across, share * height, 0.003);
          position.push(...at);
          normal.push(...out);
          uv.push(i / columns, share);
          pane.push(across, share * height);
        }
      }
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < columns; i++) {
          const q = base + j * (columns + 1) + i;
          const r = q + columns + 1;
          index.push(q, q + 1, r, q + 1, r + 1, r);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    for (const [name, values, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['pane', pane, 2]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
    geometry.setIndex(index);
    return geometry;
  }

  onGlass(across, up, height) {
    const { point } = this.glass;
    const e = 0.01;
    const at = point(across, up);
    const out = point(across + e, up).sub(at).cross(point(across, up + e).sub(at)).normalize();
    if (out.z < 0) out.negate();
    return { at: at.addScaledVector(out, height), out };
  }

  wiperGeometry() {
    const rods = this.pivots.length * 2;
    const index = [];
    let base = 0;
    for (let rod = 0; rod < rods; rod++) {
      const rings = rod % 2 ? BLADE.length : ARM.length;
      for (let i = 0; i < rings - 1; i++) {
        for (let k = 0; k < SIDES; k++) {
          const [q, r] = [base + i * SIDES + k, base + i * SIDES + ((k + 1) % SIDES)];
          index.push(q, r, q + SIDES, r, r + SIDES, q + SIDES);
        }
      }
      for (const end of [0, rings - 1]) index.push(...(end ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((k) => base + end * SIDES + k));
      base += rings * SIDES;
    }
    const geometry = new THREE.BufferGeometry();
    for (const name of ['position', 'normal']) geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(base * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setIndex(index);
    return geometry;
  }

  // seconds: for one sweep there and back. turned: since the wipers set off. before: how much snow lay there then. resting: seconds since the last sweep. falling: how much more settles in a second.
  show({ phase, turned, seconds, before, resting, falling, most }) {
    const { uniforms } = this;
    uniforms.uPhase.value = phase;
    uniforms.uTurned.value = turned;
    uniforms.uPerTurn.value = seconds / FULL_TURN;
    uniforms.uBefore.value = before;
    uniforms.uResting.value = resting;
    uniforms.uMost.value = most;
    uniforms.uFalling.value = falling;
    this.pose(phase);
  }

  // The blades follow the curve of the glass, so they are laid on it anew wherever they are.
  pose(phase) {
    if (phase === this.posedAt) return;
    this.posedAt = phase;
    const { position, normal } = this.wipers.geometry.attributes;
    const angle = angleAt(phase);
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    let vertex = 0;
    for (const pivot of this.pivots) {
      for (const rings of [ARM, BLADE]) {
        for (const [share, height, wide, thick] of rings) {
          const along = share * this.reach;
          const spot = (sideways, over) => this.onGlass(pivot + sin * along + cos * sideways, cos * along - sin * sideways - PIVOT_BELOW, over);
          const { at, out } = spot(0, height);
          const across = spot(0.01, height).at.sub(at).normalize();
          for (const [a, b] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) {
            const corner = across.clone().multiplyScalar(a * wide / 2).addScaledVector(out, b * thick / 2);
            position.setXYZ(vertex, at.x + corner.x, at.y + corner.y, at.z + corner.z);
            corner.normalize();
            normal.setXYZ(vertex++, corner.x, corner.y, corner.z);
          }
        }
      }
    }
    position.needsUpdate = normal.needsUpdate = true;
  }
}
