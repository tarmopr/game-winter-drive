import * as THREE from 'three';
import { BogKing } from './bogKing.js';
import { POOLS, bogDistance } from './bogLand.js';
import { BogLights } from './bogLights.js';
import { GONE, KING, LIGHTS_LEAD, LIGHTS_SHY, RADIO_UP, ROWED } from './bogWords.js';
import { bogTrack, groundHeight, nearestOnRoad } from './layout.js';
import { BRIDGE, LightBridge, bridgeHeight } from './lightBridge.js';
import { OvenForks } from './ovenForks.js';
import { v3 } from './sculpt.js';
import { nearby } from './tailor.js';
import { Talk } from './talk.js';
import { BOG_POLKA, secondsOf } from './tunes.js';
import { clamp, smoothstep } from './util.js';

const POOL = POOLS[3];
const GOAL = 131;
const METRE = 1.05;
const LEADS_BY = 14;
const DARK_FOR = 2;
const FOUND_AFTER = 5;
const NOTICED_AFTER = 7;
const ARRIVED = 9;
const STANDS_STILL = 0.6;
const LEFT_BEHIND = 34;
const FORGETS_BEYOND = 90;
const LINE_STAYS = 5.5;
const PITCH = 62;
const KING_AT = { x: -4.85, z: 0.75, facing: 0.42 };
const SITS_WIDE = 0.42;
const BUILDS = { seconds: 2.6, fades: 0.7 };
const RISES = { after: 1.6, seconds: 1.8, from: -1.45 };
const FORKS_AFTER = 2.6;
const BOWS_FOR = 2.6;
const ROWS = { strokes: 3, seconds: 2.3, quake: 0.105 };
const PICTURE_AFTER = 5.5;
const GUIDE = new THREE.Color(0.5, 2.6, 2.2);
const CASTS = { centre: v3(0, 0.45, -0.02), half: v3(0.36, 0.42, 0.30), distance: 5 };
const SPRAY = { at: v3(0.30, 0.10, 0.62), drops: 9 };
const GLOW = new THREE.Color(3.6, 9.0, 7.6);
const LOOKS = {
  ball: { at: v3(-0.45, 0.95, 0), size: 3.5, height: 3.2, from: v3(-0.9, 2.2, 8.0), lamp: v3(-3.2, 2.0, 2.8) },
  king: { at: v3(-4.7, 1.02, 0.7), size: 1.0, height: 1.9, from: v3(-3.0, 1.45, 4.4), lamp: v3(-3.5, 1.9, 2.9) },
};

const PICTURES = { 'bog ball': LOOKS.ball, 'rowed bog': LOOKS.king };

// Follow the lights with your own switched off, and they take you to a dance.
export class BogBall {
  constructor(scene, village) {
    const { physics, game, sound, surprises, radio, puffs, sparks, limelight, passenger } = village;
    Object.assign(this, { village, car: physics, game, sound, surprises, radio, puffs, sparks, limelight, passenger });
    this.lights = new BogLights(scene);
    this.bridge = new LightBridge();
    this.forks = nearby(POOL, () => new OvenForks());
    this.king = nearby(POOL, () => new BogKing());
    this.root = new THREE.Group();
    const { samples } = bogTrack;
    this.root.position.set(POOL.x, POOL.level, POOL.z);
    this.root.rotation.y = Math.atan2(samples[GOAL].x - POOL.x, samples[GOAL].z - POOL.z);
    this.root.updateMatrixWorld(true);
    const seat = this.root.localToWorld(v3(KING_AT.x, 0, KING_AT.z));
    this.seat = groundHeight(seat.x, seat.z) - POOL.level - 0.07;
    const across = this.root.rotation.y + KING_AT.facing;
    const beside = (metres) => groundHeight(seat.x + Math.cos(across) * metres, seat.z - Math.sin(across) * metres);
    this.king.root.rotation.z = Math.atan((beside(SITS_WIDE) - beside(-SITS_WIDE)) / (2 * SITS_WIDE));
    this.root.add(this.bridge.root, this.forks.root, this.king.root);
    scene.add(this.root);
    this.talk = new Talk(village);
    this.voice = { name: 'Sookuningas', pitch: PITCH, person: this.king };
    this.clock = 0;
    this.reset();
  }

