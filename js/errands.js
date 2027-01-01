import * as THREE from 'three';
import { houses, nearestRoad, driveHeight } from './layout.js';
import { Cargo, Hen, LADDER_ENDS } from './cargo.js';
import { clamp, damp, lerp, shuffled, wrapAngle } from './util.js';

const HANDS_OVER_AFTER = 4.8;
const TO_NEIGHBOUR = { kase: 'Ainole', oja: 'Tiiule', metsa: 'Unole', ranna: 'Kajale', lounatalu: 'Reinule', jarve: 'Mallele', lepa: 'Heinole', kivi: 'Lindale', kuuse: 'Leidale', mae: 'Evile', tamme: 'Jaanile', nurme: 'Kaljule', korterid: 'Maiele', soo: 'Urmasele', vana: 'Õiele', poldu: 'Antsule', saare: 'Helgile', pihla: 'Sirjele' };
const REQUESTS = {
  soup: (to, name) => [`Vii see supp ${to}! Sõida tasa, pott on ääreni täis.`, `Take this soup to ${name}! Drive gently, the pot is full to the brim.`],
  hen: (to, name) => [`Vii see kana ${to}! Rooli teda ära lase.`, `Take this hen to ${name}! Just don't let her drive.`],
  ladder: (to, name) => [`Redel läheb ${to}. See on ainult natuke pikem kui auto.`, `The ladder goes to ${name}. It is only a little longer than the car.`],
  parcel: (to, name) => [`Vii see pakk ${to}! Tasa, ära teda üles aja.`, `Take this parcel to ${name}! Quietly, or you will wake it.`],
};

const SPILLS_OVER = 3.4;
const SPILL_RATE = 0.16;
const HARDEST_JOLT = 9;
const SOUP_NOTICED_UNDER = 0.6;
const SOUP_SPILLS = ['Muri lakub tagaakent. Hernesupp.', 'Muri is licking the rear window. Pea soup.'];
const SOUP_ARRIVES = [
  [0.75, ['Supp! Ja kõik alles! Kas sa lendasid?', 'Soup! And all of it! Did you fly here?']],
  [0.35, ['Pool suppi. Teine pool on auto peal.', 'Half a soup. The other half is on your car.']],
  [-1, ['Pott. Milline … ilus tühi pott.', 'A pot. What a … lovely empty pot.']],
];

const HEN_ESCAPES_AT = 0.62;
const HEN_STAYS_WITHIN = 45;
const ESCAPE_FLIGHT = 0.9;
const HEN_ESCAPE_SPEED = [3.5, 14];
const HEN_KEEPS_AHEAD = 12;
const HEN_TOP_SPEED = 9.5;
const IN_VIEW_OF_DRIVER = 1.1;
const HEN_STEPS_ASIDE_WITHIN = 4.5;
const HEN_RETURN_SPEED = 3.4;
const HEN_STARTLED_BY = 2;
const HEN_PASSES_AT = 1.7;
const HEN_WAITS_FROM_ROAD = 5;
const HEN_LOST_AT = 60;
const HEN_CALM_WITHIN = 20;
const HEN_CALM_AFTER = 1.3;
const HOP_SECONDS = 0.6;
const HEN_HEARS_WITHIN = 30;
const KNOCK_ON_PARCEL = ['Koputan pakile', 'Knock on the parcel'];
const CALL_HEN = ['Kutsun kana', 'Call the hen'];
const TIBU_TIBU = ['„Tibu-tibu-tibu!“ Kana teeb näo, et tuleb ise.', '“Here, chick, chick!” The hen makes it look like her own idea.'];
const HEN_ESCAPED = ['Kana läks jalutama! Peatu ja oota, küll ta tagasi tuleb.', 'The hen has gone for a walk! Stop and wait, and she will come back.'];
const HEN_BACK = ['Kana on tagasi. Ta ootab vabandust.', 'The hen is back. She expects an apology.'];
const HEN_LAID = ['Kana munes ehmatusest muna. Kandilise.', 'The hen laid an egg in fright. A square one, nearly.'];
const HEN_ARRIVES = {
  aboard: ['Mu kana! Kas ta jälle laulis kogu tee?', 'My hen! Did she sing the whole way again?'],
  ahead: ['Kana jõudis enne sind. Jala.', 'The hen got here before you. On foot.'],
};

