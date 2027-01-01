import * as THREE from 'three';
import { broom } from './broom.js';
import { breakable, solidBox, solidPost } from './colliders.js';
import { SNOW, color, signTexture, v3 } from './houseParts.js';
import { Kit } from './kit.js';
import { WITCHES_WELL, groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { WellSweep, sweepPosts } from './wellSweep.js';
import { clamp, lerp, makeRandom, smoothstep } from './util.js';
import { bindWhisk } from './whisk.js';

// Everything as seen from the well, looking towards the lane.
const BOX = { half: 1.02, top: 0.66, hatch: 0.40 };
const RACK = { x: 3.4, z: 1.5, yaw: -0.35, apart: 0.62 };
const SIGN = { x: 5.1, z: 2.2, yaw: -0.25, wide: 1.15, high: 0.46, top: 1.02 };
const OLD_WOOD = color(0x7d7264);
// The boards of the box are cut from a dark texture.
const BOARDS = color(0x7d7264, 2.3);

const POOL = { reach: 21, around: 72, out: 26 };
// How far it stands in the pool when it is full, and how much lower it is at the far edge.
export const FULL = 0.31;
const FALLS_OFF = 0.13;
// While it spreads and while it drains it stands higher round the well.
const HEAPS_UP = 0.46;
const LEAVES = 44;
const LEAF_COLOURS = [0x6f8f33, 0x8aa048, 0x56762c, 0xa89a4a].map((hex) => new THREE.Color(hex));
export const DRY = -0.35;

const poolPars = 'attribute float ground; uniform float uLevel, uFlow, uSpread; varying float vDepth; varying vec2 vPool;';
const poolRises = /* glsl */ `
  vPool = position.xz;
  float outwards = length(position.xz);
  transformed.y = uLevel - ${FALLS_OFF.toFixed(2)} * smoothstep(3.0, ${POOL.reach.toFixed(1)}, outwards) + ${HEAPS_UP.toFixed(2)} * (1.0 - uSpread / ${POOL.reach.toFixed(1)}) * (1.0 - smoothstep(0.0, uSpread + 0.01, outwards)) + uFlow * 0.030 * exp(-outwards * 0.35) * sin(outwards * 5.0 - uTime * 7.0);
  vDepth = transformed.y - ground;
`;
// Brown from the bog, with foam that turns in slow whirls and drifts outwards.
const poolFragmentPars = 'uniform float uFlow, uSpread; varying float vDepth; varying vec2 vPool;';
const poolColour = /* glsl */ `
float shore = smoothstep(0.0, 0.10, vDepth) * smoothstep(0.0, 2.5, uSpread + 1.6 * (texture2D(uNoise, vPool * 0.07).r - 0.5) - length(vPool));
float poolFoam;
{
  float outwards = length(vPool);
  float turned = atan(vPool.y, vPool.x);
  vec2 drift = vPool * 0.16 - normalize(vPool + 0.001) * uTime * 0.045;
  vec2 whirl = vec2(texture2D(uNoise, vPool * 0.05 + 0.3).r, texture2D(uNoise, vPool * 0.05 + 0.7).g) - 0.5;
  float veins = texture2D(uNoise, drift + whirl * 1.3).g + 0.5 * texture2D(uNoise, drift * 2.3 - whirl).b;
  float gathered = smoothstep(0.50, 0.78, texture2D(uNoise, vPool * 0.055 - normalize(vPool + 0.001) * uTime * 0.012 + whirl * 0.5).r + 0.35 * exp(-outwards * 0.16) * uFlow);
  float froth = texture2D(uNoise, vPool * 1.7 - uTime * 0.03).b;
  float lace = smoothstep(0.045 + 0.05 * gathered, 0.0, abs(veins - 0.76)) * smoothstep(0.25, 0.60, froth + 0.3 * gathered);
  float bubbling = smoothstep(3.4, 1.0, outwards + 0.8 * sin(turned * 5.0 + uTime));
  float front = smoothstep(2.6, 0.9, uSpread - outwards) * smoothstep(0.1, 0.9, uSpread - outwards) * smoothstep(0.30, 0.55, froth) * uFlow;
  float falls = smoothstep(2.5, 1.5, outwards) * uFlow;
  poolFoam = clamp(lace * (0.12 + 0.75 * gathered) * smoothstep(0.02, 0.2, vDepth) * mix(1.0, 0.3, smoothstep(5.0, 12.0, outwards)) + bubbling * uFlow * (0.25 + 0.75 * texture2D(uNoise, vPool * 1.3 - uTime * 0.2).g) + front * 0.55 + falls * (0.35 + 0.65 * froth), 0.0, 1.0);
  diffuseColor.rgb = mix(vec3(0.150, 0.082, 0.034), vec3(0.62, 0.55, 0.43), poolFoam);
  diffuseColor.a = shore * mix(0.90, 1.0, poolFoam);
}
`;
const poolSurface = /* glsl */ `
roughnessFactor = mix(0.07, 0.8, poolFoam);
{
  vec2 run = normalize(vPool + 0.001) * uTime * 0.35;
  float a = texture2D(uNoise, vPool * 0.21 - run * 0.25).r - 0.5, b = texture2D(uNoise, vPool * 0.27 + 0.5 - run * 0.18).g - 0.5;
  normal = normalize((viewMatrix * vec4(normalize(vec3(a * (0.12 + 0.5 * uFlow), 1.0, b * (0.12 + 0.5 * uFlow))), 0.0)).xyz);
}
`;
// Hot water on a frosty night: most of what one sees of it is steam.
const poolFinish = /* glsl */ `
{
  float outwards = length(vPool);
  float billows = texture2D(uNoise, vPool * 0.040 + vec2(0.021, 0.013) * uTime).r * 0.6 + texture2D(uNoise, vPool * 0.093 - vec2(0.017, -0.026) * uTime).g * 0.4;
  float steam = smoothstep(0.44, 0.74, billows + 0.20 * exp(-outwards * 0.12)) * smoothstep(1.3, 3.0, outwards) * (0.20 + 0.50 * uFlow);
  vec3 lit = mix(vec3(0.125, 0.130, 0.155), vec3(0.62, 0.27, 0.10), exp(-outwards * 0.42) * (0.3 + 0.7 * uFlow));
  outgoingLight = mix(outgoingLight, lit, steam);
}
`;

const curtainPars = 'varying vec2 vFall; uniform float uFlow;';
const curtainColour = /* glsl */ `
{
  float strand = texture2D(uNoise, vec2(vFall.x * 1.9, vFall.y * 0.13 - uTime * 0.55)).g * 0.6 + texture2D(uNoise, vec2(vFall.x * 5.3, vFall.y * 0.21 - uTime * 0.8)).b * 0.4;
  float sheet = texture2D(uNoise, vec2(vFall.x * 0.55, 0.3)).r;
  float white = smoothstep(0.50, 0.74, strand + 0.20 * vFall.y) * smoothstep(0.10, 0.55, vFall.y);
  diffuseColor.rgb = mix(vec3(0.17, 0.095, 0.042), vec3(0.60, 0.55, 0.46), white);
  diffuseColor.a = smoothstep(0.02, 0.35, uFlow) * smoothstep(0.36, 0.56, strand * 0.6 + sheet * 0.5 + 0.16 * uFlow - 0.16 * vFall.y) * mix(0.62, 0.95, white);
}
`;

function pool(uniforms, environment) {
  const { reach, around, out } = POOL;
  const shape = new THREE.RingGeometry(0.1, reach, around, out).rotateX(-Math.PI / 2);
  const { position } = shape.attributes;
  const ground = new Float32Array(position.count);
  const middle = groundHeight(WITCHES_WELL.x, WITCHES_WELL.z);
  const [cos, sin] = [Math.cos(WITCHES_WELL.yaw), Math.sin(WITCHES_WELL.yaw)];
  for (let i = 0; i < position.count; i++) {
    const [x, z] = [position.getX(i), position.getZ(i)];
    ground[i] = groundHeight(WITCHES_WELL.x + cos * x + sin * z, WITCHES_WELL.z - sin * x + cos * z) - middle;
  }
  shape.setAttribute('ground', new THREE.BufferAttribute(ground, 1));
  const mesh = new THREE.Mesh(shape, villageMaterial({ transparent: true, depthWrite: false, roughness: 0.1, envMap: environment }, {
    wrap: 0.1, uniforms, vertexPars: `uniform float uTime; ${poolPars}`, vertexPosition: poolRises, fragmentPars: poolFragmentPars, fragmentColor: poolColour, fragmentSurface: poolSurface, fragmentFinish: poolFinish,
  }));
  mesh.renderOrder = 1;
  return mesh;
}

// Over all four edges at once, and never in the same place twice.
function curtain(uniforms) {
  const [across, down] = [96, 9];
  const shape = new THREE.PlaneGeometry(1, 1, across, down);
  const { position, uv } = shape.attributes;
  const edge = BOX.half + 0.07;
  for (let i = 0; i < position.count; i++) {
    const [u, v] = [uv.getX(i), 1 - uv.getY(i)];
    const turn = u * Math.PI * 2;
    const square = 1 / Math.max(Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn)));
    const rounded = Math.min(square, 1.43);
    const out = edge * rounded * (1 - 0.5 * (1 - smoothstep(0, 0.16, v))) + 0.20 * v * v;
    position.setXYZ(i, Math.cos(turn) * out, BOX.top + 0.10 - 0.85 * smoothstep(0.10, 1, v) * v - 0.02 * v, Math.sin(turn) * out);
    uv.setXY(i, u * 8, v);
  }
  shape.computeVertexNormals();
  return new THREE.Mesh(shape, villageMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.25 }, { wrap: 0.5, ambient: 1.3, uniforms, vertexPars: 'varying vec2 vFall;', vertexPosition: 'vFall = uv;', fragmentPars: curtainPars, fragmentColor: curtainColour }));
}

