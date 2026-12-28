import * as THREE from 'three';
import { groundHeight, roads, deliveries } from './layout.js';
import { shared, prepareShadows, LightRegistry, bakeMoonShadow, bakeLampShadows, HeadlightShadow } from './lighting.js';
import { makeNoiseTexture } from './textures.js';
import { buildTerrain, updateTerrainDetail, TrackPainter, iceMaterial } from './terrain.js';
import { Vegetation, plantVegetation } from './trees.js';
import { Kit, makeMaterials, applyEnvironment } from './kit.js';
import { buildHouses, smokeSources } from './buildings.js';
import { scatterSnowDebris, updateClods } from './snowDebris.js';
import { buildCarVolume } from './carVolume.js';
import { buildProps, addSignFactory, reserveDeliveryTrees } from './props.js';
import { buildSky, buildEnvironment } from './sky.js';
import { Snowfall, ChimneySmoke, Puffs } from './particles.js';
import { PostPipeline } from './post.js';
import { CarModel, WHEELS } from './carModel.js';
import { CarPhysics, blendStates } from './carPhysics.js';
import { SoundScape } from './audio.js';
import { Game, ChaseCamera } from './game.js';
import { makeRandom } from './util.js';

const STEP = 1 / 120;
const TITLE_TEXT_WIDTH = 500;
const CAR_VIEW_WIDTH = 4.6;
const QUALITY = {
  high: { pixelRatio: 2, samples: 4, moon: 8192, lamp: 1024, head: 2048, flakes: 9000, pixels: 4.6e6 },
  medium: { pixelRatio: 1.25, samples: 4, moon: 4096, lamp: 640, head: 1280, flakes: 6000, pixels: 2.4e6 },
  low: { pixelRatio: 1, samples: 2, moon: 4096, lamp: 512, head: 1024, flakes: 3500, pixels: 1.3e6 },
};

const $ = (id) => document.getElementById(id);
const progress = async (fraction, text) => {
  $('bar').style.width = `${Math.round(fraction * 100)}%`;
  $('load-text').textContent = text;
  await new Promise((resolve) => setTimeout(resolve));
};

function readQuality() {
  try {
    return QUALITY[localStorage.getItem('harmakyla-quality')] ? localStorage.getItem('harmakyla-quality') : null;
  } catch {
    return null;
  }
}

function signFontReady() {
  const stylesheet = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Overpass:wght@500;700;800&display=swap' });
  const loaded = new Promise((resolve) => {
    stylesheet.onload = stylesheet.onerror = resolve;
    document.head.append(stylesheet);
  }).then(() => Promise.all(['700', '800'].map((weight) => document.fonts.load(`${weight} 48px Overpass`, 'HÄRMAKÜLA')))).catch(() => {});
  const patience = new Promise((resolve) => setTimeout(resolve, 2500));
  return Promise.race([loaded, patience]);
}

class Application {
  constructor() {
    this.canvas = $('view');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.info.autoReset = false;
    const touch = matchMedia('(pointer: coarse)').matches;
    this.qualityName = readQuality() ?? (touch ? 'low' : 'high');
    this.quality = QUALITY[this.qualityName];
    this.scale = 1;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(54, 1, 0.12, 1100);
    this.camera.layers.enable(1);
    this.viewport = new THREE.Vector2(1, 1);
    this.keys = new Set();
    this.touch = { steer: 0, throttle: 0, brake: 0, handbrake: false };
    this.headlights = true;
    this.highBeam = false;
    this.accumulator = 0;
    this.time = 0;
    this.random = makeRandom(3);
    this.frameTimes = [];
  }

