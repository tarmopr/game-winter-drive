import * as THREE from 'three';
import { houses, groundHeight, lakeDistance } from './layout.js';
import { villageMaterial } from './lighting.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend } from './sculpt.js';

const HOUSE_REACH = 26;
const CHURCH_REACH = 58;
const LAKE_REACH = 22;
const SNOWMAN_REACH = 11;
const ANSWER_AFTER = 0.45;
const QUIET_BETWEEN_ANSWERS = 1.5;
const TUNE_LENGTH = 5;
const TUNE_LONGEST_GAP = 0.85;
const BOOTS = 6;
const BOOT_FLIGHT = 1.15;
const BOOT_REACH = 17;
const BOOT_LANDS_SHORT = 3.4;
const FETCH_REACH = 2.8;
const DOORSTEP_REACH = 7;
const CHEWS_FOR = 3;
const FELT = [0.32, 0.30, 0.27];
const RUBBER = [0.012, 0.012, 0.014];
const SNOWY_TREES = 3;

const FIRST_HONK = {
  kuuse: ['Kes seal tuututab? Supp läks kõrbema!', "Who's honking? You made me burn the soup!"],
  kase: ['Tasem, kullake, kook vajub ära!', 'Quieter, dear, the cake will collapse!'],
  tamme: ['Oota, ma saan traktori käima, siis tuututan vastu!', "Wait till I get the tractor started, then I'll honk back!"],
  kauplus: ['Järjekorras ette nii ei pääse.', "That won't get you to the front of the queue."],
  saare: ['Kass pani ka kellaaja kirja.', 'The cat has noted the time as well.'],
  nurme: ['Minu hobune ei tuututa! Tema ainult vastab.', "My horse does not honk! He only answers."],
  mae: ['Nüüd munevad kanad nädal aega kandilisi mune!', 'Now the hens will lay square eggs for a week!', 'crow'],
  poldu: ['Su pasun on häälest ära!', 'Your horn is out of tune!'],
  kuur: ['Muu! Muu? Muu!', 'Moo! Moo? Moo!', 'moo'],
  korterid: ['Esimene korrus: „Vait!“ Teine korrus: „Ise vait!“', 'First floor: “Quiet!” Second floor: “You be quiet!”'],
  oja: ['Mis? Räägi kõvemini!', 'What? Speak up!'],
  metsa: ['Karu magab! … Noh, magas.', 'The bear is asleep! … Well, it was.'],
  lounatalu: ['Tuututamine maksab ühe pannkoogi.', 'Honking costs one pancake.'],
  jarve: ['Kass on nüüd lambi otsas!', 'The cat is on top of the lamp now!'],
  pihla: ['Su põhjapõtradel on imelik hääl.', 'Your reindeer sound odd.'],
  lepa: ['Noh, nüüd naine teab, et ma ei maga!', "Well, now my wife knows I'm awake!"],
  soo: ['Konnad arvasid, et kevad on käes!', 'The frogs thought it was spring!'],
  kivi: ['Lapsed paluvad: veel üks kord!', 'The children say: do it again!'],
  ait: ['Huu?!', 'Hoo?!', 'hoot'],
  korts: ['Kõrtsis ei tuututata. Kõrtsis koputatakse klaasiga.', 'No honking at the pub. Here we knock with a glass.'],
  rahvamaja: ['Tasem! Klaver on just häälde pandud. Peaaegu.', 'Quiet, please! The piano has only just been tuned. Nearly.'],
  sepikoda: ['Õige noot! Hoia, ma otsin haamri.', 'That is the right note! Hold it, I am looking for my hammer.'],
  vana: ['Jaa, jaa, tulen! … Oota, kes sa oled?', 'Yes, yes, coming! … Wait, who are you?'],
};
const COMING = [
  ['Tulen, tulen! Saapad juba jalas!', 'Coming, coming! Boots are on!'],
  ['Ma tunnen piparkoogilõhna siia!', 'I can smell the gingerbread from here!'],
];
const LOSING_PATIENCE = [
  ['Ma kuulsin juba esimesel korral!', 'I heard you the first time!'],
  ['Ma helistan su emale!', "I'm calling your mother!"],
  ['Naabrid, kas teie kuulete seda ka?', 'Neighbours, can you hear this too?'],
];
const THROWS_BOOT = ['Võta see!', 'Take that!'];
const WANTS_BOOT_BACK = [
  ['Anna mu saabas tagasi! Las koer toob!', 'Give me back my boot! Let the dog fetch it!'],
  ['Mul on ainult üks jalg soojas!', 'I only have one warm foot now!'],
];
const FETCHED = ['Muri tõi saapa. Natuke näritud.', 'Muri fetched the boot. It is a little chewed.'];
const BOOT_RETURNED = [
  ['Mu saabas! Ja … märg. Aitäh siiski.', 'My boot! And … wet. Thank you all the same.'],
  ['Teine jalg tänab!', 'My other foot thanks you!'],
  ['Nüüd võid jälle tuututada. Ühe korra.', 'You may honk again now. Once.'],
];
const FLATS_ARGUE = [
  ['Teine korrus: „Ma kutsun politsei!“ Esimene korrus: „Ma olengi politsei!“', 'Second floor: “I\'m calling the police!” First floor: “I am the police!”'],
  ['Kogu maja: „VAIT!“', 'The whole building: “QUIET!”'],
];
const PASTOR = [
  ['See ei ole koraal.', 'That is not a hymn.'],
  ['Hea küll, las kellad vastavad.', 'Very well, let the bells answer.', 'bell'],
  ['Aamen. Sõida edasi.', 'Amen. Drive on.'],
];
const ANIMALS = {
  deer: [['Böö!', 'The roe deer bark back. They really do that.'], ['„Böö ise!“', '“Boo yourself!”']],
  fox: [['Rebane tegi salto. Kohtunikud andsid 9,5.', 'The fox did a backflip. The judges gave it 9.5.'], ['Rebane: „Kas sul on selleks luba?“', 'The fox: “Do you have a permit for that?”']],
  hare: [['Jänes hüppas nahast välja. Peaaegu.', 'The hare jumped out of its skin. Nearly.'], ['Jänes on nüüd helikopter.', 'The hare is a helicopter now.']],
};
const LAKE = [['Järv tuututas vastu.', 'The lake honked back.'], ['Kalad paluvad vaikust.', 'The fish have asked for quiet.']];
const SNOWMAN_LINES = [['Lumememm ei vastanud. Kahtlane.', 'The snowman did not answer. Suspicious.'], ['Lumememm pilgutas silma. Või ei?', 'The snowman winked. Or did it?']];
const FOREST = [
  ['Mets raputas lume maha.', 'The forest shook off its snow.'],
  ['Öökull palub vaiksemalt.', 'The owl asks you to keep it down.', 'hoot'],
  ['Keegi ei vastanud. Muri arvab, et see on hea.', 'Nobody answered. Muri thinks that is for the best.'],
];
const TUNE = ['Tuut-tuut!', 'Someone across the village finished the tune.'];

