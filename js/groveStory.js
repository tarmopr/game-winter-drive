import * as THREE from 'three';
import { distanceToObstacle } from './colliders.js';
import { BOWL } from './grove.js';
import { ABOUT_GIFT, ASK, BUTTON, FROM_BOOT, GOODBYE, HELLO, HELLO_AGAIN, HOBBLED, KNOCK, LEAVE, NO_HONKING, WISHES } from './groveWords.js';
import { Hiievana, LANTERN_LIGHT } from './hiievana.js';
import { GROVE, groundHeight } from './layout.js';
import { Figure, v3 } from './sculpt.js';
import { recall, remember } from './storage.js';
import { flickerOf } from './stormLantern.js';
import { nearby } from './tailor.js';
import { Talk } from './talk.js';
import { OUTDOORS, ThingModels } from './thingModels.js';
import { THINGS } from './things.js';
import { clamp, damp, wrapAngle } from './util.js';
import { AT_EASE } from './villager.js';

const RIBBONS = 'ribbons';
const NEAR = 12;
const KNOCKS_WITHIN = 13;
const DRIVES_SLOWLY = 4;
const STANDS_STILL = 0.5;
const STOOD_FOR = 0.7;
const HEARS_HORN_WITHIN = 20;
const FORGETS_BEYOND = 70;
const SHINES_WITHIN = 60;
const LINE_STAYS = 5.5;
const HOBBLED_FOR = 6;
const CALLS_AFTER = 40;
const SNOWFALL_LASTS = 100;
const QUIET_LASTS = 75;
const AT_MOST_FROM_BOOT = 3;
const PITCH = 74;

// As seen from the middle of the clearing: from behind the oak to the stone, and then to the branch with the ribbons.
const WAY = { hidden: [2.9, -4.9], corner: [0.6, -5.1], clear: [-0.4, -3.4], stone: [-0.42, 0.15], branch: [-1.42, -1.95] };
const TO_STONE = [WAY.corner, WAY.clear, WAY.stone];
const TO_BRANCH = [WAY.branch];
const TO_OAK = [WAY.clear, WAY.corner, WAY.hidden];
const PACE = 0.95;
const TIES_FOR = 2.8;
const TIED_AFTER = 1.1;

const SEEN_FROM = [[-3.5, 1.75, 4.7], [-0.4, 1.8, 5.0], [-4.6, 1.8, 3.4], [1.9, 1.9, 4.6]].map((at) => v3(...at));
const KEEPS_OFF_CAR = 0.5;
const LOOKS = {
  knock: { at: v3(1.9, 2.0, -2.6), size: 2.4 },
  shed: { at: v3(0.8, 2.5, -2.4), size: 2.7 },
  gift: { at: v3(-1.62, 0.72, 1.81), size: 0.42 },
  comes: { at: v3(0.0, 1.35, -1.4), size: 1.7 },
  greets: { at: v3(-0.36, 1.68, 0.2), size: 0.54 },
  asking: { at: v3(-0.36, 1.50, 0.2), size: 0.74 },
  ties: { at: v3(-1.4, 1.90, -1.9), size: 1.0 },
};
// For the album: what has to be in the picture, and how high it is.
const PICTURES = {
  grove: { at: v3(1.7, 1.9, -2.6), height: 4.4 },
  hiievana: { at: v3(-0.30, 1.32, 0.15), height: 1.9 },
  ribbon: { at: v3(-1.30, 1.75, -1.75), height: 2.3 },
  'grove snow': { at: v3(1.2, 2.2, -2.6), height: 5.6 },
};
const CAR_AND_OAK = { height: 4.2, back: 7.5, above: 2.1, aim: 1.3, towardsOak: 0.35 };
const KNOCK_WATCHED = 3.2;
// First what lies on the stone, then who comes for it.
const GIFT_WATCHED = 1.5;
// The candle leans out of the oak to see what has been brought.
const GLOW_ON_GIFT = { color: new THREE.Color(5.2, 2.8, 1.1), above: 0.62, towardsViewer: 0.17 };
const SHEDDING_WATCHED = 3.4;
const AIR_IS_FULL_AFTER = 0.8;
const CASTS = { centre: v3(0, 0.80, 0), half: v3(0.24, 0.78, 0.20) };
const GIFT_SIZE = 1.7;
const DROPS = { from: 0.45, seconds: 0.35 };

