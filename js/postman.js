import * as THREE from 'three';
import { Cyclist } from './cyclist.js';
import { distanceToObstacle } from './colliders.js';
import { driveHeight, houses } from './layout.js';
import { villageMaterial } from './lighting.js';
import { closedRound } from './roadNet.js';
import { Figure } from './sculpt.js';
import { Talk } from './talk.js';
import { BLESS, BLESSED, CURES, HANDS_OVER_LETTER, HAS_CLEAR_NOSE, HEALTHY, HEARS_ANSWER, HELLO, IN_THE_SNOW, NEWS_AT_DOORS, OPENS_LETTER, SNEEZE, STILL_ILL, TAKES, throughBlockedNose } from './postmanWords.js';
import { flickerOf } from './stormLantern.js';
import { clamp, damp, lerp } from './util.js';

// Once round the main road, then along the western lane and round the rest of it. He keeps close to the snow.
const OUT_OF_THE_WAY = 90;
const ROUND = closedRound(['metsa', 'lounatalu', 'kuuse', 'oja', 'metsa', 'lounatalu', 'kuuse', 'lepa', 'vana', 'korts'], { main: 2.10, lane: 1.42 });
const IN_BED_ON = 'post';
const LOOKS = { skin: [0.53, 0.29, 0.21], hair: [0.20, 0.17, 0.14], cut: 'thinning', whiskers: 'moustache', whiskerColor: [0.26, 0.22, 0.17], brow: [0.17, 0.14, 0.11], browWeight: 1.3, browLift: 0.002, width: 0.97, jaw: 0.95, nose: 1.75, cheeks: 0.7, smile: 0.3, blush: 0.35, coldNose: 0.85 };
const OUTFIT = { cloth: [0.075, 0.115, 0.23], trim: [0.042, 0.064, 0.14], mitten: [0.30, 0.29, 0.27], trousers: [0.060, 0.066, 0.085], hat: 'ushanka', hatColor: [0.062, 0.094, 0.19], hatBand: [0.30, 0.27, 0.235], scarf: [[0.44, 0.09, 0.07], [0.58, 0.54, 0.46]], length: 0.09, belly: 0.02, buttons: [0.62, 0.42, 0.10], looks: LOOKS };
const PITCH = 150;

const [RIDES, PUSHES, GAINS, BRAKES] = [3.3, 1.35, 0.9, 1.6];
const TOO_STEEP = { from: 0.043, until: 0.030, ahead: 3 };
const DRAWN_WITHIN = 120;
const [SHINES_WITHIN, SHADOW_WITHIN] = [60, 60];
const TALKS_WITHIN = 7.5;
const NOTICES_WITHIN = 24;
const HEARS_HORN_WITHIN = 30;
const HAILED_FOR = 12;
const STOPS_BY_BONNET = 1.9;
const STOOD_FOR = 0.6;
const WAITS_WITH_YOU = 24;
const HAS_MORE_TO_SAY = 8;
const SAYS_AT_MOST = 2;
const TALKS_AGAIN_AFTER = 75;
const GOES_ON_WITHOUT_YOU = 13;
const [EXPLAINS_WITHIN, EXPLAINS_FOR] = [48, 9];
const SNEEZES_EVERY = [13, 24];
const SNEEZE_HEARD_WITHIN = 34;
const BLESSED_WITHIN = 18;
const BLESSED_FOR = 6;
const OUT_ON_THE_BANK = 0.75;
const DIVES = { before: 1.15, when: 1.35, faster: 2.8, aside: 1.5, lies: 2.6, rises: 0.95 };
const SEES_AHEAD = 7;
const GOES_ROUND = [0, 0.55, -1.7, -2.6, -3.4];
const NEEDS_ROOM = 0.55;
const DRIVES = 0.6;
const [LAMP_COLOR, GLOW] = [new THREE.Color(3.0, 2.5, 1.7), 0.18];
const BEAM = { ahead: 2.2, up: 0.3 };
// Where its light seems to come from: a little higher and farther ahead than the flame, or it would only reach his knees.
const LANTERN = { ahead: 0.62, up: 0.60, strength: 1.75 };
const PALER = new THREE.Color(2.2, 1.85, 1.35);
const CASTS = { centre: new THREE.Vector3(0, 0.95, -0.24), half: new THREE.Vector3(0.17, 0.60, 0.22) };
// Whichever is not inside the car.
const SEEN_FROM = [[1.05, 1.42, 1.70], [0.20, 1.42, 1.95], [-1.05, 1.45, 1.70], [-1.5, 1.5, 0.9]].map((at) => new THREE.Vector3(...at));
const KEEPS_OFF_CAR = 0.45;
const [FACE_FILLS, LETTER_FILLS] = [0.47, 0.56];
const LETTER_BELOW_FACE = 0.13;
const AT_DOORS = { letter: 'vana', reply: 'metsa' };
const NECK_TURNS = 1.25;