  reset() {
    this.clearAway();
    Object.assign(this, { darkFor: 0, brightFor: 0, isOver: false, hasNoticed: false, hasLed: false });
  }

  // At once, because nobody is there to see it.
  clearAway() {
    this.leave();
    this.built = 0;
    this.bridge.update(this.clock, 0, 0);
    this.lights.hide();
  }

  save() {
    return { isOver: this.isOver };
  }

  restore({ isOver }) {
    this.isOver = isOver;
  }

  get roots() {
    return [this.bridge.root, this.forks.root, this.king.root, ...this.lights.lights.map(({ flare }) => flare)];
  }

  get isOn() {
    return this.state !== 'quiet';
  }

  get speed() {
    return Math.hypot(this.car.vx, this.car.vz);
  }

  get distance() {
    return Math.hypot(this.car.x - POOL.x, this.car.z - POOL.z);
  }

  get maySpeak() {
    const { game, choice, chauffeur, stroll } = this.village;
    return ['driving', 'finished'].includes(game.state) && !game.isWrappingUp && !game.isTalking && !choice.isOpen && !chauffeur.isDriving && !stroll.isGoing;
  }

  update(dt, headlights) {
    this.clock += dt;
    this.talk.update();
    if (this.distance > FORGETS_BEYOND) {
      if (this.built || this.lights.leader.flare.visible) this.clearAway();
      return;
    }
    const isOnBog = bogDistance(this.car.x, this.car.z) < 0;
    this.darkFor = isOnBog && !headlights ? this.darkFor + dt : 0;
    this.brightFor = isOnBog && headlights ? this.brightFor + dt : 0;
    this.since += dt;
    this.built = clamp(this.built + (this.isOn ? dt / BUILDS.seconds : -dt / BUILDS.fades), 0, 1);
    this[this.state](dt);
    if (this.isOn && headlights) this.vanish();
    else if (this.isOn && this.distance > LEFT_BEHIND) this.leave();
    this.lights.update(dt, this.car, headlights);
    this.bridge.update(this.clock, this.built, this.heave?.height ?? 0);
    if (this.isOn) this.perform(dt);
  }

  // Nobody is dancing.
  quiet() {
    if (this.brightFor > NOTICED_AFTER && !this.hasNoticed && !this.surprises.found.has('bog lights') && this.maySpeak) {
      this.hasNoticed = true;
      this.game.say(...LIGHTS_SHY, LINE_STAYS);
    }
    if (this.darkFor < DARK_FOR || this.village.game.race) {
      this.lights.call([]);
      return;
    }
    if (this.darkFor > FOUND_AFTER) this.surprises.found.add('bog lights');
    if (this.isOver) return;
    this.lead();
    if (!this.hasLed && this.speed > STANDS_STILL && this.maySpeak) {
      this.hasLed = true;
      this.game.say(...LIGHTS_LEAD, LINE_STAYS);
      this.passenger.perform('perk');
    }
    if (this.distance < Math.hypot(ARRIVED, 12) && Math.abs(this.whereabouts - GOAL) * METRE < ARRIVED && this.speed < STANDS_STILL && this.maySpeak) this.begin();
  }

  get whereabouts() {
    return nearestOnRoad(bogTrack, this.car.x, this.car.z).index;
  }

  // The first one stays just ahead of the car and waits when it falls behind. The others gather where it is going.
  lead() {
    const at = this.whereabouts;
    const left = Math.abs(GOAL - at);
    const { x, z } = bogTrack.samples[Math.round(at + Math.sign(GOAL - at) * Math.min(left, LEADS_BY / METRE))];
    const first = left * METRE > ARRIVED ? v3(x, groundHeight(x, z) + 0.75, z) : this.onBridge(0, 3.4, 0.2);
    this.limelight.askForLamp(this, { position: this.lights.leader.flare.position, color: GUIDE, distance: LEADS_BY });
    this.lights.call([first, ...Array.from({ length: this.lights.count - 1 }, (_, i) => this.onBridge((i / (this.lights.count - 2)) * 2 - 1, i % 2 ? 0.78 : -0.78, 1.35))]);
  }