function leafShape() {
  const shape = new THREE.BufferGeometry();
  const outline = [[0, 0], [0.5, 0.35], [0.42, 0.9], [0, 1.7], [-0.42, 0.9], [-0.5, 0.35]];
  shape.setAttribute('position', new THREE.Float32BufferAttribute(outline.flatMap(([x, z]) => [x * 0.13, Math.abs(x) * 0.03, z * 0.11]), 3));
  shape.setIndex([0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 5, 4]);
  shape.computeVertexNormals();
  return shape;
}

// An old well on a meadow. It is not for water.
export class WitchesWell {
  constructor(scene, kit, addSign, materials, environment) {
    this.root = new THREE.Group();
    this.root.position.set(WITCHES_WELL.x, groundHeight(WITCHES_WELL.x, WITCHES_WELL.z), WITCHES_WELL.z);
    this.root.rotation.y = WITCHES_WELL.yaw;
    scene.add(this.root);
    this.root.updateMatrixWorld(true);
    this.uniforms = { uLevel: { value: DRY }, uFlow: { value: 0 }, uSpread: { value: 0 } };
    this.sweep = new WellSweep(this.root, materials);
    this.hatch = this.buildHatch(materials);
    this.pool = pool(this.uniforms, environment);
    this.curtain = curtain(this.uniforms);
    this.leaves = this.buildLeaves();
    this.whisk = this.buildWhisk(materials);
    for (const { layers } of [this.pool, this.curtain]) layers.set(1);
    this.wet = new THREE.Group().add(this.pool, this.curtain, this.leaves, this.whisk);
    this.root.add(this.wet);
    this.standing(kit, addSign);
    this.parkBrooms();
    this.level = DRY;
    this.flow = this.open = this.heat = 0;
    this.update(0);
  }

