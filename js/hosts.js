import { mayGoIndoors } from './hallway.js';
import { villageMaterial } from './lighting.js';
import { AT_EASE, Villager } from './villager.js';
import { FLESH, houseDress, houseShirt, slipper } from './wardrobe.js';

const HOST_TROUSERS = [0.045, 0.045, 0.055];
const SEWS_EVERY = 0.35;

const woman = { hat: 'none', wear: houseDress, mitten: FLESH, shin: slipper([0.36, 0.33, 0.28], [0.20, 0.05, 0.05]), trousers: [0.20, 0.13, 0.10] };
const man = { hat: 'none', wear: houseShirt, mitten: FLESH, shin: slipper([0.20, 0.20, 0.21], [0.07, 0.06, 0.05]), trousers: HOST_TROUSERS };

// Who opens the door, what they answer to each of their visitors, and what they say when the visitor leaves.
export const HOSTS = {
  vana: {
    name: 'Õie', pitch: 214, scale: [0.94, 0.90, 0.94],
    outfit: { ...woman, cloth: [0.10, 0.14, 0.24], trim: [0.42, 0.08, 0.07], hat: 'kerchief', hatColor: [0.55, 0.50, 0.42], hatBand: [0.40, 0.09, 0.08], hair: [0.52, 0.51, 0.49] },
    welcomes: {
      ants: [['Tere, Õie! Mina, Ants.', 'Hello, Õie! It is me, Ants.'], ['Tule sisse, Arvo! Kohvi juba keeb.', 'Come in, Arvo! The coffee is on.']],
      rein: [['Tere, Õie! Su õu on parkimiseks väga hea.', 'Hello, Õie! You have a very good yard for parking.'], ['Kaks pannkooki tund, eks ole? Juba praen.', 'Two pancakes an hour, was it not? They are in the pan.']],
    },
    goodbye: ['Tule jälle! Muidu ma ootan jälle kaua.', 'Come again! Or it will be another long wait.'],
  },
  nurme: {
    name: 'Kalju', pitch: 86, scale: [1.05, 0.97, 1.06],
    outfit: { ...man, cloth: [0.16, 0.19, 0.22], trim: [0.10, 0.045, 0.02], hair: [0.36, 0.33, 0.29], belly: 0.055 },
    welcomes: { ants: [['Tere! Tõin su sae tagasi. Üks kolmest on sinu oma.', 'Hello! I have brought your saw back. One of these three is yours.'], ['Vanasti oli külas üks saag. Ja see oli minu.', 'In my day the village had one saw. And it was mine.']] },
    goodbye: ['Vanasti ei läinud külalised nii vara.', 'In my day guests did not leave this early.'],
  },
  kuuse: {
    name: 'Leida', pitch: 205, scale: [0.95, 0.93, 0.96],
    outfit: { ...woman, cloth: [0.30, 0.060, 0.065], trim: [0.55, 0.50, 0.43], hair: [0.50, 0.48, 0.46] },
    welcomes: {
      ants: [['Tere õhtust! Ma tulin ainult korraks.', 'Good evening! I only came for a minute.'], ['Korraks on kolm tassi kohvi. Pühi jalad puhtaks!', 'A minute is three cups of coffee. Wipe your feet!']],
      sirje: [['Tere! Kas jõuluvana käis juba?', 'Hello! Has Santa been here yet?'], ['Ei. Aga kohv on valmis ja sina oled siin.', 'No. But the coffee is ready, and you are here.']],
      maie: [['Tere, Leida! Trepikoda saadab tervitusi.', 'Hello, Leida! The stairwell sends its greetings.'], ['Kõik kaksteist korterit? Siis on vaja suuremat tassi.', 'All twelve flats? Then we need a bigger cup.']],
    },
    goodbye: ['Juba lähed? Võta kooki kaasa!', 'Leaving already? Take some cake with you!'],
  },
  oja: {
    name: 'Tiiu', pitch: 220, scale: [0.93, 0.89, 0.93],
    outfit: { ...woman, cloth: [0.30, 0.20, 0.07], trim: [0.18, 0.12, 0.05], hat: 'kerchief', hatColor: [0.44, 0.07, 0.06], hatBand: [0.55, 0.46, 0.36] },
    welcomes: {
      ants: [['Tere, Tiiu! Kuidas käsi käib?', 'Hello, Tiiu! How are things going?'], ['Kell? Kell käib ette. Tule sisse!', 'The clock? It is going fast. Come in!']],
      sirje: [['Tere! Kas mu korstnapühkija on siin?', 'Hello! Is my chimney sweep here?'], ['Pirukas? On küll, astu sisse!', 'Something sweet? Of course, step inside!']],
    },
    goodbye: ['Mis sa ütlesid? Head aega!', 'What did you say? Goodbye!'],
  },
  mae: {
    name: 'Evi', pitch: 198, scale: [0.96, 0.96, 0.96],
    outfit: { ...woman, cloth: [0.34, 0.25, 0.09], trim: [0.20, 0.14, 0.05], hair: [0.22, 0.12, 0.06] },
    welcomes: {
      sirje: [['Tere, Evi! Kas sul mune on?', 'Hello, Evi! Have you got any eggs?'], ['On. Aga küsi enne kanade käest.', 'I have. But ask the hens first.']],
      maie: [['Tere, Evi! Kas võtan auto tuppa kaasa?', 'Hello, Evi! Shall I bring the car inside?'], ['Too. Kanad annavad ruumi.', 'Do. The hens will move up.']],
    },
    goodbye: ['Kanad jäid magama. Sõida tasa!', 'The hens have fallen asleep. Drive quietly!'],
  },
  metsa: {
    name: 'Uno', pitch: 96, scale: [1, 1.02, 1],
    outfit: { ...man, cloth: [0.36, 0.055, 0.045], trim: [0.045, 0.035, 0.035], beard: [0.30, 0.135, 0.050] },
    welcomes: {
      ranger: [['Tere, Uno! Põtra ei ole näinud?', 'Hello, Uno! You have not seen a moose?'], ['… Kohvi?', '… Coffee?']],
      rein: [['Tere, Uno! Kuhu ma võin parkida?', 'Hello, Uno! Where may I park?'], ['… Metsa.', '… In the forest.']],
    },
    goodbye: ['…', '…'],
  },
  soo: {
    name: 'Urmas', pitch: 112, scale: [1.02, 1, 1.02],
    outfit: { ...man, cloth: [0.20, 0.26, 0.15], trim: [0.30, 0.08, 0.06], hair: [0.12, 0.07, 0.04] },
    welcomes: { ranger: [['Tere, Urmas! Kas su siga on kodus?', 'Hello, Urmas! Is your pig at home?'], ['On. Ta vaatab televiisorit. Tule ka!', 'She is. She is watching television. Come and join her!']] },
    goodbye: ['Siga saadab tervisi!', 'The pig sends her regards!'],
  },
  jarve: {
    name: 'Mall', pitch: 202, scale: [0.95, 0.95, 0.95],
    outfit: { ...woman, cloth: [0.12, 0.24, 0.28], trim: [0.08, 0.14, 0.17], hair: [0.34, 0.27, 0.18] },
    welcomes: { ranger: [['Tere, Mall! Kas kass lubab mu sisse?', 'Hello, Mall! Will the cat let me in?'], ['Kass alles mõtleb. Aga mina luban.', 'The cat is still thinking. But I will.']] },
    goodbye: ['Kass vaatab aknast, kas sa ikka lähed.', 'The cat is at the window, making sure that you leave.'],
  },
  kivi: {
    name: 'Linda', pitch: 190, scale: [0.97, 0.98, 0.97],
    outfit: { ...woman, cloth: [0.24, 0.12, 0.20], trim: [0.14, 0.07, 0.12], hair: [0.42, 0.24, 0.08] },
    welcomes: { ranger: [['Tere, Linda! Kas lapsed magavad?', 'Hello, Linda! Are the children asleep?'], ['Magavad. Nad ise lihtsalt ei tea seda veel.', 'They are. They just do not know it yet.']] },
    goodbye: ['Tasa! Kui nad ärkavad, võta nad kaasa.', 'Quiet! If they wake up, you are taking them with you.'],
  },
};

// Sewn together a piece at a time while the visitor is still on the road, so that nobody notices it in the pictures per second.
class LateVillager extends Villager {
  beginSewing() {}
}

// Everybody who may open a door tonight.
export class Hosts {
  constructor(scene) {
    this.scene = scene;
    this.wool = villageMaterial({ vertexColors: true, roughness: 0.94 }, { wrap: 0.35, ambient: 1.5 });
    this.people = {};
    this.sewsIn = 0;
  }

  expectVisitorAt(id) {
    if (!HOSTS[id] || this.people[id]) return;
    const person = new LateVillager(this.wool, HOSTS[id].outfit);
    person.root.scale.set(...HOSTS[id].scale);
    person.root.visible = false;
    mayGoIndoors(person.root);
    person.wanted = AT_EASE;
    this.scene.add(person.root);
    this.people[id] = person;
  }

  update(dt) {
    this.sewsIn -= dt;
    if (this.sewsIn > 0) return;
    this.sewsIn = SEWS_EVERY;
    Object.values(this.people).find(({ pieces }) => pieces.length)?.sewNext();
  }

  at(id) {
    this.expectVisitorAt(id);
    const person = this.people[id];
    while (person?.pieces.length) person.sewNext();
    return person;
  }
}
