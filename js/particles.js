import * as THREE from 'three';
import { THRESHING_BARN } from './layout.js';
import { shared, lightingPars } from './lighting.js';
import { makeRandom, damp } from './util.js';

export const litPoint = /* glsl */ `
vec3 airLight(vec3 p, float phase) {
  vec3 sum = uSkyUp * 1.7 + uMoonColor * 0.55;
  vec3 toLight;
  vec3 beam = headIrradiance(p, toLight);
  float forward = 0.35 + 1.1 * pow(max(dot(normalize(p - cameraPosition), toLight), 0.0), 3.0) + 0.55 * max(dot(normalize(cameraPosition - p), toLight), 0.0);
  sum += beam * 0.075 * forward * phase;
  sum += tailIrradiance(p, toLight) * 0.3;
  for (int slot = 0; slot < 3; slot++) {
    ivec4 members = gridCell(p, slot);
    for (int k = 0; k < 4; k++) {
      if (members[k] == 0) break;
      GridLight light = fetchLight(members[k] - 1);
      sum += gridIrradiance(light, p, toLight) * 0.22 * (0.7 + 0.9 * pow(max(dot(normalize(p - cameraPosition), toLight), 0.0), 4.0));
    }
  }
  return sum;
}
`;

const { x, z, yaw, floor, headroom, walls } = THRESHING_BARN;
const glsl = (number) => number.toFixed(3);
const underRoof = /* glsl */ `
bool isUnderRoof(vec3 p) {
  vec2 d = p.xz - vec2(${glsl(x)}, ${glsl(z)});
  float across = d.x * ${glsl(Math.cos(yaw))} - d.y * ${glsl(Math.sin(yaw))};
  float along = d.x * ${glsl(Math.sin(yaw))} + d.y * ${glsl(Math.cos(yaw))};
  return p.y < ${glsl(floor + headroom + 1)} && across > ${glsl(walls.left)} && across < ${glsl(walls.right)} && abs(along) < ${glsl(walls.half)};
}`;