const quoted = ([estonian, english]) => [`Hiievana: „${estonian}“`, `“${english}”`];
const fromBehindOak = ([estonian, english]) => [`Tamme tagant: „${estonian}“`, `From behind the oak: “${english}”`];
const asTold = (line) => line;

function button() {
  const figure = new Figure();
  const horn = [0.20, 0.12, 0.06];
  figure.add(new THREE.CylinderGeometry(0.019, 0.017, 0.004, 28).translate(0, 0.003, 0), horn);
  figure.add(new THREE.TorusGeometry(0.018, 0.0026, 8, 30).rotateX(Math.PI / 2).translate(0, 0.005, 0), horn);
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) figure.add(new THREE.CylinderGeometry(0.0026, 0.0026, 0.001, 8).translate(x * 0.005, 0.0056, z * 0.005), [0.01, 0.01, 0.01]);
  return figure;
}

// Whoever leaves something on the stone gets to see who lives in the oak.
export class GroveStory {
  constructor(village) {
    const { grove, physics, game, sound, surprises, choice, purse } = village;
    Object.assign(this, { village, grove, player: physics, game, sound, surprises, choice, purse });
    this.old = nearby(GROVE, () => new Hiievana());
    this.old.root.visible = false;
    grove.root.add(this.old.root);
    this.models = new ThingModels(OUTDOORS);
    this.button = button().build(OUTDOORS(0.5, 0, { vertexColors: true }));
    this.talk = new Talk(village);
    this.voice = { name: 'Hiievana', pitch: PITCH, person: this.old.person };
    this.clock = 0;
    this.reset();
    grove.showRibbons(this.ribbons);
  }

  reset() {
    if (this.isAsking) this.stopAsking();
    this.talk.stop();
    this.takeAway();
    Object.assign(this, { state: 'hidden', hasKnocked: false, isContent: false, visits: 0, stoodFor: 0, knockedAt: -Infinity, shedAt: -Infinity, givenAt: -Infinity, isSnowFalling: false, inHobbles: 0, hasRemarked: false, steps: [], speed: 0, dimmed: 0 });
    this.old.root.visible = false;
    this.spot = { x: WAY.hidden[0], z: WAY.hidden[1], heading: 0 };
  }

  save() {
    return null;
  }

  get ribbons() {
    return recall(RIBBONS) ?? 0;
  }

  get isOut() {
    return this.state !== 'hidden';
  }

  get distance() {
    return Math.hypot(this.player.x - GROVE.x, this.player.z - GROVE.z);
  }

  get speedOfCar() {
    return Math.hypot(this.player.vx, this.player.vz);
  }

  get isNear() {
    return this.distance < NEAR && this.speedOfCar < STANDS_STILL;
  }

  get maySpeak() {
    const { game, choice, chauffeur, stroll } = this.village;
    return ['driving', 'finished'].includes(game.state) && !game.isWrappingUp && !game.isTalking && !choice.isOpen && !chauffeur.isDriving && !stroll.isGoing;
  }

  update(dt) {
    this.clock += dt;
    this.talk.update();
    this.flicker(dt);
    this.grove.update(dt, this.village.camera.position);
    const { distance } = this;
    if (distance > FORGETS_BEYOND) this.forget();
    this.stoodFor = this.isNear ? this.stoodFor + dt : 0;
    this.watchHobbles(dt);
    this.watchSnowFall();
    this.dropGift(dt);
    this[this.state](dt);
    if (this.isOut) this.show(dt, distance);
  }

  // The candle, which ducks whenever the oak bangs.
  flicker(dt) {
    this.dimmed = Math.max(0, this.dimmed - dt * 0.8);
    this.grove.light = flickerOf(this.clock * 0.7) * (1 - this.dimmed) ** 2;
  }

  forget() {
    if (this.isAsking) this.stopAsking();
    if (this.isOut) this.hide();
    this.takeAway();
    this.grove.gatherSnow();
    Object.assign(this, { hasKnocked: false, isContent: false, hasRemarked: false });
  }

