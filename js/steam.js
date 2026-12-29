import * as THREE from 'three';
import { shared } from './lighting.js';
import { damp } from './util.js';

const PUFFS = 34;
const CLEAR_AIR = 0.055;
const THICKEST = 0.62;
const EACH_THROW = 0.34;
const CLEARS_AT = 0.16;
const HAZE = new THREE.Color(0.225, 0.150, 0.092);

const vertexShader = /* glsl */ `
attribute vec4 place;
attribute vec3 look;
varying vec2 vUv;
varying vec3 vLook;
void main() {
  vUv = uv;
  vLook = look;
  vec4 center = viewMatrix * modelMatrix * vec4(place.xyz, 1.0);
  float c = cos(look.z), s = sin(look.z);
  center.xy += mat2(c, s, -s, c) * position.xy * place.w;
  gl_Position = projectionMatrix * center;
}`;
const fragmentShader = /* glsl */ `
uniform sampler2D uNoise; uniform float uTime; uniform vec3 uColor;
varying vec2 vUv;
varying vec3 vLook;
void main() {
  vec2 q = vUv - 0.5;
  float wisps = texture2D(uNoise, vUv * 0.34 + vec2(vLook.y, vLook.y * 1.7 - uTime * 0.035)).g * 0.6 + texture2D(uNoise, vUv * 0.85 - vec2(vLook.y * 2.3, uTime * 0.05)).b * 0.4;
  float body = smoothstep(0.5, 0.05, length(q)) * smoothstep(0.18, 0.72, wisps + 0.12);
  gl_FragColor = vec4(uColor * (0.75 + 0.5 * wisps), body * vLook.x);
}`;

// What a ladle of water on hot stones does to a small room: a burst off the stones, clouds under the ceiling, and haze.
export class Steam {
  constructor(room, { x, y, z }, ceiling) {
    Object.assign(this, { from: new THREE.Vector3(x, y, z), ceiling });
    const quad = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.attributes.position);
    geometry.setAttribute('uv', quad.attributes.uv);
    this.place = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 3), 3);
    geometry.setAttribute('place', this.place);
    geometry.setAttribute('look', this.look);
    geometry.instanceCount = PUFFS;
    const uniforms = { uNoise: shared.uNoise, uTime: shared.uTime, uColor: { value: new THREE.Color(0.50, 0.385, 0.27) } };
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, depthTest: false }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    room.add(this.mesh);
    this.puffs = Array.from({ length: PUFFS }, () => ({ age: 1, life: 1 }));
    this.fog = room.scene.fog = new THREE.FogExp2(HAZE, CLEAR_AIR);
    this.next = 0;
    this.pouring = 0;
    this.thickness = 0;
  }

  // How little can be seen, from 0 to 1.
  get density() {
    return this.thickness / THICKEST;
  }

  rise() {
    this.pouring = 1.7;
    this.thickness = Math.min(THICKEST, this.thickness + EACH_THROW);
  }

  emit(from = this.from) {
    const spread = () => (Math.random() - 0.5) * 0.30;
    this.puffs[this.next] = {
      age: 0, life: 4.2 + Math.random() * 3, size: 0.28 + Math.random() * 0.2, grows: 0.42 + Math.random() * 0.25, seed: Math.random(), spin: Math.random() * 6, alpha: 0.50,
      at: from.clone().add(new THREE.Vector3(spread(), 0, spread())), speed: new THREE.Vector3(-0.10 - Math.random() * 0.34, 1.25 + Math.random() * 0.8, (Math.random() - 0.5) * 0.45),
    };
    this.next = (this.next + 1) % PUFFS;
  }

  // A sudden cloud somewhere else in the room.
  burst(place, puffs) {
    for (let i = 0; i < puffs; i++) this.emit(place);
  }

  update(dt) {
    this.pouring -= dt;
    this.emitAt = (this.emitAt ?? 0) - dt;
    if (this.pouring > 0 && this.emitAt <= 0) {
      this.emitAt = 0.075;
      this.emit();
    }
    this.thickness = damp(this.thickness, 0, CLEARS_AT, dt);
    this.fog.density = damp(this.fog.density, CLEAR_AIR + this.thickness * 0.72, 1.1, dt);
    this.puffs.forEach((puff, i) => this.drift(puff, i, dt));
    this.place.needsUpdate = this.look.needsUpdate = true;
  }

  // Up until the ceiling stops it, then out over the heads of the company.
  drift(puff, i, dt) {
    puff.age += dt;
    if (puff.age >= puff.life) {
      this.look.setX(i, 0);
      return;
    }
    const { at, speed } = puff;
    at.addScaledVector(speed, dt);
    const isUnderCeiling = at.y > this.ceiling - 0.22;
    speed.y = damp(speed.y, isUnderCeiling ? -0.14 : 0.12, isUnderCeiling ? 7 : 0.9, dt);
    speed.x = damp(speed.x, -0.34, 0.8, dt);
    const share = puff.age / puff.life;
    this.place.setXYZW(i, at.x, at.y, at.z, puff.size + puff.grows * puff.age);
    this.look.setXYZ(i, puff.alpha * Math.min(1, puff.age * 5) * (1 - share) ** 1.4, puff.seed, puff.spin + puff.age * 0.12);
  }
}