// Yellow at the edges, and with a stamp that no longer pays for anything.
function letterFrom1987() {
  const letter = new Figure();
  const lay = (width, height, x, y, z, color) => letter.add(new THREE.BoxGeometry(width, height, 0.0025).translate(x, y, z), color);
  lay(0.200, 0.132, 0, 0, 0, [0.40, 0.29, 0.14]);
  lay(0.188, 0.121, 0, 0, 0.0008, [0.66, 0.55, 0.36]);
  lay(0.030, 0.038, 0.074, 0.036, 0.0020, [0.42, 0.06, 0.05]);
  lay(0.018, 0.024, 0.074, 0.036, 0.0026, [0.62, 0.50, 0.32]);
  for (const [width, y] of [[0.070, 0.002], [0.092, -0.018], [0.050, -0.038]]) lay(width, 0.0055, 0.012, y, 0.0018, [0.05, 0.07, 0.17]);
  return letter.build(villageMaterial({ vertexColors: true, roughness: 0.9 }, { wrap: 0.3, ambient: 1.6 }));
}

const between = ([least, most]) => lerp(least, most, Math.random());
const homeOf = new Map(houses.map((house) => [house.id, house]));

// He has only been talked about so far. He has a cold, a bicycle, and a letter that has been on its way since 1987.
export class Postman {
  constructor(scene, village) {
    Object.assign(this, { village, game: village.game, sound: village.sound, player: village.physics, grid: village.physics.grid });
    this.cyclist = new Cyclist(village, OUTFIT);
    this.root = this.cyclist.root;
    this.talk = new Talk(village);
    this.letter = letterFrom1987();
    this.voice = { name: 'Postiljon', pitch: PITCH, person: this.cyclist.rider };
    this.body = { x: 0, z: 0, r: 0.42, kind: 'soft', pace: 0, isOvertaken: true };
    this.glow = { position: new THREE.Vector3(0, -99, 0), color: new THREE.Color(0, 0, 0) };
    village.post.lamps.push(this.glow);
    village.surprises.news.push((id) => this.newsAt(id));
    scene.add(this.root);
    this.clock = 0;
    this.reset();
  }

  reset() {
    this.talk.stop();
    this.isWell = false;
    this.wasSettled = this.stage === 'settled';
    this.metres = Math.random() * ROUND.length;
    this.speed = this.aside = this.light = this.stoodFor = 0;
    this.told = { ill: 0, well: 0, blessed: 0, fallen: 0 };
    this.isPushing = this.hasMet = false;
    this.cyclist.holdUp(null);
    this.saidHere = this.explainsUntil = this.risesUntil = 0;
    this.liesUntil = this.hailedUntil = this.talksAgainAt = this.leavesAt = this.blessableUntil = 0;
    this.sneezesAt = this.clock + between(SNEEZES_EVERY);
    this.hasBurst = true;
    this.curedWith = null;
    this.place();
  }

  save() {
    const { metres, isWell, told, hasMet, curedWith } = this;
    return { metres, isWell, told, hasMet, curedWith };
  }

  restore({ metres, isWell, told, hasMet, curedWith }) {
    Object.assign(this, { metres, isWell, told, hasMet, curedWith });
    this.place();
  }

  // How far the letter has come. It takes as many evenings as it takes.
  get stage() {
    const { found } = this.village.album ?? { found: new Set() };
    if (found.has('answer')) return 'settled';
    if (found.has('letter from 1987')) return 'reply';
    return found.has('cure') ? 'letter' : 'none';
  }

  get isInBed() {
    return this.village.evenings.evening?.name === IN_BED_ON;
  }

  get distance() {
    return Math.hypot(this.player.x - this.spot.x, this.player.z - this.spot.z);
  }

  get hasTime() {
    const { game, choice, chauffeur, stroll } = this.village;
    return ['driving', 'finished'].includes(game.state) && !game.isWrappingUp && !choice.isOpen && !chauffeur.isDriving && !stroll.isGoing;
  }

