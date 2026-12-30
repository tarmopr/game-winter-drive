import { houses } from './layout.js';
import { shared } from './lighting.js';

const YARD_RADIUS = 6.5;
const LEFT_YARD = 18;
const STILL_SECONDS = 1.2;
const CHURCH_REACH = 62;
const BLINKS = [1, 0, 1, 0, 1, 0, 1];
const BLINK_SECONDS = 0.24;
const GREETINGS = {
  kuuse: ['Kohvi? Kell on kolm öösel!', "Coffee? It's three in the morning!"],
  kase: ['Astu sisse, saapad ukse juurde!', 'Come in, boots by the door!'],
  tamme: ['Kes hoovi lumest puhtaks lükkab, saab suppi.', 'Whoever shovels the yard gets soup.'],
  saare: ['Kass kirjutas su autonumbri üles.', 'The cat has written down your number plate.'],
  nurme: ['See auto on vanem kui mina!', 'That car is older than I am!'],
  mae: ['Tasa, kanad magavad! … Noh, magasid.', 'Hush, the hens are asleep! … Well, they were.', 'crow'],
  poldu: ['Selliseid on mul kuuris kolm.', "I've got three of those in the shed."],
  kuur: ['Muu.', 'Moo.', 'moo'],
  oja: ['Oota, ma panen hambad suhu!', 'Wait, let me put my teeth in!'],
  metsa: ['Viimane külaline oli karu. Viisakas karu.', 'My last visitor was a bear. A polite one.'],
  ranna: ['Uks kinni, leil läheb välja!', "Shut the door, you're letting the steam out!", 'steam'],
  lounatalu: ['Parkimine maksab kaks pannkooki tund.', 'Parking is two pancakes an hour.'],
  jarve: ['Kass küsib, kas sul kala on.', 'The cat is asking if you brought fish.'],
  pihla: ['Kui sa oled jõuluvana, siis korsten on ummistunud.', "If you're Santa, the chimney is blocked."],
  lepa: ['Tasa! Naine arvab, et ma magan.', "Shh! My wife thinks I'm asleep."],
  soo: ['GPS saatis? Siin on ainult soo.', 'Did the GPS send you? There is only bog here.'],
  kivi: ['Lapsed arvavad, et su koer on põder.', 'The children think your dog is a moose.'],
  ait: ['Huu-huu.', 'Hoo-hoo.', 'hoot'],
  vana: ['Esimene külaline aastast 1987!', 'First visitor since 1987!'],
};
const AGAIN = [['Jälle sina!', 'You again!'], ['Kas sul endal kodu ei olegi?', "Don't you have a home of your own?"], ['Võta juba võti ka.', 'You may as well take a key.']];
const PASTOR = [
  ['Kes seal tuledega mängib?', "Who's playing with the lights?"],
  ['Aitäh. Ma olin psalmi keskel.', 'Thank you. I was halfway through a psalm.'],
  ['Väga naljakas.', 'Very funny.'],
  ['Issand näeb kõike. Ka pimedas.', 'The Lord sees everything. Even in the dark.'],
  ['Hea küll! Siis juba kellad ka!', "Fine! Then let's have the bells as well!"],
];
const SIGHTINGS = {
  deer: ['Metskitsed!', "Roe deer! Where there's one, there are more."],
  fox: ['Rebane!', 'A fox, off on business of its own.'],
  hare: ['Halljänes!', 'A brown hare, racing you for its life.'],
};

const visitable = houses.filter((house) => GREETINGS[house.id]);
const church = houses.find((house) => house.type === 'church');
// Tells the album about each find, except those of a round picked up again.
class Finds extends Set {
  add(find) {
    super.add(find);
    this.onAdd?.(find);
    return this;
  }

  restore(finds) {
    for (const find of finds) super.add(find);
  }
}

export class Surprises {
  constructor(game, sound, puffs) {
    this.game = game;
    this.sound = sound;
    this.puffs = puffs;
    this.found = new Finds();
    this.visits = new Map();
    this.still = 0;
    this.host = null;
    this.blinking = [];
    this.churchLit = true;
    this.churchLevel = 1;
    this.churchFlips = 0;
    // Each is asked first and returns true when the people inside should not notice the car.
    this.visitors = [];
    // Each is asked whether somebody has left a note on the door instead of staying at home.
    this.notes = [];
    // Each is asked whether something has happened in a house that is worth more than the usual greeting.
    this.news = [];
  }

  update(dt, car, animals) {
    this.greetVisitor(dt, car);
    this.blink(dt);
    this.fadeChurch(dt);
    for (const { kind, seen, distance, state } of animals) {
      if (!seen || state === 'visiting' || distance > 45 || this.found.has(kind) || this.game.isTalking) continue;
      this.found.add(kind);
      this.game.say(...SIGHTINGS[kind], 4);
    }
  }