  hidden() {
    if (this.hasKnocked || this.isContent || this.distance > KNOCKS_WITHIN || this.speedOfCar > DRIVES_SLOWLY || !this.maySpeak) return;
    this.hasKnocked = true;
    this.knockedAt = this.clock;
    this.bang();
    this.surprises.found.add('grove');
    this.game.say(...KNOCK, LINE_STAYS);
    this.village.passenger.perform('startle');
  }

  bang() {
    this.sound.crack(1);
    this.sound.knock();
    this.dimmed = 1;
    this.village.horn.dropSnow(this.grove.oak.getWorldPosition(v3()));
  }

  // What could be left on the stone: there is always a button.
  get deed() {
    if (this.isOut || this.isContent || this.stoodFor < STOOD_FOR || !this.maySpeak) return null;
    return { says: LEAVE, does: () => this.askWhat() };
  }

  askWhat() {
    const things = this.purse.aboard.filter((id) => ABOUT_GIFT[id]).slice(0, AT_MOST_FROM_BOOT);
    const { taker } = this;
    this.choice.ask([...things.map((id) => THINGS[id].name), BUTTON], (index) => {
      if (!things[index]) this.receive('button');
      else this.village.stories.gifts.give(things[index], taker);
    });
  }

  // Whether something out of the boot could be left here.
  get taker() {
    if (this.isOut || this.isContent || !this.isNear) return null;
    return { ...FROM_BOOT, id: 'hiievana', pitch: 0, voice: asTold, receives: (id) => this.receive(id) };
  }

  receive(id) {
    this.takeAway();
    this.gift = id;
    this.lying = id === 'button' ? this.button : this.models.of(id);
    this.lying.scale.setScalar(GIFT_SIZE);
    this.lying.rotation.set(0, 0.6, 0);
    this.fallen = 0;
    this.grove.stone.add(this.lying);
    this.dropGift(0);
    this.state = 'comes';
    this.givenAt = this.clock;
    Object.assign(this.spot, { x: WAY.hidden[0], z: WAY.hidden[1], heading: -Math.PI / 2 });
    this.walk(TO_STONE);
  }

  dropGift(dt) {
    if (!this.lying || this.fallen >= DROPS.seconds) return;
    this.fallen += dt;
    const above = DROPS.from * Math.max(0, 1 - (this.fallen / DROPS.seconds) ** 2);
    this.lying.position.set(BOWL.x, BOWL.ice + above, BOWL.z);
    if (this.fallen >= DROPS.seconds) this.sound.card();
  }

  takeAway() {
    this.lying?.removeFromParent();
    this.lying = null;
  }

  walk(way) {
    this.steps = way.map(([x, z]) => ({ x, z }));
  }

  // Goes on towards the next point of the way. True once he is there.
  goOn(dt) {
    const [next] = this.steps;
    const { spot } = this;
    this.speed = damp(this.speed, next ? PACE : 0, 5, dt);
    if (!next) return true;
    const [x, z] = [next.x - spot.x, next.z - spot.z];
    const left = Math.hypot(x, z);
    this.turnTo(Math.atan2(x, z), dt);
    const step = Math.min(left, this.speed * dt);
    spot.x += (x / Math.max(left, 1e-6)) * step;
    spot.z += (z / Math.max(left, 1e-6)) * step;
    if (left - step < 0.03) this.steps.shift();
    return false;
  }

  turnTo(heading, dt) {
    this.spot.heading += wrapAngle(heading - this.spot.heading) * (1 - Math.exp(-4.5 * dt));
  }

  headingTo(at) {
    const { x, z } = this.grove.root.worldToLocal(at.clone());
    return Math.atan2(x - this.spot.x, z - this.spot.z);
  }

  get listener() {
    return this.isShown ? this.viewpoint : v3(this.player.x, 1.4, this.player.z);
  }

  comes(dt) {
    if (this.isGiftWatched) return;
    if (!this.goOn(dt)) return;
    this.turnTo(this.headingTo(this.listener), dt);
    if (!this.maySpeak || Math.abs(wrapAngle(this.headingTo(this.listener) - this.spot.heading)) > 0.3) return;
    this.state = 'greets';
    this.surprises.found.add('hiievana');
    const hello = this.visits ? HELLO_AGAIN[(this.visits - 1) % HELLO_AGAIN.length] : HELLO;
    this.visits++;
    this.tell([hello, ABOUT_GIFT[this.gift], ASK], () => this.askWish());
  }