  get maySpeak() {
    return this.hasTime && !this.game.isTalking && !this.talk.isGoing;
  }

  get isLying() {
    return this.clock < this.liesUntil;
  }

  // In the snow, or not yet in the saddle again.
  get isDown() {
    return this.clock < this.risesUntil;
  }

  get isStopped() {
    return this.speed < 0.05;
  }

  place() {
    this.spot = this.spotAt(this.metres, this.aside);
    this.cyclist.appearAt(this.spot);
  }

  // While nobody looks: far enough along his round to be out of the way.
  rideOnUnseen() {
    while (this.distance < OUT_OF_THE_WAY) {
      this.metres += OUT_OF_THE_WAY / 2;
      this.aside = 0;
      this.place();
    }
  }

  spotAt(metres, aside) {
    const at = ROUND.pose(((metres % ROUND.length) + ROUND.length) % ROUND.length);
    return { x: at.x - at.tz * aside, z: at.z + at.tx * aside, heading: Math.atan2(at.tx, at.tz) };
  }

  update(dt) {
    this.clock += dt;
    this.grid.remove(this.body);
    this.answerDoors();
    this.talk.update();
    if (this.isInBed) {
      this.hide();
      return;
    }
    this.stoodFor = Math.hypot(this.player.vx, this.player.vz) < 0.5 ? this.stoodFor + dt : 0;
    this.dive();
    const rolled = this.ride(dt);
    if (this.isTelling && this.distance > GOES_ON_WITHOUT_YOU) this.breakOff();
    this.root.visible = this.distance < DRAWN_WITHIN;
    if (!this.root.visible) {
      this.glow.color.setScalar(0);
      return;
    }
    this.converse();
    this.catchCold();
    this.show(dt, rolled);
    if (this.isDown) return;
    Object.assign(this.body, { x: this.spot.x, z: this.spot.z, pace: this.speed });
    this.grid.add(this.body);
  }

  hide() {
    this.root.visible = false;
    this.glow.color.setScalar(0);
  }

  // Along the edge of the road, on foot where it is steep, and round whatever stands in the way.
  ride(dt) {
    const slope = this.slopeAhead;
    this.isPushing = this.aside > OUT_ON_THE_BANK || slope > (this.isPushing ? TOO_STEEP.until : TOO_STEEP.from);
    const { way, isFree } = this.wayRound();
    const wanted = this.isDown || !isFree ? 0 : Math.min(this.isPushing ? PUSHES : RIDES, this.fastestToCompany);
    this.speed = clamp(wanted, this.speed - (this.isDown ? 9 : BRAKES) * dt, this.speed + GAINS * dt);
    const rolled = this.speed * dt;
    this.metres = (this.metres + rolled) % ROUND.length;
    const before = this.aside;
    this.aside = this.isDown ? damp(this.aside, DIVES.aside, 7, dt) : clamp(way, this.aside - 0.28 * rolled, this.aside + 0.28 * rolled);
    const at = this.spotAt(this.metres, this.aside);
    const drifts = rolled > 1e-4 && !this.isDown ? Math.atan2(this.aside - before, rolled) : 0;
    this.spot = { ...at, heading: at.heading - drifts };
    return rolled;
  }

  get slopeAhead() {
    const [here, there] = [this.spotAt(this.metres - 1, 0), this.spotAt(this.metres + TOO_STEEP.ahead, 0)];
    return (driveHeight(there.x, there.z) - driveHeight(here.x, here.z)) / (TOO_STEEP.ahead + 1);
  }

  wayRound() {
    const free = GOES_ROUND.find((way) => this.isFreeAlong(way));
    return free === undefined ? { way: this.aside, isFree: false } : { way: free, isFree: true };
  }

  // Whatever drives will be gone before he gets there. He keeps to his edge and lets it pass.
  isFreeAlong(way) {
    const { player } = this;
    const isParked = Math.hypot(player.vx, player.vz) < DRIVES;
    for (let ahead = 1; ahead < SEES_AHEAD; ahead++) {
      const aside = this.aside + clamp(way - this.aside, -0.28 * ahead, 0.28 * ahead);
      const { x, z } = this.spotAt(this.metres + ahead, aside);
      if (isParked && distanceToObstacle({ box: true, x: player.x, z: player.z, yaw: player.yaw, hx: 0.80, hz: 1.88 }, x, z) < NEEDS_ROOM) return false;
      if (this.grid.near(x, z).some((one) => one !== this.body && one.kind !== 'brush' && !(one.pace > DRIVES) && distanceToObstacle(one, x, z) < NEEDS_ROOM)) return false;
    }
    return true;
  }

