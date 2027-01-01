import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { shared } from './lighting.js';
import { OpenDoor } from './openDoor.js';
import { Peeker } from './peeker.js';
import { poleThroughSleeves, sootRoundTheEyes } from './strawMan.js';
import { AT_EASE } from './villager.js';
import { Way } from './way.js';
import { YardView } from './yardView.js';
import { clamp, damp, lerp, smoothstep, wrapAngle } from './util.js';

const PACE = { tiptoe: 0.85, toTheDoor: 1.5, run: 3.3 };
const FARTHEST = 8.5;
// A window farther away than that would not be in the picture.
const WINDOW_WITHIN = 5.5;
const SHORTEST = 5;
const STEP = 0.5;
const CARRIED = { ahead: 0.40, up: 0.10 };
// Where he stands while somebody looks: beside whoever brought him, as seen from the window.
const PUT_DOWN = { aside: 1.50, out: 0.10 };
const MURI_BEHIND = 1.25;
const MURI_RUNS_AHEAD = 1.3;
// Where he is left: beside the steps, on the side one comes from.
const LEFT_AT = { out: 0.42, aside: 1.42 };
const QUIET = [1.9, 2.8];
const CREAKS_FOR = 0.95;
const LOOKS_FOR = 2.3;
// Nobody lets go in the very moment the light comes on.
const FORGIVES = 0.45;
const IS_MOVING = 0.12;
const NEARLY_THERE = 0.9;
const EXPLAINS_AFTER = 1.5;
const TURNS_BACK_AFTER = 8;
// A tap on the key that offered the walk is not yet a walk.
const HAS_WALKED = 0.8;
const MARKED_AFTER = 1.5;
const LIGHT_COMES_ON = 1.3;
const MAY_GO_AFTER = 1.5;
// The night is darker than a play can be.
const MOONBEAM = { color: new THREE.Color(17, 18.8, 22), up: 3.4, out: 3.0, aside: 1.9 };
// Whoever has caught somebody holds it under their nose.
const LANTERN = { color: new THREE.Color(15, 10.2, 6), up: 1.35, out: 1.5, aside: 0.45 };
const GLOW = { dark: 0.03, candle: 0.16, bright: 0.85 };
const LASTS = { settingDown: 1.0, knocking: 0.9, found: 5.6, caught: 6.2 };
const EYES_SEEN_FROM = 6;
// How soon the two of them stand like scarecrows, and how he rocks when he is put down in a hurry.
const SNAPS = 26;
const ROCKS = { by: 0.11, times: 19, fades: 5 };
const HEAD_TURNS = 1.25;

const both = (arm) => [arm, arm];
const POSES = {
  carries: { ...AT_EASE, creeps: 1, haste: 2, lean: -0.10, nod: 0.05, turn: 0.35, arms: both({ forward: 0.92, out: 0.24, bend: 0.42, inward: 0.95 }) },
  scarecrow: { ...AT_EASE, haste: 3, tilt: 0.16, arms: both({ forward: 0, out: 1.50, bend: 0 }) },
  setsDown: { ...AT_EASE, lean: 0.34, nod: 0.10, arms: both({ forward: 1.0, out: 0.14, bend: 0.30, inward: 0.35 }) },
  knocks: { ...AT_EASE, lean: 0.10, arms: [AT_EASE.arms[0], { forward: 1.35, out: 0, bend: 1.0 }] },
  runs: { ...AT_EASE, lean: 0.24, arms: both({ forward: 0.35, out: 0.12, bend: 1.35 }) },
};

const between = ([least, most]) => lerp(least, most, Math.random());

// On tiptoe to a neighbour's door with somebody made of straw. They walk as long as the player presses. Whenever somebody looks out of the window, there are only scarecrows in the yard.
export class Tiptoe {
  constructor(scene, village) {
    Object.assign(this, { village, sound: village.sound });
    this.peeker = new Peeker(scene);
    this.door = new OpenDoor(scene);
    this.view = new YardView(village);
    this.lamp = new THREE.Vector3();
    this.middle = new THREE.Vector3();
    this.marks = null;
  }

  get eye() {
    return this.view.eye;
  }

  get aim() {
    return this.view.aim;
  }

  get fov() {
    return this.view.fov;
  }

  get seen() {
    return this.view.seen;
  }