const FIRST_KNOCK = ['Kops-kops!', 'Knock, knock!'];
const LADDER_ARRIVES = [
  [3, ['Kas sa koputasid igale puule?', 'Did you knock on every single tree?']],
  [1, ['Imelik. Eile oli ta pikem.', 'Odd. It was longer yesterday.']],
  [0, ['Redel! Ja mõlemad otsad küljes!', 'The ladder! With both ends still on!']],
];

const SNORES_EVERY = 3.31;
const WAKES_AT_IMPACT = 2.4;
const CHATS_EVERY = 11;
const WAKES = ['Kas me oleme juba kohal?', 'Are we there yet?'];
const CHATTER = [
  ['Ja nüüd?', 'And now?'],
  ['Minu ajal sõitsid pakid esimeses klassis.', 'In my day, parcels travelled first class.'],
  ['Kas siin kohvi ka pakutakse?', 'Is there any coffee on this service?'],
  ['Ära minu pärast kiirusta. Ainult natuke.', "Don't hurry on my account. Well, a little."],
];
const PARCEL_ARRIVES = {
  asleep: ['Onu Ülo! Tema ostab alati kõige odavama pileti.', 'Uncle Ülo! He always buys the cheapest ticket.'],
  awake: ['Onu Ülo on ärkvel. Nüüd ta räägib hommikuni.', 'Uncle Ülo is awake. Now he will talk until morning.'],
};

const REWARDS = {
  soup: ({ level }) => Math.round(level * 6) * 10,
  hen: ({ where }) => (where === 'aboard' ? 50 : 10),
  ladder: ({ knocks }) => Math.max(10, 50 - knocks * 10),
  parcel: ({ awake }) => (awake ? 20 : 50),
};

const KINDS = Object.keys(REQUESTS);
const CARRY = { soup: 'carrySoup', hen: 'carryHen', ladder: 'carryLadder', parcel: 'carryParcel' };
const HEN_MOVES = { jumping: 'henInFlight', running: 'henRuns', returning: 'henReturns', hopping: 'henInFlight', home: 'henPecks' };
const byThreshold = (table, value) => table.find(([atLeast]) => value >= atLeast)[1];

export class Errands {
  constructor(scene, village) {
    const { car, physics, game, sound, surprises, passenger, puffs, horn, evenings, mode } = village;
    Object.assign(this, { village, car: physics, game, sound, surprises, passenger, puffs, horn, evenings, mode });
    this.cargo = new Cargo(car);
    this.hen = new Hen(scene);
    this.clock = 0;
    this.steam = new THREE.Vector3();
    this.reset();
  }

  reset() {
    this.waiting = shuffled(KINDS);
    this.pickup = null;
    this.reward = 0;
    this.finished = 0;
    this.drop();
    this.putHenAway();
    this.hen.egg.visible = false;
  }

  get isBusy() {
    return Boolean(this.current || this.pickup);
  }

  drop() {
    this.current = null;
    this.game.cargo = null;
    this.car.overhang = [];
    this.cargo.show(null);
  }

  save() {
    return { waiting: this.waiting, finished: this.finished, current: this.current && { kind: this.current.kind, to: this.current.to, state: this.current.state } };
  }

  restore({ waiting, finished, current }) {
    this.waiting = waiting.filter((kind) => KINDS.includes(kind));
    this.finished = finished;
    if (current) this.load(current.kind, current.to, { ...current.state, where: current.state.where === 'aboard' ? 'aboard' : 'ahead' });
  }

  // The neighbour's words when the odd cargo arrives; nothing to say for plain gingerbread.
  arriveAt(house) {
    if (this.current?.to !== house.id) return null;
    const { kind, state } = this.current;
    const line = {
      soup: () => byThreshold(SOUP_ARRIVES, state.level),
      hen: () => this.meetHen(house, state),
      ladder: () => byThreshold(LADDER_ARRIVES, state.knocks),
      parcel: () => PARCEL_ARRIVES[state.awake ? 'awake' : 'asleep'],
    }[kind]();
    this.reward = REWARDS[kind](state);
    this.drop();
    this.finished++;
    if (this.finished === KINDS.length) this.surprises.found.add('errands');
    return line;
  }

  // In cents, for how the odd cargo came through the journey.
  collectReward() {
    const { reward } = this;
    this.reward = 0;
    return reward;
  }

  delivered(house) {
    if (this.evenings.carriesPeople || this.game.isByHorse || this.village.stories.sausages.isUnderWay || !this.mode.brings('errands')) return;
    const stillToVisit = this.game.remaining;
    const givesNext = !this.current && stillToVisit > 0 && stillToVisit < this.waiting.length * 2;
    if (givesNext) this.pickup = { at: this.clock + HANDS_OVER_AFTER, host: house };
  }

