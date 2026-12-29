import * as THREE from 'three';
import { shared, lightingPars } from './lighting.js';
import { atmosphereGlsl, atmosphereUniforms } from './sky.js';

const GLOW_LAMPS = 14;
const BLOOM_LEVELS = 6;
const CRISPER_PER_ENLARGEMENT = 0.6;
const CRISPEST = 0.7;
const screenVertex = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const depthTools = /* glsl */ `
uniform sampler2D uDepth;
uniform mat4 uInverseProjection, uCameraWorld;
uniform vec2 uNearFar, uDepthTexel;
float linearDepth(vec2 uv) {
  float z = texture2D(uDepth, uv + uDepthTexel * 0.25).r;
  return uNearFar.x * uNearFar.y / (uNearFar.y - z * (uNearFar.y - uNearFar.x));
}
vec3 viewPoint(vec2 uv, float depth) {
  vec4 ray = uInverseProjection * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
  return ray.xyz / -ray.z * depth;
}
float stipple(vec2 p) {
  ivec2 c = ivec2(p) & 3;
  int order[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(order[c.y * 4 + c.x]) + 0.5) / 16.0;
}
`;

export class PostPipeline {
  constructor(renderer, samples) {
    this.renderer = renderer;
    this.lamps = [];
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene().add(this.quad);
    this.quadCamera = new THREE.Camera();
    this.glowPosition = Array.from({ length: GLOW_LAMPS }, () => new THREE.Vector4());
    this.glowColor = Array.from({ length: GLOW_LAMPS }, () => new THREE.Vector3());
    this.camera = {
      uDepth: { value: null }, uInverseProjection: { value: new THREE.Matrix4() }, uCameraWorld: { value: new THREE.Matrix4() }, uNearFar: { value: new THREE.Vector2() }, uDepthTexel: { value: new THREE.Vector2() },
    };

    this.airMaterial = this.makeMaterial({ ...shared, ...this.camera, uTexel: { value: new THREE.Vector2() }, uContactShade: { value: 1 }, uGlowPosition: { value: this.glowPosition }, uGlowColor: { value: this.glowColor } }, /* glsl */ `
      varying vec2 vUv;
      ${lightingPars}
      ${depthTools}
      uniform vec2 uTexel;
      uniform float uHaze, uFog, uContactShade;
      uniform vec4 uGlowPosition[${GLOW_LAMPS}];
      uniform vec3 uGlowColor[${GLOW_LAMPS}];
      void main() {
        float depth = linearDepth(vUv);
        vec3 p = viewPoint(vUv, depth);
        float occlusion = 0.0;
        float noise = stipple(gl_FragCoord.xy);
        if (depth < 90.0) {
          vec2 stepUv = uTexel * 1.0;
          vec3 right = viewPoint(vUv + vec2(stepUv.x, 0.0), linearDepth(vUv + vec2(stepUv.x, 0.0))) - p;
          vec3 left = p - viewPoint(vUv - vec2(stepUv.x, 0.0), linearDepth(vUv - vec2(stepUv.x, 0.0)));
          vec3 up = viewPoint(vUv + vec2(0.0, stepUv.y), linearDepth(vUv + vec2(0.0, stepUv.y))) - p;
          vec3 down = p - viewPoint(vUv - vec2(0.0, stepUv.y), linearDepth(vUv - vec2(0.0, stepUv.y)));
          vec3 dx = abs(right.z) < abs(left.z) ? right : left;
          vec3 dy = abs(up.z) < abs(down.z) ? up : down;
          vec3 n = normalize(cross(dx, dy));
          float radius = 0.85;
          float screenRadius = clamp(radius / depth * 0.9, 0.004, 0.16);
          float aspect = uTexel.y / uTexel.x;
          for (int i = 0; i < 14; i++) {
            float t = (float(i) + 0.5) / 14.0;
            float a = t * 5.0 * 6.2831853 + noise * 6.2831853;
            vec2 o = vec2(cos(a) / aspect, sin(a)) * screenRadius * sqrt((float(i) + 0.25 + 0.5 * noise) / 14.0);
            vec2 q = vUv + o;
            vec3 d = viewPoint(q, linearDepth(q)) - p;
            float l2 = dot(d, d);
            occlusion += max(dot(d, n) - 0.0035 * depth - 0.02, 0.0) / (l2 + 0.012) * clamp(1.0 - l2 / (radius * radius), 0.0, 1.0);
          }
          occlusion = 0.78 * uContactShade * (1.0 - exp(-occlusion * 3.4 * radius / 14.0)) * (1.0 - smoothstep(55.0, 90.0, depth));
        }
        vec3 origin = uCameraWorld[3].xyz;
        vec3 ray = mat3(uCameraWorld) * p;
        float travel = min(length(ray), 260.0);
        ray = normalize(ray);
        vec3 air = vec3(0.0);
        for (int i = 0; i < ${GLOW_LAMPS}; i++) {
          vec3 toLamp = uGlowPosition[i].xyz - origin;
          float along = dot(toLamp, ray);
          float h2 = max(dot(toLamp, toLamp) - along * along, 0.0);
          float h = sqrt(h2 + 0.10);
          float integral = (atan((travel - along) / h) + atan(along / h)) / h;
          vec3 closest = origin + ray * clamp(along, 0.0, travel) - uGlowPosition[i].xyz;
          float below = smoothstep(0.55, -0.35, closest.y / (length(closest) + 0.4));
          air += uGlowColor[i] * integral * uGlowPosition[i].w * (0.30 + 0.70 * below) * (0.18 + 0.82 * exp(-h * 0.085));
        }
        float thickness = 1.0 + 40.0 * min(uHaze + 0.75 * uFog, 0.04);
        air *= 0.00115 * thickness;
        vec3 beam = vec3(0.0);
        float reach = min(travel, 46.0);
        vec3 unused;
        const int STEPS = 14;
        for (int i = 0; i < STEPS; i++) {
          float t = (float(i) + noise) / float(STEPS);
          float s = reach * t * t;
          vec3 at = origin + ray * s;
          vec3 light = headIrradiance(at, unused);
          if (light.r > 0.002) {
            vec4 q = uHeadMatrix * vec4(at, 1.0);
            q.xyz /= q.w;
            float open = max(abs(q.x - 0.5), abs(q.y - 0.5)) < 0.5 ? texture(uHeadShadow, vec3(q.xy, q.z - 0.0008)) : 1.0;
            beam += min(light, vec3(30.0)) * open * 2.0 * t * reach / float(STEPS);
          }
        }
        air += beam * 0.0011 * (1.0 + 2.0 * (thickness - 1.0));
        gl_FragColor = vec4(air, 1.0 - occlusion);
      }`);

    this.blurMaterial = this.makeMaterial({ ...this.camera, uAir: { value: null }, uTexel: { value: new THREE.Vector2() } }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D uAir; uniform vec2 uTexel;
      ${depthTools}
      void main() {
        float centre = linearDepth(vUv);
        vec4 sum = vec4(0.0);
        float total = 0.0;
        for (int y = -2; y <= 1; y++) for (int x = -2; x <= 1; x++) {
          vec2 q = vUv + (vec2(x, y) + 0.5) * uTexel;
          // The floor lets a lone twig, unlike all its neighbours, borrow their air.
          float w = max(exp(-abs(linearDepth(q) - centre) / (0.03 * centre + 0.05)), 0.002);
          sum += texture2D(uAir, q) * w;
          total += w;
        }
        gl_FragColor = sum / total;
      }`);

    this.compositeMaterial = this.makeMaterial({ ...this.camera, uScene: { value: null }, uAir: { value: null }, uAirTexel: { value: new THREE.Vector2() }, ...atmosphereUniforms, uHaze: shared.uHaze, uFog: shared.uFog }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D uScene, uAir; uniform vec2 uAirTexel; uniform float uHaze, uFog;
      ${depthTools}
      ${atmosphereGlsl}
      void main() {
        vec4 seen = texture2D(uScene, vUv);
        vec3 color = seen.rgb;
        float depth = linearDepth(vUv);
        vec3 p = viewPoint(vUv, depth);
        vec4 air = vec4(0.0);
        float total = 0.0;
        for (int i = 0; i < 4; i++) {
          vec2 q = vUv + (vec2(i & 1, i >> 1) - 0.5) * uAirTexel;
          float w = 1.0 / (0.02 + abs(linearDepth(q) - depth) / (0.03 * depth + 0.05));
          air += texture2D(uAir, q) * w;
          total += w;
        }
        air /= total;
        vec3 origin = uCameraWorld[3].xyz;
        vec3 ray = mat3(uCameraWorld) * p;
        float travel = length(ray);
        vec3 dir = ray / travel;
        float raw = texture2D(uDepth, vUv).r;
        float bright = dot(color, vec3(0.3, 0.5, 0.2));
        color *= mix(mix(air.a, 1.0, smoothstep(0.25, 1.4, bright) * 0.55), 1.0, step(1.0, raw));
        vec3 veil = atmosphere(normalize(vec3(dir.x, max(dir.y, 0.035), dir.z))) * (1.05 + 1.6 * uHaze + 30.0 * uFog * (1.0 - uDawn));
        float height = max(origin.y - 2.0, -2.0);
        if (raw < 1.0) {
          float fall = 0.105;
          float lift = dir.y * travel * fall;
          float column = abs(lift) < 0.01 ? 1.0 : (1.0 - exp(-lift)) / lift;
          float ground = (0.0072 + uFog) * exp(-height * fall) * column;
          float amount = 1.0 - exp(-(0.0016 + ground + uHaze) * travel);
          color = mix(color, veil, amount);
        } else {
          float fogAbove = uFog * exp(-height * 0.105) / (0.105 * max(dir.y, 0.02));
          color = mix(color, veil, 1.0 - exp(-uHaze * 90.0 - fogAbove));
        }
        gl_FragColor = vec4(max(color + air.rgb, 0.0), min(seen.a, 1.0));
      }`);

    this.downMaterial = this.makeMaterial({ uSource: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D uSource; uniform vec2 uTexel; uniform float uFirst;
      vec3 tap(vec2 o) { return min(texture2D(uSource, vUv + o * uTexel).rgb, vec3(24.0)); }
      float karis(vec3 c) { return 1.0 / (1.0 + max(c.r, max(c.g, c.b)) * uFirst); }
      void main() {
        vec3 a = tap(vec2(-1.0, -1.0)), b = tap(vec2(1.0, -1.0)), c = tap(vec2(-1.0, 1.0)), d = tap(vec2(1.0, 1.0));
        vec3 centre = tap(vec2(0.0));
        vec3 e = (tap(vec2(-2.0, 0.0)) + tap(vec2(2.0, 0.0)) + tap(vec2(0.0, -2.0)) + tap(vec2(0.0, 2.0))) * 0.25;
        float wa = karis(a), wb = karis(b), wc = karis(c), wd = karis(d);
        vec3 inner = (a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd);
        gl_FragColor = vec4(inner * 0.5 + centre * karis(centre) / max(karis(centre), 1e-4) * 0.2 + e * 0.3, 1.0);
      }`);
    this.upMaterial = this.makeMaterial({ uSource: { value: null }, uTexel: { value: new THREE.Vector2() }, uWeight: { value: 1 } }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D uSource; uniform vec2 uTexel; uniform float uWeight;
      void main() {
        vec3 sum = texture2D(uSource, vUv).rgb * 4.0;
        for (int i = 0; i < 4; i++) {
          vec2 s = vec2(i & 1, i >> 1) * 2.0 - 1.0;
          sum += texture2D(uSource, vUv + s * uTexel).rgb;
          sum += texture2D(uSource, vUv + (i < 2 ? vec2(s.x, 0.0) : vec2(0.0, s.x)) * uTexel).rgb * 2.0;
        }
        gl_FragColor = vec4(sum / 16.0 * uWeight, 1.0);
      }`, { blending: THREE.AdditiveBlending, transparent: true });

    this.finalMaterial = this.makeMaterial({ uScene: { value: null }, uBloom: { value: null }, uTime: shared.uTime, uExposure: { value: 1.18 }, uFade: { value: 1 }, uTexel: { value: new THREE.Vector2() }, uCrisp: { value: 0 }, uTipsy: { value: new THREE.Vector2() } }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D uScene, uBloom; uniform float uTime, uExposure, uFade, uCrisp; uniform vec2 uTexel, uTipsy;
      vec3 filmic(vec3 v) {
        mat3 toWork = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
        mat3 toScreen = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
        v = toWork * v;
        v = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081);
        return clamp(toScreen * v, 0.0, 1.0);
      }
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      vec3 dimmed(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); }
      vec3 undimmed(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 1e-4); }
      // Twigs and fur are dithered and leave their coverage in alpha. Only there are the dots melted together.
      // Everything else gets firmer edges when the screen enlarges the picture, never beyond what its neighbours show, so nothing gets a halo.
      vec3 resolved(vec2 uv) {
        vec4 here = texture2D(uScene, uv);
        vec4 sum = vec4(0.0);
        float total = 0.0;
        vec3 centre = dimmed(here.rgb), low = centre, high = centre, around = vec3(0.0);
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec4 near = texture2D(uScene, uv + vec2(x, y) * uTexel);
          float weight = float((2 - abs(x)) * (2 - abs(y)));
          float share = weight / (1.0 + max(near.r, max(near.g, near.b)));
          sum += near * share;
          total += share;
          vec3 neighbour = dimmed(near.rgb);
          low = min(low, neighbour);
          high = max(high, neighbour);
          around += neighbour * weight / 16.0;
        }
        sum /= total;
        vec3 crisp = undimmed(clamp(centre + (centre - around) * uCrisp, low, high));
        return mix(crisp, sum.rgb, smoothstep(0.0, 0.16, 1.0 - sum.a));
      }
      void main() {
        float amount = uTipsy.x, phase = uTipsy.y;
        vec2 uv = vUv;
        if (amount > 0.0) uv = 0.5 + (vUv - 0.5) * (1.0 - 0.034 * amount) + 0.0075 * amount * vec2(sin(phase * 1.1 + vUv.y * 5.0), cos(phase * 0.8 + vUv.x * 4.0));
        vec3 color = resolved(uv) * uExposure;
        vec3 bloom = texture2D(uBloom, uv).rgb * uExposure;
        // Everything is there twice, and neither of the two holds still.
        if (amount > 0.0) {
          vec2 apart = 0.011 * amount * vec2(0.75 + 0.45 * sin(phase * 0.7), 0.35 * sin(phase * 0.9));
          vec3 twice = 0.5 * uExposure * (texture2D(uScene, uv + apart).rgb + texture2D(uScene, uv - apart).rgb);
          color = mix(mix(color, twice, 0.72 * amount), bloom, 0.16 * amount);
        }
        color = mix(color, bloom, 0.085);
        vec2 centred = vUv - 0.5;
        color *= 1.0 - 0.40 * smoothstep(0.12, 0.66, dot(centred, centred) * 1.35);
        color = filmic(color);
        float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
        color = mix(vec3(luma), color, 1.05);
        color += vec3(0.0015, 0.0030, 0.0085) * (1.0 - luma);
        color = mix(color * 12.92, 1.055 * pow(max(color, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, color));
        float grain = hash(gl_FragCoord.xy + fract(uTime * 7.13) * 311.0) + hash(gl_FragCoord.yx + fract(uTime * 3.77) * 173.0) - 1.0;
        color += grain * (0.0045 + 0.007 * (1.0 - luma));
        gl_FragColor = vec4(color * uFade, 1.0);
      }`);
    this.resize(16, 16, samples);
  }

  makeMaterial(uniforms, fragmentShader, extra = {}) {
    return new THREE.ShaderMaterial({ uniforms, vertexShader: screenVertex, fragmentShader, depthTest: false, depthWrite: false, ...extra });
  }

  // How dark corners and creases get, from 0 to 1. Steam hides them.
  set contactShade(share) {
    this.airMaterial.uniforms.uContactShade.value = share;
  }

  resize(width, height, samples) {
    this.dispose();
    const half = [Math.ceil(width / 2), Math.ceil(height / 2)];
    const hdr = { type: THREE.HalfFloatType, depthBuffer: false };
    const depthTexture = new THREE.DepthTexture(width, height, THREE.UnsignedIntType);
    this.sceneTarget = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples, depthTexture });
    this.airTarget = new THREE.WebGLRenderTarget(...half, hdr);
    this.airBlurred = new THREE.WebGLRenderTarget(...half, hdr);
    this.compositeTarget = new THREE.WebGLRenderTarget(width, height, hdr);
    this.bloomTargets = [];
    let [w, h] = half;
    for (let i = 0; i < BLOOM_LEVELS; i++) {
      this.bloomTargets.push(new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), hdr));
      w = Math.ceil(w / 2);
      h = Math.ceil(h / 2);
    }
    this.camera.uDepth.value = depthTexture;
    this.camera.uDepthTexel.value.set(1 / width, 1 / height);
    this.airMaterial.uniforms.uTexel.value.set(1 / half[0], 1 / half[1]);
    this.blurMaterial.uniforms.uTexel.value.set(1 / half[0], 1 / half[1]);
    this.compositeMaterial.uniforms.uAirTexel.value.set(1 / half[0], 1 / half[1]);
    this.finalMaterial.uniforms.uTexel.value.set(1 / width, 1 / height);
  }

  crispen(enlargement) {
    this.finalMaterial.uniforms.uCrisp.value = THREE.MathUtils.clamp((enlargement - 1) * CRISPER_PER_ENLARGEMENT, 0, CRISPEST);
  }

  // How tipsy whoever is looking is, from 0 to 1.
  blurSight(amount, phase) {
    this.finalMaterial.uniforms.uTipsy.value.set(amount, phase);
  }

  dispose() {
    [this.sceneTarget, this.airTarget, this.airBlurred, this.compositeTarget, ...(this.bloomTargets ?? [])].forEach((t) => {
      t?.depthTexture?.dispose();
      t?.dispose();
    });
  }

  draw(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCamera);
  }

  // Starts every shader at once and waits until all are ready. Left to the first frame, they would be built one after another.
  async compile(scene, camera) {
    const { renderer, quad, quadScene, quadCamera } = this;
    renderer.setRenderTarget(this.airTarget);
    for (const material of [this.airMaterial, this.blurMaterial, this.compositeMaterial, this.downMaterial, this.upMaterial]) {
      quad.material = material;
      renderer.compile(quadScene, quadCamera);
    }
    renderer.setRenderTarget(null);
    quad.material = this.finalMaterial;
    renderer.compile(quadScene, quadCamera);
    renderer.setRenderTarget(this.sceneTarget);
    await renderer.compileAsync(scene, camera);
    // Asked now, the driver answers at once. Between two draw calls it would first finish the work of the earlier one.
    for (const program of renderer.info.programs) program.getUniforms();
  }

  gatherLamps(camera) {
    const ranked = this.lamps.map((lamp) => ({ lamp, distance: lamp.position.distanceTo(camera.position) })).sort((a, b) => a.distance - b.distance);
    const horizon = ranked[GLOW_LAMPS]?.distance ?? 400;
    for (let i = 0; i < GLOW_LAMPS; i++) {
      const entry = ranked[i];
      if (!entry) {
        this.glowColor[i].set(0, 0, 0);
        continue;
      }
      const { lamp, distance } = entry;
      const fade = THREE.MathUtils.smoothstep(horizon - distance, 0, 25);
      this.glowPosition[i].set(lamp.position.x, lamp.position.y, lamp.position.z, fade);
      this.glowColor[i].set(lamp.color.r, lamp.color.g, lamp.color.b);
    }
  }

  render(scene, camera) {
    const { renderer } = this;
    renderer.setRenderTarget(this.sceneTarget);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.render(scene, camera);

    this.camera.uInverseProjection.value.copy(camera.projectionMatrixInverse);
    this.camera.uCameraWorld.value.copy(camera.matrixWorld);
    this.camera.uNearFar.value.set(camera.near, camera.far);
    this.gatherLamps(camera);
    this.draw(this.airMaterial, this.airTarget);
    this.blurMaterial.uniforms.uAir.value = this.airTarget.texture;
    this.draw(this.blurMaterial, this.airBlurred);

    this.compositeMaterial.uniforms.uScene.value = this.sceneTarget.texture;
    this.compositeMaterial.uniforms.uAir.value = this.airBlurred.texture;
    this.draw(this.compositeMaterial, this.compositeTarget);

    let source = this.compositeTarget;
    this.bloomTargets.forEach((target, i) => {
      this.downMaterial.uniforms.uSource.value = source.texture;
      this.downMaterial.uniforms.uTexel.value.set(1 / source.width, 1 / source.height);
      this.downMaterial.uniforms.uFirst.value = i === 0 ? 1 : 0;
      this.draw(this.downMaterial, target);
      source = target;
    });
    renderer.autoClear = false;
    for (let i = BLOOM_LEVELS - 1; i > 0; i--) {
      const from = this.bloomTargets[i];
      this.upMaterial.uniforms.uSource.value = from.texture;
      this.upMaterial.uniforms.uTexel.value.set(1 / from.width, 1 / from.height);
      this.upMaterial.uniforms.uWeight.value = 0.85;
      this.draw(this.upMaterial, this.bloomTargets[i - 1]);
    }
    this.finalMaterial.uniforms.uScene.value = this.compositeTarget.texture;
    this.finalMaterial.uniforms.uBloom.value = this.bloomTargets[0].texture;
    this.draw(this.finalMaterial, null);
    renderer.autoClear = false;
  }
}