  // He stops beside a car that waits for him, and stays while there is something to talk about.
  get fastestToCompany() {
    if (!this.keepsCompany) return Infinity;
    const { x, z } = this.player;
    const at = this.spotAt(this.metres, 0);
    const ahead = (x - at.x) * Math.sin(at.heading) + (z - at.z) * Math.cos(at.heading);
    const left = ahead + STOPS_BY_BONNET * Math.sign(Math.cos(this.player.yaw - at.heading));
    if (left < -4) return this.clock < this.hailedUntil ? 0 : Infinity;
    return Math.sqrt(2 * 0.9 * Math.max(0, left));
  }

  get keepsCompany() {
    if (this.clock < this.hailedUntil && this.distance < HEARS_HORN_WITHIN) return true;
    if (this.stoodFor < STOOD_FOR || this.distance > NOTICES_WITHIN) return false;
    if (this.talk.isGoing || this.clock < this.leavesAt) return true;
    return this.clock > this.talksAgainAt;
  }

  converse() {
    const isBeside = this.isStopped && this.stoodFor > STOOD_FOR && this.distance < TALKS_WITHIN && !this.isDown;
    if (!isBeside || !this.maySpeak) return;
    if (this.curedWith) {
      this.recover();
      return;
    }
    if (this.clock < this.talksAgainAt) return;
    this.village.surprises.found.add('postman');
    if (this.clock > this.leavesAt) this.saidHere = 0;
    this.saidHere++;
    this.tell(this.nextLines(), () => {
      const isDone = this.saidHere >= SAYS_AT_MOST;
      this.leavesAt = this.clock + (isDone ? HAS_MORE_TO_SAY : WAITS_WITH_YOU);
      this.talksAgainAt = this.clock + (isDone ? TALKS_AGAIN_AFTER : HAS_MORE_TO_SAY);
    });
  }

  get isTelling() {
    return this.talk.isGoing && this.talk.speaker === this.voice;
  }

  // Nobody is told anything through ninety metres of forest.
  breakOff() {
    this.talk.stop();
    this.cyclist.holdUp(null);
    this.game.messageUntil = 0;
  }

  nextLines() {
    if (this.isWell) {
      const lines = [...(HEALTHY[this.stage] ?? []), ...HEALTHY.always];
      return [lines[this.told.well++ % lines.length]];
    }
    if (this.hasMet) return [STILL_ILL[this.told.ill++ % STILL_ILL.length]];
    this.hasMet = true;
    return HELLO;
  }

  tell(lines, onEnd) {
    const asSaid = this.isWell ? (line) => line : throughBlockedNose;
    this.talk.tell(lines.map((says) => ({ by: this.voice, says: asSaid(says), does: () => this.cyclist.holdUp(HANDS_OVER_LETTER.indexOf(says) > 0 ? this.letter : null) })), onEnd);
  }

  // Whether something out of the boot could be handed to him.
  get taker() {
    if (!this.root.visible || this.isInBed || !this.isStopped || this.isDown || this.distance > TALKS_WITHIN) return null;
    const says = this.isWell ? TAKES.thanksWhenWell : throughBlockedNose(TAKES.thanks);
    return { to: TAKES.to, id: 'postman', pitch: PITCH, voice: ([estonian, english]) => [`Postiljon: „${estonian}“`, `“${english}”`], thanks: says, loves: this.isWell ? {} : CURES, receives: (id) => this.receive(id) };
  }

  receive(id) {
    this.leavesAt = this.clock + WAITS_WITH_YOU;
    if (!this.isWell && CURES[id]) this.curedWith = id;
  }

  recover() {
    const lines = this.stage === 'none' ? HANDS_OVER_LETTER : [...HAS_CLEAR_NOSE, ...(HEALTHY[this.stage] ?? [])];
    this.curedWith = null;
    this.isWell = true;
    this.village.surprises.found.add('cure');
    this.village.passenger.perform('perk');
    this.tell(lines, () => {
      this.cyclist.holdUp(null);
      this.leavesAt = this.clock + 4;
      this.talksAgainAt = this.clock + TALKS_AGAIN_AFTER;
    });
  }