  takeOver({ host }) {
    const recipient = this.game.target?.marker.house;
    if (!recipient) return;
    const isRoofFree = !this.car.hasRoofGuest;
    const kind = this.waiting.find((candidate) => candidate !== 'ladder' || isRoofFree);
    if (!kind) return;
    this.waiting.splice(this.waiting.indexOf(kind), 1);
    this.load(kind, recipient.id, { level: 1, knocks: 0, awake: false, where: 'aboard' });
    this.sound.thump(1.3);
    this.passenger.perform('perk');
    const [estonian, english] = REQUESTS[kind](TO_NEIGHBOUR[recipient.id], recipient.person);
    this.game.say(`${host.person}: „${estonian}“`, english, 6);
  }

  load(kind, to, state) {
    const { gate } = houses.find((house) => house.id === to);
    this.current = { kind, to, state, gate, wayToGo: Math.hypot(gate.x - this.car.x, gate.z - this.car.z) };
    this.cargo.show(kind);
    this.car.overhang = kind === 'ladder' ? LADDER_ENDS : [];
    this.lastVelocity = null;
    this.slosh = { x: 0, z: 0, rateX: 0, rateZ: 0 };
    this.rattle = 0;
    this.wakeful = state.awake ? 1 : 0;
    this.snoreAt = this.clock + 1;
    this.chatAt = this.clock + CHATS_EVERY;
    this.chats = 0;
    this.note();
  }

  note() {
    const { kind, to, state } = this.current;
    const text = {
      soup: () => `soup ${Math.round(state.level * 100)}%`,
      hen: () => (state.where === 'aboard' ? 'hen aboard' : 'hen on foot'),
      ladder: () => 'long ladder',
      parcel: () => (state.awake ? 'parcel awake' : 'parcel asleep'),
    }[kind]();
    this.game.cargo = { to, note: text };
  }

  update(dt) {
    this.clock += dt;
    if (this.pickup && this.clock > this.pickup.at) {
      this.takeOver(this.pickup);
      this.pickup = null;
    }
    if (this.runner) this.moveHen(dt);
    if (!this.current) return;
    this.cargo.settle(dt, this.current.kind);
    this[CARRY[this.current.kind]](dt, this.current.state);
    this.note();
  }

  // Horns wake sleeping parcels and scare hens. Returns true when that is the whole answer.
  hearHorn() {
    if (!this.current) return false;
    const { kind, state } = this.current;
    if (kind === 'parcel' && !state.awake) {
      this.wakeParcel(state);
      return true;
    }
    if (kind !== 'hen') return false;
    if (state.where === 'aboard') this.sound.squawk();
    if (this.runner?.mode !== 'running' || this.runner.distance > HEN_HEARS_WITHIN) return false;
    this.frightenHen();
    if (!this.hen.egg.visible) this.layEgg();
    return true;
  }

  get deed() {
    if (this.current?.kind === 'parcel' && !this.current.state.awake) return { says: KNOCK_ON_PARCEL, does: () => this.wakeParcel(this.current.state) };
    const isAtHand = this.runner?.mode === 'running' && this.runner.distance < HEN_CALM_WITHIN && Math.hypot(this.car.vx, this.car.vz) < 0.8;
    return isAtHand ? { says: CALL_HEN, does: () => this.callHen() } : null;
  }

  callHen() {
    this.runner.mode = 'returning';
    this.sound.cluck();
    this.game.say(...TIBU_TIBU, 3.5);
  }