export class Snowfall {
  constructor(scene, count) {
    this.count = count;
    const random = makeRandom(66);
    const quad = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.attributes.position);
    const seeds = new Float32Array(count * 4);
    for (let i = 0; i < seeds.length; i++) seeds[i] = random();
    geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
    geometry.instanceCount = 0;
    this.geometry = geometry;
    this.uniforms = { ...shared, uShift: { value: new THREE.Vector3() }, uDrift: { value: new THREE.Vector3() }, uFlakes: { value: new THREE.Vector3(0, 1, count) }, uCameraMotion: { value: new THREE.Vector3() }, uViewport: { value: new THREE.Vector2(1, 1) } };
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute vec4 seed; uniform vec3 uShift, uDrift, uFlakes, uCameraMotion; uniform vec2 uViewport;
        varying vec2 vQuad; varying vec3 vLight; varying float vAlpha;
        ${lightingPars}
        ${litPoint}
        ${underRoof}
        void main() {
          vec3 box = vec3(34.0, 17.0, 34.0);
          vec3 anchor = seed.xyz * box;
          anchor += vec3(sin(uTime * (0.5 + seed.w) + seed.x * 40.0), 0.0, cos(uTime * (0.4 + seed.w * 0.8) + seed.z * 40.0)) * (0.12 + 0.25 * seed.w);
          anchor += uShift * vec3(1.0, 0.75 + 0.5 * seed.w, 1.0);
          vec3 p = mod(anchor - cameraPosition, box) - box * 0.5 + cameraPosition;
          vec3 drift = uDrift * vec3(1.0, 0.75 + 0.5 * seed.w, 1.0) - uCameraMotion;
          vec3 trail = p - drift * 0.011;
          vec4 a = projectionMatrix * viewMatrix * vec4(p, 1.0);
          vec4 b = projectionMatrix * viewMatrix * vec4(trail, 1.0);
          float distance = a.w;
          float size = (0.013 + 0.022 * seed.w * seed.w) * uFlakes.y;
          float pixels = size * projectionMatrix[1][1] * uViewport.y * 0.5 / max(distance, 0.05);
          float drawn = clamp(pixels, 1.15, uViewport.y * 0.011);
          vec2 sa = a.xy / a.w * uViewport * 0.5;
          vec2 sb = b.xy / max(b.w, 0.01) * uViewport * 0.5;
          vec2 streak = sb - sa;
          float reach = min(length(streak), 60.0);
          vec2 axis = reach > 0.01 ? normalize(streak) : vec2(0.0, 1.0);
          vec2 offset = axis * (position.y * (drawn + reach) + reach * 0.5) + vec2(-axis.y, axis.x) * position.x * drawn;
          a.xy += offset / (uViewport * 0.5) * a.w;
          vec3 local = (uCarInverse * vec4(p, 1.0)).xyz;
          bool isInCar = all(lessThan(abs(local - uCarVolumeCentre), uCarVolumeHalf)) && carDistance(local) < 0.0;
          gl_Position = distance < 0.35 || b.w < 0.05 || isInCar || isUnderRoof(p) ? vec4(2.0, 2.0, 2.0, 1.0) : a;
          vQuad = position.xy * 2.0;
          vLight = airLight(p, 1.0) * (0.45 + 0.55 * uFlakes.y);
          float edge = 1.0 - smoothstep(12.0, 17.0, max(abs(p.x - cameraPosition.x), abs(p.z - cameraPosition.z)));
          vAlpha = min(1.0, (pixels * pixels) / (drawn * drawn)) * smoothstep(4.0, 1.5, pixels / drawn) * (drawn / (drawn + reach * 0.75)) * edge * smoothstep(0.35, 1.6, distance) * 0.9 * clamp((uFlakes.x - float(gl_InstanceID) / uFlakes.z) * 24.0, 0.0, 1.0);
        }`,
      fragmentShader: 'varying vec2 vQuad; varying vec3 vLight; varying float vAlpha; void main() { float a = smoothstep(1.0, 0.25, length(vQuad)) * vAlpha; if (a < 0.004) discard; gl_FragColor = vec4(vLight, a); }',
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(1);
    this.mesh.renderOrder = 8;
    scene.add(this.mesh);
  }

  fall({ flakes, flakeSize, drift }) {
    this.uniforms.uDrift.value.copy(drift);
    this.uniforms.uFlakes.value.set(flakes * 1.05, flakeSize, this.count);
    this.geometry.instanceCount = Math.min(this.count, Math.ceil(this.count * flakes * 1.05));
  }

  update(dt, cameraVelocity) {
    this.uniforms.uShift.value.addScaledVector(this.uniforms.uDrift.value, dt);
    this.uniforms.uCameraMotion.value.copy(cameraVelocity);
  }
}

export const puffFragment = /* glsl */ `
varying vec2 vQuad; varying vec3 vLight; varying float vAlpha; varying float vSeed;
uniform sampler2D uPuffNoise;
void main() {
  float r = length(vQuad);
  float n = texture2D(uPuffNoise, vQuad * 0.16 + vSeed * 3.7).g * 0.65 + texture2D(uPuffNoise, vQuad * 0.42 + vSeed * 1.3).g * 0.35;
  float body = smoothstep(1.0, 0.15, r + (n - 0.5) * 0.9);
  float a = body * vAlpha;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vLight * (0.72 + 0.5 * n), a);
}`;

export class ChimneySmoke {
  constructor(scene, sources) {
    const perSource = 34;
    const quad = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.attributes.position);
    const origin = [];
    const seed = [];
    const chimney = [];
    this.fires = sources.map(({ group }) => ({ group, wanted: 1 }));
    this.draught = { value: new Float32Array(sources.length).fill(1) };
    sources.forEach((p, s) => {
      for (let i = 0; i < perSource; i++) {
        origin.push(p.x, p.y, p.z);
        chimney.push(s);
        seed.push((i / perSource + s * 0.37) % 1, (s * 0.37 + i * 0.61) % 1);
      }
    });
    geometry.setAttribute('origin', new THREE.InstancedBufferAttribute(new Float32Array(origin), 3));
    geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seed), 2));
    geometry.setAttribute('chimney', new THREE.InstancedBufferAttribute(new Float32Array(chimney), 1));
    geometry.instanceCount = origin.length / 3;
    const material = new THREE.ShaderMaterial({
      uniforms: { ...shared, uPuffNoise: shared.uNoise, uDraught: this.draught }, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec3 origin; attribute vec2 seed; attribute float chimney;
        uniform float uDraught[${sources.length}];
        varying vec2 vQuad; varying vec3 vLight; varying float vAlpha; varying float vSeed;
        ${lightingPars}
        ${litPoint}
        void main() {
          float age = fract(uTime * 0.052 + seed.x);
          float rise = age * 7.6 * (1.0 - age * 0.25);
          vec3 p = origin + vec3(age * age * 5.2 + sin(age * 9.0 + origin.x) * 0.55 * age, rise, age * age * 2.3 + cos(age * 7.0 + origin.z) * 0.45 * age);
          float size = 0.50 + age * 3.4;
          float spin = seed.y * 6.28 + age * 1.3;
          vec2 q = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * position.xy;
          vec4 view = viewMatrix * vec4(p, 1.0);
          view.xy += q * size;
          gl_Position = projectionMatrix * view;
          vQuad = position.xy * 2.0;
          vSeed = seed.y + seed.x;
          vLight = uSkyUp * 1.9 + uMoonColor * 0.62 + vec3(0.020, 0.012, 0.006);
          vAlpha = 0.20 * smoothstep(0.0, 0.03, age) * pow(1.0 - age, 1.8) * uDraught[int(chimney)];
        }`,
      fragmentShader: puffFragment,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(1);
    this.mesh.renderOrder = 5;
    scene.add(this.mesh);
  }

  burn(group, isLit, atOnce = false) {
    this.fires.forEach((fire, i) => {
      if (fire.group !== group) return;
      fire.wanted = isLit ? 1 : 0;
      if (atOnce) this.draught.value[i] = fire.wanted;
    });
  }

  update(dt) {
    this.fires.forEach(({ wanted }, i) => { this.draught.value[i] = damp(this.draught.value[i], wanted, 0.35, dt); });
  }
}