  greets(dt) {
    this.goOn(dt);
    this.turnTo(this.headingTo(this.listener), dt);
    if (this.speedOfCar < STANDS_STILL) {
      // A honk has cut him short.
      if (!this.talk.isGoing && !this.isAsking && this.maySpeak) this.askWish();
      return;
    }
    if (this.isAsking) this.stopAsking();
    if (this.distance > NEAR) this.leave();
  }

  tell(lines, onEnd) {
    this.talk.tell(lines.map((says) => ({ by: this.voice, says })), onEnd);
  }

  askWish() {
    if (!this.isNear) {
      this.leave();
      return;
    }
    this.isAsking = true;
    this.game.say(...quoted(ASK), 60);
    this.choice.ask(WISHES.map(({ says }) => says), (index) => {
      this.isAsking = false;
      this.game.messageUntil = 0;
      this.grant(WISHES[index]);
    });
  }

  stopAsking() {
    this.isAsking = false;
    this.choice.close();
    this.game.messageUntil = 0;
  }

  grant({ answer, brings }) {
    this.state = 'ties';
    this.tiedFor = 0;
    this.isTied = false;
    this.walk(TO_BRANCH);
    this.tell([answer], () => this[brings]());
  }

  snow() {
    this.village.weather.bring('snow', SNOWFALL_LASTS);
  }

  stars() {
    this.village.weather.bring('clear', SNOWFALL_LASTS);
    this.village.nightSky.expectLights(4);
    this.village.nightSky.shootStar(6);
  }

  quiet() {
    this.sound.hushMusic(QUIET_LASTS);
  }

  bell() {
    this.sound.farBell();
  }

  ties(dt) {
    if (!this.goOn(dt)) return;
    this.turnTo(this.headingTo(this.grove.tie), dt);
    this.tiedFor += dt;
    if (this.tiedFor > TIED_AFTER && !this.isTied) this.tie();
    if (this.tiedFor < TIES_FOR || this.talk.isGoing) return;
    this.tell([GOODBYE]);
    this.leave();
  }

  tie() {
    this.isTied = true;
    remember(RIBBONS, this.ribbons + 1);
    this.grove.showRibbons(this.ribbons);
    this.sound.card();
    this.surprises.found.add('ribbon');
    this.village.passenger.perform('joy');
  }

  leave() {
    this.state = 'goes';
    this.isContent = true;
    this.walk(TO_OAK);
  }

  goes(dt) {
    if (this.goOn(dt)) this.hide();
  }

  hide() {
    this.talk.stop();
    this.state = 'hidden';
    this.speed = 0;
    this.old.root.visible = false;
  }

  show(dt, distance) {
    const { old, spot, grove } = this;
    old.root.visible = true;
    old.person.placeAt(spot.x, grove.groundAt(spot.x, spot.z), spot.z, spot.heading);
    old.root.updateMatrixWorld(true);
    const isTying = this.state === 'ties' && !this.steps.length && this.tiedFor < TIES_FOR;
    const isTalking = this.state === 'greets';
    const turn = isTalking ? clamp(wrapAngle(this.headingTo(this.listener) - spot.heading), -1, 1) : 0;
    const free = isTying ? old.person.reachFor(1, grove.tie, 0.2) : AT_EASE.arms[1];
    old.person.wanted = { ...AT_EASE, lean: isTying ? -0.04 : 0.09, nod: isTying ? -0.42 : 0.02, turn, arms: [old.person.reachFor(0, old.grip, 0.35), free] };
    const isStep = old.person.update(dt, this.speed);
    old.stride(dt, this.speed);
    if (isStep) {
      const at = grove.root.localToWorld(v3(spot.x, 0, spot.z));
      this.village.wildlife.tracks.stampPrint(at.x, at.z, spot.heading + GROVE.yaw, 0.28, 0.12);
    }
    const { limelight } = this.village;
    if (distance > SHINES_WITHIN) return;
    if (this.isGiftWatched) {
      limelight.askForLamp(this, { position: this.aboveGift, color: GLOW_ON_GIFT.color.clone().multiplyScalar(Math.sin(Math.PI * (this.clock - this.givenAt) / GIFT_WATCHED) ** 0.5), distance });
      return;
    }
    limelight.askForLamp(this, { position: old.lightAt, color: LANTERN_LIGHT.clone().multiplyScalar(flickerOf(this.clock)), distance });
    limelight.askForShadow(this, { ...CASTS, root: old.root, distance });
  }