  carrySoup(dt, state) {
    const { vx, vz, yaw } = this.car;
    const before = this.lastVelocity ?? { vx, vz };
    this.lastVelocity = { vx, vz };
    const ax = (vx - before.vx) / dt;
    const az = (vz - before.vz) / dt;
    const ahead = clamp(ax * Math.sin(yaw) + az * Math.cos(yaw), -HARDEST_JOLT, HARDEST_JOLT);
    const aside = clamp(ax * Math.cos(yaw) - az * Math.sin(yaw), -HARDEST_JOLT, HARDEST_JOLT);
    const { slosh } = this;
    slosh.rateX += ((aside * 0.035 - slosh.x) * 60 - slosh.rateX * 3.5) * dt;
    slosh.rateZ += ((ahead * -0.035 - slosh.z) * 60 - slosh.rateZ * 3.5) * dt;
    slosh.x += slosh.rateX * dt;
    slosh.z += slosh.rateZ * dt;
    this.cargo.poseSoup(state.level, clamp(slosh.x, -0.3, 0.3), clamp(slosh.z, -0.3, 0.3));

    this.jolt = damp(this.jolt ?? 0, Math.hypot(ahead, aside), 9, dt);
    const spilling = Math.max(0, this.jolt - SPILLS_OVER) * state.level;
    const wasPlenty = state.level > SOUP_NOTICED_UNDER;
    state.level = Math.max(0, state.level - spilling * SPILL_RATE * dt);
    if (spilling > 0.2) this.splashSoup(dt, spilling);
    if (wasPlenty && state.level <= SOUP_NOTICED_UNDER && !this.game.isTalking) this.game.say(...SOUP_SPILLS, 4.5);

    this.steamAt = (this.steamAt ?? 0) - dt;
    if (this.steamAt > 0 || state.level < 0.08) return;
    this.steamAt = 0.16;
    this.cargo.steamsAt(this.steam);
    this.puffs.emit(this.steam, { x: vx * 0.5, y: 0.45, z: vz * 0.5 }, { size: 0.10, growth: 0.42, life: 1.1, alpha: 0.15 * state.level, gravity: -0.3 });
  }

  splashSoup(dt, spilling) {
    this.splashAt = (this.splashAt ?? 0) - dt;
    if (this.splashAt > 0) return;
    this.splashAt = 0.22;
    this.sound.slosh();
    this.cargo.steamsAt(this.steam);
    for (let i = 0; i < 4; i++) this.puffs.emit(this.steam, { x: this.car.vx * 0.9 + (Math.random() - 0.5) * 1.6, y: 0.8 + Math.random() * spilling * 0.4, z: this.car.vz * 0.9 + (Math.random() - 0.5) * 1.6 }, { size: 0.045, growth: 0.05, life: 0.5, alpha: 0.5, gravity: 8 });
  }

  carryLadder(dt, state) {
    this.rattle = damp(this.rattle, 0, 3, dt);
    this.cargo.poseLadder(this.rattle * Math.sin(this.clock * 42));
    const hit = this.car.overhangImpact;
    this.car.overhangImpact = 0;
    if (hit < 0.5 || this.clock < (this.knockAgainAt ?? 0)) return;
    this.knockAgainAt = this.clock + 1.5;
    state.knocks++;
    this.rattle = Math.min(1.6, 0.6 + hit * 0.25);
    this.sound.knock();
    const front = LADDER_ENDS[0].z;
    this.horn.dropSnow({ x: this.car.x + Math.sin(this.car.yaw) * front, z: this.car.z + Math.cos(this.car.yaw) * front });
    if (state.knocks === 1 && !this.game.isTalking) this.game.say(...FIRST_KNOCK, 2.5);
  }

  carryParcel(dt, state) {
    this.wakeful = damp(this.wakeful, state.awake ? 1 : 0, 6, dt);
    this.cargo.poseParcel(this.clock, this.wakeful);
    if (!state.awake) {
      if (this.clock < this.snoreAt) return;
      this.snoreAt = this.clock + SNORES_EVERY;
      this.sound.snore();
      return;
    }
    if (this.clock < this.chatAt || this.game.isTalking || this.chats >= CHATTER.length) return;
    this.chatAt = this.clock + CHATS_EVERY;
    this.speakAsParcel(CHATTER[this.chats++]);
  }

  hit(impact) {
    if (this.current?.kind === 'parcel' && !this.current.state.awake && impact > WAKES_AT_IMPACT) this.wakeParcel(this.current.state);
  }

  wakeParcel(state) {
    state.awake = true;
    this.chatAt = this.clock + CHATS_EVERY;
    this.speakAsParcel(WAKES);
  }

  speakAsParcel([estonian, english]) {
    this.sound.mumble(6, 105);
    this.game.say(`Pakk: „${estonian}“`, english, 4);
  }

  carryHen(dt, state) {
    this.cargo.poseHen(this.clock, state.where === 'aboard');
    if (state.where === 'aboard' && !state.hasReturned && this.isGoodMomentToEscape()) this.escape(state);
  }

  isGoodMomentToEscape() {
    const { x, z, vx, vz, yaw } = this.car;
    const { gate } = this.current;
    const left = Math.hypot(gate.x - x, gate.z - z);
    const speed = Math.hypot(vx, vz);
    const [slowest, fastest] = HEN_ESCAPE_SPEED;
    if (this.game.isTalking || left < HEN_STAYS_WITHIN || left > this.current.wayToGo * HEN_ESCAPES_AT || speed < slowest || speed > fastest) return false;
    const hit = nearestRoad(x, z);
    return hit.distance < hit.road.halfWidth && Math.abs(Math.sin(yaw) * hit.tx + Math.cos(yaw) * hit.tz) > 0.9;
  }

