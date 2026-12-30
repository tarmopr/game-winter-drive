import * as THREE from 'three';
import { shared, SUNRISE } from './lighting.js';

export const atmosphereUniforms = { uMoonDirection: shared.uMoonDirection, uOvercast: shared.uOvercast, uDawn: shared.uDawn };
export const atmosphereGlsl = /* glsl */ `
uniform vec3 uMoonDirection; uniform float uOvercast, uDawn;
// Never below zero: pow of a negative number is not a number on some graphics cards, and blackens the picture.
float sunwardShare(vec3 level) { return max(0.5 + 0.5 * dot(level, vec3(${SUNRISE.toArray().map((v) => v.toFixed(3)).join(', ')})), 0.0); }
vec3 atmosphere(vec3 dir) {
  float h = max(dir.y, 0.0);
  vec3 zenith = vec3(0.0060, 0.0115, 0.0290);
  vec3 middle = vec3(0.0165, 0.0285, 0.0600);
  vec3 horizon = vec3(0.0420, 0.0570, 0.0920);
  zenith = mix(zenith, vec3(0.048, 0.098, 0.235), uDawn);
  middle = mix(middle, vec3(0.125, 0.195, 0.350), uDawn);
  horizon = mix(horizon, vec3(0.235, 0.255, 0.355), uDawn);
  vec3 color = mix(horizon, middle, smoothstep(0.0, 0.24, h));
  color = mix(color, zenith, smoothstep(0.14, 0.95, h));
  vec3 level = normalize(vec3(dir.x, 0.0, dir.z) + 1e-5);
  float sunward = sunwardShare(level);
  color += pow(uDawn, 4.0) * (vec3(1.05, 0.44, 0.14) * pow(sunward, 6.0) * exp(-h * 9.0) + vec3(0.24, 0.10, 0.10) * pow(sunward, 2.0) * exp(-h * 4.0));
  color = mix(color, vec3(0.030, 0.036, 0.052) * (1.0 + 0.35 * (1.0 - h)), uOvercast * 0.92);
  float town = pow(max(dot(level, normalize(vec3(0.75, 0.0, 0.66))), 0.0), 5.0) * (1.0 + 0.6 * uOvercast) * (1.0 - uDawn);
  color += vec3(0.052, 0.028, 0.011) * town * exp(-h * 8.0);
  float toMoon = max(dot(dir, uMoonDirection), 0.0);
  color += (vec3(0.030, 0.042, 0.066) * pow(toMoon, 7.0) + vec3(0.05, 0.062, 0.082) * pow(toMoon, 60.0)) * (1.0 - 0.75 * uOvercast) * (1.0 - 0.6 * uDawn);
  return color;
}
`;

// What haze and fog leave of a colour that has come a long way.
export const throughAirGlsl = /* glsl */ `
uniform float uHaze, uFog;
vec3 throughAir(vec3 color, vec3 origin, vec3 dir, float travel, bool isSky) {
  vec3 veil = atmosphere(normalize(vec3(dir.x, max(dir.y, 0.035), dir.z))) * (1.05 + 1.6 * uHaze + 30.0 * uFog * (1.0 - uDawn));
  float height = max(origin.y - 2.0, -2.0);
  float fall = 0.105;
  if (isSky) {
    float fogAbove = uFog * exp(-height * fall) / (fall * max(dir.y, 0.02));
    return mix(color, veil, 1.0 - exp(-uHaze * 90.0 - fogAbove));
  }
  float lift = dir.y * travel * fall;
  float column = abs(lift) < 0.01 ? 1.0 : (1.0 - exp(-lift)) / lift;
  float ground = (0.0072 + uFog) * exp(-height * fall) * column;
  return mix(color, veil, 1.0 - exp(-(0.0016 + ground + uHaze) * travel));
}
`;

export const skyEvents = {
  uAurora: { value: 0 },
  uStarHead: { value: new THREE.Vector3(0, 1, 0) },
  uStarTail: { value: new THREE.Vector3(0, 1, 0) },
  uStarGlow: { value: new THREE.Vector2() },
};

