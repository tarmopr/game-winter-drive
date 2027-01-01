import * as THREE from 'three';
import { shared } from './lighting.js';

const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const fragmentShader = /* glsl */ `
uniform sampler2D uNoise; uniform float uTime, uSeed, uVigour;
varying vec2 vUv;
void main() {
  vec2 q = vec2((vUv.x - 0.5) * 2.0, vUv.y);
  float t = uTime * 0.9 + uSeed * 7.3;
  float sway = (texture2D(uNoise, vec2(uSeed * 0.31, q.y * 0.30 - t * 0.42)).g - 0.5) * q.y * 0.9;
  float lick = texture2D(uNoise, vec2(q.x * 0.22 + uSeed, q.y * 0.26 - t * 0.55)).g * 0.65 + texture2D(uNoise, vec2(q.x * 0.55 - uSeed, q.y * 0.6 - t * 0.95)).b * 0.35;
  float body = 1.0 - abs(q.x + sway) * mix(1.05, 2.9, q.y) - q.y * mix(1.15, 0.75, uVigour);
  float heat = smoothstep(0.05, 0.75, body + (lick - 0.5) * 1.25);
  heat *= smoothstep(0.0, 0.06, vUv.y);
  vec3 color = mix(vec3(0.9, 0.12, 0.01), vec3(1.7, 0.62, 0.10), smoothstep(0.1, 0.6, heat));
  color = mix(color, vec3(2.6, 1.7, 0.7), smoothstep(0.55, 1.0, heat));
  gl_FragColor = vec4(color * heat * 1.5, heat);
}`;

// A tongue of fire, standing on its origin. Its uVigour tells how hard it is being blown at.
export function tongueOfFire(width, height, seed) {
  const uniforms = { uNoise: shared.uNoise, uTime: shared.uTime, uSeed: { value: seed }, uVigour: { value: 0.5 } };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const tongue = new THREE.Mesh(new THREE.PlaneGeometry(width, height).translate(0, height / 2, 0), material);
  tongue.layers.set(1);
  return tongue;
}
