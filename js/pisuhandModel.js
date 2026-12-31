import * as THREE from 'three';
import { makeFlare } from './flare.js';
import { shared } from './lighting.js';

const LINKS = 30;
const LINK = 0.34;
const ROUNDS_OVER = 2;
const FOLDS_OVER = 4;
const HALF_WIDTH = 0.46;
const BODY = { radius: 0.15, long: 1.9 };
const GLOW = new THREE.Color(1.9, 0.72, 0.16);
const GLOW_REACH = 3.0;
const GLOW_IN_HOLE = { reach: 1.0, before: 0.42 };
const GLOWS_AT = 2;
const FORWARDS = new THREE.Vector3(0, 0, 1);

const vertexShader = /* glsl */ `
attribute vec3 along; attribute vec2 place; attribute float straight;
uniform float uTime, uDroop, uHalfWidth;
varying float vShare, vSide, vFold;
void main() {
  float share = place.x;
  vec3 p = position;
  p.y -= uDroop * share * share;
  p += vec3(0.0, 1.0, 0.0) * 0.22 * share * sin(share * 9.0 - uTime * 7.0);
  vec3 across = normalize(cross(along, cameraPosition - p) + vec3(0.0, 1e-4, 0.0));
  vFold = smoothstep(0.35, 0.90, straight);
  p += across * place.y * uHalfWidth * (0.40 + 1.3 * sqrt(share)) * (1.0 - 0.45 * share) * vFold;
  vShare = share; vSide = place.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const fragmentShader = /* glsl */ `