  // The letter to Õie, and her answer back to Uno. Both wait until the usual greeting is over.
  answerDoors() {
    const { surprises } = this.village;
    const { host } = surprises;
    if (!host || host.id !== AT_DOORS[this.stage] || !this.maySpeak || this.curedWith || surprises.noteOnDoorOf(host)) return;
    const isLetter = this.stage === 'letter';
    const by = { name: host.person, pitch: isLetter ? 215 : 92 };
    surprises.found.add(isLetter ? 'letter from 1987' : 'answer');
    surprises.blinkPorch(homeOf.get(host.id));
    this.sound.sweetLands();
    this.talk.tell((isLetter ? OPENS_LETTER : HEARS_ANSWER).map((says) => ({ by, says })), () => this.village.passenger.perform('joy'));
  }

  newsAt(id) {
    return this.wasSettled ? NEWS_AT_DOORS[id] : null;
  }

  catchCold() {
    if (this.isWell || this.isDown) return;
    if (this.clock > this.sneezesAt) {
      this.sneezesAt = this.clock + between(SNEEZES_EVERY);
      if (this.talk.isGoing || this.distance > SNEEZE_HEARD_WITHIN) return;
      this.cyclist.sneeze();
      this.hasBurst = false;
      return;
    }
    if (this.hasBurst || !this.cyclist.isBursting) return;
    this.hasBurst = true;
    this.burst();
  }

  burst() {
    const { face, spot } = this.cyclist;
    const [sin, cos] = [Math.sin(spot.heading), Math.cos(spot.heading)];
    for (let i = 0; i < 9; i++) this.village.puffs.emit({ x: face.x + sin * 0.16, y: face.y - 0.06, z: face.z + cos * 0.16 }, { x: sin * (this.speed + 1.6 + Math.random() * 1.6) + (Math.random() - 0.5) * 0.7, y: -0.2 + Math.random() * 0.4, z: cos * (this.speed + 1.6 + Math.random() * 1.6) + (Math.random() - 0.5) * 0.7 }, { size: 0.05, growth: 0.55, life: 0.9, alpha: 0.30, gravity: 0.1 });
    this.light *= 0.25;
    this.sound.sneeze(clamp(1 - this.distance / 45, 0, 1));
    if (this.distance < BLESSED_WITHIN) this.blessableUntil = this.clock + BLESSED_FOR;
    if (this.maySpeak && this.distance < BLESSED_WITHIN) this.game.say(...SNEEZE, 1.8);
  }

  get deed() {
    return this.clock < this.blessableUntil && this.distance < BLESSED_WITHIN && !this.isDown ? { says: BLESS, does: () => this.takeBlessing() } : null;
  }

  takeBlessing() {
    this.blessableUntil = 0;
    this.village.surprises.found.add('bless you');
    this.tell([BLESSED[this.told.blessed++ % BLESSED.length]]);
  }

  // He looks over his shoulder rather than waiting for a car to be polite.
  dive() {
    if (this.isDown || !this.root.visible) return;
    const { x, z, vx, vz } = this.player;
    const [dx, dz] = [this.spot.x - x, this.spot.z - z];
    const [ux, uz] = [vx - Math.sin(this.spot.heading) * this.speed, vz - Math.cos(this.spot.heading) * this.speed];
    const pace = Math.hypot(ux, uz);
    if (Math.hypot(vx, vz) < DIVES.faster || pace < DIVES.faster) return;
    const seconds = (dx * ux + dz * uz) / pace ** 2;
    const passes = Math.abs(dx * uz - dz * ux) / pace;
    if (seconds < 0 || seconds - 2 / pace > DIVES.before || passes > DIVES.when) return;
    this.liesUntil = this.clock + DIVES.lies;
    this.risesUntil = this.liesUntil + DIVES.rises;
    if (this.isTelling) this.breakOff();
    this.sound.bicycleBell(1);
    this.scatterSnow();
    this.explainsUntil = this.risesUntil + EXPLAINS_FOR;
  }

  scatterSnow() {
    const { x, z } = this.spotAt(this.metres, DIVES.aside + 1);
    const y = driveHeight(x, z) + 0.2;
    for (let i = 0; i < 16; i++) this.village.puffs.emit({ x, y, z }, { x: Math.cos(i * 0.785) * 1.6, y: 1.2 + Math.random(), z: Math.sin(i * 0.785) * 1.6 }, { size: 0.22, growth: 0.9, life: 0.9, alpha: 0.34, gravity: 2.8, delay: 0.25 });
  }