  // load: who is carried, a root that stands on its own feet. tells: what the story does at explains(), looksOut(times), isCaught(), isMarked(), isLeftAt(place) and isFound(), and at the end: isBack(), isSentBack() or changesMind().
  to({ house, doorway, wears, load, tells }) {
    const { stroll, physics } = this.village;
    Object.assign(this, { house, doorway, load, tells, hero: stroll.hero, muri: stroll.muri });
    this.peeker.wears(wears);
    this.wears = wears;
    this.layWay(stroll.pastCar.bind(stroll), doorway.wayFrom(physics).slice(0, -3));
    this.glow = shared.uGroupLevel.value[house.windowGroup];
    Object.assign(this, { clock: 0, speed: 0, stiff: 0, rocks: null, murisHeading: null, isLeft: false, looks: 0, idle: 0, setsOutAt: this.travelled, hasExplained: false, hasLetGo: false, heading: this.way.at(this.travelled).heading, height: null, murisHeight: null });
    this.hero.wanted = POSES.carries;
    this.keepQuiet();
    this.act = this.sneak;
    stroll.play(this);
    this.stand(1);
    this.view.settle(doorway, [0, 0.25, 0.5, 0.75, 1].map((share) => this.momentAt(lerp(this.travelled, this.goal, share))));
  }

  layWay(pastCar, steps) {
    const { doorway, house: { front, entrance: { across, from, to } } } = this;
    const side = Math.sign(doorway.toHouse(steps.at(-2) ?? this.village.physics).across - across) || 1;
    this.place = { ...doorway.before(to - from + LEFT_AT.out, side * LEFT_AT.aside), heading: Math.atan2(front.x, front.z) };
    const facingIt = doorway.before(to - from + LEFT_AT.out + 1.1, side * (LEFT_AT.aside + 0.5));
    this.way = new Way([...pastCar(steps[0]), ...steps.slice(0, -1), facingIt, this.place]);
    this.goal = this.way.length - CARRIED.ahead;
    this.travelled = Math.max(0, this.way.length - FARTHEST);
    while (this.travelled < this.goal - SHORTEST && !this.isWindowNear) this.travelled += STEP;
    this.towardsDoor = -side;
  }

  // Where both of them stand when somebody looks out just then.
  momentAt(travelled) {
    const place = this.way.at(travelled);
    return { people: [place, this.besidePlace(place)], window: this.windowAt(place) };
  }

  windowAt(place) {
    return this.peeker.windowBy(this.house, this.doorway.toHouse(place).across);
  }

  besidePlace({ x, z }) {
    const { right, front } = this.house;
    const aside = PUT_DOWN.aside * this.towardsDoor;
    return { x: x + right.x * aside + front.x * PUT_DOWN.out, z: z + right.z * aside + front.z * PUT_DOWN.out };
  }

  get isWindowNear() {
    const { across } = this.doorway.toHouse(this.way.at(this.travelled));
    return this.house.frontWindows.some((window) => Math.abs(window.across - across) < WINDOW_WITHIN);
  }

  get remaining() {
    return this.goal - this.travelled;
  }

  get isWatched() {
    return this.watch === 'looking' && this.watchedFor > FORGIVES;
  }

  turnTo(act) {
    this.act = act;
    this.clock = 0;
  }

  update(dt) {
    this.clock += dt;
    this.village.passenger.dozeOff();
    this.act(dt);
    if (this.act === this.found) this.village.limelight.askForLamp(this.door, this.door.lamp);
    else this.shineOn(this.hero.root.position, this.isMarked ? LANTERN : MOONBEAM);
  }

  shineOn({ x, y, z }, { color, up, out, aside }) {
    const { limelight } = this.village;
    const { front, right } = this.house;
    this.lamp.set(x + front.x * out + right.x * aside, y + up, z + front.z * out + right.z * aside);
    limelight.askForLamp(this, { position: this.lamp, color, distance: 0 });
  }

  sneak(dt) {
    const { position } = this.hero.root;
    const { isPressing, isTurningBack } = this.village;
    if (isTurningBack) {
      this.end(this.tells.changesMind);
      return;
    }
    this.speed = damp(this.speed, isPressing ? PACE.tiptoe : 0, isPressing ? 7 : 16, dt);
    if (this.isWatched && isPressing && this.speed > IS_MOVING) {
      this.beCaught();
      return;
    }
    this.travelled = Math.min(this.goal, this.travelled + this.speed * dt);
    this.stiff = damp(this.stiff, isPressing ? 0 : 1, SNAPS, dt);
    this.hero.wanted = isPressing ? POSES.carries : POSES.scarecrow;
    this.keepWatch(dt);
    this.stand(dt);
    this.people = [position, this.besidePlace(position)];
    this.follow(dt);
    if (this.remaining < 0.02) {
      this.setDown();
      return;
    }
    if (isPressing) this.idle = 0;
    else this.wait(dt);
  }

