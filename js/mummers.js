import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { Villager, AT_EASE } from './villager.js';
import { Figure } from './sculpt.js';
import { wrapAngle, clamp } from './util.js';
import { RoadsideScene } from './roadsides.js';

const FURS = [[0.085, 0.058, 0.038], [0.050, 0.046, 0.044], [0.135, 0.090, 0.052]];
const LINEN = [[0.60, 0.59, 0.56], [0.56, 0.57, 0.60], [0.62, 0.58, 0.52]];
const PLACES = [{ x: 0, z: 0.25, size: 1 }, { x: 0.95, z: -0.25, size: 0.9 }, { x: -0.90, z: -0.15, size: 0.70 }];
const DANCES_FOR = 7;
const BEAT = 0.52;
const GRAINS_PER_SECOND = 26;

const RIDDLES = [
  { ask: ['Üks hani, neli nina?', 'One goose with four beaks. What is it?'], right: ['Padi.', 'A pillow.'], wrong: [['Väga imelik hani.', 'A very odd goose.'], ['Kalju peegli ees.', 'Kalju at the mirror.']] },
  { ask: ['Suvel kasukas, talvel alasti?', 'A fur coat in summer, naked in winter?'], right: ['Lehtpuu.', 'A leafy tree.'], wrong: [['Ranna saunaline.', 'The man in the sauna.'], ['Jõuluvana puhkusel.', 'Santa on holiday.']] },
  { ask: ['Lapp lapi peal, ilma nõela pistmata?', 'Patch upon patch, and never a stitch?'], right: ['Kapsas.', 'A cabbage.'], wrong: [['See auto.', 'This car.'], ['Kalju püksid.', "Kalju's trousers."]] },
  { ask: ['Isa alles sünnib, poeg juba katusel?', 'The father is still being born, the son is already on the roof?'], right: ['Tuli ja suits.', 'Fire and smoke.'], wrong: [['Korstnapühkija.', 'A chimney sweep.'], ['Keegi varastas redeli.', 'Somebody stole the ladder.']] },
];

export const MARDID = {
  find: 'mardid',
  speaker: 'Mardid',
  hello: ['Laske mardid sisse! Mardi küüned külmetavad!', 'Let the mummers in! Our fingernails are freezing!'],
  setting: ['See pole küll tare, aga käib kah. Arva ära!', 'It is no cottage, but it will do. Now guess!'],
  right: ['Õige! Olgu sul viljaõnne!', 'Right! May your grain grow well!'],
  wrong: ['Vale! Aga nii ilus, et viljaõnne ikkagi!', 'Wrong! But so lovely that you get the luck anyway!'],
  dress: (i) => ({ cloth: FURS[i], trim: FURS[i], isShaggy: true, hat: i === 2 ? 'beanie' : 'ushanka', hatColor: FURS[(i + 1) % 3], hatBand: [0.20, 0.15, 0.10], beard: [[0.30, 0.27, 0.23], [0.10, 0.07, 0.05], [0.45, 0.33, 0.16]][i], isLongBearded: true, mitten: [0.12, 0.05, 0.03], belly: 0.05, length: 0.42 }),
};

export const KADRID = {
  find: 'kadrid',
  speaker: 'Kadrid',
  hello: ['Laske kadrid sisse! Kadri tuli kaugelt maalt!', 'Let the kadrid in! Kadri has come from far away!'],
  setting: ['Ja Kadri jalad on märjad. Arva ära!', 'And her feet are wet. Now guess!'],
  right: ['Õige! Olgu sul karjaõnne! Ja koeraõnne.', 'Right! Luck with your herd! And with your dog.'],
  wrong: ['Vale! Muri teadis. Karjaõnne ikkagi!', 'Wrong! Muri knew it. Luck with your herd anyway!'],
  dress: (i) => ({ cloth: LINEN[i], trim: LINEN[(i + 1) % 3], hat: 'kerchief', hatColor: [[0.62, 0.60, 0.57], [0.52, 0.10, 0.08], [0.60, 0.58, 0.55]][i], hatBand: [[0.50, 0.08, 0.07], [0.62, 0.58, 0.50], [0.14, 0.20, 0.36]][i], hair: [[0.35, 0.33, 0.30], [0.30, 0.17, 0.07], [0.45, 0.30, 0.13]][i], scarf: [[0.50, 0.08, 0.07], [0.62, 0.58, 0.50]], mitten: [0.55, 0.50, 0.44], trousers: [0.30, 0.29, 0.28], belly: 0.03, length: 0.60 }),
};

const shuffled = (items) => items.map((item) => ({ item, order: Math.random() })).sort((a, b) => a.order - b.order).map(({ item }) => item);

function staffOf(material) {
  return new Figure()
    .add(new THREE.CylinderGeometry(0.021, 0.017, 1.64, 10, 6).translate(0, 0.82, 0), [0.17, 0.10, 0.055])
    .add(new THREE.TorusGeometry(0.055, 0.009, 8, 20).translate(0, 1.69, 0), [0.45, 0.36, 0.14])
    .build(material);
}

