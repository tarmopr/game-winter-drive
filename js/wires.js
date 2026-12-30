import * as THREE from 'three';
import { groundHeight } from './layout.js';

const LIES_ABOVE_GROUND = 0.05;
const HANGS_ASLANT = 0.05;
const CURLS = 0.35;

const curve = (from, to, sag, steps) => Array.from({ length: steps + 1 }, (_, i) => {
  const t = i / steps;
  const at = from.clone().lerp(to, t);
  at.y -= sag * 4 * t * (1 - t);
  return at;
});

const onGround = ({ x, z }) => new THREE.Vector3(x, groundHeight(x, z) + LIES_ABOVE_GROUND, z);

// Down the pole that still holds it, and then along the ground towards the one that does not.
function dangling(held, lost, length, steps) {
  const drop = held.y - groundHeight(held.x, held.z);
  const span = Math.hypot(lost.x - held.x, lost.z - held.z);
  const [dx, dz] = [(lost.x - held.x) / span, (lost.z - held.z) / span];
  return Array.from({ length: steps + 1 }, (_, i) => {
    const along = (length * i) / steps;
    const out = HANGS_ASLANT * Math.min(along, drop) + Math.max(0, along - drop);
    const aside = CURLS * Math.sin(out * 0.55) * Math.min(1, out / 4);
    const at = onGround({ x: held.x + dx * out - dz * aside, z: held.z + dz * out + dx * aside });
    at.y = Math.max(at.y, held.y - along);
    return at;
  });
}

// Hangs between two points. Either end can move or come loose later. It keeps its length, and the ground holds it up.
class Wire {
  constructor(from, to, sag, steps, start) {
    const chord = from.distanceTo(to);
    Object.assign(this, { steps, start, length: chord + (8 / 3) * (sag * sag) / Math.max(chord, 0.01) });
    this.standing = { from, to };
    this.ends = { from: { at: from, loose: 0 }, to: { at: to, loose: 0 } };
  }

  get points() {
    const { from, to } = this.ends;
    const { standing, length, steps } = this;
    const chord = from.at.distanceTo(to.at);
    const points = curve(from.at, to.at, Math.sqrt((Math.max(0, length - chord) * chord * 3) / 8), steps);
    for (const point of points) point.y = Math.max(point.y, onGround(point).y);
    if (!from.loose && !to.loose) return points;
    const fromHolds = dangling(standing.from, standing.to, length, steps);
    const toHolds = dangling(standing.to, standing.from, length, steps).reverse();
    return points.map((point, i) => {
      const fallen = onGround(standing.from.clone().lerp(standing.to, i / steps));
      return point.multiplyScalar((1 - from.loose) * (1 - to.loose))
        .addScaledVector(fromHolds[i], (1 - from.loose) * to.loose)
        .addScaledVector(toHolds[i], from.loose * (1 - to.loose))
        .addScaledVector(fallen, from.loose * to.loose);
    });
  }

  hang(geometry, name, end) {
    this.ends[name] = end;
    const { points } = this;
    const { position, other } = geometry.attributes;
    for (let i = 0; i < this.steps; i++) {
      const [a, b] = [points[i], points[i + 1]];
      [[a, b], [a, b], [b, a], [b, a]].forEach(([at, far], corner) => {
        const index = this.start + i * 4 + corner;
        position.setXYZ(index, at.x, at.y, at.z);
        other.setXYZ(index, far.x, far.y, far.z);
      });
    }
    for (const attribute of [position, other]) {
      attribute.addUpdateRange(this.start * 3, this.steps * 12);
      attribute.needsUpdate = true;
    }
  }
}

export class WireSet {
  constructor(thickness = 0.022) {
    this.thickness = thickness;
    this.position = [];
    this.other = [];
    this.side = [];
    this.index = [];
  }

  span(from, to, sag, steps = 14) {
    const wire = new Wire(from, to, sag, steps, this.position.length / 3);
    const points = curve(from, to, sag, steps);
    for (let i = 0; i < steps; i++) {
      const [a, b] = [points[i], points[i + 1]];
      const base = this.position.length / 3;
      this.position.push(...a.toArray(), ...a.toArray(), ...b.toArray(), ...b.toArray());
      this.other.push(...b.toArray(), ...b.toArray(), ...a.toArray(), ...a.toArray());
      this.side.push(-1, 1, 1, -1);
      this.index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
    return wire;
  }

  hang(wire, name, end) {
    wire.hang(this.geometry, name, end);
  }

  build(resolution) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('other', new THREE.Float32BufferAttribute(this.other, 3));
    geometry.setAttribute('side', new THREE.Float32BufferAttribute(this.side, 1));
    geometry.setIndex(this.index);
    const material = new THREE.ShaderMaterial({
      uniforms: { uResolution: resolution },
      vertexShader: `
        attribute vec3 other; attribute float side; uniform vec2 uResolution; varying float vCover; varying float vAcross;
        void main() {
          vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          vec4 b = projectionMatrix * modelViewMatrix * vec4(other, 1.0);
          vec2 d = normalize((b.xy / max(b.w, 0.01) - a.xy / max(a.w, 0.01)) * uResolution + 1e-5);
          float pixels = ${this.thickness.toFixed(4)} * projectionMatrix[1][1] * uResolution.y * 0.5 / max(a.w, 0.1);
          float drawn = max(pixels, 1.0);
          vCover = clamp(pixels / drawn, 0.0, 1.0);
          vAcross = side;
          a.xy += vec2(-d.y, d.x) * side * (drawn + 1.0) / uResolution * a.w;
          gl_Position = a;
        }`,
      fragmentShader: `varying float vCover; varying float vAcross; void main() { float a = vCover * smoothstep(1.0, 0.4, abs(vAcross)); if (a < 0.05) discard; gl_FragColor = vec4(vec3(0.012, 0.014, 0.018), a * 0.9); }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    this.geometry = geometry;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.layers.set(1);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    return mesh;
  }
}
