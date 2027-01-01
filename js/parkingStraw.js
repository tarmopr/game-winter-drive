import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { AT_EASE } from './villager.js';
import { Way } from './way.js';
import { clamp, damp, lerp, smoothstep, wrapAngle } from './util.js';

const PACE = 1.35;
const HURRIES = 2.6;
const FARTHEST = 4.6;
const CARRIED = { ahead: 0.40, up: 0.10 };
const EYES_SEEN_FROM = 6;
const LASTS = { settingDown: 1.2, paying: 2.4, lookingBack: 1.9, staring: 4.4 };
const PAID_AFTER = 0.9;
const WALKS_OFF = 3.1;
const MAY_GO_AFTER = 1.4;

// As seen from the house: how far along it, and how far out. He is set down from the gap beside his place, so that nobody walks through a number.
const CORNER = { across: -9.8, out: 7.6 };
const LANE = { from: -3.4, to: 1.32, out: 9.95 };
const STANDS = { across: LANE.to, out: 9.25, up: 0.8 };
const PLACE = { across: 0.4, out: 8.5, up: 0.8 };
const FAR_ROW = { across: 4, out: 13.4, up: 1.0 };
const POST = { across: 0.4, out: 9.16 };
const MURI_WAITS = [{ across: -1.9, out: 10.9 }, { across: 2.9, out: 10.7 }, { across: 4.2, out: 9.7 }];
const IS_IN_DRIVE = -6;
const NEEDS_ROOM = [STANDS, PLACE, { across: LANE.to, out: LANE.out }];
const KEEPS_OFF_CAR = 0.6;

// The first place from which the car hides nothing of what the picture is about, or else the last one, high above it. closer: how far the picture closes in on them while they stare.
const FILMED = {
  wide: {
    aside: 0.85,
    parks: { fov: 42, sees: [PLACE, STANDS], to: { across: 3.4, out: 10.3, up: 1.05 }, from: [{ across: -4.9, out: 10.5, up: 1.75 }, { across: -4.6, out: 12.3, up: 1.9 }, { across: -4.4, out: 7.4, up: 1.9 }, { across: -6.9, out: 10.7, up: 2.9 }, { across: -8.6, out: 10.6, up: 4.3 }] },
    stares: { fov: 42, closer: 0.88, sees: [PLACE, FAR_ROW], to: { across: 3.4, out: 10.9, up: 0.75 }, from: [{ across: -4.9, out: 10.9, up: 2.65 }, { across: -6.9, out: 10.9, up: 3.1 }, { across: -8.6, out: 10.8, up: 4.3 }] },
  },
  upright: {
    aside: 0.55,
    parks: { fov: 62, sees: [PLACE, STANDS], to: { across: 2.6, out: 9.5, up: 1.0 }, from: [{ across: -5.4, out: 10.4, up: 1.85 }, { across: -4.9, out: 12.3, up: 2.0 }, { across: -4.4, out: 7.4, up: 1.9 }, { across: -6.9, out: 10.7, up: 3.1 }, { across: -8.6, out: 10.6, up: 4.5 }] },
    stares: { fov: 73, closer: 0.96, sees: [PLACE, FAR_ROW], to: { across: 2.6, out: 11.0, up: 0.95 }, from: [{ across: -6.9, out: 11.0, up: 3.2 }, { across: -8.6, out: 11.0, up: 4.5 }] },
  },
};
const LOOKS_PAST_CAR = { steps: 14, by: 0.15, tall: 1.75, over: 0.8, beside: 0.9 };
const OVER_SHOULDER = { behind: 1.5, up: 1.66 };
const MOONBEAM = { color: new THREE.Color(21, 23, 27), across: 0.6, out: 11.0, up: 3.8 };

