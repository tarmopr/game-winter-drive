import { houses, iceRoad, nearestOnRoad, rinkDistance, sauna } from './layout.js';

const HELPS_NEARBY_AFTER = 110;
const HELPS_ANYWHERE_AFTER = 240;
const STAYS = 7;
const DRIVING_FASTER_THAN = 1;

const church = houses.find((house) => house.type === 'church');
const isWithin = (reach, place) => ({ physics }) => Math.hypot(physics.x - place.x, physics.z - place.z) < reach;
const isByIceRoad = ({ physics }) => nearestOnRoad(iceRoad, physics.x, physics.z).distance < 30;

// What Muri's list is getting at. Each hint may know a moment that suits it, and when it would be of no use.
export const HINTS = {
  pastor: {
    line: ['Õpetajale meeldib, kui öö on pime ja rahulik.', 'The pastor likes his nights dark and steady.'],
    suits: isWithin(90, church),
  },
  'returned boot': {
    line: ['Kui kannatus katkeb, hakkavad asjad lendama. Muri toob need hea meelega tagasi.', 'When patience runs out, things start to fly. Muri likes fetching.'],
  },
  leap: {
    line: ['Metsloomad ei oota valju tervitust.', 'Wild animals never expect a loud hello.'],
    suits: ({ wildlife }) => wildlife.active.some((animal) => animal.seen),
  },
  tune: {
    line: ['Seda koputust teavad kõik. Keegi peab ainult alustama.', 'Everyone knows how that old knock ends. Somebody only has to start it.'],
  },
  sauna: {
    line: ['Rannasaunas on vaikne. Muri arvates liiga vaikne.', 'It is quiet in the beach sauna. Too quiet, thinks Muri.'],
    suits: isWithin(60, sauna),
  },
  doughnut: {
    line: ['Seal, kus jää on puhtaks lükatud, lõhnab sõõrikute järele.', 'Where the ice is swept clean, Muri can smell doughnuts.'],
    suits: ({ physics }) => rinkDistance(physics.x, physics.z) < 60,
  },
  'ice road': {
    line: ['Jääteel on kuldne kesktee kõige halvem tee.', 'On the ice road, the golden middle way is the worst way.'],
    suits: isByIceRoad,
  },
  pike: {
    line: ['Jäätee all elab keegi, kes ei salli kõhklejaid: ei kiire ega aeglane.', 'Someone under the ice road cannot stand ditherers, neither fast nor slow.'],
    suits: isByIceRoad,
  },
  errands: {
    line: ['Naabrid saadavad üksteisele kraami. Sul on ju niikuinii sama tee.', 'Neighbours send each other things. Handy that you are going that way.'],
    isUseful: ({ game, evenings }) => game.state === 'driving' && !evenings.carriesPeople,
  },
  kratt: {
    line: ['Hangedes magab vana kola. Vanaema teadis, mis kolmest asjast kokku saab.', 'Old junk sleeps in the snowbanks. Grandma knew what three pieces make.'],
  },
  counting: {
    line: ['Abiline ei tohi tööta jääda. Ristteel tulevad suured mõtted.', 'A helper must never run out of work. Crossroads are good for big ideas.'],
    suits: ({ kratt }) => kratt.state === 'serving',
    isUseful: ({ kratt }) => kratt.state === 'serving',
  },
  gossip: {
    line: ['Korra aastas, kesköö paiku, on loomadel arvamus. Püsi nende lähedal.', 'Once a year, around midnight, animals have opinions. Stay near them.'],
    suits: ({ midnight }) => midnight.clock !== null,
    isUseful: ({ game, midnight }) => game.state === 'driving' && !midnight.isOver,
  },
};

// Says a hint aloud when nothing new has turned up for a while, each of them once.
export class Hints {
  constructor(village) {
    this.village = village;
    this.told = new Set();
    this.quiet = 0;
    this.discoveries = 0;
  }

  update(dt) {
    const { game, surprises, physics, chauffeur, choice, todo, passenger } = this.village;
    const discoveries = surprises.found.size + game.delivered.size;
    if (discoveries !== this.discoveries) {
      this.discoveries = discoveries;
      this.quiet = 0;
    }
    const isDriving = Math.hypot(physics.vx, physics.vz) > DRIVING_FASTER_THAN && !chauffeur.isDriving;
    if (!isDriving) return;
    this.quiet += dt;
    if (this.quiet < HELPS_NEARBY_AFTER || game.isTalking || choice.isOpen) return;

    const useful = todo.unfinished.filter((find) => !this.told.has(find) && (HINTS[find].isUseful?.(this.village) ?? true));
    const suited = useful.find((find) => HINTS[find].suits?.(this.village));
    const find = suited ?? (this.quiet > HELPS_ANYWHERE_AFTER ? useful[0] : null);
    if (!find) return;

    this.told.add(find);
    this.quiet = 0;
    passenger.perform('perk');
    game.say(...HINTS[find].line, STAYS);
  }
}