  // Horses had to go past in hobbles, or they went lame.
  watchHobbles(dt) {
    const isStillToHear = this.inHobbles >= HOBBLED_FOR && this.distance < CALLS_AFTER;
    if (this.distance > NEAR && !isStillToHear) {
      this.inHobbles = 0;
      return;
    }
    if (this.player.handbrake) this.inHobbles += this.speedOfCar * dt;
    if (this.inHobbles < HOBBLED_FOR || this.hasRemarked || !this.maySpeak) return;
    this.hasRemarked = true;
    this.surprises.found.add('hobbled');
    this.say(HOBBLED);
  }

  say(line) {
    this.talk.stop();
    this.sound.mumble(3 + Math.round(line[0].length / 9), PITCH);
    this.game.say(...(this.isOut ? quoted : fromBehindOak)(line), LINE_STAYS);
  }

  // Everything that has gathered on the branches comes down.
  hearHorn() {
    if (this.distance > HEARS_HORN_WITHIN || this.game.isTalking || this.choice.isOpen) return false;
    const { horn } = this.village;
    this.grove.shed();
    this.shedAt = this.clock;
    for (const tree of this.grove.neighbours) horn.dropSnow(tree);
    this.sound.thump(1.4);
    this.isSnowFalling = true;
    this.say(NO_HONKING);
    return true;
  }

  watchSnowFall() {
    if (!this.isSnowFalling || this.clock - this.shedAt < AIR_IS_FULL_AFTER) return;
    this.isSnowFalling = false;
    this.surprises.found.add('grove snow');
  }

  get isShedding() {
    return this.clock - this.shedAt < SHEDDING_WATCHED;
  }

  get isGiftWatched() {
    return this.clock - this.givenAt < GIFT_WATCHED;
  }

  get aboveGift() {
    return this.lying.getWorldPosition(v3()).add(v3(0, GLOW_ON_GIFT.above, 0)).lerp(this.viewpoint, GLOW_ON_GIFT.towardsViewer);
  }

  get view() {
    if (this.isAsking) return 'asking';
    if (this.isGiftWatched) return 'gift';
    if (this.isShedding) return 'shed';
    return { hidden: 'knock', goes: 'comes' }[this.state] ?? this.state;
  }

  get isShown() {
    return this.isNear && (this.isOut || this.isShedding || this.clock - this.knockedAt < KNOCK_WATCHED);
  }

  get viewpoint() {
    const { x, z, yaw } = this.player;
    const car = { box: true, x, z, yaw, hx: 0.95, hz: 2.0 };
    const places = SEEN_FROM.map((at) => this.grove.root.localToWorld(at.clone()));
    return places.find((at) => distanceToObstacle(car, at.x, at.z) > KEEPS_OFF_CAR) ?? places.at(-1);
  }

  get attraction() {
    if (!this.isShown) return null;
    const { at, size } = LOOKS[this.view];
    return Object.assign(this.grove.root.localToWorld(at.clone()), { size, viewpoint: this.viewpoint });
  }

  placeOf(find) {
    if (find === 'hobbled') return this.carAndOak;
    if (!PICTURES[find]) return null;
    const { at, height } = PICTURES[find];
    return Object.assign(this.grove.root.localToWorld(at.clone()), { height, viewpoint: this.viewpoint });
  }

  get carAndOak() {
    const { height, back, above, aim, towardsOak } = CAR_AND_OAK;
    const car = v3(this.player.x, 0, this.player.z);
    const oak = this.grove.oak.getWorldPosition(v3()).setY(0);
    const away = car.clone().sub(oak).normalize();
    const viewpoint = car.clone().addScaledVector(away, back);
    viewpoint.y = groundHeight(viewpoint.x, viewpoint.z) + above;
    const middle = car.lerp(oak, towardsOak);
    return Object.assign(middle.setY(groundHeight(middle.x, middle.z) + aim), { height, viewpoint });
  }

  get spectacle() {
    const { distance } = this;
    if (distance > 30) return [];
    const { x, z } = this.grove.oak.getWorldPosition(v3());
    return [{ x, z, distance, seen: distance < 22, isHushed: this.isOut }];
  }
}