  at(x, up, z) {
    return this.root.localToWorld(v3(x, up, z));
  }

  setFrame(kit, x, z, yaw) {
    const at = this.at(x, 0, z);
    kit.setFrame(at.x, groundHeight(at.x, at.z), at.z, WITCHES_WELL.yaw + yaw);
  }

  standing(kit, addSign) {
    this.setFrame(kit, 0, 0, 0);
    this.box(kit);
    sweepPosts(kit);
    solidBox(kit, 0, 0, BOX.half + 0.1, BOX.half + 0.1);
    this.setFrame(kit, RACK.x, RACK.z, RACK.yaw);
    this.rack(kit);
    this.setFrame(kit, SIGN.x, SIGN.z, SIGN.yaw);
    this.plank(kit, addSign);
  }

  // Planks between four posts, and a lid with a hole in it. No snow stays on it, for a reason.
  box(kit) {
    const { half, top, hatch } = BOX;
    const rows = 3;
    const high = top / rows;
    for (const [x, z, along] of [[0, half, 0], [0, -half, 0], [half, 0, 1], [-half, 0, 1]]) {
      for (let row = -1; row < rows; row++) {
        const shade = BOARDS.clone().multiplyScalar(0.62 + 0.10 * ((row * 7 + along * 3 + (x > 0 || z > 0)) % 4));
        kit.box('sootyLog', x, high * (row + 0.5), z, along ? 0.075 : half * 2, high - 0.018, along ? half * 2 : 0.075, shade, { skipBottom: false });
      }
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.cylinder('sootyLog', v3(sx * half, -0.2, sz * half), v3(sx * half, top + 0.10, sz * half), 0.085, 0.078, 9, BOARDS);
    const lid = (x, z, w, d, shade) => kit.box('sootyLog', x, top + 0.02, z, w, 0.045, d, BOARDS.clone().multiplyScalar(shade), { skipBottom: false });
    const beside = (half + hatch) / 2;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 2; i++) lid(s * (beside + (i - 0.5) * 0.305), 0, 0.285, half * 2, 0.8 + 0.12 * i);
      lid(0, s * beside, hatch * 2 - 0.02, half - hatch - 0.02, 0.74);
    }
    kit.box('sootyLog', 0, 0.06, 0, half * 2, 0.02, half * 2, color(0x120c08));
  }

  // Three places, one each. The third one always comes late.
  rack(kit) {
    const wide = RACK.apart * 3;
    for (const z of [-0.20, 0.20]) kit.cylinder('pole', v3(-wide / 2, 0.16, z), v3(wide / 2, 0.16, z), 0.030, 0.030, 7, OLD_WOOD);
    for (const x of [-wide / 2, wide / 2]) {
      kit.cylinder('pole', v3(x, -0.3, 0), v3(x, 0.86, 0), 0.042, 0.036, 8, OLD_WOOD);
      kit.cylinder('pole', v3(x, 0.16, -0.30), v3(x, 0.16, 0.30), 0.030, 0.030, 7, OLD_WOOD);
    }
    kit.cylinder('pole', v3(-wide / 2, 0.84, 0), v3(wide / 2, 0.84, 0), 0.032, 0.032, 7, OLD_WOOD);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) kit.cylinder('pole', v3((i - 1) * RACK.apart + s * 0.10, 0.84, -0.01), v3((i - 1) * RACK.apart + s * 0.10, 0.90, 0.11), 0.014, 0.012, 6, OLD_WOOD);
    kit.mound(0, 0, 1.15, 0.05);
    solidBox(kit, 0, 0, wide / 2, 0.15, 'pole');
  }

  parkBrooms() {
    const wood = villageMaterial({ vertexColors: true, roughness: 0.92 }, { wrap: 0.2 });
    const first = broom().build(wood);
    const rack = new THREE.Group();
    rack.position.copy(this.at(RACK.x, 0, RACK.z));
    rack.position.y = groundHeight(rack.position.x, rack.position.z);
    rack.position.copy(this.root.worldToLocal(rack.position));
    rack.rotation.y = RACK.yaw;
    this.brooms = [first, first.clone(), first.clone()];
    this.brooms.forEach((one, i) => {
      one.position.set((i - 1) * RACK.apart, 1.07, 0.06);
      one.rotation.set(-0.13, i * 1.9, [0.05, -0.04, 0.16][i]);
      one.scale.setScalar(1.06);
    });
    rack.add(...this.brooms);
    this.root.add(rack);
  }

  plank(kit, addSign) {
    const { wide, high, top } = SIGN;
    const signs = [];
    const canvas = signTexture(['AINULT', 'LUUDADELE'], { w: 640, h: 256, background: '#b9ab8a', border: false, ink: '#2b1f16', font: '700 104px "Comic Neue", "Overpass", Arial, sans-serif' });
    breakable(kit, { kind: 'sign', signs }, () => kit.asOneBit(() => {
      kit.cylinder('pole', v3(0.02, -0.4, -0.06), v3(0, top + high * 0.62, -0.055), 0.048, 0.040, 8, OLD_WOOD);
      kit.box('paint', 0, top, -0.014, wide + 0.03, high + 0.03, 0.026, OLD_WOOD, { skipBottom: false });
      kit.snowRidge(v3(-wide / 2, top + high / 2, -0.014), v3(wide / 2, top + high / 2, -0.014), 0.09, 0.06);
      signs.push(addSign(canvas, kit, 0, top, 0.002, wide, high));
      solidPost(kit, 0, -0.05, 0.1, 'pole');
    }));
    kit.mound(0, -0.05, 0.4, 0.08);
  }

  buildHatch(materials) {
    const { hatch, top } = BOX;
    const kit = new Kit().setFrame(0, 0, 0, 0);
    for (let i = 0; i < 3; i++) kit.box('sootyLog', (i - 1) * hatch * 0.67, 0.02, hatch, hatch * 0.64, 0.04, hatch * 2, BOARDS.clone().multiplyScalar(0.8 + 0.1 * i), { skipBottom: false });
    for (const z of [0.3, 1.5]) kit.box('sootyLog', 0, 0.06, hatch * z, hatch * 1.9, 0.04, 0.09, BOARDS, { skipBottom: false });
    const lid = new THREE.Group();
    kit.finish(lid, materials);
    lid.position.set(0, top + 0.045, -hatch);
    this.root.add(lid);
    const light = new THREE.Mesh(new THREE.PlaneGeometry(BOX.half * 1.9, BOX.half * 1.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    light.position.y = 0.52;
    this.root.add(light);
    this.light = light;
    return lid;
  }

  buildLeaves() {
    const random = makeRandom(69);
    const leaves = new THREE.InstancedMesh(leafShape(), villageMaterial({ side: THREE.DoubleSide, roughness: 0.6 }, { wrap: 0.4 }), LEAVES);
    this.afloat = Array.from({ length: LEAVES }, (_, i) => {
      leaves.setColorAt(i, LEAF_COLOURS[i % LEAF_COLOURS.length]);
      return { turn: random() * Math.PI * 2, out: 1.6 + 11 * Math.sqrt(random()), spin: random.range(-0.5, 0.5), size: random.range(0.8, 1.35), sets: random.range(0, 1) };
    });
    leaves.frustumCulled = false;
    return leaves;
  }

  buildWhisk(materials) {
    const kit = new Kit().setFrame(0, 0, 0, 0);
    bindWhisk(kit, makeRandom(5), v3(0, 0.28, 0), 150);
    const lying = new THREE.Group();
    lying.rotation.x = Math.PI / 2;
    const birch = villageMaterial({ vertexColors: true, roughness: 0.8 }, { wrap: 0.4 });
    kit.finish(lying, { ...materials, log: birch, cloth: birch });
    return new THREE.Group().add(lying);
  }

  // How high the water stands at a place, above the ground there. Nothing when it is dry.
  depthAt({ x, z }) {
    const out = Math.hypot(x - WITCHES_WELL.x, z - WITCHES_WELL.z);
    if (out > this.spread - 2) return 0;
    return Math.max(0, this.root.position.y + this.surfaceAt(out) - groundHeight(x, z));
  }

  // How far from the well the water has come.
  get spread() {
    return POOL.reach * Math.sqrt(clamp((this.level - DRY) / (FULL - DRY), 0, 1));
  }

  surfaceAt(out) {
    const { spread } = this;
    return this.level - FALLS_OFF * smoothstep(3, POOL.reach, out) + HEAPS_UP * (1 - spread / POOL.reach) * (1 - smoothstep(0, spread + 0.01, out));
  }

  // level: how high the water stands, flow: how strongly it runs over, open: the hatch, heat: how brightly it glows down there.
  update(time) {
    const { uniforms, level, flow, open, heat } = this;
    uniforms.uLevel.value = level;
    uniforms.uFlow.value = flow;
    uniforms.uSpread.value = this.spread;
    this.wet.visible = level > DRY + 0.01;
    this.curtain.visible = flow > 0.02;
    this.hatch.rotation.x = -1.95 * open - 0.09 * clamp(heat - 0.55, 0, 1) * Math.abs(Math.sin(time * 9));
    this.light.material.color.setRGB(2.6 * heat, 0.95 * heat, 0.26 * heat);
    if (this.wet.visible) this.float(time);
  }

  float(time) {
    const spread = this.spread / POOL.reach;
    for (let i = 0; i < LEAVES; i++) {
      const { turn, out, spin, size, sets } = this.afloat[i];
      const reached = lerp(1.25, out, smoothstep(0.25 + 0.3 * sets, 1, spread));
      const around = turn + 0.05 * time * (spin > 0 ? 1 : -1) + 0.3 * Math.sin(time * 0.13 + i);
      placed.position.set(Math.cos(around) * reached, this.surfaceAt(reached) + 0.008, Math.sin(around) * reached);
      placed.rotation.set(0.06 * Math.sin(time * 1.7 + i), turn * 3 + spin * time * 0.5, 0.06 * Math.cos(time * 1.3 + i));
      placed.scale.setScalar(size * smoothstep(0.3, 0.5, spread));
      placed.updateMatrix();
      this.leaves.setMatrixAt(i, placed.matrix);
    }
    this.leaves.instanceMatrix.needsUpdate = true;
    const out = lerp(1.3, 4.6, smoothstep(0.4, 1, spread));
    const around = 1.15 + 0.06 * time;
    this.whisk.position.set(Math.cos(around) * out, this.surfaceAt(out) + 0.03 + 0.012 * Math.sin(time * 2.2), Math.sin(around) * out);
    this.whisk.rotation.set(0.05 * Math.sin(time * 1.9), time * 0.11, 0.05 * Math.cos(time * 1.5));
    this.whisk.visible = spread > 0.45;
  }
}

const placed = new THREE.Object3D();