uniform float uTime, uHeat; uniform sampler2D uNoise;
varying float vShare, vSide, vFold;
void main() {
  float slow = texture2D(uNoise, vec2(vShare * 0.55 - uTime * 0.42, vSide * 0.10 + 0.3)).g;
  float quick = texture2D(uNoise, vec2(vShare * 1.5 - uTime * 1.15, vSide * 0.24 + 0.7)).g;
  float ragged = (slow * 0.6 + quick * 0.4 - 0.5) * (0.7 + 2.0 * vShare);
  float body = smoothstep(0.0, 0.75, 1.0 - abs(vSide) + ragged) * smoothstep(1.0, 0.15, vShare + ragged * 0.35);
  float core = body * smoothstep(0.55, 0.0, abs(vSide)) * exp(-vShare * 3.2);
  vec3 fire = mix(vec3(0.75, 0.05, 0.004), vec3(3.4, 0.85, 0.09), body * (1.0 - vShare)) * body + vec3(5.0, 3.0, 1.2) * core;
  gl_FragColor = vec4(fire * uHeat * vFold, 1.0);
}`;

// Fire that follows the way it has come.
class Tail {
  constructor() {
    this.way = Array.from({ length: LINKS }, () => new THREE.Vector3());
    const geometry = new THREE.BufferGeometry();
    this.position = new THREE.BufferAttribute(new Float32Array(LINKS * 6), 3).setUsage(THREE.DynamicDrawUsage);
    this.along = new THREE.BufferAttribute(new Float32Array(LINKS * 6), 3).setUsage(THREE.DynamicDrawUsage);
    this.straight = new THREE.BufferAttribute(new Float32Array(LINKS * 2), 1).setUsage(THREE.DynamicDrawUsage);
    const place = new THREE.BufferAttribute(new Float32Array(LINKS * 4), 2);
    const corners = [];
    for (let i = 0; i < LINKS; i++) {
      for (const [k, side] of [-1, 1].entries()) place.setXY(i * 2 + k, i / (LINKS - 1), side);
      if (i < LINKS - 1) corners.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    geometry.setAttribute('position', this.position).setAttribute('along', this.along).setAttribute('straight', this.straight).setAttribute('place', place).setIndex(corners);
    this.uniforms = { uTime: shared.uTime, uNoise: shared.uNoise, uDroop: { value: 0 }, uHeat: { value: 1 }, uHalfWidth: { value: HALF_WIDTH } };
    const material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(1);
    this.mesh.renderOrder = 7;
  }

  begin(at) {
    for (const link of this.way) link.copy(at);
  }

  follow(head) {
    this.way[0].copy(head);
    if (head.distanceTo(this.way[1]) > LINK) this.moveOn(head);
    this.lay();
  }

  // The rest of the way comes in after the one who has already stopped.
  drawIn(head) {
    this.moveOn(head);
    this.lay();
  }

  moveOn(head) {
    this.way.unshift(this.way.pop().copy(head));
  }

  linkAt(i) {
    return this.way[Math.min(LINKS - 1, Math.max(0, i))];
  }

  // 1 where the way goes straight on, and 0 where it turns back on itself: there the fire is as thin as a thread.
  straightnessAt(i) {
    const [from, to] = [Math.max(0, i - FOLDS_OVER), Math.min(LINKS - 1, i + FOLDS_OVER)];
    let walked = 0;
    for (let k = from; k < to; k++) walked += this.way[k].distanceTo(this.way[k + 1]);
    return walked > 0.02 ? this.way[from].distanceTo(this.way[to]) / walked : 0;
  }

  // Each link lies between its neighbours, so that a sharp turn does not crease the fire.
  lay() {
    for (let i = 0; i < LINKS; i++) {
      const before = this.linkAt(i - ROUNDS_OVER);
      const after = this.linkAt(i + ROUNDS_OVER);
      here.copy(this.way[i]);
      if (i) here.multiplyScalar(2).add(before).add(after).multiplyScalar(0.25);
      const straight = this.straightnessAt(i);
      for (let k = 0; k < 2; k++) {
        this.position.setXYZ(i * 2 + k, here.x, here.y, here.z);
        this.along.setXYZ(i * 2 + k, before.x - after.x, before.y - after.y, before.z - after.z);
        this.straight.setX(i * 2 + k, straight);
      }
    }
    this.position.needsUpdate = this.along.needsUpdate = this.straight.needsUpdate = true;
  }
}

// A bundle of soot, blunt in front and drawn out behind, where the fire takes hold.
function bundle() {
  const geometry = new THREE.IcosahedronGeometry(BODY.radius, 2);
  const { position } = geometry.attributes;
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    const behind = Math.max(0, -p.z / BODY.radius);
    const lump = 1 + 0.10 * Math.sin(p.x * 38 + p.z * 21) * Math.cos(p.y * 33 - p.z * 17);
    position.setXYZ(i, p.x * lump * (1 - 0.55 * behind), p.y * lump * (1 - 0.55 * behind), p.z * (behind ? BODY.long : 1.1));
  }
  return geometry;
}

// Black itself, with fire behind it. Those who saw it by the Narva river say: a hand's length across.
export class PisuhandModel {
  constructor(scene) {
    this.root = new THREE.Group();
    this.body = new THREE.Mesh(bundle(), new THREE.MeshBasicMaterial({ color: 0x020101, fog: false }));
    this.tail = new Tail();
    this.flare = makeFlare();
    this.root.add(this.body, this.tail.mesh, this.flare);
    this.root.visible = false;
    scene.add(this.root);
  }

  appear(at) {
    this.root.visible = this.body.visible = this.tail.mesh.visible = true;
    this.tail.begin(at);
  }

  vanish() {
    this.root.visible = false;
  }

  // Only its light is left, in the hole under the ridge.
  glowInside({ place, outwards }, { droop, heat }) {
    this.body.visible = false;
    this.tail.uniforms.uDroop.value = droop;
    this.tail.drawIn(place);
    this.flare.position.copy(place).addScaledVector(outwards, GLOW_IN_HOLE.before);
    this.flare.scale.setScalar(GLOW_IN_HOLE.reach);
    this.flare.material.color.copy(GLOW).multiplyScalar(heat);
  }

  get middle() {
    return this.tail.way[Math.floor(LINKS * 0.4)].clone();
  }

  // droop: how far the end of the tail hangs, in metres. heat: 1 for a good fire.
  pose(at, { droop, heat, flicker }) {
    this.tail.follow(at);
    this.body.position.copy(at);
    heading.subVectors(at, this.tail.way[2]);
    if (heading.lengthSq() > 1e-4) this.body.quaternion.setFromUnitVectors(FORWARDS, heading.normalize());
    this.tail.uniforms.uDroop.value = droop;
    this.tail.uniforms.uHeat.value = heat;
    this.flare.position.copy(this.tail.way[GLOWS_AT]);
    this.flare.scale.setScalar(GLOW_REACH * (0.85 + 0.3 * flicker));
    this.flare.material.color.copy(GLOW).multiplyScalar(heat * (0.75 + 0.5 * flicker));
  }
}

const heading = new THREE.Vector3();
const here = new THREE.Vector3();
