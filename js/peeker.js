import * as THREE from 'three';
import { damp } from './util.js';

const IN_FRONT_OF_PANE = 0.0165;
const PANE = { width: 1.02, height: 1.28 };
const OUT_OF_SIGHT = 0.95;
const CLEAR_OF_THEM = 1.6;
const RATHER_ELSEWHERE = 3.5;
export const WEARS = { nightcap: 0, curlers: 1 };

// Somebody in profile, looking to the left, straight from bed. The middle of the face is the origin.
export const HEAD_FROM_BED = /* glsl */`
  float ball(vec2 p, vec2 at, vec2 size) { return (length((p - at) / size) - 1.0) * min(size.x, size.y); }

  float taper(vec2 p, vec2 a, vec2 b, float from, float to) {
    float along = clamp(dot(p - a, b - a) / dot(b - a, b - a), 0.0, 1.0);
    return length(p - mix(a, b, along)) - mix(from, to, along);
  }

  float nightcap(vec2 p) {
    float cloth = min(taper(p, vec2(0.0, 0.17), vec2(0.06, 0.36), 0.168, 0.070), taper(p, vec2(0.06, 0.36), vec2(0.27, 0.20), 0.066, 0.014));
    return min(cloth, length(p - vec2(0.285, 0.155)) - 0.042);
  }

  // Three rolls over the forehead and one on either side, with gaps the light comes through.
  float curlers(vec2 p) {
    float hair = ball(p, vec2(0.0, 0.12), vec2(0.172, 0.165));
    for (int i = 0; i < 5; i++) {
      float turn = -1.64 + 0.82 * float(i);
      vec2 at = vec2(0.0, 0.10) + vec2(sin(turn) * 0.198, cos(turn) * 0.205);
      vec2 along = vec2(cos(turn), -sin(turn)) * 0.040;
      hair = min(hair, taper(p, at - along, at + along, 0.046, 0.046));
    }
    return hair;
  }

  float headAndNeck(vec2 p, float wears) {
    float head = min(ball(p, vec2(0.0, 0.04), vec2(0.150, 0.190)), taper(p, vec2(-0.13, 0.035), vec2(-0.195, -0.005), 0.040, 0.020));
    return min(min(head, taper(p, vec2(0.0, -0.10), vec2(0.0, -0.28), 0.074, 0.086)), mix(nightcap(p), curlers(p), wears));
  }
`;

const fragmentShader = /* glsl */`
  varying vec2 vAt;
  uniform float aside, leans, wears, faces;
${HEAD_FROM_BED}
  void main() {
    vec2 p = vec2((vAt.x - aside - leans * (vAt.y + 0.5)) * faces, vAt.y);
    // The curtain is a hand's breadth away from whoever stands behind it.
    float shade = 1.0 - smoothstep(-0.012, 0.020, min(headAndNeck(p, wears), ball(p, vec2(0.0, -0.62), vec2(0.340, 0.40))));
    if (shade < 0.01) discard;
    gl_FragColor = vec4(0.020, 0.011, 0.006, 0.86 * shade);
  }
`;

// The shadow of somebody who has got out of bed to look out of the window.
export class Peeker {
  constructor(scene) {
    this.uniforms = { aside: { value: 0 }, leans: { value: 0 }, wears: { value: 0 }, faces: { value: 1 } };
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(PANE.width, PANE.height),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms, transparent: true, depthWrite: false,
        vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader,
      }));
    this.mesh.visible = false;
    this.clock = 0;
    scene.add(this.mesh);
  }

  wears(onHead) {
    this.uniforms.wears.value = WEARS[onHead];
  }

  // The window that is near somebody outside, but not hidden behind them.
  windowBy(house, across) {
    const away = (window) => Math.abs(window.across - across) + (Math.abs(window.across - across) < CLEAR_OF_THEM ? RATHER_ELSEWHERE : 0);
    return house.frontWindows.reduce((best, one) => (away(one) < away(best) ? one : best));
  }

  standAt(house, window, across) {
    const { x, z, right, front, groundY, yaw } = house;
    const out = window.out + IN_FRONT_OF_PANE;
    this.mesh.position.set(x + right.x * window.across + front.x * out, groundY + window.up, z + right.z * window.across + front.z * out);
    this.mesh.rotation.y = yaw;
    this.comesFrom = Math.sign(window.across - across) || 1;
    this.uniforms.faces.value = this.comesFrom;
    this.uniforms.aside.value = this.comesFrom * OUT_OF_SIGHT;
    this.clock = 0;
  }

  leave() {
    this.mesh.visible = false;
  }

  update(dt, isLooking) {
    const { aside, leans } = this.uniforms;
    this.clock += dt;
    aside.value = damp(aside.value, isLooking ? 0.10 * Math.sin(this.clock * 1.9) : this.comesFrom * OUT_OF_SIGHT, isLooking ? 7 : 5, dt);
    leans.value = damp(leans.value, isLooking ? 0.16 * Math.sin(this.clock * 2.7) : 0, 6, dt);
    this.mesh.visible = Math.abs(aside.value) < OUT_OF_SIGHT - 0.05;
  }
}
