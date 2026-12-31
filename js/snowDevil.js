import * as THREE from 'three';
import { shared, lightingPars } from './lighting.js';
import { litPoint, puffFragment } from './particles.js';
import { makeRandom } from './util.js';

const FLAKES = 1300;

// Snow that turns on the spot, and settles for a moment on whoever stands inside it: a long coat, shoulders, a head and a raised hand, and nobody in them.
export class SnowDevil {
  constructor(scene) {
    const random = makeRandom(31);
    const quad = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.attributes.position);
    geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: FLAKES * 4 }, random), 4));
    geometry.instanceCount = FLAKES;
    // uTail: what trails behind it while it leaves, as metres along x and z. uGone: 0 while it stands there, 1 when it has blown away.
    this.uniforms = { ...shared, uPuffNoise: shared.uNoise, uFoot: { value: new THREE.Vector3() }, uFaces: { value: new THREE.Vector2(0, 1) }, uTail: { value: new THREE.Vector2() }, uDense: { value: 0 }, uGone: { value: 0 } };
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec4 seed; uniform vec3 uFoot; uniform vec2 uFaces, uTail; uniform float uDense, uGone;
        varying vec2 vQuad; varying vec3 vLight; varying float vAlpha; varying float vSeed;
        ${lightingPars}
        ${litPoint}
        // Half as wide as the coat at that height, then as the shoulders, the neck and the head.
        float outline(float high) {
          float coat = mix(0.39, 0.185, smoothstep(0.0, 1.02, high));
          float shoulders = mix(coat, 0.262, smoothstep(1.02, 1.32, high));
          float neck = mix(shoulders, 0.070, smoothstep(1.36, 1.49, high));
          float head = sqrt(max(0.0, 0.0165 - (high - 1.645) * (high - 1.645)));
          return max(neck * step(high, 1.56), head);
        }
        // One hand is held up against whoever wants to go past: across, up and forward.
        vec3 onArm(float along, float turn) {
          vec3 elbow = vec3(0.34, 1.16, 0.20), hand = vec3(0.37, 1.50, 0.46);
          vec3 at = along < 0.5 ? mix(vec3(0.22, 1.34, 0.0), elbow, along * 2.0) : mix(elbow, hand, along * 2.0 - 1.0);
          float thick = mix(0.070, 0.042, along);
          return at + vec3(cos(turn), 0.35 * sin(turn), sin(turn)) * thick;
        }
        void main() {
          float age = fract(seed.y + uTime * mix(0.10, 0.19, seed.w));
          float high = age * 1.775;
          float isSoft = step(0.93, seed.w), isArm = step(seed.z, 0.13) * (1.0 - isSoft), isLoose = step(0.93, seed.z) * (1.0 - isSoft);
          float turn = seed.x * 6.2832 + uTime * mix(2.4, 1.7, isLoose) + high * 1.7;
          float radius = outline(high) * mix(0.94 + 0.10 * fract(seed.w * 17.0), 0.35, isSoft) + isLoose * (0.12 + 0.50 * fract(seed.w * 5.0));
          float isHead = smoothstep(1.46, 1.54, high);
          vec3 q = vec3(cos(turn) * radius, high, sin(turn) * radius * mix(0.70, 1.0, isHead));
          q = mix(q, onArm(age, turn), isArm);
          q.xz *= 1.0 + 0.9 * uGone;
          q.xz += vec2(sin(uTime * 0.9 + high), cos(uTime * 0.7 + high * 1.3)) * 0.022 * high;
          float size = mix(0.008 + 0.012 * fract(seed.x * 7.0), mix(0.42, 0.24, smoothstep(0.2, 1.4, high)), isSoft);
          q.y = max(q.y + 0.03, isSoft * 0.24);
          vec3 p = uFoot + vec3(uFaces.y * q.x + uFaces.x * q.z, q.y, uFaces.y * q.z - uFaces.x * q.x);
          p.xz -= uTail * fract(seed.x * 3.0 + seed.y) * (1.25 - 0.45 * high);
          vec4 view = viewMatrix * vec4(p, 1.0);
          float drawn = max(size, -view.z * mix(0.0021, 0.0032, smoothstep(0.0, 0.2, uGone)));
          float shrunk = size / drawn;
          size = drawn;
          view.xy += position.xy * size;
          gl_Position = projectionMatrix * view;
          vQuad = position.xy * 2.0; vSeed = seed.x;
          vAlpha = uDense * mix(0.95 * mix(shrunk, 1.0, 0.35), 0.085, isSoft) * smoothstep(0.0, 0.06, age) * smoothstep(1.0, 0.95, age) * (1.0 - smoothstep(0.65, 1.0, uGone));
          vLight = airLight(p, 1.0) * mix(2.8, 1.7, isSoft);
        }`,
      fragmentShader: puffFragment,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(1);
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  // heading: whom it looks at. dense: 0 to 1. tail: how far its snow trails behind it, along x and z. gone: 0 to 1.
  stand(foot, heading, dense, tail, gone) {
    this.mesh.visible = true;
    const { uFoot, uFaces, uDense, uTail, uGone } = this.uniforms;
    uFoot.value.copy(foot);
    uFaces.value.set(Math.sin(heading), Math.cos(heading));
    uTail.value.set(tail.x, tail.z);
    uDense.value = dense;
    uGone.value = gone;
  }

  vanish() {
    this.mesh.visible = false;
  }
}