  async load() {
    const { renderer, scene, quality } = this;
    await progress(0.03, 'Letting it snow');
    await signFontReady();
    prepareShadows(renderer);
    shared.uNoise.value = makeNoiseTexture();
    shared.uCarVolume.value = buildCarVolume();
    await buildTerrain(scene, (f) => progress(0.05 + f * 0.35, 'Ploughing the road'));
    await progress(0.42, 'Growing spruces');
    this.vegetation = new Vegetation(renderer);
    const kit = new Kit();
    const materials = makeMaterials();
    const lights = new LightRegistry();
    const addSign = addSignFactory(scene);
    this.resolution = { value: new THREE.Vector2(1, 1) };
    reserveDeliveryTrees();
    await progress(0.55, 'Lighting the stoves');
    buildHouses(kit, lights, addSign);
    const { lampHeads } = buildProps(scene, kit, lights, this.vegetation, addSign, this.resolution);
    await progress(0.66, 'Planting the forest');
    plantVegetation(this.vegetation);
    this.vegetation.finish(scene);
    for (const { x, y, z, radius } of this.vegetation.trunkFeet) kit.setFrame(x, y, z, 0).mound(0, 0, 0, radius, 0.13);
    kit.finish(scene, materials);
    scatterSnowDebris(scene, materials.snow);
    lights.buildTextures();
    this.lights = lights;
    await progress(0.76, 'Raising the moon');
    bakeMoonShadow(renderer, scene, Math.min(quality.moon, renderer.capabilities.maxTextureSize));
    bakeLampShadows(renderer, scene, lights, quality.lamp);
    const environment = buildEnvironment(renderer);
    applyEnvironment(materials, environment);
    iceMaterial.envMap = environment;
    buildSky(scene);
    await progress(0.84, 'Warming the engine');
    this.car = new CarModel(scene);
    this.car.setEnvironment(environment);
    this.physics = new CarPhysics();
    this.tracks = new TrackPainter();
    this.headShadow = new HeadlightShadow(quality.head);
    this.snowfall = new Snowfall(scene, quality.flakes);
    new ChimneySmoke(scene, smokeSources);
    this.puffs = new Puffs(scene);
    this.post = new PostPipeline(renderer, lampHeads);
    this.sound = new SoundScape();
    this.game = new Game(this.physics, this.sound);
    this.chase = new ChaseCamera(this.camera);
    this.toStart();
    this.resize();
    addEventListener('resize', () => this.resize());
    this.bindInput();
    await progress(0.93, 'Almost there');
    this.advance(1 / 60);
    this.render();
    await progress(1, 'Ready');
  }

  toStart() {
    const road = roads[0];
    const index = 4;
    const s = road.samples[index];
    const n = road.samples[index + 3];
    const length = Math.hypot(n.x - s.x, n.z - s.z);
    const tx = (n.x - s.x) / length;
    const tz = (n.z - s.z) / length;
    this.physics.placeAt(s.x - tz * 1.25, s.z + tx * 1.25, Math.atan2(tx, tz));
    this.pose = this.physics.snapshot();
    this.car.pose(this.pose);
    this.chase.snap(this.physics, this.pose);
  }

  resize() {
    const width = this.canvas.clientWidth || innerWidth;
    const height = this.canvas.clientHeight || innerHeight;
    const wanted = Math.min(devicePixelRatio || 1, this.quality.pixelRatio);
    const limit = Math.sqrt(this.quality.pixels / Math.max(1, width * height));
    const ratio = Math.min(wanted, limit) * this.scale;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    const pixels = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.post.resize(pixels.x, pixels.y, this.quality.samples);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.viewport.set(width, height);
    this.resolution.value.copy(pixels);
    this.snowfall.uniforms.uViewport.value.copy(pixels);
  }