const church = houses.find((house) => house.type === 'church');
const answering = houses.filter((house) => FIRST_HONK[house.id] || house.type === 'sauna');
const doorstep = ({ x, z, groundY, front, depth }) => v3(x + front.x * (depth / 2 + 0.8), groundY + 1.7, z + front.z * (depth / 2 + 0.8));
const quote = (speaker, line) => (speaker ? `${speaker}: „${line}“` : line);

export function feltBoot(material) {
  const leg = taperedCapsule(v3(0, 0.05, -0.01), v3(0, 0.50, -0.02), 0.078, 0.098);
  const foot = blend(0.05, ellipsoid(0, 0.07, 0.12, 0.078, 0.075, 0.15), ellipsoid(0, 0.07, -0.01, 0.075, 0.07, 0.09));
  const shaft = (p) => Math.max(leg(p), p.y - 0.42);
  const shoe = (p) => Math.max(foot(p), -p.y);
  const mesh = new Figure()
    .sculpt(v3(0, 0.24, -0.015), shaft, (p) => (p.y > 0.415 && Math.hypot(p.x, p.z + 0.02) < 0.08 ? RUBBER : FELT), { across: 28, down: 36, reach: 0.6 })
    .sculpt(v3(0, 0.05, 0.06), shoe, (p) => (p.y < 0.035 ? RUBBER : FELT), { across: 32, down: 24 })
    .build(material);
  mesh.visible = false;
  return mesh;
}

