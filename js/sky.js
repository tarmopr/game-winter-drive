import * as THREE from 'three';
import { shared } from './lighting.js';

export const atmosphereGlsl = /* glsl */ `
vec3 atmosphere(vec3 dir, vec3 moonDir) {
  float h = max(dir.y, 0.0);
  vec3 zenith = vec3(0.0060, 0.0115, 0.0290);
  vec3 middle = vec3(0.0165, 0.0285, 0.0600);
  vec3 horizon = vec3(0.0420, 0.0570, 0.0920);
  vec3 color = mix(horizon, middle, smoothstep(0.0, 0.24, h));
  color = mix(color, zenith, smoothstep(0.14, 0.95, h));
  float town = pow(max(dot(normalize(vec3(dir.x, 0.0, dir.z) + 1e-5), normalize(vec3(0.75, 0.0, 0.66))), 0.0), 5.0);
  color += vec3(0.052, 0.028, 0.011) * town * exp(-h * 8.0);
  float toMoon = max(dot(dir, moonDir), 0.0);
  color += vec3(0.030, 0.042, 0.066) * pow(toMoon, 7.0) + vec3(0.05, 0.062, 0.082) * pow(toMoon, 60.0);
  return color;
}
`;

export function buildSky(scene) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { uNoise: shared.uNoise, uTime: shared.uTime, uMoonDirection: shared.uMoonDirection },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform sampler2D uNoise; uniform float uTime; uniform vec3 uMoonDirection;
      ${atmosphereGlsl}
      vec3 hash33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
      float starLayer(vec3 dir, float scale, float rarity, float size, out float tone) {
        vec3 q = dir * scale;
        vec3 cell = floor(q);
        vec3 h = hash33(cell);
        tone = h.z;
        vec3 centre = cell + 0.25 + 0.5 * h;
        float angular = length(cross(normalize(centre), dir)) * scale;
        float pixel = length(fwidth(dir)) * scale;
        float s = max(size, pixel * 0.75);
        return step(rarity, hash33(cell + 7.0).x) * smoothstep(s, 0.0, angular) * (size * size) / (s * s);
      }
      void main() {
        vec3 dir = normalize(vDir);
        vec3 color = atmosphere(dir, uMoonDirection);
        vec2 dome = dir.xz / (max(dir.y, 0.0) + 0.16);
        vec2 drift = vec2(uTime * 0.0011, uTime * 0.0005);
        float broad = texture2D(uNoise, dome * 0.085 + drift).r;
        float detail = texture2D(uNoise, dome * 0.23 + drift * 1.7 + broad * 0.05).g;
        float wisps = texture2D(uNoise, dome * vec2(0.55, 0.42) + drift * 2.4).g;
        float cloud = smoothstep(0.44, 0.76, broad * 0.62 + detail * 0.30 + wisps * 0.12) * smoothstep(0.015, 0.17, dir.y);
        float toMoon = max(dot(dir, uMoonDirection), 0.0);
        float tone;
        float stars = 2.6 * starLayer(dir, 38.0, 0.90, 0.030, tone) + 1.0 * starLayer(dir, 74.0, 0.88, 0.044, tone);
        vec3 starColor = mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.88, 0.72), tone) * stars;
        stars = 0.42 * starLayer(dir, 150.0, 0.80, 0.075, tone);
        starColor += mix(vec3(0.8, 0.9, 1.0), vec3(1.0, 0.92, 0.8), tone) * stars;
        color += starColor * smoothstep(0.08, 0.50, dir.y) * (1.0 - cloud * 0.95) * (1.0 - 0.8 * pow(toMoon, 20.0)) * 0.55;
        float disc = acos(clamp(dot(dir, uMoonDirection), -1.0, 1.0));
        vec3 side = normalize(cross(uMoonDirection, vec3(0.0, 1.0, 0.0)));
        vec3 top = cross(side, uMoonDirection);
        vec2 face = vec2(dot(dir, side), dot(dir, top)) / 0.0155;
        float moon = smoothstep(1.0, 0.93, length(face));
        float maria = smoothstep(0.40, 0.66, texture2D(uNoise, face * 0.13 + 0.31).r);
        vec3 moonColor = vec3(1.0, 0.955, 0.86) * (3.3 - 1.35 * maria) * (0.82 + 0.18 * sqrt(max(0.0, 1.0 - dot(face, face))));
        vec3 cloudColor = vec3(0.021, 0.028, 0.044) + vec3(0.20, 0.23, 0.27) * (pow(toMoon, 26.0) * 0.55 + pow(toMoon, 220.0) * 1.1);
        cloudColor += vec3(0.022, 0.013, 0.006) * exp(-dir.y * 6.0);
        color = mix(color, cloudColor, cloud * 0.80);
        color += moonColor * moon * (1.0 - cloud * 0.72);
        color += vec3(0.16, 0.18, 0.21) * (exp(-disc * 34.0) * 0.8 + exp(-disc * 9.0) * 0.18);
        gl_FragColor = vec4(color, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  mesh.layers.set(1);
  scene.add(mesh);
  return mesh;
}

export function buildEnvironment(renderer) {
  const scene = new THREE.Scene();
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uMoonDirection: shared.uMoonDirection },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vDir; uniform vec3 uMoonDirection; ${atmosphereGlsl}
      void main() {
        vec3 dir = normalize(vDir);
        vec3 color = atmosphere(dir, uMoonDirection) * 1.5;
        float azimuth = atan(dir.x, dir.z);
        float ridge = 0.13 + 0.05 * sin(azimuth * 7.0) + 0.03 * sin(azimuth * 17.0 + 1.0);
        color = mix(vec3(0.006, 0.009, 0.014), color, smoothstep(ridge - 0.02, ridge + 0.03, dir.y));
        vec3 snow = vec3(0.055, 0.070, 0.105) + vec3(0.12, 0.055, 0.016) * pow(0.5 + 0.5 * sin(azimuth * 2.0 + 0.6), 4.0);
        color = mix(color, snow, smoothstep(0.03, -0.05, dir.y));
        color += vec3(3.2, 1.6, 0.5) * smoothstep(0.996, 0.9995, dot(dir, normalize(vec3(0.6, 0.42, 0.5))));
        color += vec3(2.4, 1.2, 0.4) * smoothstep(0.998, 0.9997, dot(dir, normalize(vec3(-0.7, 0.26, -0.2))));
        gl_FragColor = vec4(color, 1.0);
      }`,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(5, 48, 32), material));
  const generator = new THREE.PMREMGenerator(renderer);
  const texture = generator.fromScene(scene, 0, 0.1, 20).texture;
  generator.dispose();
  return texture;
}
