import * as THREE from 'three';
import { shared } from './lighting.js';

const vertexShader = /* glsl */ `
attribute vec4 place; attribute vec4 tone; attribute vec3 flight;
varying vec2 vQuad; varying vec4 vTone; varying float vSeed;
void main() {
  vQuad = position.xy * 2.0; vTone = tone; vSeed = fract(float(gl_InstanceID) * 0.618);
  vec4 centre = modelViewMatrix * vec4(place.xyz, 1.0);
  vec3 streak = mat3(modelViewMatrix) * flight;
  float reach = length(streak.xy);
  vec2 along = reach > 1e-4 ? streak.xy / reach : vec2(0.0, 1.0);
  centre.xy += along * position.y * (place.w + reach) + vec2(along.y, -along.x) * position.x * place.w;
  gl_Position = projectionMatrix * centre;
}`;

const BODIES = {
  sparks: { blending: THREE.AdditiveBlending, body: 'float body = smoothstep(1.0, 0.0, length(vQuad));' },
  smoke: { blending: THREE.NormalBlending, body: 'float wisps = texture2D(uNoise, vQuad * 0.21 + vSeed * 3.1 - vec2(0.0, uTime * 0.04)).g; float body = smoothstep(1.0, 0.1, length(vQuad) + (wisps - 0.5) * 0.9);' },
};
const STREAKS_FOR = 0.022;

// Sparks or smoke in a room. Each mote flies by itself until it has gone out.
export class Motes {
  constructor(room, kind, capacity) {
    const quad = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.attributes.position);
    const perMote = (size) => new THREE.InstancedBufferAttribute(new Float32Array(capacity * size), size).setUsage(THREE.DynamicDrawUsage);
    Object.assign(this, { place: perMote(4), tone: perMote(4), flight: perMote(3) });
    for (const name of ['place', 'tone', 'flight']) geometry.setAttribute(name, this[name]);
    const { blending, body } = BODIES[kind];
    const fragmentShader = `uniform sampler2D uNoise; uniform float uTime; varying vec2 vQuad; varying vec4 vTone; varying float vSeed; void main() { ${body} gl_FragColor = vec4(vTone.rgb, vTone.a * body); }`;
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms: { uNoise: shared.uNoise, uTime: shared.uTime }, vertexShader, fragmentShader, blending, transparent: true, depthWrite: false }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.layers.set(1);
    this.mesh.visible = false;
    room.add(this.mesh);
    this.motes = Array.from({ length: capacity }, () => ({ at: new THREE.Vector3(), speed: new THREE.Vector3(), age: 1, life: 1 }));
    this.next = 0;
  }

  // falls: how much faster downwards with every second. grows: how much wider.
  emit({ x, y, z }, [vx, vy, vz], { life, size, grows = 0, falls = 0, color, alpha = 1 }) {
    const mote = this.motes[this.next];
    mote.at.set(x, y, z);
    mote.speed.set(vx, vy, vz);
    Object.assign(mote, { age: 0, life, size, grows, falls, alpha });
    this.tone.setXYZ(this.next, ...color);
    this.next = (this.next + 1) % this.motes.length;
    this.mesh.visible = true;
  }

  update(dt) {
    if (!this.mesh.visible) return;
    let alive = 0;
    this.motes.forEach((mote, i) => {
      mote.age += dt;
      const isOut = mote.age >= mote.life;
      this.tone.setW(i, isOut ? 0 : mote.alpha * Math.min(1, mote.age * 12) * (1 - mote.age / mote.life));
      if (isOut) return;
      alive++;
      const { at, speed } = mote;
      speed.y -= mote.falls * dt;
      at.addScaledVector(speed, dt);
      if (mote.falls > 0 && at.y < 0.01) { at.y = 0.01; speed.set(speed.x * 0.5, -speed.y * 0.3, speed.z * 0.5); }
      this.place.setXYZW(i, at.x, at.y, at.z, mote.size + mote.grows * mote.age);
      this.flight.setXYZ(i, speed.x * STREAKS_FOR, speed.y * STREAKS_FOR, speed.z * STREAKS_FOR);
    });
    for (const attribute of [this.place, this.tone, this.flight]) attribute.needsUpdate = true;
    this.mesh.visible = alive > 0;
  }
}
