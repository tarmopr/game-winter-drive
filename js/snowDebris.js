import * as THREE from 'three';
import { makeRandom, clamp, valueNoise } from './util.js';
import { roads, houses, groundHeight, roadEdge, isClearOfHouses, lakeDistance } from './layout.js';

const CHUNK = 40;
const CLOD_VIEW_DISTANCE = 62;
const PRINT_LENGTH = 0.33;
const PRINT_WIDTH = 0.15;

function clodGeometry(seed) {
  const source = new THREE.IcosahedronGeometry(1, 1);
  const at = source.attributes.position;
  const p = new THREE.Vector3();
  const position = [];
  const normal = [];
  for (let i = 0; i < at.count; i++) {
    p.fromBufferAttribute(at, i);
    const lump = 0.86 + 0.30 * valueNoise(p.x * 1.7 + seed, p.y * 1.7 + p.z * 2.3);
    position.push(p.x * lump, p.y * lump * 0.82, p.z * lump);
    p.multiplyScalar(0.8).setY(p.y + 1.25).normalize();
    normal.push(p.x, p.y, p.z);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(position.length).fill(1), 3));
  geometry.setAttribute('uv', source.attributes.uv);
  return geometry;
}

const clodChunks = [];

export function updateClods(x, z) {
  for (const { mesh, centre } of clodChunks) mesh.visible = Math.hypot(centre.x - x, centre.z - z) < CLOD_VIEW_DISTANCE;
}

const lowestGroundAround = (x, z, reach) => Math.min(groundHeight(x - reach, z), groundHeight(x + reach, z), groundHeight(x, z - reach), groundHeight(x, z + reach));

function scatterClods(scene, material) {
  const random = makeRandom(6021);
  const chunks = new Map();
  for (const road of roads) {
    if (road.kind === 'drive' || road.kind === 'track') continue;
    road.samples.forEach((sample, i) => {
      const next = road.samples[(i + 1) % road.samples.length];
      const length = Math.hypot(next.x - sample.x, next.z - sample.z) || 1;
      const tx = (next.x - sample.x) / length;
      const tz = (next.z - sample.z) / length;
      for (const side of [-1, 1]) {
        const plenty = clamp(0.5 + 1.1 * valueNoise(sample.x * 0.17 + side * 9, sample.z * 0.17), 0, 1);
        const count = Math.floor(plenty * 5.5 + random());
        for (let k = 0; k < count; k++) {
          const out = road.halfWidth + (random() < 0.45 ? random.range(-0.15, 0.55) : random.range(0.5, 2.1));
          const x = sample.x + tx * random() - tz * side * out;
          const z = sample.z + tz * random() + tx * side * out;
          const edge = roadEdge(x, z);
          if (edge < -0.2 || edge > 2.3 || lakeDistance(x, z) < 0.5) continue;
          const size = 0.022 + 0.085 * random() ** 3.2;
          const key = `${Math.floor(x / CHUNK)}:${Math.floor(z / CHUNK)}`;
          const matrix = new THREE.Matrix4().compose(
            new THREE.Vector3(x, lowestGroundAround(x, z, 0.14) + size * 0.05, z),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(random.range(-0.4, 0.4), random() * 6.28, random.range(-0.4, 0.4))),
            new THREE.Vector3(size * random.range(0.8, 1.4), size * random.range(0.42, 0.66), size),
          );
          chunks.set(key, [...(chunks.get(key) ?? []), matrix]);
        }
      }
    });
  }
  const geometry = clodGeometry(3);
  for (const [key, matrices] of chunks) {
    const [cx, cz] = key.split(':').map((v) => (Number(v) + 0.5) * CHUNK);
    const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.computeBoundingSphere();
    scene.add(mesh);
    clodChunks.push({ mesh, centre: { x: cx, z: cz } });
  }
}

function printFootsteps(scene) {
  const random = makeRandom(6022);
  const position = [];
  const uv = [];
  const index = [];
  const walk = (from, to) => {
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const steps = Math.floor(length / 0.62);
    const bow = random.range(-0.9, 0.9);
    const along = { x: (to.x - from.x) / length, z: (to.z - from.z) / length };
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const foot = i % 2 ? 1 : -1;
      const off = Math.sin(t * Math.PI) * bow + foot * 0.11 + random.range(-0.03, 0.03);
      const x = from.x + along.x * length * t - along.z * off;
      const z = from.z + along.z * length * t + along.x * off;
      if (roadEdge(x, z) < 0.25 || !isClearOfHouses(x, z, 0.5)) continue;
      const yaw = Math.atan2(along.x, along.z) + foot * -0.12 + random.range(-0.08, 0.08);
      const base = position.length / 3;
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const px = x + (Math.cos(yaw) * a * PRINT_WIDTH + Math.sin(yaw) * b * PRINT_LENGTH) / 2;
        const pz = z + (-Math.sin(yaw) * a * PRINT_WIDTH + Math.cos(yaw) * b * PRINT_LENGTH) / 2;
        position.push(px, groundHeight(px, pz) + 0.022, pz);
        uv.push(a * foot, b);
      }
      index.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
  };
  for (const house of houses) {
    if (!house.doorstep) continue;
    walk(house.yard, house.doorstep);
    walk(house.doorstep, { x: house.yard.x + random.range(-1, 1), z: house.yard.z + random.range(-1, 1) });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; varying float vDistance; void main() { vUv = uv; vec4 view = modelViewMatrix * vec4(position, 1.0); vDistance = length(view.xyz); gl_Position = projectionMatrix * view; }',
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying float vDistance;
      float pad(vec2 p, vec2 centre, vec2 size) { return length((p - centre) / size) - 1.0; }
      void main() {
        float shoe = min(pad(vUv, vec2(0.05, 0.30), vec2(0.66, 0.56)), pad(vUv, vec2(-0.04, -0.58), vec2(0.50, 0.34)));
        shoe = min(shoe, max(abs(vUv.x) - 0.40, abs(vUv.y + 0.2) - 0.36));
        float sunk = smoothstep(0.10, -0.30, shoe);
        float rim = smoothstep(0.30, 0.06, shoe) * (1.0 - sunk);
        float fade = 1.0 - smoothstep(18.0, 40.0, vDistance);
        gl_FragColor = vec4(vec3(1.0) + (rim * 0.07 - sunk * vec3(0.44, 0.40, 0.32)) * fade, 1.0);
      }`,
    blending: THREE.MultiplyBlending, premultipliedAlpha: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.layers.set(1);
  mesh.frustumCulled = false;
  scene.add(mesh);
}

export function scatterSnowDebris(scene, snowMaterial) {
  scatterClods(scene, snowMaterial);
  printFootsteps(scene);
}