export class Horn {
  constructor(scene, { game, sound, surprises, wildlife, passenger, puffs, sauna, snowman, trailer, physics }) {
    Object.assign(this, { game, sound, surprises, wildlife, passenger, puffs, sauna, snowman, trailer, car: physics });
    const felt = villageMaterial({ vertexColors: true, roughness: 0.95 }, { wrap: 0.3 });
    this.boots = Array.from({ length: BOOTS }, () => ({ mesh: feltBoot(felt), flight: null, whereabouts: 'home' }));
    for (const { mesh } of this.boots) scene.add(mesh);
    this.clock = 0;
    // Each hears the horn first and returns true when it has given the whole answer.
    this.listeners = [];
    this.reset();
  }

  reset() {
    this.honks = [];
    this.heard = new Map();
    this.answer = null;
    this.quietUntil = 0;
    for (const boot of this.boots) {
      boot.mesh.visible = false;
      boot.flight = null;
      boot.whereabouts = 'home';
    }
  }

  press(car) {
    this.sound.horn();
    this.passenger.hearHorn();
    this.ring(car);
  }

  get lastHonk() {
    return this.honks.at(-1) ?? null;
  }

  ring(car) {
    this.honks = [...this.honks.filter((at) => this.clock - at < TUNE_LONGEST_GAP * TUNE_LENGTH), this.clock];
    const leapt = this.wildlife.alarm();
    if (this.playedTune()) {
      this.honks = [];
      this.plan(() => this.finishTune());
      return;
    }
    if (leapt) {
      this.found('leap');
      this.say(null, this.nextLine(leapt, ANIMALS[leapt]));
      this.quietUntil = this.clock + QUIET_BETWEEN_ANSWERS;
      return;
    }
    if (this.listeners.some((hears) => hears(car))) {
      this.quietUntil = this.clock + QUIET_BETWEEN_ANSWERS;
      return;
    }
    if (this.answer || this.clock < this.quietUntil) return;
    const { x, z } = car;
    this.plan(() => this.answerFrom(x, z));
  }

  playedTune() {
    const last = this.honks.slice(-TUNE_LENGTH);
    return last.length === TUNE_LENGTH && last.every((at, i) => !i || at - last[i - 1] < TUNE_LONGEST_GAP);
  }

  plan(run) {
    this.answer = { at: this.clock + ANSWER_AFTER, run };
  }

  update(dt) {
    this.clock += dt;
    if (this.answer && this.clock >= this.answer.at) {
      const { run } = this.answer;
      this.answer = null;
      this.quietUntil = this.clock + QUIET_BETWEEN_ANSWERS;
      run();
    }
    for (const boot of this.boots) if (boot.flight) this.fly(boot, dt);
    if (!this.game.isTalking && Math.hypot(this.car.vx, this.car.vz) < 0.8) this.lookForBoots();
  }

  lookForBoots() {
    const reaches = ({ x, z }, reach) => Math.hypot(this.car.x - x, this.car.z - z) < reach;
    const lying = this.boots.find((boot) => boot.whereabouts === 'snow' && reaches(boot.mesh.position, FETCH_REACH));
    if (lying) {
      this.fetch(lying);
      return;
    }
    const chewed = this.boots.find((boot) => boot.whereabouts === 'car' && this.clock - boot.fetchedAt > CHEWS_FOR && (reaches(boot.house.yard, DOORSTEP_REACH) || reaches(boot.house.gate, DOORSTEP_REACH)));
    if (chewed) this.giveBack(chewed);
  }

