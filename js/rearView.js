import * as THREE from 'three';

// A second picture of the whole village would cost as much as the first one. So a mirror shows what is always there behind:
// the snow, the night, the edge of the forest, and lamps that pass by as the car turns. Nothing in it is sharp.
const behindTheCar = /* glsl */ `
float hash(float n) { return fract(sin(n * 91.7) * 43758.5); }
float ridge(float bearing) { return 0.05 + 0.022 * sin(bearing * 9.0) + 0.016 * sin(bearing * 23.0 + 1.0) + 0.010 * sin(bearing * 57.0); }
vec3 behind(vec2 p, float bearing, float driven) {
  vec3 night = mix(vec3(0.150, 0.110, 0.100), vec3(0.030, 0.036, 0.066), smoothstep(-0.05, 0.45, p.y));
  vec3 snow = mix(vec3(0.150, 0.160, 0.200), vec3(0.070, 0.084, 0.130), smoothstep(0.0, -0.45, p.y));
  vec3 color = mix(snow, vec3(0.040, 0.042, 0.055), smoothstep(-0.035, 0.030, p.y));
  color = mix(color, night, smoothstep(-0.055, 0.075, p.y - ridge(bearing)));
  float near = smoothstep(0.0, -0.5, p.y);
  float besideTrack = (abs(p.x) - 0.06 - 1.1 * near) / (0.05 + 0.20 * near);
  float tracks = exp(-besideTrack * besideTrack) * smoothstep(0.01, -0.10, p.y);
  color *= 1.0 - 0.28 * tracks;
  color += vec3(0.085, 0.010, 0.007) * smoothstep(-0.12, -0.55, p.y) * exp(-p.x * p.x * 0.8);
  for (int k = -1; k <= 1; k++) {
    float cell = floor(bearing * 2.2) + float(k);
    float gone = fract(hash(cell) + driven * 0.011);
    vec2 lamp = vec2((cell + 0.2 + 0.6 * hash(cell + 7.0)) / 2.2, 0.08 + 0.17 * (1.0 - gone));
    vec2 away = vec2((bearing - lamp.x) / 0.30, p.y - lamp.y);
    float spread = 0.0035 + 0.006 * (1.0 - gone);
    color += vec3(1.0, 0.58, 0.24) * (1.0 - gone) * (0.55 * exp(-dot(away, away) / spread) + 0.0035 / (dot(away, away) + 0.03));
  }
  return color;
}
`;

const vertexShader = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = uv - 0.5;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// The little ones on the doors.
export const doorMirrorMaterial = () => new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader: /* glsl */ `
    varying vec2 vAt;
    ${behindTheCar}
    void main() { gl_FragColor = vec4(behind(vec2(vAt.x * 1.8 + 1.1, vAt.y), 0.35 + vAt.x * 0.5, 0.0), 1.0); }`,
});

export function buildMirror(width, height) {
  const uniforms = { uYaw: { value: 0 }, uDriven: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: /* glsl */ `
      uniform float uYaw, uDriven;
      varying vec2 vAt;
      ${behindTheCar}
      void main() {
        vec2 p = vAt * vec2(${(width / height).toFixed(2)}, 1.0);
        float outside = max(abs(p.x) - ${(width / height / 2 - 0.10).toFixed(2)} + 0.22 * (p.y + 0.5), max(p.y - 0.40, -0.36 - p.y));
        float window = smoothstep(0.05, -0.05, outside);
        gl_FragColor = vec4(mix(vec3(0.022, 0.021, 0.022), behind(p, p.x * 0.30 - uYaw, uDriven), window), 1.0);
      }`,
  });
  return Object.assign(new THREE.Mesh(new THREE.PlaneGeometry(width, height).rotateY(Math.PI), material), {
    look(yaw, driven) {
      uniforms.uYaw.value = yaw;
      uniforms.uDriven.value = driven;
    },
  });
}