const both = (arm) => [arm, arm];
const POSES = {
  carries: { ...AT_EASE, lean: -0.10, nod: 0.05, turn: 0.30, arms: both({ forward: 0.92, out: 0.24, bend: 0.42, inward: 0.95 }) },
  setsDown: { ...AT_EASE, lean: 0.34, nod: 0.10, arms: both({ forward: 1.0, out: 0.14, bend: 0.30, inward: 0.35 }) },
  pays: { ...AT_EASE, lean: 0.42, nod: 0.25, arms: [AT_EASE.arms[0], { forward: 1.05, out: 0.10, bend: 0.20, inward: 0.2 }] },
};

// How far somebody at this place is from the outside of the car.
function awayFromCar({ x, z, yaw, dynamics: { stance: { reach } } }, at) {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  const [dx, dz] = [at.x - x, at.z - z];
  const along = dx * sin + dz * cos;
  const beside = Math.abs(dx * cos - dz * sin);
  return Math.hypot(Math.max(0, along - reach.front, -reach.back - along), Math.max(0, beside - reach.aside));
}

// A man of straw is taken to the only free place, quite openly. Nobody has to creep: Rein never sleeps while somebody is parking.
export class ParkingStraw {
  constructor(village, doorway) {
    Object.assign(this, { village, doorway, sound: village.sound });
    this.eye = new THREE.Vector3();
    this.aim = new THREE.Vector3();
    this.seen = new THREE.Vector3();
    this.lamp = { position: this.above({ ...MOONBEAM }), color: MOONBEAM.color, distance: 0 };
  }

  above({ across, out, up }) {
    const { x, z } = this.doorway.toWorld(across, out);
    return new THREE.Vector3(x, groundHeight(x, z) + up, z);
  }

  onFoot({ across, out }) {
    return this.doorway.toWorld(across, out);
  }

  // The car may stand anywhere, but not in the way.
  get hasRoom() {
    return NEEDS_ROOM.every((place) => this.isFree(place));
  }

  isFree(place) {
    return awayFromCar(this.village.physics, this.onFoot(place)) > KEEPS_OFF_CAR;
  }

  // place: x, z and the heading he is to look in. load: who is carried. tells: isPlaced(), isPaidFor(), isLeft(), isParked(), isStaredAt(), and at the end isBack() or changesMind().
  to({ place, load, tells }) {
    const { stroll, headlights, highBeam } = this.village;
    Object.assign(this, { place, load, tells, hero: stroll.hero, muri: stroll.muri, lampsWere: { headlights, highBeam }, height: null, speed: PACE, isPaid: false, isParked: false, hasLetGo: false, clock: 0 });
    Object.assign(this.village, { headlights: false, highBeam: false });
    this.way = this.wayIn();
    this.goal = this.way.length;
    this.travelled = Math.max(0, this.way.length - FARTHEST);
    this.heading = this.faces = this.way.at(this.travelled).heading;
    this.sitMuri();
    this.film('parks');
    this.act = this.carry;
    stroll.play(this);
    this.carry(0);
  }

  // Round the fence from the drive, or straight from the car.
  wayIn() {
    const { stroll, physics } = this.village;
    const lane = this.onFoot({ across: LANE.to, out: LANE.out });
    const isInDrive = this.doorway.toHouse(physics).across < IS_IN_DRIVE;
    const first = isInDrive ? [this.onFoot(CORNER), this.onFoot({ across: LANE.from, out: LANE.out })] : [];
    return new Way([...stroll.pastCar(first[0] ?? lane), ...first, lane, this.onFoot(STANDS)]);
  }

  // He has seen enough men of straw. He waits where he can keep an eye on all of them.
  sitMuri() {
    const { muri, place } = this;
    const { x, z } = this.onFoot(MURI_WAITS.find((spot) => this.isFree(spot)) ?? MURI_WAITS.at(-1));
    muri.root.position.set(x, groundHeight(x, z), z);
    muri.root.rotation.y = Math.atan2(place.x - x, place.z - z);
    muri.seated = 1;
  }

  get filmed() {
    const { x, y } = this.village.viewport;
    return x < y ? FILMED.upright : FILMED.wide;
  }

  get stands() {
    return this.hero.root.position;
  }

  turnTo(act) {
    this.act = act;
    this.clock = 0;
  }

