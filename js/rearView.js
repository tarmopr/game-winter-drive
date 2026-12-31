import * as THREE from 'three';
import { forgetSamples } from './forgetting.js';
import { shared } from './lighting.js';
import { depthWithStencil } from './post.js';
import { atmosphereGlsl, atmosphereUniforms, throughAirGlsl } from './sky.js';

// How far the picture behind the car reaches to either side and up and down, as tangents.
const REACHES = { side: 0.62, up: 0.20 };
const PICTURE_WIDTH = 640;
const EYE_HEIGHT = 1.20;
const BEHIND_THE_TAIL = 0.10;
const SEES_AS_FAR_AS = 135;
const NEAREST = 0.12;

const uniforms = {
  uBehind: { value: null }, uBehindDepth: { value: null }, uRearWorld: { value: new THREE.Matrix4() }, uIsLive: { value: 0 },
  ...atmosphereUniforms, uHaze: shared.uHaze, uFog: shared.uFog,
};

// Seen from outside, a mirror on a door is a few points wide. So it shows what is always there:
// the snow, the night, the edge of the forest and a lamp or two. Nothing in it is sharp.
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

// What one picture of the road behind shows in one direction, through the same air as everything ahead.
const roadBehind = /* glsl */ `
uniform sampler2D uBehind, uBehindDepth;
uniform mat4 uRearWorld;
${atmosphereGlsl}
${throughAirGlsl}
vec3 roadBehind(vec2 direction) {
  vec2 at = clamp(direction / vec2(${REACHES.side.toFixed(3)}, ${REACHES.up.toFixed(3)}) * 0.5 + 0.5, 0.002, 0.998);
  float raw = texture2D(uBehindDepth, at).r;
  float depth = ${(NEAREST * SEES_AS_FAR_AS).toFixed(3)} / (${SEES_AS_FAR_AS.toFixed(1)} - raw * ${(SEES_AS_FAR_AS - NEAREST).toFixed(3)});
  vec3 ray = mat3(uRearWorld) * vec3(direction, -1.0) * depth;
  float travel = length(ray);
  vec3 dir = ray / travel;
  vec3 seen = throughAir(texture2D(uBehind, at).rgb, uRearWorld[3].xyz, dir, travel, false);
  vec3 sky = throughAir(atmosphere(dir), uRearWorld[3].xyz, dir, travel, true);
  return mix(seen, sky, smoothstep(${(SEES_AS_FAR_AS * 0.7).toFixed(1)}, ${(SEES_AS_FAR_AS * 0.97).toFixed(1)}, depth));
}
`;

const vertexShader = /* glsl */ `
varying vec2 vAt;
varying float vSide;
void main() {
  vAt = uv - 0.5;
  vSide = sign(position.x);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// The little ones on the doors. They are bent, so that they show more.
export const doorMirrorMaterial = () => new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader: /* glsl */ `
    uniform float uIsLive;
    varying vec2 vAt;
    varying float vSide;
    ${behindTheCar}
    ${roadBehind}
    void main() {
      vec3 painted = behind(vec2(vAt.x * 1.8 + 1.1, vAt.y), 0.35 + vAt.x * 0.5, 0.0);
      gl_FragColor = vec4(uIsLive > 0.5 ? 0.85 * roadBehind(vec2(0.26 * vSide - 0.56 * vAt.x, -0.02 + 0.32 * vAt.y)) : painted, 1.0);
    }`,
});

// The one under the roof looks out through the rear window.
export function buildMirror(width, height) {
  const aspect = width / height;
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: /* glsl */ `
      varying vec2 vAt;
      ${roadBehind}
      // The back seat with its two rounded backs stands before the lower edge of the window.
      float bench(float x) { return -0.40 + 0.09 * smoothstep(1.05, 0.70, abs(abs(x) - 0.86)); }
      void main() {
        vec2 p = vAt * vec2(${aspect.toFixed(2)}, 1.0);
        float outside = max(abs(p.x) - ${(aspect / 2 - 0.12).toFixed(2)} + 0.16 * (p.y + 0.5), max(p.y - 0.42, bench(p.x) - p.y));
        float window = smoothstep(0.025, -0.025, outside);
        gl_FragColor = vec4(mix(vec3(0.007, 0.007, 0.008), 0.85 * roadBehind(vec2(-0.150 * p.x, -0.012 + 0.150 * p.y)), window), 1.0);
      }`,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height).rotateY(Math.PI), material);
}

// One picture of what is behind the car serves all its mirrors.
export class RearView {
  constructor() {
    const { side, up } = REACHES;
    const [width, height] = [PICTURE_WIDTH, Math.round((PICTURE_WIDTH * up) / side)];
    this.target = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples: 2, depthTexture: depthWithStencil(width, height), stencilBuffer: true });
    this.camera = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2 * Math.atan(up)), side / up, NEAREST, SEES_AS_FAR_AS);
    this.camera.layers.enable(1);
  }

  set isLive(isLive) {
    uniforms.uIsLive.value = isLive ? 1 : 0;
  }

  follow({ body, root, car }) {
    const { camera } = this;
    root.updateMatrixWorld();
    camera.position.set(0, EYE_HEIGHT, car.shape.tail - BEHIND_THE_TAIL).applyMatrix4(body.matrixWorld);
    camera.quaternion.setFromRotationMatrix(body.matrixWorld);
    camera.updateMatrixWorld();
  }

  draw(renderer, scene, { root }) {
    uniforms.uRearWorld.value.copy(this.camera.matrixWorld);
    // The mirrors of other cars are in the picture too, and it cannot be read while it is drawn.
    uniforms.uBehind.value = uniforms.uBehindDepth.value = null;
    root.visible = false;
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, this.camera);
    forgetSamples(renderer, this.target);
    root.visible = true;
    uniforms.uBehind.value = this.target.texture;
    uniforms.uBehindDepth.value = this.target.depthTexture;
  }
}