  escape(state) {
    const { x, z, yaw } = this.car;
    state.where = 'running';
    this.cargo.steamsAt(this.steam);
    const landing = { x: x + Math.sin(yaw) * HEN_KEEPS_AHEAD, z: z + Math.cos(yaw) * HEN_KEEPS_AHEAD };
    this.runner = { mode: 'jumping', x, z, heading: yaw, stride: 0, pace: 1, frightened: 1, calm: 0, clock: 0, seconds: ESCAPE_FLIGHT, from: this.steam.clone(), to: landing, distance: 0 };
    this.sound.squawk();
    this.passenger.perform('perk');
    this.game.say(...HEN_ESCAPED, 6);
  }

  moveHen(dt) {
    const { runner } = this;
    runner.distance = Math.hypot(runner.x - this.car.x, runner.z - this.car.z);
    runner.frightened = Math.max(0, runner.frightened - dt / 1.4);
    this[HEN_MOVES[runner.mode]](dt, runner);
    if (this.runner !== runner) return;
    runner.stride += dt * (6 + runner.pace * 17);
    const pecking = runner.mode === 'home' ? Math.max(0, Math.sin(this.clock * 2.1)) * (Math.sin(this.clock * 9) > -0.3 ? 1 : 0.6) : 0;
    this.hen.root.visible = true;
    this.hen.pose({ x: runner.x, y: runner.y ?? driveHeight(runner.x, runner.z), z: runner.z, heading: runner.heading, stride: runner.stride, pace: runner.pace, flapping: Math.max(runner.frightened, runner.y === undefined ? 0 : 1), pecking });
  }

  henInFlight(dt, runner) {
    runner.clock += dt;
    const t = Math.min(1, runner.clock / runner.seconds);
    const { from } = runner;
    const landing = runner.mode === 'hopping' ? this.cargo.steamsAt(this.steam) : { ...runner.to, y: driveHeight(runner.to.x, runner.to.z) };
    runner.x = lerp(from.x, landing.x, t);
    runner.z = lerp(from.z, landing.z, t);
    runner.y = lerp(from.y, landing.y, t) + Math.sin(t * Math.PI) * (runner.mode === 'hopping' ? 0.5 : 1.5);
    if (t < 1) return;
    if (runner.mode === 'hopping') {
      this.henIsBack();
      return;
    }
    runner.y = undefined;
    runner.mode = 'running';
    this.scatterSnow(runner);
  }

  henRuns(dt, runner) {
    const { x, z, vx, vz, yaw } = this.car;
    const speed = Math.hypot(vx, vz);
    const ahead = (runner.x - x) * Math.sin(yaw) + (runner.z - z) * Math.cos(yaw);
    if (runner.distance > HEN_LOST_AT) {
      this.henGoesOnAlone();
      return;
    }
    runner.calm = speed < 0.8 && runner.distance < HEN_CALM_WITHIN ? runner.calm + dt : 0;
    if (runner.calm > HEN_CALM_AFTER) {
      runner.mode = 'returning';
      return;
    }

    const hit = nearestRoad(runner.x, runner.z);
    const along = Math.sign(hit.tx * Math.sin(yaw) + hit.tz * Math.cos(yaw)) || 1;
    const direction = { x: hit.tx * along, z: hit.tz * along };
    const isOvertaken = ahead < HEN_STEPS_ASIDE_WITHIN && speed > HEN_TOP_SPEED * 0.7;
    const lane = isOvertaken ? hit.road.halfWidth - 0.3 : IN_VIEW_OF_DRIVER + Math.sin(this.clock * 1.3) * 0.6;
    const goal = { x: hit.x + direction.x * 3 + direction.z * lane, z: hit.z + direction.z * 3 - direction.x * lane };
    const wanted = speed < 0.8 ? 0 : clamp(speed + (HEN_KEEPS_AHEAD - ahead) * 1.1, 0.8, HEN_TOP_SPEED);
    this.stepHen(dt, runner, goal, wanted);
    if (isOvertaken && runner.frightened < 0.2) this.frightenHen({ squawks: ahead > -1 });
  }