  // Whoever does not know what to do is told, and whoever does not want to goes back to the car.
  wait(dt) {
    this.idle += dt;
    if (!this.hasWalked && !this.hasExplained && this.idle > EXPLAINS_AFTER) {
      this.hasExplained = true;
      this.tells.explains();
    }
    if (this.idle > TURNS_BACK_AFTER) this.end(this.tells.changesMind);
  }

  get hasWalked() {
    return this.travelled - this.setsOutAt > HAS_WALKED;
  }

  keepQuiet() {
    Object.assign(this, { watch: 'quiet', watchedFor: 0, watchLasts: between(QUIET) });
    this.window = this.windowAt(this.way.at(Math.min(this.goal, this.travelled + this.watchLasts * PACE.tiptoe)));
  }

  // First a board creaks and a candle comes nearer, then somebody is at the window.
  keepWatch(dt) {
    const { house, watch } = this;
    this.watchedFor += dt;
    const isOver = this.watchedFor > this.watchLasts;
    if (watch === 'quiet' && isOver && this.remaining > NEARLY_THERE && this.hasWalked) {
      Object.assign(this, { watch: 'creaking', watchedFor: 0, watchLasts: CREAKS_FOR });
      this.sound.creak();
      this.peeker.standAt(house, this.window, this.doorway.toHouse(this.hero.root.position).across);
    } else if (watch === 'creaking' && isOver) {
      Object.assign(this, { watch: 'looking', watchedFor: 0, watchLasts: LOOKS_FOR });
      this.tells.looksOut(this.looks++);
    } else if (watch === 'looking' && isOver) this.keepQuiet();
    this.peeker.update(dt, this.watch === 'looking');
    this.light(this.levelOf(this.watch), dt);
  }

  levelOf(watch) {
    if (watch === 'looking') return Math.max(GLOW.bright, this.glow);
    return watch === 'creaking' ? GLOW.candle : GLOW.dark;
  }

  light(level, dt) {
    const levels = shared.uGroupLevel.value;
    const { windowGroup } = this.house;
    levels[windowGroup] = damp(levels[windowGroup], level, level > levels[windowGroup] ? 13 : 5, dt);
  }

  // The driver behind the one who is carried, chest to chest, and Muri behind both. Whoever plays a scarecrow faces the road, as scarecrows do.
  stand(dt) {
    const { load, way, stiff, place, hero: { root: { position } } } = this;
    this.standHero(dt);
    const at = way.at(Math.min(way.length, this.travelled + CARRIED.ahead));
    const putDown = this.besidePlace(position);
    for (const axis of ['x', 'z']) at[axis] = lerp(at[axis], putDown[axis], stiff);
    const sway = 0.035 * Math.sin(this.hero.phase * Math.PI * 2) * (1 - stiff);
    load.position.set(at.x, lerp(this.height + CARRIED.up + Math.abs(sway), groundHeight(at.x, at.z), stiff), at.z);
    load.rotation.set(0, this.carriedHeading + wrapAngle(place.heading - this.carriedHeading) * stiff, sway + this.rock(dt));
    this.standMuri(dt, this.travelled - MURI_BEHIND);
  }

  get carriedHeading() {
    return this.heading + Math.PI;
  }

  // The snow flies up where he lands.
  rock(dt) {
    if (this.stiff < 0.5) {
      this.rocks = null;
      return 0;
    }
    if (this.rocks === null) {
      this.rocks = 0;
      this.landsInSnow();
    }
    this.rocks += dt;
    return ROCKS.by * Math.exp(-ROCKS.fades * this.rocks) * Math.sin(ROCKS.times * this.rocks);
  }

  landsInSnow() {
    const { load: { position: { x, y, z } }, village: { puffs } } = this;
    this.sound.landsInSnow();
    for (let i = 0; i < 9; i++) puffs.emit({ x: x + 0.3 * (Math.random() - 0.5), y: y + 0.06, z: z + 0.3 * (Math.random() - 0.5) }, { x: Math.random() - 0.5, y: 0.5 * Math.random() + 0.2, z: Math.random() - 0.5 }, { size: 0.07, growth: 0.45, life: 0.7, alpha: 0.35, gravity: 1.2 });
  }

