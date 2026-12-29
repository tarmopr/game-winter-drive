import * as THREE from 'three';
import { shared } from './lighting.js';
import { skyEvents } from './sky.js';
import { clamp, lerp, smoothstep } from './util.js';

const FIRST_LIGHTS_AFTER = [45, 80];
const LIGHTS_REST = [90, 170];
const LIGHTS_STAY = [38, 60];
const RISE = 9;
const FADE = 13;
const FIRST_STAR_AFTER = [20, 45];
const STAR_REST = [45, 110];
const FIREBALL_CHANCE = 0.2;
const TAIL = 0.6;
const LOWEST_STAR = 0.13;
const WISH = ['Langev täht! Soovi midagi, aga ära ütle kellelegi.', "A falling star! Make a wish, but don't tell anyone."];
const LIGHTS = ['Virmalised!', 'The northern lights! Even Muri has gone quiet.'];

const between = ([lo, hi]) => lerp(lo, hi, Math.random());

export class NightSky {
  constructor({ game, surprises }) {
    this.game = game;
    this.surprises = surprises;
    this.lightsIn = between(FIRST_LIGHTS_AFTER);
    this.starIn = between(FIRST_STAR_AFTER);
    this.lights = null;
    this.star = null;
  }

  update(dt, camera) {
    this.updateLights(dt, camera);
    this.updateStar(dt, camera);
  }

  raiseLights() {
    if (!this.lights) this.lights = { clock: RISE, stay: between(LIGHTS_STAY), strength: 1.1 };
  }

  expectLights(delay) {
    this.lightsIn = Math.min(this.lightsIn, delay);
  }

  shootStar(delay) {
    this.starIn = delay;
  }

  get isHidden() {
    return shared.uOvercast.value > 0.3 || shared.uDawn.value > 0.2;
  }

  updateLights(dt, camera) {
    if (!this.lights) {
      if (this.isHidden) return;
      this.lightsIn -= dt;
      if (this.lightsIn <= 0) this.lights = { clock: 0, stay: between(LIGHTS_STAY), strength: lerp(0.75, 1.15, Math.random()) };
      return;
    }
    const { lights } = this;
    lights.clock += dt;
    const level = lights.strength * smoothstep(0, RISE, lights.clock) * (1 - smoothstep(RISE + lights.stay, RISE + lights.stay + FADE, lights.clock));
    skyEvents.uAurora.value = level;
    const facingNorth = -camera.getWorldDirection(new THREE.Vector3()).z;
    if (level > 0.5 && facingNorth > 0.5 && !this.isHidden) this.pointOut('virmalised', LIGHTS);
    if (lights.clock < RISE + lights.stay + FADE) return;
    this.lights = null;
    this.lightsIn = between(LIGHTS_REST);
  }

  updateStar(dt, camera) {
    if (!this.star) {
      if (this.isHidden) return;
      this.starIn -= dt;
      if (this.starIn <= 0) this.star = this.launchStar(camera);
      return;
    }
    const { star } = this;
    star.clock += dt;
    const share = star.clock / star.seconds;
    const head = clamp(share, 0, 1);
    skyEvents.uStarHead.value.lerpVectors(star.from, star.to, head).normalize();
    skyEvents.uStarTail.value.lerpVectors(star.from, star.to, Math.max(0, share - TAIL)).normalize();
    skyEvents.uStarGlow.value.set(star.brightness * smoothstep(0, 0.15, share) * (1 - smoothstep(0.75, 1.3, share)), star.fireball ? 1 : 0);
    if (share < 1.3) return;
    skyEvents.uStarGlow.value.set(0, 0);
    this.star = null;
    this.starIn = between(STAR_REST);
    this.pointOut('langev täht', WISH);
  }

  // Starts inside the picture, since a star nobody could see grants no wishes.
  launchStar(camera) {
    const across = Math.random() < 0.5 ? -1 : 1;
    const inPicture = (x, y) => {
      const direction = new THREE.Vector3(x, y, 0.5).unproject(camera).sub(camera.position).normalize();
      direction.y = Math.max(direction.y, LOWEST_STAR);
      return direction.normalize();
    };
    const from = inPicture(-across * lerp(0.35, 0.85, Math.random()), lerp(0.88, 1.05, Math.random()));
    const to = inPicture(across * lerp(0.05, 0.6, Math.random()), lerp(0.42, 0.66, Math.random()));
    const fireball = Math.random() < FIREBALL_CHANCE;
    return { from, to, fireball, clock: 0, seconds: fireball ? 1.7 : lerp(0.65, 1.0, Math.random()), brightness: fireball ? 1.7 : 1 };
  }

  pointOut(sight, line) {
    if (this.game.state === 'title' || this.surprises.found.has(sight) || this.game.isTalking) return;
    this.surprises.found.add(sight);
    this.game.say(...line, 5);
  }
}