const skyEventsGlsl = /* glsl */ `
uniform float uAurora; uniform vec3 uStarHead, uStarTail; uniform vec2 uStarGlow;
vec3 aurora(vec3 dir) {
  float azimuth = atan(dir.x, -dir.z);
  float elevation = asin(clamp(dir.y, -1.0, 1.0));
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float layer = float(i);
    float t = uTime * (0.010 + 0.004 * layer);
    float bend = texture2D(uNoise, vec2(azimuth * 0.085 + layer * 0.37 + t * 0.35, layer * 0.23 + t * 0.21)).r - 0.5;
    float fold = texture2D(uNoise, vec2(azimuth * 0.31 - t * 0.6 + layer * 0.51, 0.7 + layer * 0.13 + t * 0.3)).g - 0.5;
    float hem = 0.115 + 0.14 * layer + 0.34 * bend + 0.12 * fold - 0.03 * azimuth * azimuth;
    float above = elevation - hem;
    float along = azimuth + fold * 0.55 + bend * 0.3;
    float broadRays = texture2D(uNoise, vec2(along * 0.62 + t * 0.9, 0.31 * layer + t * 0.12)).g;
    float fineRays = texture2D(uNoise, vec2(along * 1.75 - t * 1.3, 0.17 * layer + 0.4 + elevation * 0.02)).b;
    float rays = smoothstep(0.32, 0.72, broadRays) * (0.45 + 1.1 * smoothstep(0.30, 0.75, fineRays));
    float reach = 0.09 + 0.26 * smoothstep(0.25, 0.75, broadRays);
    float curtain = smoothstep(-0.022, 0.018, above) * exp(-max(above, 0.0) / reach);
    float presence = smoothstep(0.34, 0.62, texture2D(uNoise, vec2(azimuth * 0.13 - t * 0.5 + layer * 0.3, 0.45 + t * 0.3)).r) * smoothstep(3.0, 1.5, abs(azimuth));
    vec3 tint = mix(vec3(0.09, 0.80, 0.36), vec3(0.42, 0.13, 0.58), smoothstep(0.05, 0.40, above));
    tint += vec3(0.55, 0.05, 0.28) * exp(-abs(above) / 0.014) * rays * 0.5;
    sum += tint * curtain * presence * (0.22 + 0.95 * rays) * (1.0 - 0.22 * layer);
  }
  return sum * uAurora * smoothstep(0.015, 0.14, dir.y);
}
vec3 fallingStar(vec3 dir) {
  vec3 path = uStarHead - uStarTail;
  float share = clamp(dot(dir - uStarTail, path) / max(dot(path, path), 1e-6), 0.0, 1.0);
  vec3 offset = dir - uStarTail - path * share;
  float aside = length(offset - dir * dot(offset, dir));
  float pixel = length(fwidth(dir));
  float width = max(mix(0.0006, 0.0021, share) * (1.0 + uStarGlow.y), pixel * 1.1);
  float trail = exp(-aside * aside / (width * width)) * share * share;
  float head = exp(-length(dir - uStarHead) / (0.0024 * (1.0 + 0.9 * uStarGlow.y)));
  vec3 burning = mix(vec3(0.72, 0.86, 1.0), vec3(0.45, 1.0, 0.72), uStarGlow.y);
  return (burning * trail * 1.5 + vec3(1.0, 0.95, 0.86) * head * 2.4) * uStarGlow.x;
}
`;

