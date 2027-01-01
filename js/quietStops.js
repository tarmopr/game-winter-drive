import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { restPlaces } from './restPlaces.js';
import { villageMaterial, shared } from './lighting.js';
import { recall, remember } from './storage.js';
import { clamp, damp, lerp, smoothstep } from './util.js';

const REACH = 15;
const SEEN_FROM = 26;
const STILL_SECONDS = 1.6;
const POURS_AT = 1.4;
const TALKS_AT = [3.2, 19];
const PICTURE_AT = 5;
const FIRST_SOUND_AT = 8;
const SOUND_EVERY = [9, 17];
const LIFTS_AFTER = 4;
const CRANE_SECONDS = 34;
const UPRIGHT_WIDENS = 1.3;
const STEAM_EVERY = 0.11;
// Before and behind the place that the car's shape gives for the tea.
const MUG = { across: -0.10, along: 0.115, radius: 0.043, height: 0.085 };
const FLASK = { across: 0.11, along: -0.115, radius: 0.046, height: 0.27 };
const FOUND_SIGN = ['Puhkekoht. Muri teab, et termos on tagaistmel.', 'A rest place. Muri knows there is a flask on the back seat.'];
const TOO_BRIGHT = ['Siin on ilus. Tuled segavad.', 'It is pretty here, but the headlights are in the way.'];

const between = ([least, most]) => lerp(least, most, Math.random());
const ease = (share) => share * share * (3 - 2 * share);

function teaThings(environment) {
  const paint = (color, metalness = 0, roughness = 0.35) => villageMaterial({ color, metalness, roughness, envMap: environment }, { isCar: true, ambient: 1.3 });
  const [steel, red, enamel, tea] = [paint(0xaab0b4, 0.9, 0.3), paint(0x8f1d18), paint(0xe8e6dc, 0, 0.25), paint(0x4a1c08, 0, 0.1)];
  const things = new THREE.Group();
  const stand = ({ across, along }) => {
    const thing = new THREE.Group();
    thing.position.set(across, 0, along);
    things.add(thing);
    return thing;
  };
  const turned = (radius, height, y, material, foot = radius) => {
    const part = new THREE.Mesh(new THREE.CylinderGeometry(radius, foot, height, 28), material);
    part.position.y = y + height / 2;
    return part;
  };

  const flask = stand(FLASK);
  flask.add(turned(FLASK.radius, FLASK.height * 0.72, 0, red), turned(FLASK.radius * 1.03, 0.012, FLASK.height * 0.72, steel), turned(FLASK.radius * 0.66, FLASK.height * 0.12, FLASK.height * 0.76, steel, FLASK.radius * 0.95));

  const mug = stand(MUG);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 10, 20), enamel);
  handle.position.set(-MUG.radius - 0.012, MUG.height * 0.52, 0);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(MUG.radius, 0.0035, 8, 28).rotateX(Math.PI / 2), paint(0x1c3f7c));
  rim.position.y = MUG.height;
  mug.add(turned(MUG.radius, MUG.height * 0.9, 0, enamel, MUG.radius * 0.9), turned(MUG.radius * 0.93, 0.002, MUG.height * 0.9, tea), handle, rim);
  return { things, mug };
}

// Park by a bench, switch the lights off, and the village lets you be for a while.
export class QuietStops {
  constructor(village) {
    this.village = village;
    const { things, mug } = teaThings(village.environment);
    Object.assign(this, { things, mug });
    things.visible = false;
    village.car.body.add(things);
    village.car.whenChanged(({ shape }) => {
      const { z, snow } = shape.teaAt;
      things.position.set(shape.aside ?? 0, 0, z);
      for (const { position } of things.children) position.y = shape.topAt(z + position.z) + snow;
    });
    this.eye = new THREE.Vector3();
    this.aim = new THREE.Vector3();
    this.share = 0;
    this.still = 0;
    this.place = null;
    this.knowsSigns = recall('rest-places') === true;
  }

  get isResting() {
    return Boolean(this.place);
  }

  save() {
    return {};
  }

  restore() {}

  reset() {
    if (this.place) this.leave();
    this.share = 0;
    this.askedAt = null;
  }

  hearHorn() {
    if (this.place) this.leave();
  }

  update(dt, headlights) {
    const { physics: car, game, chauffeur, stories } = this.village;
    if (this.place) {
      this.rest(dt, headlights);
      return;
    }
    this.things.visible = this.share > 0.02;
    if (this.village.evenings.stage || game.race) return;
    const near = restPlaces.find((place) => Math.hypot(car.x - place.x, car.z - place.z) < SEEN_FROM);
    if (!near) {
      this.askedAt = null;
      return;
    }
    if (stories.reins.isHeld) return;
    if (!this.knowsSigns && !game.isTalking && !chauffeur.isDriving) {
      this.knowsSigns = true;
      remember('rest-places', true);
      game.say(...FOUND_SIGN, 6);
    }
    const isParked = Math.hypot(car.vx, car.vz) < 0.3 && !this.isTouched && !chauffeur.isDriving && Math.hypot(car.x - near.x, car.z - near.z) < REACH;
    this.still = isParked && !game.isTalking && !stories.supper.isLaid ? this.still + dt : 0;
    if (this.still < STILL_SECONDS) return;
    if (!headlights) this.arrive(near);
    else if (this.askedAt !== near) {
      this.askedAt = near;
      game.say(...TOO_BRIGHT, 5);
    }
  }