  relightChurch() {
    this.churchLit = true;
    this.churchFlips = 0;
  }

  greetVisitor(dt, car) {
    if (this.host) {
      if (Math.hypot(car.x - this.host.yard.x, car.z - this.host.yard.z) > LEFT_YARD) this.host = null;
      return;
    }
    const house = visitable.find(({ yard }) => Math.hypot(car.x - yard.x, car.z - yard.z) < YARD_RADIUS);
    const parked = house && Math.hypot(car.vx, car.vz) < 0.5 && !this.game.isTalking;
    this.still = parked ? this.still + dt : 0;
    if (this.still < STILL_SECONDS || this.visitors.some((comesUnseen) => comesUnseen(house))) return;

    this.still = 0;
    this.host = house;
    this.answerDoor(house);
  }

  noteOnDoorOf({ id }) {
    for (const note of this.notes) if (note(id)) return note(id);
    return null;
  }

  newsAt({ id }) {
    for (const news of this.news) if (news(id)) return news(id);
    return null;
  }

  answerDoor(house) {
    const visit = this.visits.get(house.id) ?? 0;
    this.visits.set(house.id, visit + 1);
    this.found.add(house.id);
    const note = this.noteOnDoorOf(house);
    if (note) {
      this.game.say(...note, 5.5);
      return;
    }
    this.blinkPorch(house);
    const [estonian, english, trick] = this.newsAt(house) ?? GREETINGS[house.id];
    const line = visit && house.person ? AGAIN[(visit - 1) % AGAIN.length] : [estonian, english];
    const quoted = house.person ? `${house.person}: „${line[0]}“` : line[0];
    this.game.say(quoted, line[1], 5.5);
    if (trick === 'steam') this.letSteamOut(house);
    else if (trick) this.sound[trick]();
    else this.sound.knock();
  }

  blinkPorch({ lightGroup }) {
    if (!this.blinking.some((lamp) => lamp.group === lightGroup)) this.blinking.push({ group: lightGroup, clock: 0, steady: shared.uGroupLevel.value[lightGroup] });
  }

  letSteamOut(house) {
    const doorway = -house.length / 2 - 0.4;
    for (let i = 0; i < 90; i++) {
      const across = (Math.random() - 0.5) * 1.1;
      const height = Math.random();
      const speed = 0.4 + Math.random() ** 2 * 4.2;
      this.puffs.emit(
        { x: house.x + house.right.x * doorway + house.front.x * across, y: house.groundY + 0.6 + height * 1.5, z: house.z + house.right.z * doorway + house.front.z * across },
        { x: -house.right.x * speed + house.front.x * across, y: 0.3 + height * 1.1, z: -house.right.z * speed + house.front.z * across },
        { size: 0.22 + Math.random() * 0.3, growth: 0.8 + Math.random() * 0.7, life: 1.4 + Math.random() * 2.4, alpha: 0.15, gravity: -0.5 });
    }
  }

  blink(dt) {
    for (const lamp of this.blinking) {
      lamp.clock += dt;
      shared.uGroupLevel.value[lamp.group] = BLINKS[Math.floor(lamp.clock / BLINK_SECONDS)] ?? lamp.steady;
    }
    this.blinking = this.blinking.filter((lamp) => lamp.clock < BLINKS.length * BLINK_SECONDS);
  }

  beamSwitched(car) {
    if (Math.hypot(car.x - church.x, car.z - church.z) > CHURCH_REACH) return false;
    this.churchLit = !this.churchLit;
    this.found.add('kirik');
    const line = PASTOR[this.churchFlips % PASTOR.length];
    this.churchFlips++;
    this.sound.relay();
    this.game.say(`Õpetaja: „${line[0]}“`, line[1], 4.5);
    if (this.churchFlips % PASTOR.length) return false;
    this.found.add('pastor');
    for (let i = 0; i < 5; i++) this.sound.bell(0.4 + i * 1.6, 1);
    return true;
  }

  fadeChurch(dt) {
    const target = this.churchLit ? 1 : 0;
    if (this.churchLevel === target) return;
    const step = dt / (this.churchLit ? 0.9 : 0.25);
    this.churchLevel = this.churchLit ? Math.min(1, this.churchLevel + step) : Math.max(0, this.churchLevel - step);
    const warmingUp = this.churchLit && this.churchLevel < 0.6 && Math.sin(this.churchLevel * 60) > 0.2;
    shared.uGroupLevel.value[church.lightGroup] = warmingUp ? this.churchLevel * 0.3 : this.churchLevel;
  }
}