  // The bell is the only horn he has.
  hearHorn() {
    if (this.isInBed || this.isDown || this.distance > HEARS_HORN_WITHIN) return false;
    this.hailedUntil = this.clock + HAILED_FOR;
    this.talksAgainAt = Math.min(this.talksAgainAt, this.clock + 1);
    this.leavesAt = 0;
    this.sound.bicycleBell(clamp(1.2 - this.distance / 40, 0, 1), 0.45);
    return true;
  }

  show(dt, rolled) {
    if (this.clock < this.explainsUntil && !this.isDown && this.maySpeak && this.distance < EXPLAINS_WITHIN) {
      this.explainsUntil = 0;
      this.tell([IN_THE_SNOW[this.told.fallen++ % IN_THE_SNOW.length]]);
    }
    const pose = this.isLying ? 'lies' : this.isDown ? 'rises' : this.isStopped ? 'stands' : this.isPushing ? 'walks' : 'rides';
    this.cyclist.update(dt, { ...this.spot, metres: rolled, speed: this.speed, pose, isPedalling: pose === 'rides' && this.slopeAhead > -0.035, looks: this.looks });
    this.shine(dt);
  }

  // At whoever he talks to. Otherwise at the road.
  get looks() {
    if (this.distance > TALKS_WITHIN || this.isDown || !(this.talk.isGoing || this.isStopped)) return { turn: 0, nod: 0 };
    const { x, z } = this.isShown ? this.viewpoint : this.player;
    const bearing = Math.atan2(x - this.spot.x, z - this.spot.z) - this.spot.heading;
    return { turn: clamp(Math.atan2(Math.sin(bearing), Math.cos(bearing)), -NECK_TURNS, NECK_TURNS), nod: this.isShown ? 0 : 0.10 };
  }

  // The faster he goes, the more he sees. Standing still he sees nothing, and snow on the tyre does not help.
  shine(dt) {
    const { bicycle } = this.cyclist;
    const slips = Math.sin(this.clock * 13) + Math.sin(this.clock * 7.3) > 1.55 ? 0.35 : 1;
    this.light = damp(this.light, clamp(this.speed / RIDES, 0, 1) ** 1.3 * slips, slips < 1 ? 14 : 5, dt);
    bicycle.shine(this.light, this.village.camera);
    const { distance } = this;
    const { limelight } = this.village;
    const [sin, cos] = [Math.sin(this.spot.heading), Math.cos(this.spot.heading)];
    const beam = bicycle.lampAt.add(new THREE.Vector3(sin * BEAM.ahead, BEAM.up, cos * BEAM.ahead));
    const lantern = bicycle.flameAt.add(new THREE.Vector3(sin * LANTERN.ahead, LANTERN.up, cos * LANTERN.ahead));
    this.glow.position.copy(lantern).lerp(beam, this.light);
    const color = PALER.clone().multiplyScalar(LANTERN.strength * flickerOf(this.clock) * (1 - this.light)).add(LAMP_COLOR.clone().multiplyScalar(this.light));
    this.glow.color.copy(color).multiplyScalar(GLOW);
    if (distance < SHADOW_WITHIN && !this.isDown) limelight.askForShadow(this, { ...CASTS, root: this.root, distance });
    if (distance < SHINES_WITHIN) limelight.askForLamp(this, { position: this.glow.position, color, distance });
  }

  isWithin(reach, x, z) {
    return this.root.visible && Math.hypot(this.spot.x - x, this.spot.z - z) < reach;
  }

  // While he has something to say, or is about to sneeze.
  get isShown() {
    return (this.isTelling || this.cyclist.isSneezing) && this.isStopped && !this.isDown && this.distance < TALKS_WITHIN;
  }

  get viewpoint() {
    const { x, z, yaw } = this.player;
    const car = { box: true, x, z, yaw, hx: 0.80, hz: 1.88 };
    const places = SEEN_FROM.map((at) => this.root.localToWorld(at.clone()));
    return places.find((at) => distanceToObstacle(car, at.x, at.z) > KEEPS_OFF_CAR) ?? places.at(-1);
  }

  get attraction() {
    if (!this.isShown) return null;
    const { face, held } = this.cyclist;
    if (held) face.y -= LETTER_BELOW_FACE;
    return Object.assign(face, { size: held ? LETTER_FILLS : FACE_FILLS, viewpoint: this.viewpoint });
  }

  get spectacle() {
    if (!this.root.visible) return [];
    const { x, z } = this.spot;
    return [{ x, z, distance: this.distance, seen: this.distance < 34, isHushed: this.talk.isGoing, letsPass: true }];
  }
}