  onBridge(along, z, above) {
    return this.root.localToWorld(v3(along * BRIDGE.half, bridgeHeight(along) + above, z));
  }

  turnTo(state) {
    this.state = state;
    this.since = 0;
  }

  begin() {
    this.turnTo('gathers');
    this.hasForks = false;
    this.lights.call(Array.from({ length: this.lights.count }, (_, i) => this.onBridge((i / (this.lights.count - 1)) * 2 - 1, i % 2 ? 0.78 : -0.78, 1.35)));
    this.king.root.visible = true;
    this.sound.sparkle(0.05);
    this.sound.bubbleBursts(0.4);
  }

  gathers() {
    if (this.since > FORKS_AFTER && !this.hasForks) {
      this.hasForks = true;
      this.forks.gather();
      this.passenger.perform('startle');
    }
    if (!this.hasForks || !this.forks.areInPlace || !this.maySpeak) return;
    const lines = this.surprises.found.has('bog ball') ? KING.helloAgain : KING.hello;
    this.turnTo('waits');
    this.say(lines);
  }

  say(lines, onEnd) {
    this.talk.tell(lines.map((says) => ({ by: this.voice, says })), onEnd);
  }

  waits() {}

  get deed() {
    return this.state === 'waits' && !this.talk.isGoing && this.speed < STANDS_STILL ? { says: RADIO_UP, does: () => this.strikeUp() } : null;
  }

  strikeUp() {
    this.turnTo('dances');
    this.radio.playTune(BOG_POLKA);
    this.passenger.perform('joy');
  }

  get beat() {
    return Math.max(0, this.since - 0.3) / BOG_POLKA.beat / 2;
  }

  dances() {
    if (this.since > PICTURE_AFTER) this.surprises.found.add('bog ball');
    if (this.since < secondsOf(BOG_POLKA) + 0.4) return;
    this.turnTo('bows');
  }

  bows() {
    if (this.since < BOWS_FOR || this.talk.isGoing || !this.maySpeak) return;
    this.turnTo('thanks');
    this.say([KING.thanks, KING.rows], () => this.turnTo('rows'));
  }

  thanks() {
    if (!this.talk.isGoing && this.maySpeak) this.turnTo('rows');
  }

  // Up to 1 when the oar is pulled, down to -1 when it goes back.
  get stroke() {
    return this.state === 'rows' ? Math.sin((this.since / ROWS.seconds) * Math.PI * 2 - Math.PI / 2) : 0;
  }

  // How the ground heaves, and from where.
  get heave() {
    if (this.state !== 'rows') return null;
    const { x, z } = this.king.root.getWorldPosition(v3());
    return { x, z, height: ROWS.quake * smoothstep(0, 1.5, this.since) };
  }

  rows() {
    const pulled = Math.floor(this.since / ROWS.seconds + 0.25);
    if (pulled !== this.pulled) {
      this.pulled = pulled;
      this.sound.bogSways(1);
      this.sound.creak(0.2);
      this.spray();
    }
    if (this.since > ROWS.seconds) this.surprises.found.add('rowed bog');
    if (this.since < ROWS.strokes * ROWS.seconds) return;
    this.isOver = true;
    this.goHome();
    this.game.say(...ROWED, LINE_STAYS);
  }

  // The snow that the blade brings up.
  spray() {
    const { x, y, z } = this.king.root.localToWorld(SPRAY.at.clone());
    for (let i = 0; i < SPRAY.drops; i++) this.puffs.emit({ x, y, z }, { x: (Math.random() - 0.5) * 1.6, y: 1.0 + Math.random(), z: (Math.random() - 0.5) * 1.6 }, { size: 0.06, growth: 0.5, life: 0.7, alpha: 0.3, gravity: 3 });
  }

  goHome() {
    this.sound.sparkle(0.05);
    for (const { root } of this.forks.dancers) this.sparkle(root.getWorldPosition(v3()));
    this.sound.plunge();
    this.leave();
  }

