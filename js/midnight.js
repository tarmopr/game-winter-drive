import { houses } from './layout.js';

const AFTER_DELIVERIES = 4;
const MORNING_AFTER_DELIVERIES = 7;
const QUIET_BEFORE = 2.5;
const HOUR = 150;
const MURI_SPEAKS_EVERY = 13;
const FIRST_WORDS_AFTER = 7;
const EARSHOT = 34;
const SNOWMAN_EARSHOT = 12;
const STROKES = 6;
const STROKE_SECONDS = 1.25;
const STRIKES = ['Südaöö. Jõuluööl räägivad loomad.', 'Midnight. On Christmas night, the animals can speak.'];
const MURI = [
  ['Lõpuks ometi! Mul on sulle kolm märkust.', 'At last! I have three remarks for you.'],
  ['Üks: sa sõidad nagu kass.', 'One: you drive like a cat.'],
  ['Kaks: see piparkook kukkus ise.', 'Two: that gingerbread fell all by itself.'],
  ['Kolm: auh. Vabandust, harjumus.', 'Three: woof. Sorry, habit.'],
  ['Postiljon on kahtlane. Ta käib iga päev!', 'The postman is suspicious. He comes every day!'],
  ['Ma tean, kes on hea koer. Lihtsalt ei kiitle.', 'I know who the good dog is. I just do not brag.'],
  ['Mis su nimi üldse on?', 'What is your name, by the way?'],
];
const FAREWELL = ['Kell saab kohe üks. Kõige tähtsam on … auh.', 'It is almost one. The most important thing of all is … woof.'];
const AT_HOME = {
  kuur: { speaker: 'Lehm', pitch: 78, lines: [['Hapukoor oli minu idee.', 'Sour cream was my idea.'], ['Kes see siin tuututab? Ma mäletan sind.', 'So you are the one who honks. I remember you.']] },
  mae: { speaker: 'Kanad', pitch: 430, lines: [['Kandiline muna on kunst.', 'A square egg is art.'], ['Kukk ei tea kella. Ta pakub.', 'The rooster cannot tell the time. He guesses.']] },
  jarve: { speaker: 'Kass', pitch: 300, lines: [['Ma lasen Mallel arvata, et see on tema maja.', 'I let Mall believe that it is her house.'], ['Sul ei olnud kala. Ma ei unusta.', 'You had no fish. I do not forget.']] },
  ait: { speaker: 'Öökull', pitch: 210, lines: [['Huu … huvitav küsimus.', 'Whoo … who knows.']] },
};
const ON_THE_ROAD = {
  fox: { speaker: 'Rebane', pitch: 340, lines: [['Ma ei varasta kanu. Ma laenan.', 'I do not steal hens. I borrow them.']] },
  hare: { speaker: 'Jänes', pitch: 480, lines: [['Ei saa peatuda! Ei saa peatuda!', 'Cannot stop! Cannot stop!']] },
  deer: { speaker: 'Metskits', pitch: 190, lines: [['Aeglasemalt! Siin elatakse.', 'Slow down! We live here.']] },
};
const SNOWMAN = { speaker: 'Lumememm', pitch: 120, lines: [['Mina ei ole loom. Mina ei räägi.', 'I am not an animal. I do not speak.']] };

const animalHomes = houses.filter(({ id }) => AT_HOME[id]);

export class Midnight {
  constructor(village) {
    const { physics, game, sound, surprises, passenger, wildlife, snowman, nightSky } = village;
    Object.assign(this, { village, car: physics, game, sound, surprises, passenger, wildlife, snowman, nightSky });
    this.reset();
  }

  reset() {
    this.clock = null;
    this.isOver = false;
    this.quiet = 0;
  }

  save() {
    return { isOver: this.isOver || this.clock !== null };
  }

  restore({ isOver }) {
    this.isOver = isOver;
  }

  update(dt) {
    if (this.isOver || (this.game.delivers && this.game.delivered.size >= MORNING_AFTER_DELIVERIES)) return;
    if (this.clock === null) {
      this.awaitMidnight(dt);
      return;
    }
    this.clock += dt;
    if (this.game.isTalking) return;
    if (this.clock > HOUR) {
      this.isOver = true;
      this.speakAsMuri(FAREWELL);
      return;
    }
    const neighbour = this.whoIsNear();
    if (neighbour) {
      this.gossip(neighbour);
      return;
    }
    if (this.clock < this.muriSpeaksAt || this.said >= MURI.length) return;
    this.muriSpeaksAt = this.clock + MURI_SPEAKS_EVERY;
    this.speakAsMuri(MURI[this.said++]);
    this.surprises.found.add('midnight');
  }

  awaitMidnight(dt) {
    const isDue = this.village.mode.brings('midnight') && this.game.state === 'driving' && this.game.progress >= AFTER_DELIVERIES && !this.game.isTalking;
    this.quiet = isDue ? this.quiet + dt : 0;
    if (this.quiet < QUIET_BEFORE) return;
    this.clock = 0;
    this.said = 0;
    this.heard = new Map();
    this.muriSpeaksAt = FIRST_WORDS_AFTER;
    for (let i = 0; i < STROKES; i++) this.sound.bell(i * STROKE_SECONDS, 0.55);
    this.village.stories.villageTime.strikeMidnight(HOUR);
    this.nightSky.raiseLights();
    this.game.say(...STRIKES, FIRST_WORDS_AFTER - 0.5);
  }

  whoIsNear() {
    const { x, z } = this.car;
    const away = (place) => Math.hypot(place.x - x, place.z - z);
    const met = this.wildlife.active.find(({ seen, distance }) => seen && distance < EARSHOT);
    const { iceFishing } = this.village.stories;
    const home = animalHomes.find((house) => away(iceFishing.catOf(house) ?? house) < EARSHOT);
    const candidates = [met && ON_THE_ROAD[met.kind], home && AT_HOME[home.id], away(this.snowman.place) < SNOWMAN_EARSHOT && SNOWMAN];
    return candidates.find((candidate) => candidate && (this.heard.get(candidate.speaker) ?? 0) < candidate.lines.length);
  }

  gossip({ speaker, pitch, lines }) {
    const times = this.heard.get(speaker) ?? 0;
    this.heard.set(speaker, times + 1);
    this.surprises.found.add('gossip');
    this.say(speaker, pitch, lines[times]);
  }

  speakAsMuri(line) {
    this.passenger.perform('talk');
    this.say('Muri', 165, line);
  }

  say(speaker, pitch, [estonian, english]) {
    this.sound.mumble(Math.min(12, Math.round(estonian.length / 5)), pitch);
    this.game.say(`${speaker}: „${estonian}“`, english, 4.8);
  }
}