  bindInput() {
    const map = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'hand', KeyQ: 'lookLeft', KeyE: 'lookRight' };
    addEventListener('keydown', (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (map[event.code]) {
        event.preventDefault();
        this.keys.add(map[event.code]);
      }
      if (event.repeat) return;
      if (this.game.state === 'title' && (event.code === 'Enter' || event.code === 'Space' || map[event.code])) {
        this.begin();
        return;
      }
      if (event.code === 'KeyC') this.chase.next();
      if (event.code === 'KeyR') this.rescue();
      if (event.code === 'KeyL') this.toggleLights();
      if (event.code === 'KeyM') this.toggleSound();
      if (event.code === 'Escape') $('end').classList.remove('on');
    });
    addEventListener('keyup', (event) => map[event.code] && this.keys.delete(map[event.code]));
    addEventListener('blur', () => this.keys.clear());
    $('start').addEventListener('click', () => this.begin());
    $('sound').addEventListener('click', (event) => { this.toggleSound(); event.currentTarget.blur(); });
    $('camera').addEventListener('click', (event) => { this.chase.next(); event.currentTarget.blur(); });
    $('rescue').addEventListener('click', (event) => { this.rescue(); event.currentTarget.blur(); });
    $('end-close').addEventListener('click', () => $('end').classList.remove('on'));
    for (const id of ['end-again', 'again']) $(id).addEventListener('click', (event) => { this.newRound(); event.currentTarget.blur(); });
    const quality = $('quality');
    quality.value = this.qualityName;
    quality.addEventListener('change', () => {
      try {
        localStorage.setItem('harmakyla-quality', quality.value);
        location.reload();
      } catch {
        this.quality = { ...this.quality, pixelRatio: QUALITY[quality.value].pixelRatio, samples: QUALITY[quality.value].samples, pixels: QUALITY[quality.value].pixels };
        this.resize();
      }
    });
    this.bindTouch();
  }

  bindTouch() {
    const hold = (id, apply) => {
      const element = $(id);
      const set = (value) => (event) => {
        event.preventDefault();
        apply(value);
        element.classList.toggle('held', value);
      };
      element.addEventListener('pointerdown', set(true));
      for (const type of ['pointerup', 'pointercancel', 'pointerleave']) element.addEventListener(type, set(false));
    };
    hold('t-left', (on) => { this.touch.steer = on ? 1 : 0; });
    hold('t-right', (on) => { this.touch.steer = on ? -1 : 0; });
    hold('t-go', (on) => { this.touch.throttle = on ? 1 : 0; });
    hold('t-stop', (on) => { this.touch.brake = on ? 1 : 0; });
  }

  begin() {
    if (this.game.state !== 'title') return;
    document.body.classList.add('driving');
    this.sound.start();
    this.game.begin();
    this.titleBlend = 1;
    this.canvas.focus?.();
  }

  newRound() {
    this.game.restart();
    this.toStart();
  }

  surviveReloads() {
    const hot = globalThis.claude?.hot;
    if (!hot) return;
    hot.snapshot?.(() => {
      const { x, z, yaw } = this.physics;
      return { x, z, yaw, game: this.game.save() };
    });
    const resume = (saved) => {
      if (!saved?.game || saved.game.state === 'title') return;
      this.game.restore(saved.game);
      this.physics.placeAt(saved.x, saved.z, saved.yaw);
      this.pose = this.physics.snapshot();
      this.chase.snap(this.physics, this.pose);
      document.body.classList.add('driving');
      for (const type of ['keydown', 'pointerdown']) addEventListener(type, () => this.sound.start(), { once: true });
    };
    if (hot.ready) hot.ready(resume);
    else resume(hot.data);
  }

  rescue() {
    this.physics.rescue();
    this.game.freed();
    this.chase.snap(this.physics, this.physics.snapshot());
  }

  toggleLights() {
    if (!this.headlights) { this.headlights = true; this.highBeam = false; } else if (!this.highBeam) this.highBeam = true; else { this.headlights = false; this.highBeam = false; }
  }

  toggleSound() {
    $('sound').textContent = this.sound.toggleMute() ? 'Sound off' : 'Sound on';
  }

  readInput() {
    if (this.override) return this.override;
    const has = (k) => (this.keys.has(k) ? 1 : 0);
    const input = {
      steer: has('left') - has('right') + this.touch.steer,
      throttle: Math.max(has('up'), this.touch.throttle),
      brake: Math.max(has('down'), this.touch.brake),
      handbrake: this.keys.has('hand'),
      look: has('lookRight') - has('lookLeft'),
    };
    const pad = navigator.getGamepads?.().find((p) => p?.connected && p.mapping === 'standard');
    if (pad) {
      const dead = (v) => (Math.abs(v) < 0.12 ? 0 : v);
      input.steer -= dead(pad.axes[0]);
      input.look += dead(pad.axes[2]);
      input.throttle = Math.max(input.throttle, pad.buttons[7].value);
      input.brake = Math.max(input.brake, pad.buttons[6].value);
      input.handbrake ||= pad.buttons[0].pressed;
    }
    return input;
  }

  advance(dt) {
    this.time += dt;
    shared.uTime.value = this.time;
    const idle = this.game.state === 'title';
    const input = idle ? { steer: 0, throttle: 0, brake: 0, handbrake: true, look: 0 } : this.readInput();
    const physics = this.physics;
    this.accumulator += dt;
    while (this.accumulator >= STEP) {
      physics.step(input, STEP);
      this.accumulator -= STEP;
    }
    this.pose = blendStates(physics.previous, physics.snapshot(), this.accumulator / STEP);
    this.car.pose(this.pose);
    this.car.setLamps({ low: this.headlights, high: this.highBeam, brake: input.brake > 0 && !physics.reversing, reversing: physics.reversing });
    if (physics.impact > 1.2) {
      this.sound.thump(physics.impact);
      this.chase.shake = Math.min(1.2, physics.impact * 0.25);
      this.shedSnow(physics.impact);
    }
    physics.impact = 0;
    this.shakeShrub(physics.brush);
    this.leaveTracks(dt);
    this.updateCamera(dt, input);
    this.snowfall.update(dt, this.chase.velocity);
    this.puffs.update(dt);
    this.game.update(dt, this.camera, this.viewport);
    this.car.showParcels(deliveries.length - this.game.delivered.size);
    this.sound.update(physics);
  }

  updateCamera(dt, input) {
    if (this.freeCamera) return;
    this.chase.update(dt, this.physics, this.pose, input.look ?? 0);
    const blend = this.game.state === 'title' ? 1 : (this.titleBlend = Math.max(0, (this.titleBlend ?? 0) - dt / 2.4));
    if (blend <= 0) return;
    const k = blend * blend * (3 - 2 * blend);
    const sway = Math.sin(this.time * 0.13) * 0.10;
    const angle = this.physics.yaw + 0.62 + sway;
    const { distance, sideways, upwards } = this.titleFraming();
    const from = new THREE.Vector3(this.pose.x + Math.sin(angle) * distance, this.pose.y + 1.05, this.pose.z + Math.cos(angle) * distance);
    from.y = Math.max(from.y, groundHeight(from.x, from.z) + 0.7);
    const chaseForward = this.camera.getWorldDirection(new THREE.Vector3());
    const aim = this.camera.position.clone().addScaledVector(chaseForward, 8);
    const titleAim = new THREE.Vector3(this.pose.x - Math.cos(angle) * sideways, this.pose.y + 0.95 - upwards, this.pose.z + Math.sin(angle) * sideways);
    this.camera.position.lerp(from, k);
    this.camera.lookAt(aim.lerp(titleAim, k));
    this.camera.updateMatrixWorld();
  }

  titleFraming() {
    const { x: width, y: height } = this.viewport;
    const portrait = width < height;
    const textShare = portrait ? 0 : Math.min(0.52, TITLE_TEXT_WIDTH / width);
    const tangent = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const distance = Math.max(5.9, CAR_VIEW_WIDTH / ((1 - textShare) * 2 * tangent * (width / height)));
    return { distance, sideways: textShare * distance * tangent * (width / height), upwards: portrait ? 0.30 * distance * tangent : -0.05 * distance * tangent };
  }

  leaveTracks(dt) {
    const physics = this.physics;
    const speed = Math.hypot(physics.vx, physics.vz);
    WHEELS.forEach((wheel, i) => {
      const p = physics.wheelWorld(i);
      const strength = 0.55 + 0.35 * physics.offroad + 0.3 * physics.slip;
      this.tracks.stampWheel(i, p.x, p.z, 0.165 + physics.slip * 0.05, Math.min(1, strength));
      if (wheel.front) return;
      const spray = (physics.slip * 1.2 + physics.wheelSpin * 0.9 + physics.offroad * 0.8) * Math.min(1, speed / 5 + physics.wheelSpin * 0.4) + (speed > 7 ? 0.22 : 0);
      if (this.random() < spray * dt * 46) {
        const y = groundHeight(p.x, p.z) + 0.1;
        const kick = 0.5 + physics.slip;
        this.puffs.emit({ x: p.x, y, z: p.z }, { x: physics.vx * 0.35 + this.random.range(-1, 1) * kick, y: this.random.range(0.4, 1.5) * (0.6 + physics.slip), z: physics.vz * 0.35 + this.random.range(-1, 1) * kick }, { size: this.random.range(0.22, 0.42), growth: 1.3, life: this.random.range(0.5, 1.15), alpha: 0.20 + 0.18 * Math.min(1, physics.slip + physics.offroad), gravity: 1.5 });
      }
    });
    this.exhaustClock = (this.exhaustClock ?? 0) + dt * (1 + physics.throttle * 1.4);
    if (this.exhaustClock > 0.10) {
      this.exhaustClock = 0;
      const pipe = this.car.body.localToWorld(new THREE.Vector3(-0.42, 0.24, -1.92));
      const back = shared.uTailBackward.value;
      this.puffs.emit(pipe, { x: back.x * 0.9 + physics.vx * 0.55 + 0.1, y: 0.22, z: back.z * 0.9 + physics.vz * 0.55 }, { size: 0.10, growth: 0.62, life: 1.5, alpha: 0.17 / (1 + speed * 0.12), gravity: -0.25 });
    }
  }

  shakeShrub(shrub) {
    const speed = Math.hypot(this.physics.vx, this.physics.vz);
    if (shrub && shrub !== this.shakenShrub && speed > 0.8) {
      const y = groundHeight(shrub.x, shrub.z);
      for (let i = 0; i < 10; i++) this.puffs.emit({ x: shrub.x + this.random.range(-0.5, 0.5), y: y + this.random.range(0.2, 1.1), z: shrub.z + this.random.range(-0.5, 0.5) }, { x: this.physics.vx * 0.3 + this.random.range(-0.6, 0.6), y: this.random.range(0.1, 0.9), z: this.physics.vz * 0.3 + this.random.range(-0.6, 0.6) }, { size: 0.24, growth: 1.1, life: 0.9, alpha: 0.24, gravity: 2.4 });
    }
    this.shakenShrub = shrub;
  }

  shedSnow(impact) {
    for (let i = 0; i < Math.min(22, impact * 5); i++) {
      const a = this.random() * 6.28;
      this.puffs.emit({ x: this.pose.x + Math.sin(this.pose.steer + this.physics.yaw) * 1.5 + Math.cos(a) * 0.7, y: this.pose.y + this.random.range(0.4, 1.4), z: this.pose.z + Math.cos(this.physics.yaw) * 1.5 + Math.sin(a) * 0.7 }, { x: Math.cos(a) * 1.6, y: this.random.range(0.4, 2), z: Math.sin(a) * 1.6 }, { size: 0.3, growth: 1.2, life: 1.0, alpha: 0.30, gravity: 3 });
    }
  }

  render() {
    this.renderer.info.reset();
    this.tracks.flush(this.renderer, this.pose.x, this.pose.z);
    updateTerrainDetail(this.camera.position.x, this.camera.position.z);
    this.vegetation.updateDetail(this.camera.position);
    updateClods(this.camera.position.x, this.camera.position.z);
    if (this.headlights) this.headShadow.render(this.renderer, this.scene);
    this.post.render(this.scene, this.camera);
  }

  adaptResolution(milliseconds) {
    this.frameTimes.push(milliseconds);
    if (this.frameTimes.length < 75) return;
    const mean = this.frameTimes.reduce((sum, t) => sum + t, 0) / this.frameTimes.length;
    this.frameTimes = [];
    const lastCut = this.lastCut;
    this.lastCut = null;
    if (lastCut && mean > lastCut.mean * 0.96) {
      // Resolution was not the bottleneck (a 30 Hz cap, a busy CPU), so give it back and stop trying.
      this.scale = lastCut.scale;
      this.resolutionSettled = true;
      this.resize();
      return;
    }
    if (this.resolutionSettled || mean < 17.8 || this.scale <= 0.5) return;
    this.lastCut = { mean, scale: this.scale };
    this.scale = Math.max(0.5, this.scale * Math.max(0.8, Math.sqrt(16 / mean)));
    this.resize();
  }

  run() {
    let last = performance.now();
    const loop = (now) => {
      requestAnimationFrame(loop);
      const elapsed = now - last;
      last = now;
      if (this.paused || document.hidden) return;
      this.advance(Math.min(elapsed / 1000, 0.05));
      this.render();
      if (elapsed < 200) this.adaptResolution(elapsed);
    };
    requestAnimationFrame(loop);
  }
}

const application = new Application();
globalThis.harmakyla = application;
try {
  await application.load();
  document.body.classList.add('ready');
  application.surviveReloads();
  application.run();
} catch (error) {
  $('load-text').textContent = 'This game needs WebGL 2, and it could not start here.';
  console.error(error);
}