  fetch(boot) {
    boot.whereabouts = 'car';
    boot.fetchedAt = this.clock;
    this.launch(boot, boot.mesh.position.clone(), this.passengerWindow(), () => { boot.mesh.visible = false; });
    this.passenger.perform('joy');
    this.say(null, FETCHED);
  }

  giveBack(boot) {
    const { house } = boot;
    boot.whereabouts = 'home';
    this.launch(boot, this.passengerWindow(), doorstep(house), () => {
      boot.mesh.visible = false;
      this.sound.knock();
      this.surprises.blinkPorch(house);
      this.found('returned boot');
      this.heard.delete(house.id);
      this.say(house.person, this.nextLine('returned boot', BOOT_RETURNED));
    });
    this.sound.bark();
  }

  passengerWindow() {
    const { x, y, z, yaw } = this.car;
    return v3(x - Math.cos(yaw) * 0.8, y + 1.0, z + Math.sin(yaw) * 0.8);
  }

  answerFrom(x, z) {
    const away = (place) => Math.hypot(place.x - x, place.z - z);
    const awayFromHome = (house) => Math.min(away(house), away(house.yard), away(house.gate));
    const nearest = answering.reduce((best, house) => (awayFromHome(house) < awayFromHome(best) ? house : best));
    if (away(this.snowman.place) < SNOWMAN_REACH) this.askSnowman();
    else if (awayFromHome(nearest) < HOUSE_REACH) this.wake(nearest, x, z);
    else if (away(church) < CHURCH_REACH) this.disturbPastor();
    else if (lakeDistance(x, z) < LAKE_REACH) this.echoOverLake();
    else this.askTrailer() || this.shakeForest(x, z);
  }

  askTrailer() {
    const answer = this.trailer.answer();
    if (answer) this.say(null, answer);
    return Boolean(answer);
  }

  wake(house, x, z) {
    const note = this.surprises.noteOnDoorOf(house);
    if (note) {
      this.say(null, note);
      return;
    }
    const honks = this.count(house.id);
    const waiting = this.game.awaits(house);
    this.surprises.blinkPorch(house);
    if (house.id === 'korterid') {
      this.say(null, honks ? FLATS_ARGUE[Math.min(honks - 1, 1)] : FIRST_HONK[house.id]);
      return;
    }
    if (house.type === 'sauna' && (honks || !waiting)) {
      this.sauna.answer();
      return;
    }
    const patient = !honks || !house.person;
    if (patient) {
      const line = waiting ? COMING[house.lightGroup % COMING.length] : FIRST_HONK[house.id];
      this.say(house.person, line);
      this.play(line[2]);
    } else if (honks === 1) {
      this.say(house.person, LOSING_PATIENCE[house.lightGroup % LOSING_PATIENCE.length]);
    } else if (honks === 2) {
      this.found('boot');
      this.say(house.person, THROWS_BOOT);
      this.throwBoot(house, x, z);
    } else this.say(house.person, WANTS_BOOT_BACK[honks % WANTS_BOOT_BACK.length]);
  }

  play(trick) {
    if (trick === 'moo') for (const delay of [0, 0.9, 2.1]) this.sound.moo(delay);
    else if (trick) this.sound[trick]();
    else this.sound.knock();
  }

  disturbPastor() {
    this.found('hymn');
    const line = this.nextLine('kirik', PASTOR);
    this.say('Õpetaja', line);
    if (line[2]) for (const delay of [0.6, 1.9, 3.2]) this.sound.bell(delay, 1);
  }

  askSnowman() {
    this.found('snowman');
    this.say(null, this.nextLine('snowman', SNOWMAN_LINES));
  }

  echoOverLake() {
    this.found('echo');
    [0.1, 0.75, 1.4].forEach((delay, i) => this.sound.horn({ delay, strength: 0.5 / (i + 1), far: true }));
    this.say(null, this.nextLine('lake', LAKE));
  }