// Mummers of November: dark and shaggy on St Martin's day, all in white on St Catherine's.
export class Mummers extends RoadsideScene {
  constructor(scene, application, custom) {
    super(application, { radius: 1.1 });
    this.custom = custom;
    const wool = villageMaterial({ vertexColors: true, roughness: 0.95 }, { wrap: 0.3, ambient: 1.25 });
    this.people = PLACES.map(({ size }, i) => {
      const person = new Villager(wool, custom.dress(i));
      person.root.scale.setScalar(size);
      this.root.add(person.root);
      return person;
    });
    this.staff = staffOf(wool);
    this.people[0].arms[1].elbow.add(this.staff);
    this.staff.position.set(-0.01, -0.29, 0.03);
    scene.add(this.root);
  }

  say(lines, seconds) {
    this.sound.mumble(7, this.custom === KADRID ? 210 : 105);
    this.game.say(`${this.custom.speaker}: „${lines[0]}“`, `“${lines[1]}”`, seconds);
  }

  greet() {
    this.state = 'riddling';
    this.surprises.found.add(this.custom.find);
    this.passenger.perform('perk');
    this.sound.regilaul(this.custom === KADRID ? 1.5 : 1);
    this.lines = [[this.custom.hello, 3.6], [this.custom.setting, 3.4]];
    this.nextAt = this.clock;
    [this.riddle] = shuffled(RIDDLES);
  }

  riddling(dt) {
    this.perform(dt);
    if (this.isLeftBehind) {
      this.choice.close();
      this.state = 'content';
      return;
    }
    if (this.choice.isOpen || this.clock < this.nextAt) return;
    const next = this.lines.shift();
    if (next) {
      this.say(...next);
      this.nextAt = this.clock + next[1];
      return;
    }
    const { ask, right, wrong } = this.riddle;
    this.game.say(...ask, 90);
    const answers = shuffled([right, ...wrong]);
    this.choice.ask(answers, (index) => {
      this.say(answers[index] === right ? this.custom.right : this.custom.wrong, 5);
      this.state = 'dancing';
      this.dancesUntil = this.clock + DANCES_FOR;
      this.sound.regilaul(this.custom === KADRID ? 1.5 : 1, 1.2);
      this.passenger.perform('joy');
    });
  }

  dancing(dt) {
    this.perform(dt);
    if (Math.random() < GRAINS_PER_SECOND * dt) this.throwGrain();
    if (this.clock > this.dancesUntil) this.state = 'content';
  }

  throwGrain() {
    const from = this.root.localToWorld(new THREE.Vector3((Math.random() - 0.5) * 1.6, 1.35, 0.5));
    const to = { x: this.car.x - from.x, z: this.car.z - from.z };
    const speed = 0.7 + Math.random() * 0.5;
    this.sparks.emit(from, { x: to.x * speed, y: 1.8 + Math.random() * 1.6, z: to.z * speed }, { size: 0.022, life: 0.9 });
  }

  perform(dt) {
    const isDancing = this.state === 'dancing';
    const beat = this.clock / BEAT;
    const { x, z } = this.root.position;
    const toCar = wrapAngle(Math.atan2(this.car.x - x, this.car.z - z) - this.root.rotation.y);
    this.people.forEach((person, i) => {
      const place = PLACES[i];
      const at = this.root.localToWorld(new THREE.Vector3(place.x, 0, place.z));
      const hop = isDancing ? 0.13 * Math.abs(Math.sin((beat + i * 0.5) * Math.PI)) : 0.03 * Math.max(0, Math.sin((beat * 0.5 + i * 0.33) * Math.PI));
      person.root.position.set(place.x, groundHeight(at.x, at.z) - this.root.position.y + hop, place.z);
      person.root.rotation.y = (isDancing ? Math.sin(beat * Math.PI * 0.5 + i) * 0.9 : 0) + clamp(toCar, -0.7, 0.7);
      const swing = Math.sin((beat + i * 0.5) * Math.PI);
      const free = { forward: isDancing ? 1.2 + 0.6 * swing : 0.35, out: isDancing ? 1.1 : 0.25, bend: 0.7 };
      const holding = { forward: 0.55 + (isDancing ? 0.35 * swing : 0), out: 0.42, bend: 1.0 };
      person.wanted = { ...AT_EASE, tilt: 0.10 * swing, nod: 0.04, arms: i ? [free, free] : [free, holding] };
      person.update(dt);
    });
    this.staff.rotation.x = -(this.people[0].arms[1].shoulder.rotation.x + this.people[0].arms[1].elbow.rotation.x);
    this.staff.position.set(0, -0.29, 0.04).add(new THREE.Vector3(0, -0.95, 0).applyEuler(this.staff.rotation));
  }
}