  // The camera is placed before anybody moves, so a cut is only seen in the next frame, and so must be what changes behind it.
  cutTo(act) {
    this.hasCut = false;
    this.turnTo(act);
  }

  film(what) {
    const { fov, closer = 1 } = this.filmed[what];
    const { eye, aim } = this.viewOf(what);
    Object.assign(this, { fov, widest: fov, closer });
    this.eye.copy(eye);
    this.aim.copy(aim);
  }

  viewOf(what) {
    const { from, to, sees } = this.filmed[what];
    const places = from.map((at) => this.above(at));
    const subjects = sees.map((at) => this.above(at));
    return { eye: places.find((eye) => this.isClearOfCar(eye) && subjects.every((subject) => !this.isHiddenByCar(eye, subject))) ?? places.at(-1), aim: this.above(to) };
  }

  get roof() {
    const { physics, car: { car: { room } } } = this.village;
    return physics.y + LOOKS_PAST_CAR.tall + (room?.roof ?? 0);
  }

  isClearOfCar(eye) {
    return eye.y > this.roof + LOOKS_PAST_CAR.over || awayFromCar(this.village.physics, eye) > LOOKS_PAST_CAR.beside;
  }

  isHiddenByCar(eye, subject) {
    const { roof, village: { physics } } = this;
    const at = new THREE.Vector3();
    for (let step = 0; step <= LOOKS_PAST_CAR.steps; step++) {
      at.lerpVectors(eye, subject, step / LOOKS_PAST_CAR.steps);
      if (at.y < roof && awayFromCar(physics, at) < LOOKS_PAST_CAR.by) return true;
    }
    return false;
  }

  // Whoever has seen it before may hurry it along.
  update(dt) {
    const { village, seen } = this;
    this.hasLetGo ||= !village.isPressing;
    const isHurried = this.hasLetGo && village.isPressing && this.act !== this.stare;
    const passes = isHurried ? dt * HURRIES : dt;
    this.clock += passes;
    village.passenger.dozeOff();
    this.act(passes);
    const { x, y, z } = this.stands;
    seen.set(x, y + 0.9, z);
    village.limelight.askForLamp(this, this.lamp);
  }

  carry(dt) {
    this.travelled = Math.min(this.goal, this.travelled + PACE * dt);
    this.hero.wanted = POSES.carries;
    this.stand(dt);
    const { x, z } = this.stands;
    const sway = 0.03 * Math.sin(this.hero.phase * Math.PI * 2);
    this.load.position.set(x + Math.sin(this.heading) * CARRIED.ahead, this.height + CARRIED.up + Math.abs(sway), z + Math.cos(this.heading) * CARRIED.ahead);
    this.load.rotation.set(0, this.heading + Math.PI, sway);
    if (this.travelled < this.goal) return;
    this.putFrom = { at: this.load.position.clone(), heading: this.load.rotation.y };
    this.face(this.place);
    this.tells.isPlaced();
    this.turnTo(this.setDown);
  }

  face({ x, z }) {
    this.faces = Math.atan2(x - this.stands.x, z - this.stands.z);
  }

  setDown(dt) {
    const { load, place, putFrom } = this;
    const share = smoothstep(0, 1, this.clock / LASTS.settingDown);
    this.speed = 0;
    this.hero.wanted = POSES.setsDown;
    this.stand(dt);
    for (const axis of ['x', 'z']) load.position[axis] = lerp(putFrom.at[axis], place[axis], share);
    load.position.y = lerp(putFrom.at.y, place.foot.y, share);
    load.rotation.set(0, putFrom.heading + wrapAngle(place.heading - putFrom.heading) * share, 0);
    if (this.clock < LASTS.settingDown) return;
    this.sound.landsInSnow();
    this.face(this.onFoot(POST));
    this.turnTo(this.pay);
  }