  standHero(dt) {
    const { hero, way, stiff, place } = this;
    const along = way.at(this.travelled);
    this.heading += wrapAngle(along.heading - this.heading) * (1 - Math.exp(-7 * dt));
    const turned = this.heading + wrapAngle(place.heading - this.heading) * stiff;
    this.height = this.settle(this.height, along, dt);
    hero.placeAt(along.x, this.height, along.z, turned);
    if (hero.update(dt, this.speed)) this.tread(along);
  }

  standMuri(dt, travelled) {
    const { muri, way, stiff, isWatched } = this;
    const { x, z, heading } = way.at(Math.max(0, travelled));
    this.murisHeading = this.murisHeading === null ? heading : this.murisHeading + wrapAngle(heading - this.murisHeading) * (1 - Math.exp(-9 * dt));
    this.murisHeight = this.settle(this.murisHeight, { x, z }, dt);
    muri.root.position.set(x, this.murisHeight, z);
    muri.root.rotation.y = this.murisHeading;
    muri.seated = smoothstep(0.3, 1, stiff);
    muri.animate(dt, this.speed, isWatched ? 0 : 0.35 * Math.sin(this.clock * 1.3), EYES_SEEN_FROM);
    muri.tail.rotation.y = isWatched ? 0 : 0.35 * Math.sin(this.clock * 7);
  }

  settle(height, place, dt) {
    const ground = this.doorway.heightAt(place);
    return height === null ? ground : damp(height, ground, 14, dt);
  }

  tread({ x, z, heading }) {
    this.sound.bareFoot(false);
    if (this.doorway.heightAt({ x, z }) < groundHeight(x, z) + 0.1) this.village.tracks.stampPrint(x, z, heading, 0.26, 0.10);
  }

  // Put down with more care than he was ever made with.
  setDown() {
    const { position, rotation } = this.load;
    this.people = [this.hero.root.position, position];
    this.putFrom = { at: position.clone(), heading: rotation.y };
    this.speed = 0;
    this.turnTo(this.settingDown);
  }

  settingDown(dt) {
    const { load, place, putFrom } = this;
    const share = smoothstep(0, 1, this.clock / LASTS.settingDown);
    this.hero.wanted = POSES.setsDown;
    this.stiff = 0;
    load.position.set(lerp(putFrom.at.x, place.x, share), lerp(putFrom.at.y, groundHeight(place.x, place.z), share), lerp(putFrom.at.z, place.z, share));
    load.rotation.set(0, putFrom.heading + wrapAngle(place.heading - putFrom.heading) * share, 0);
    this.standHero(dt);
    this.standMuri(dt, this.travelled - MURI_BEHIND);
    this.stayDark(dt);
    if (this.clock < LASTS.settingDown) return;
    this.landsInSnow();
    this.isLeft = true;
    this.tells.isLeftAt(place);
    this.goToTheDoor();
  }

  stayDark(dt) {
    this.peeker.update(dt, false);
    this.light(GLOW.dark, dt);
    this.follow(dt);
  }

  goToTheDoor() {
    const { doorway, hero, house: { entrance: { across, from, to } } } = this;
    const { x, z } = hero.root.position;
    this.wayHome = this.way;
    this.murisSeat = this.way.length - Math.max(0, this.travelled - MURI_BEHIND);
    // From now on there is only the door to look at.
    this.window = { across, out: from };
    this.way = new Way([{ x, z }, doorway.before(to - from + 0.45), doorway.before(0.55)]);
    this.travelled = 0;
    this.turnTo(this.goingToTheDoor);
  }

  goingToTheDoor(dt) {
    this.speed = PACE.toTheDoor;
    this.travelled = Math.min(this.way.length, this.travelled + this.speed * dt);
    this.hero.wanted = AT_EASE;
    this.standHero(dt);
    this.stayDark(dt);
    this.watchOver(dt);
    if (this.travelled < this.way.length) return;
    this.sound.knock();
    this.turnTo(this.knocking);
  }

  // Muri stays with the one who is left behind, until it is time to run.
  watchOver(dt) {
    this.muri.seated = damp(this.muri.seated, 1, 6, dt);
    this.muri.animate(dt, 0, 0.5 * Math.sin(this.clock * 2), EYES_SEEN_FROM);
  }