  henReturns(dt, runner) {
    const { x, z, vx, vz, yaw } = this.car;
    if (Math.hypot(vx, vz) > HEN_STARTLED_BY) {
      runner.mode = 'running';
      runner.calm = 0;
      return;
    }
    const aside = (runner.x - x) * Math.cos(yaw) - (runner.z - z) * Math.sin(yaw) < 0 ? -HEN_PASSES_AT : HEN_PASSES_AT;
    const goal = { x: x + Math.cos(yaw) * aside - Math.sin(yaw) * 1.7, z: z - Math.sin(yaw) * aside - Math.cos(yaw) * 1.7 };
    this.stepHen(dt, runner, goal, HEN_RETURN_SPEED);
    if (Math.hypot(goal.x - runner.x, goal.z - runner.z) > 0.35) return;
    Object.assign(runner, { mode: 'hopping', clock: 0, seconds: HOP_SECONDS, from: new THREE.Vector3(runner.x, driveHeight(runner.x, runner.z), runner.z) });
    this.sound.cluck();
  }

  henPecks(dt, runner) {
    runner.pace = 0;
    if (runner.distance > HEN_LOST_AT) this.putHenAway();
  }

  stepHen(dt, runner, goal, speed) {
    const bearing = Math.atan2(goal.x - runner.x, goal.z - runner.z);
    runner.heading += clamp(wrapAngle(bearing - runner.heading), -7 * dt, 7 * dt);
    runner.speed = damp(runner.speed ?? speed, speed, 5, dt);
    runner.x += Math.sin(runner.heading) * runner.speed * dt;
    runner.z += Math.cos(runner.heading) * runner.speed * dt;
    runner.pace = clamp(runner.speed / 4, 0, 1);
    if (runner.speed > 3 && Math.random() < dt * 9) this.puffs.emit({ x: runner.x, y: driveHeight(runner.x, runner.z) + 0.05, z: runner.z }, { x: 0, y: 0.5, z: 0 }, { size: 0.09, growth: 0.5, life: 0.45, alpha: 0.24, gravity: 1.5 });
  }

  frightenHen({ squawks = true } = {}) {
    this.runner.frightened = 1;
    if (squawks) this.sound.squawk();
    this.scatterSnow(this.runner);
  }

  layEgg() {
    const { x, z, heading } = this.runner;
    const nest = { x: x - Math.sin(heading) * 0.3, z: z - Math.cos(heading) * 0.3 };
    this.hen.egg.position.set(nest.x, driveHeight(nest.x, nest.z), nest.z);
    this.hen.egg.visible = true;
    this.surprises.found.add('egg');
    this.game.say(...HEN_LAID, 4.5);
  }

  scatterSnow({ x, z }) {
    const y = driveHeight(x, z) + 0.1;
    for (let i = 0; i < 8; i++) this.puffs.emit({ x, y, z }, { x: Math.cos(i * 0.785) * 1.1, y: 0.9, z: Math.sin(i * 0.785) * 1.1 }, { size: 0.14, growth: 0.7, life: 0.6, alpha: 0.3, gravity: 2.6 });
  }

  henIsBack() {
    this.putHenAway();
    Object.assign(this.current.state, { where: 'aboard', hasReturned: true });
    this.sound.cluck();
    this.passenger.perform('joy');
    this.game.say(...HEN_BACK, 4.5);
  }

  henGoesOnAlone() {
    this.putHenAway();
    this.current.state.where = 'ahead';
  }

  putHenAway() {
    this.runner = null;
    this.hen.root.visible = false;
  }

  meetHen(house, state) {
    if (state.where === 'aboard') {
      this.sound.cluck();
      return HEN_ARRIVES.aboard;
    }
    const { x, z, tx, tz, distance } = house.gate;
    const towardsYard = 1 / Math.max(distance, 0.01);
    const spot = { x: x + (house.yard.x - x) * towardsYard * HEN_WAITS_FROM_ROAD + tx * 1.5, z: z + (house.yard.z - z) * towardsYard * HEN_WAITS_FROM_ROAD + tz * 1.5 };
    this.runner = { mode: 'home', ...spot, heading: Math.atan2(this.car.x - spot.x, this.car.z - spot.z), stride: 0, pace: 0, frightened: 0, distance: 0 };
    this.sound.cluck(0.4);
    return HEN_ARRIVES.ahead;
  }

  get spectacle() {
    return this.runner ? [{ x: this.runner.x, z: this.runner.z, distance: this.runner.distance, height: 0.15, seen: true }] : [];
  }
}