  pay(dt) {
    this.hero.wanted = this.clock < LASTS.paying * 0.7 ? POSES.pays : AT_EASE;
    this.stand(dt);
    if (!this.isPaid && this.clock > PAID_AFTER) {
      this.isPaid = true;
      this.sound.stampThud();
      this.tells.isPaidFor();
    }
    if (this.clock < LASTS.paying) return;
    this.tells.isLeft();
    this.way = new Way(this.way.points.toReversed());
    this.travelled = 0;
    this.turnTo(this.walkOff);
  }

  // Past the camera, with a light heart.
  walkOff(dt) {
    this.speed = damp(this.speed, PACE, 6, dt);
    this.travelled += this.speed * dt;
    this.hero.wanted = AT_EASE;
    this.stand(dt);
    if (this.travelled < WALKS_OFF) return;
    this.filmOverShoulder();
    this.faces = this.heading;
    this.cutTo(this.lookBack);
  }

  park() {
    this.isParked = true;
    this.tells.isParked();
  }

  filmOverShoulder() {
    const { x, z, heading } = this.place;
    const away = Math.atan2(this.stands.x - x, this.stands.z - z);
    const [sin, cos] = [Math.sin(away), Math.cos(away)];
    const side = Math.sign(wrapAngle(heading - away)) * this.filmed.aside;
    this.eye.set(x - sin * OVER_SHOULDER.behind + cos * side, 0, z - cos * OVER_SHOULDER.behind - sin * side);
    this.eye.y = groundHeight(this.eye.x, this.eye.z) + OVER_SHOULDER.up;
    this.aim.copy(this.stands).setY(this.stands.y + 1.15);
  }

  // Something makes one stop and turn round.
  lookBack(dt) {
    if (!this.hasCut) {
      this.hasCut = true;
      this.park();
    }
    this.speed = damp(this.speed, 0, 9, dt);
    this.travelled += this.speed * dt;
    this.hero.wanted = AT_EASE;
    this.stand(dt);
    const back = clamp(wrapAngle(Math.atan2(this.place.x - this.stands.x, this.place.z - this.stands.z) - this.heading), -1.3, 1.3);
    this.hero.head.rotation.y = back * smoothstep(0.7, 1.1, this.clock);
    if (this.clock < LASTS.lookingBack) return;
    this.film('stares');
    this.cutTo(this.stare);
  }

  stare() {
    if (!this.hasCut) {
      this.hasCut = true;
      this.hasLetGo = false;
      this.sound.creak();
      this.tells.isStaredAt();
      for (const root of this.village.stroll.roots) root.visible = false;
    }
    this.fov = this.widest * lerp(1, this.closer, smoothstep(0, LASTS.staring, this.clock));
    const isCutShort = this.clock > MAY_GO_AFTER && this.hasLetGo && this.village.isPressing;
    if (this.clock > LASTS.staring || isCutShort) this.end();
  }

  stand(dt) {
    const { hero, muri, way } = this;
    const along = way.at(this.travelled);
    const turned = this.speed > 0.1 ? along.heading : this.faces;
    const ground = groundHeight(along.x, along.z);
    this.heading += wrapAngle(turned - this.heading) * (1 - Math.exp(-7 * dt));
    this.height = this.height === null ? ground : damp(this.height, ground, 14, dt);
    hero.placeAt(along.x, this.height, along.z, this.heading);
    if (hero.update(dt, this.speed)) {
      this.sound.bareFoot(false);
      this.village.tracks.stampPrint(along.x, along.z, along.heading, 0.26, 0.10);
    }
    muri.animate(dt, 0, 0.5 * Math.sin(this.clock * 0.9), EYES_SEEN_FROM);
    muri.tail.rotation.y = 0.35 * Math.sin(this.clock * 7);
  }

  // Whoever has been paid for stays, whatever becomes of the walk.
  calledAway() {
    this.tidyUp();
    if (this.isParked) return;
    if (this.isPaid) this.park();
    else this.tells.changesMind();
  }

  tidyUp() {
    Object.assign(this.village, this.lampsWere);
    this.hero.wanted = AT_EASE;
    this.hero.update(1);
    this.muri.seated = 0;
  }

  end() {
    this.tidyUp();
    this.village.stroll.leaveStage();
    this.tells.isBack();
  }
}