export function buildSky(scene) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { uNoise: shared.uNoise, uTime: shared.uTime, ...atmosphereUniforms, ...skyEvents },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform sampler2D uNoise; uniform float uTime;
      ${atmosphereGlsl}
      ${skyEventsGlsl}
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
        vec3 color = atmosphere(dir);
        float clear = (1.0 - uOvercast) * (1.0 - uDawn);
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
        color += starColor * smoothstep(0.08, 0.50, dir.y) * (1.0 - cloud * 0.95) * (1.0 - 0.8 * pow(toMoon, 20.0)) * 0.55 * clear;
        if (uAurora > 0.0) color += aurora(dir) * 0.21 * clear * (1.0 - cloud * 0.75);
        if (uStarGlow.x > 0.0) color += fallingStar(dir) * clear * (1.0 - cloud * 0.6);
        float disc = acos(clamp(dot(dir, uMoonDirection), -1.0, 1.0));
        vec3 side = normalize(cross(uMoonDirection, vec3(0.0, 1.0, 0.0)));
        vec3 top = cross(side, uMoonDirection);
        vec2 face = vec2(dot(dir, side), dot(dir, top)) / 0.0155;
        float moon = smoothstep(1.0, 0.93, length(face));
        float maria = smoothstep(0.40, 0.66, texture2D(uNoise, face * 0.13 + 0.31).r);
        vec3 moonColor = vec3(1.0, 0.955, 0.86) * (3.3 - 1.35 * maria) * (0.82 + 0.18 * sqrt(max(0.0, 1.0 - dot(face, face))));
        vec3 cloudColor = vec3(0.021, 0.028, 0.044) + vec3(0.20, 0.23, 0.27) * (pow(toMoon, 26.0) * 0.55 + pow(toMoon, 220.0) * 1.1);
        cloudColor += vec3(0.022, 0.013, 0.006) * exp(-dir.y * 6.0);
        float sunward = sunwardShare(normalize(vec3(dir.x, 0.0, dir.z) + 1e-5));
        cloudColor = mix(cloudColor, vec3(0.100, 0.125, 0.205) + vec3(0.42, 0.17, 0.12) * pow(sunward, 4.0) * exp(-dir.y * 3.5), uDawn);
        color = mix(color, cloudColor, cloud * 0.80 * (1.0 - uOvercast));
        color *= 1.0 + (broad + detail - 1.0) * 0.9 * uOvercast * smoothstep(0.02, 0.25, dir.y);
        float veiled = 1.0 - 0.985 * uOvercast;
        color += moonColor * moon * (1.0 - cloud * 0.72) * veiled * (1.0 - 0.45 * uDawn);
        color += vec3(0.16, 0.18, 0.21) * (exp(-disc * 34.0) * 0.8 + exp(-disc * 9.0) * 0.18) * (1.0 - 0.7 * max(uOvercast, uDawn));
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

const ENVIRONMENT_STEPS = 6;

// Returns the reflections of the village at night, and a function that brings those in the scene up to the present light of dawn.
export function buildEnvironment(renderer, village) {
  const scene = new THREE.Scene();
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: atmosphereUniforms,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vDir; ${atmosphereGlsl}
      void main() {
        vec3 dir = normalize(vDir);
        vec3 color = atmosphere(dir) * mix(1.5, 0.75, uDawn);
        float azimuth = atan(dir.x, dir.z);
        float ridge = 0.13 + 0.05 * sin(azimuth * 7.0) + 0.03 * sin(azimuth * 17.0 + 1.0);
        color = mix(vec3(0.006, 0.009, 0.014), color, smoothstep(ridge - 0.02, ridge + 0.03, dir.y));
        vec3 snow = mix(vec3(0.055, 0.070, 0.105), vec3(0.20, 0.25, 0.38), uDawn) + vec3(0.12, 0.055, 0.016) * pow(max(0.5 + 0.5 * sin(azimuth * 2.0 + 0.6), 0.0), 4.0);
        color = mix(color, snow, smoothstep(0.03, -0.05, dir.y));
        color += vec3(3.2, 1.6, 0.5) * smoothstep(0.996, 0.9995, dot(dir, normalize(vec3(0.6, 0.42, 0.5))));
        color += vec3(2.4, 1.2, 0.4) * smoothstep(0.998, 0.9997, dot(dir, normalize(vec3(-0.7, 0.26, -0.2))));
        gl_FragColor = vec4(color, 1.0);
      }`,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(5, 48, 32), material));
  const capture = () => {
    const generator = new THREE.PMREMGenerator(renderer);
    const { texture } = generator.fromScene(scene, 0, 0.1, 20);
    generator.dispose();
    return texture;
  };
  const byStep = [capture()];
  let shown = byStep[0];
  const relight = (dawn) => {
    const step = Math.round(dawn * ENVIRONMENT_STEPS);
    byStep[step] ??= capture();
    const wanted = byStep[step];
    if (wanted === shown) return;
    village.traverse(({ material }) => {
      for (const each of [material ?? []].flat()) if (each.envMap === shown) each.envMap = wanted;
    });
    shown = wanted;
  };
  return { texture: byStep[0], relight };
}