  sparkle({ x, y, z }) {
    for (let i = 0; i < 7; i++) this.sparks.emit({ x, y: y + 0.4 + Math.random() * 0.5, z }, { x: (Math.random() - 0.5) * 1.2, y: 0.8 + Math.random(), z: (Math.random() - 0.5) * 1.2 }, { size: 0.018 + Math.random() * 0.02, life: 0.7 + Math.random() * 0.6 });
  }

  // They cannot stand headlights.
  vanish() {
    this.sound.whoosh();
    for (const { root } of this.forks.dancers) {
      const { x, y, z } = root.getWorldPosition(v3());
      this.puffs.emit({ x, y: y + 0.4, z }, { x: 0, y: 0.5, z: 0 }, { size: 0.25, growth: 1.1, life: 0.9, alpha: 0.25, gravity: -0.1 });
    }
    this.leave();
    this.game.say(...GONE, LINE_STAYS);
  }

  leave() {
    if (this.state === 'dances') this.radio.sendGuestHome();
    this.talk.stop();
    this.turnTo('quiet');
    this.king.root.visible = this.forks.root.visible = false;
    this.king.expression.isTalking = false;
    this.lights.call([]);
  }

  // Each honk makes all of them jump at once, and the king shuts his eyes.
  hearHorn() {
    if (!this.isOn) return false;
    if (this.hasForks) this.forks.leap();
    this.king.blink();
    return true;
  }

  perform(dt) {
    const { state, king, since } = this;
    const risen = state === 'gathers' ? smoothstep(RISES.after, RISES.after + RISES.seconds, since) : 1;
    king.root.position.set(KING_AT.x, this.seat + RISES.from * (1 - risen), KING_AT.z);
    king.root.rotation.y = KING_AT.facing;
    const isDancing = state === 'dances';
    const isRowing = state === 'rows';
    king.update(dt, { turn: this.talk.isGoing ? 0.45 : isDancing || state === 'bows' ? -0.55 : 0.2 * Math.sin(this.clock * 0.5), beat: isDancing ? this.beat : null, stroke: isRowing ? this.stroke : null, weary: isRowing ? 0.10 : 0.30 });
    const manner = { gathers: 'comes', waits: 'waits', dances: 'dances', bows: 'bows', thanks: 'waits', rows: 'holds' }[state];
    this.forks.update(dt, this.clock, manner, { beat: this.beat, stroke: this.stroke });
    this.limelight.askForShadow(this, { ...CASTS, root: king.root });
    this.limelight.askForLamp(this, { position: this.root.localToWorld(this.shot.lamp.clone()), color: GLOW.clone().multiplyScalar(this.built), distance: Math.min(this.distance, 6) });
  }

  get isKingShown() {
    return this.isOn && (this.talk.isGoing || (this.state === 'rows' && this.since < ROWS.seconds));
  }

  get shot() {
    return this.isKingShown ? LOOKS.king : LOOKS.ball;
  }

  get view() {
    return this.viewOf(this.shot);
  }

  viewOf({ at, size, from }) {
    const drift = v3(0.7 * Math.sin(this.clock * 0.21) + 0.16 * this.stroke, 0.15 * Math.sin(this.clock * 0.17) + 0.13 * this.stroke, 0);
    const viewpoint = this.root.localToWorld(from.clone().add(drift));
    viewpoint.y = Math.max(viewpoint.y, groundHeight(viewpoint.x, viewpoint.z) + 0.9);
    return Object.assign(this.root.localToWorld(at.clone()), { size, viewpoint });
  }

  get attraction() {
    return this.isOn && this.since + (this.state === 'gathers' ? 0 : 9) > 0.5 ? this.view : null;
  }

  get spectacle() {
    const isLeading = this.darkFor > DARK_FOR && !this.isOver;
    return this.isOn || isLeading ? [{ x: POOL.x, z: POOL.z, distance: this.distance, height: 1.4, seen: true, isHushed: true }] : [];
  }

  placeOf(find) {
    const shot = PICTURES[find];
    return shot ? Object.assign(this.viewOf(shot), { height: shot.height }) : null;
  }
}