  knocking(dt) {
    this.speed = 0;
    this.hero.wanted = POSES.knocks;
    this.standHero(dt);
    this.watchOver(dt);
    this.stayDark(dt);
    if (this.clock < LASTS.knocking) return;
    this.way = new Way([this.way.points.at(-1), this.way.points.at(-2), ...this.wayHome.points.slice(0, -1).reverse()]);
    this.travelled = 0;
    this.turnTo(this.running);
  }

  running(dt) {
    this.run(dt);
    this.stayDark(dt);
    if (this.clock < LIGHT_COMES_ON) return;
    this.beFound();
  }

  beFound() {
    const { door, doorway, place, load, house: { entrance: { across } } } = this;
    door.hangAt(doorway, this.wears, Math.sign(doorway.toHouse(place).across - across));
    this.people = [load.position, doorway.before(0.6)];
    this.isLeft = false;
    this.tells.isFound();
    this.turnTo(this.found);
  }

  run(dt) {
    this.speed = damp(this.speed, PACE.run, 5, dt);
    this.travelled += this.speed * dt;
    this.hero.wanted = POSES.runs;
    this.standHero(dt);
    this.standMuri(dt, Math.min(this.way.length, Math.max(this.way.length - this.murisSeat, this.travelled + MURI_RUNS_AHEAD)));
  }

  // By the time the light is on, there is only one left in the yard.
  found(dt) {
    if (this.travelled < this.way.length) this.run(dt);
    else for (const root of this.village.stroll.roots) root.visible = false;
    this.light(GLOW.candle, dt);
    this.door.update(dt);
    this.follow(dt);
    this.hasLetGo ||= !this.village.isPressing;
    if (this.clock > LASTS.found || (this.clock > MAY_GO_AFTER && this.hasLetGo && this.village.isPressing)) this.end(this.tells.isBack);
  }

  beCaught() {
    this.speed = 0;
    this.turnTo(this.caught);
    this.tells.isCaught();
  }

  // Caught in the middle of a step, with nothing to say for themselves.
  caught(dt) {
    this.light(Math.max(1, this.glow), dt);
    this.peeker.update(dt, !this.isMarked);
    if (this.isMarked) {
      this.stand(dt);
    } else {
      this.lookAtWindow(dt);
      this.follow(dt);
      if (this.clock > MARKED_AFTER) this.mark();
    }
    if (this.clock > LASTS.caught) this.end(this.tells.isSentBack);
  }

  lookAtWindow(dt) {
    const { head, root: { position: { x, z } } } = this.hero;
    const window = this.doorway.toWorld(this.window.across, this.window.out);
    const turn = wrapAngle(Math.atan2(window.x - x, window.z - z) - this.heading);
    head.rotation.y = damp(head.rotation.y, clamp(turn, -HEAD_TURNS, HEAD_TURNS), 9, dt);
  }

  // Soot round the eyes and a pole through the sleeves: that is how whoever was caught went home.
  mark() {
    const { hero, sound, load, middle, place } = this;
    if (!this.marks) {
      this.marks = [poleThroughSleeves(0.98, 0.475), sootRoundTheEyes()].map((mark) => mark.build(hero.material));
      hero.body.add(this.marks[0]);
      hero.head.add(this.marks[1]);
    }
    this.showMarks(true);
    this.stiff = 1;
    hero.wanted = POSES.scarecrow;
    this.stand(1);
    this.view.closeUp(middle.lerpVectors(hero.root.position, load.position, 0.46), place.heading);
    sound.thump(1.4);
    this.tells.isMarked();
  }

  showMarks(isMarked) {
    this.isMarked = isMarked;
    for (const mark of this.marks ?? []) mark.visible = isMarked;
  }

  // Before he is at the door, he is not left anywhere. Once he is, somebody will find him.
  calledAway() {
    this.tidyUp();
    if (this.isLeft) this.tells.isFound();
    this.tells.changesMind();
  }

  tidyUp() {
    this.peeker.leave();
    this.door.close();
    this.showMarks(false);
    this.hero.wanted = AT_EASE;
    this.hero.update(1);
    this.muri.seated = 0;
    shared.uGroupLevel.value[this.house.windowGroup] = this.glow;
  }

  end(tell) {
    this.tidyUp();
    this.village.stroll.leaveStage();
    tell();
  }

  follow(dt) {
    this.view.follow(this.people, this.window, dt);
  }
}