export class Puffs {
  constructor(scene, capacity = 260) {
    this.capacity = capacity;
    this.items = [];
    this.random = makeRandom(12);
    const quad = new THREE.PlaneGeometry(1, 1);
    this.geometry = new THREE.InstancedBufferGeometry();
    this.geometry.index = quad.index;
    this.geometry.setAttribute('position', quad.attributes.position);
    this.centre = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 2), 2).setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('centre', this.centre);
    this.geometry.setAttribute('look', this.look);
    this.geometry.instanceCount = 0;
    const material = new THREE.ShaderMaterial({
      uniforms: { ...shared, uPuffNoise: shared.uNoise }, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec4 centre; attribute vec2 look;
        varying vec2 vQuad; varying vec3 vLight; varying float vAlpha; varying float vSeed;
        ${lightingPars}
        ${litPoint}
        void main() {
          float spin = look.y * 6.28;
          vec2 q = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * position.xy;
          vec4 view = viewMatrix * vec4(centre.xyz, 1.0);
          view.xy += q * centre.w;
          gl_Position = projectionMatrix * view;
          vQuad = position.xy * 2.0; vSeed = look.y; vAlpha = look.x;
          vLight = airLight(centre.xyz, 1.6);
        }`,
      fragmentShader: puffFragment,
    });
    const mesh = new THREE.Mesh(this.geometry, material);
    mesh.frustumCulled = false;
    mesh.layers.set(1);
    mesh.renderOrder = 6;
    scene.add(mesh);
  }

  emit(position, velocity, { size, growth, life, alpha, gravity = 0 }) {
    if (this.items.length >= this.capacity) this.items.shift();
    this.items.push({ x: position.x, y: position.y, z: position.z, vx: velocity.x, vy: velocity.y, vz: velocity.z, size, growth, life, alpha, gravity, age: 0, seed: this.random() });
  }

  update(dt) {
    this.items = this.items.filter((p) => (p.age += dt) < p.life);
    this.items.forEach((p, i) => {
      const drag = Math.exp(-2.2 * dt);
      p.vx *= drag;
      p.vz *= drag;
      p.vy = p.vy * drag - p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const t = p.age / p.life;
      this.centre.setXYZW(i, p.x, p.y, p.z, p.size + p.growth * p.age);
      this.look.setXY(i, p.alpha * Math.min(1, t * 8) * (1 - t) ** 1.4, p.seed);
    });
    this.geometry.instanceCount = this.items.length;
    this.centre.needsUpdate = true;
    this.look.needsUpdate = true;
  }
}

const STREAKS_FOR = 0.022;

export class Sparks {
  constructor(scene, capacity = 320) {
    this.capacity = capacity;
    this.items = [];
    const quad = new THREE.PlaneGeometry(1, 1);
    this.geometry = new THREE.InstancedBufferGeometry();
    this.geometry.index = quad.index;
    this.geometry.setAttribute('position', quad.attributes.position);
    this.centre = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.motion = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.heat = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('centre', this.centre);
    this.geometry.setAttribute('motion', this.motion);
    this.geometry.setAttribute('heat', this.heat);
    this.geometry.instanceCount = 0;
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec4 centre; attribute vec3 motion; attribute float heat;
        varying vec2 vQuad; varying float vHeat;
        void main() {
          vec4 view = viewMatrix * vec4(centre.xyz, 1.0);
          vec2 streak = (viewMatrix * vec4(motion, 0.0)).xy;
          vec2 along = normalize(streak + vec2(1e-5, 0.0));
          view.xy += along * position.x * (centre.w + length(streak)) + vec2(-along.y, along.x) * position.y * centre.w;
          gl_Position = projectionMatrix * view;
          vQuad = position.xy * 2.0; vHeat = heat;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vQuad; varying float vHeat;
        void main() {
          float core = exp(-dot(vQuad, vQuad) * 4.5) - 0.011;
          if (core <= 0.0) discard;
          vec3 colour = mix(vec3(1.6, 0.10, 0.01), vec3(9.0, 4.2, 1.1), vHeat * vHeat);
          gl_FragColor = vec4(colour * core * smoothstep(0.0, 0.25, vHeat), 1.0);
        }`,
    });
    const mesh = new THREE.Mesh(this.geometry, material);
    mesh.frustumCulled = false;
    mesh.layers.set(1);
    mesh.renderOrder = 7;
    scene.add(mesh);
  }

  emit(position, velocity, { size, life }) {
    if (this.items.length >= this.capacity) this.items.shift();
    this.items.push({ x: position.x, y: position.y, z: position.z, vx: velocity.x, vy: velocity.y, vz: velocity.z, size, life, age: 0 });
  }

  // A spark is too quick for the eye and leaves a streak, as long as it is quicker than whoever watches it.
  update(dt, watcher) {
    this.items = this.items.filter((spark) => (spark.age += dt) < spark.life);
    this.items.forEach((spark, i) => {
      const drag = Math.exp(-1.8 * dt);
      spark.vx *= drag;
      spark.vz *= drag;
      spark.vy = spark.vy * drag - 1.1 * dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.z += spark.vz * dt;
      const cooling = 1 - spark.age / spark.life;
      this.centre.setXYZW(i, spark.x, spark.y, spark.z, spark.size * (0.4 + 0.6 * cooling));
      this.motion.setXYZ(i, (spark.vx - watcher.vx) * STREAKS_FOR, spark.vy * STREAKS_FOR, (spark.vz - watcher.vz) * STREAKS_FOR);
      this.heat.setX(i, cooling);
    });
    this.geometry.instanceCount = this.items.length;
    this.centre.needsUpdate = true;
    this.motion.needsUpdate = true;
    this.heat.needsUpdate = true;
  }
}