  get isTouched() {
    const { steer = 0, throttle = 0, brake = 0, handbrake, look = 0, lookBack } = this.village.input ?? {};
    return Boolean(Math.abs(steer) > 0.2 || throttle || brake || handbrake || look || lookBack);
  }

  arrive(place) {
    const { sound, nightSky } = this.village;
    Object.assign(this, { place, clock: 0, poured: false, told: 0, still: 0, steamIn: 0, soundIn: FIRST_SOUND_AT, nextSound: 0 });
    this.things.visible = true;
    this.frame(place);
    sound.stopEngine();
    if (place.star) nightSky.shootStar(place.star);
    if (place.lights) nightSky.expectLights(place.lights);
    document.body.classList.add('resting');
  }

  leave() {
    this.place = null;
    this.still = 0;
    this.village.headlights = true;
    this.village.sound.startEngine();
    document.body.classList.remove('resting');
  }

  rest(dt, headlights) {
    const { game, sound, surprises, physics: car } = this.village;
    const before = this.clock;
    this.clock += dt;
    const reaches = (moment) => before < moment && this.clock >= moment;
    if (headlights || this.isTouched || Math.hypot(car.vx, car.vz) > 0.8) {
      this.leave();
      return;
    }
    sound.hushMusic(6);
    this.village.passenger.dozeOff();
    if (reaches(POURS_AT)) sound.pourTea();
    if (this.clock > POURS_AT + 0.8) this.steam(dt);
    if (reaches(PICTURE_AT)) surprises.found.add(this.place.find);
    if (this.clock > TALKS_AT[this.told] && !game.isTalking) game.say(...this.place.lines[this.told++], 6);
    this.soundIn -= dt;
    if (this.soundIn > 0) return;
    this.soundIn = between(SOUND_EVERY);
    sound[this.place.sounds[this.nextSound++ % this.place.sounds.length]]();
  }

  steam(dt) {
    this.steamIn -= dt;
    if (this.steamIn > 0) return;
    this.steamIn = STEAM_EVERY;
    const top = this.mug.localToWorld(new THREE.Vector3((Math.random() - 0.5) * 0.04, MUG.height, (Math.random() - 0.5) * 0.04));
    this.village.puffs.emit(top, { x: 0.03 + (Math.random() - 0.5) * 0.05, y: 0.16 + Math.random() * 0.08, z: (Math.random() - 0.5) * 0.05 }, { size: 0.05, growth: 0.13, life: 1.6 + Math.random() * 1.2, alpha: 0.42, gravity: -0.04 });
  }

  // Starts beside the mug on the bonnet and rises over it towards the view.
  frame({ view, outward }) {
    const { pose } = this.village;
    const mug = this.mug.getWorldPosition(new THREE.Vector3());
    const target = new THREE.Vector3(view.x, groundHeight(view.x, view.z) + view.height, view.z);
    const towards = target.clone().sub(mug).setY(0).normalize();
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(pose.orientation).setY(0).normalize();
    const across = forward.clone().addScaledVector(towards, -forward.dot(towards));
    const clearOfCabin = across.lengthSq() > 0.05 ? across.normalize() : new THREE.Vector3(-towards.z, 0, towards.x);
    const above = (point, height) => point.setY(Math.max(point.y, groundHeight(point.x, point.z) + height));
    this.path = {
      from: above(mug.clone().addScaledVector(towards, -2.1).addScaledVector(clearOfCabin, 0.75).setY(mug.y + 0.34), 0.7),
      to: above(new THREE.Vector3(pose.x + outward.x * 1.5, pose.y + 3.1, pose.z + outward.z * 1.5), 2.6),
      close: mug.clone().addScaledVector(towards, 3).setY(mug.y + 0.32),
      far: target,
    };
  }

  // Takes the picture over from the camera behind the car, and hands it back gently.
  film(dt, camera, viewport) {
    this.share = clamp(damp(this.share, this.place ? 1 : 0, this.place ? 1.3 : 3.4, dt), 0, 1);
    if (!this.path || (!this.place && this.share < 0.004)) return;
    const { from, to, close, far } = this.path;
    const travelled = ease(clamp((this.clock - LIFTS_AFTER) / CRANE_SECONDS, 0, 1));
    const sway = 0.12 * Math.sin(this.village.time * 0.21);
    this.eye.lerpVectors(from, to, travelled).add(new THREE.Vector3(sway * travelled, 0.5 * sway * travelled, 0));
    this.aim.lerpVectors(close, far, smoothstep(0, 0.8, travelled));

    const share = ease(this.share);
    const ahead = camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(9).add(camera.position);
    camera.position.lerp(this.eye, share);
    camera.up.set(0, 1, 0);
    camera.lookAt(ahead.lerp(this.aim, share));
    const fov = lerp(40, this.place?.fov ?? camera.fov, travelled) * (viewport.x < viewport.y ? UPRIGHT_WIDENS : 1);
    camera.fov = lerp(camera.fov, fov, share);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    shared.uSightline.value.w = 0;
  }
}