  shakeForest(x, z) {
    const line = this.nextLine('forest', FOREST);
    this.sound.horn({ delay: 0.1, strength: 0.18, far: true });
    if (line[2]) this.sound[line[2]]();
    const trees = this.wildlife.grid.near(x, z).filter((obstacle) => obstacle.kind === 'tree').sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, SNOWY_TREES);
    for (const tree of trees) this.dropSnow(tree);
    this.say(null, line);
  }

  dropSnow({ x, z }) {
    const ground = groundHeight(x, z);
    for (let i = 0; i < 26; i++) {
      const turn = Math.random() * Math.PI * 2;
      const height = 2 + Math.random() * 5;
      const out = 0.5 + Math.random() * (7.5 - height) * 0.32;
      this.puffs.emit(
        { x: x + Math.cos(turn) * out, y: ground + height, z: z + Math.sin(turn) * out },
        { x: Math.cos(turn) * 0.4, y: -0.3, z: Math.sin(turn) * 0.4 },
        { size: 0.16 + Math.random() * 0.22, growth: 0.7, life: 1.1 + Math.random() * 0.7, alpha: 0.3, gravity: 5 });
    }
  }

  finishTune() {
    this.found('tune');
    for (const delay of [0.15, 0.55]) this.sound.horn({ delay, strength: 0.6, far: true });
    this.passenger.perform('sing');
    this.say(null, TUNE);
  }

  throwBoot(house, x, z) {
    const boot = this.boots.reduce((oldest, candidate) => ((candidate.thrownAt ?? -1) < (oldest.thrownAt ?? -1) ? candidate : oldest));
    const from = doorstep(house);
    const distance = Math.hypot(x - from.x, z - from.z);
    const reach = Math.max(1.5, Math.min(BOOT_REACH, distance - BOOT_LANDS_SHORT)) / Math.max(distance, 0.01);
    const to = v3(from.x + (x - from.x) * reach, 0, from.z + (z - from.z) * reach);
    to.y = groundHeight(to.x, to.z) + 0.07;
    boot.thrownAt = this.clock;
    boot.house = house;
    this.launch(boot, from, to, () => this.landInSnow(boot, to));
  }

  launch(boot, from, to, land) {
    boot.flight = { from, to, land, clock: 0, heading: Math.atan2(to.x - from.x, to.z - from.z) };
    boot.mesh.visible = true;
    this.fly(boot, 0);
  }

  landInSnow(boot, { x, y, z }) {
    boot.whereabouts = 'snow';
    this.sound.thump(1.1);
    for (let i = 0; i < 12; i++) {
      const turn = (i / 12) * Math.PI * 2;
      this.puffs.emit({ x, y, z }, { x: Math.cos(turn) * 0.9, y: 0.6 + (i % 3) * 0.4, z: Math.sin(turn) * 0.9 }, { size: 0.14, growth: 0.8, life: 0.7, alpha: 0.3, gravity: 2.4 });
    }
  }

  fly(boot, dt) {
    const { flight, mesh } = boot;
    flight.clock += dt;
    const t = Math.min(1, flight.clock / BOOT_FLIGHT);
    mesh.position.lerpVectors(flight.from, flight.to, t);
    mesh.position.y += Math.sin(t * Math.PI) * 2.3;
    mesh.rotation.set(t * Math.PI * 3.5, flight.heading, 0, 'YXZ');
    if (t < 1) return;
    boot.flight = null;
    flight.land();
  }

  count(key) {
    const times = this.heard.get(key) ?? 0;
    this.heard.set(key, times + 1);
    return times;
  }

  nextLine(key, lines) {
    return lines[this.count(key) % lines.length];
  }

  found(surprise) {
    this.surprises.found.add(surprise);
  }

  say(speaker, [estonian, english]) {
    this.game.say(quote(speaker, estonian), english, 4.5);
  }
}
