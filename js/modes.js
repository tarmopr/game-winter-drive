import { hasPlayed, recall, remember } from './storage.js';
import { EVENINGS } from './evenings.js';
import { RIVALS } from './rivals.js';

const STORED_AS = 'mode';
const [EVERYTHING, STEP_BY_STEP, OWN] = ['everything', 'step by step', 'own'];

// opens: after how many evenings this comes along, for whoever gets to know the village step by step.
export const SWITCHES = [
  { id: 'deliveries', name: 'Deliveries', about: 'Tonight’s round, and what neighbours send along.', opens: 0 },
  { id: 'strangers', name: 'Strangers and chores', about: 'Whoever waits by the road or comes out of the forest.', opens: 0 },
  { id: 'races', name: 'Race offers', about: 'Neighbours who would like to try a lap.', opens: 1 },
  { id: 'traffic', name: 'Busy roads', about: 'Otherwise one neighbour at a time.', opens: 1 },
  { id: 'hints', name: 'Muri’s hints', about: 'When nothing new has turned up for a while.', opens: 0 },
];

// Kinds of an evening. Whatever is switched off does not come to the player. It is never gone: whoever drives there finds it.
export const MODES = [
  { id: STEP_BY_STEP, name: 'Step by step', about: 'Deliveries first. The village shows you more with every evening.' },
  { id: EVERYTHING, name: 'Everything', about: 'Deliveries, and a village full of surprises on the way.', on: SWITCHES.map(({ id }) => id) },
  { id: 'explorer', name: 'Explorer', about: 'Nothing to deliver. The village and its secrets, one idea at a time.', on: ['strangers', 'traffic', 'hints'], greeting: ['Täna ei oota keegi pakki. Vaatame, mis külas teoksil on.', 'Nobody is waiting for a parcel tonight. Let us see what the village is up to.'] },
  { id: 'delivery', name: 'Delivery', about: 'Just the round. Nobody waits by the road, nobody wants to race.', on: ['deliveries', 'traffic'] },
  { id: 'races', name: 'Races', about: 'Straight to the start line, against whichever neighbour you like.', on: ['races'], startsRacing: true, start: 'To the start line', title: 'A quiet night, fresh snow, and a start line with nobody on it.' },
  { id: 'quiet', name: 'Quiet drive', about: 'Snow, lamps and the road. Nobody wants anything from you.', on: [], greeting: ['Head teed. Muud ei olegi täna vaja.', 'Have a good drive. Nothing else is needed tonight.'] },
  { id: OWN, name: 'My own mix', about: 'You choose what comes along.' },
];

// Who comes unasked, what switches them off, when they first come, and what there is to find with them. Whoever roams leaves the village at once.
const VISITORS = {
  errands: { needs: 'deliveries', opens: 0, roams: true, finds: ['errands', 'egg'] },
  eksitaja: { needs: 'strangers', opens: 2, roams: true, finds: ['eksitaja'] },
  greyOne: { needs: 'strangers', opens: 2, roams: true, finds: ['seen home', 'said the word'] },
  kratt: { needs: 'strangers', opens: 0, finds: [] },
  midnight: { needs: 'strangers', opens: 2, roams: true, finds: ['midnight', 'gossip'] },
  moose: { needs: 'strangers', opens: 0, roams: true, finds: ['moose'] },
  pastor: { needs: 'strangers', opens: 1, roams: true, finds: ['pastor ride'] },
  pisuhand: { needs: 'strangers', opens: 1, roams: true, finds: ['pisuhänd', 'dropped load', 'third of everything', 'only two'] },
  santa: { needs: 'strangers', opens: 0, roams: true, finds: ['santa', 'santa in the sauna', 'santa at the pub'] },
  shopVan: { needs: 'strangers', opens: 0, roams: true, finds: ['shop van', 'last kohuke'] },
  sausages: { needs: 'strangers', opens: 1, roams: true, finds: ['vorstipaine', 'no such thing', 'straight face', 'caught it too'] },
  toomas: { needs: 'strangers', opens: 1, roams: true, finds: ['tahma-toomas', 'two toomases', 'back again', 'fourteen', 'skittles'] },
  slippers: { needs: 'strangers', opens: 1, finds: ['slipper', 'elf'] },
};

export const ROAMERS = Object.keys(VISITORS).filter((visitor) => VISITORS[visitor].roams);

const GREETING = ['Tee on lahti ja aega on.', 'The road is open, and there is plenty of time.'];
const ALL_OPEN_AFTER = Math.max(...[...SWITCHES, ...Object.values(VISITORS)].map(({ opens }) => opens));

const needs = new Map([
  ...Object.values(VISITORS).flatMap(({ needs, opens, finds }) => finds.map((find) => [find, { needs, opens }])),
  ...EVENINGS.map(({ find }) => [find, { needs: 'deliveries', opens: 0 }]),
  ...Object.values(RIVALS).map(({ find }) => [find, { needs: 'races', opens: 0 }]),
]);

// What kind of evening the player wants.
export class Mode {
  // eveningsDone tells how many rounds have been finished so far.
  constructor({ hasFound, eveningsDone }) {
    Object.assign(this, { hasFound, eveningsDone, listeners: [] });
    const { id, own = SWITCHES.map((one) => one.id), letsRest = false, isNewcomer } = recall(STORED_AS) ?? { id: hasPlayed() ? EVERYTHING : STEP_BY_STEP, isNewcomer: !hasPlayed() };
    this.isNewcomer = Boolean(isNewcomer) && eveningsDone() < ALL_OPEN_AFTER;
    this.own = new Set(own);
    this.letsRest = letsRest;
    this.chosen = this.choices.find((mode) => mode.id === id) ?? this.choices[0];
    this.store();
  }

  // Only newcomers can take it step by step, until they have seen it all open.
  get choices() {
    return MODES.filter(({ id }) => id !== STEP_BY_STEP || this.isNewcomer);
  }

  get isOwn() {
    return this.chosen.id === OWN;
  }

  get startsRacing() {
    return Boolean(this.chosen.startsRacing);
  }

  isOpenYet({ opens }) {
    return this.chosen.id !== STEP_BY_STEP || this.eveningsDone() >= opens;
  }

  get switchedOn() {
    if (this.isOwn) return [...this.own];
    return this.chosen.on ?? SWITCHES.filter((one) => this.isOpenYet(one)).map(({ id }) => id);
  }

  has(id) {
    return this.switchedOn.includes(id);
  }

  // Nobody wants anything at all from the player.
  get isQuiet() {
    return !this.switchedOn.length;
  }

  get greeting() {
    return this.chosen.greeting ?? GREETING;
  }

  // Whether it can be found on an evening like this one.
  leadsTo(find) {
    const wanted = needs.get(find);
    return !wanted || (this.has(wanted.needs) && this.isOpenYet(wanted));
  }

  brings(visitor) {
    const { needs: wanted, finds } = VISITORS[visitor];
    return this.has(wanted) && this.isOpenYet(VISITORS[visitor]) && !this.isDoneWith(finds);
  }

  // Before that there is nothing to choose.
  get hasSomethingToRest() {
    return this.letsRest || Object.values(VISITORS).some(({ finds }) => finds.length > 0 && finds.every(this.hasFound));
  }

  // Finished things come back only as long as the player wants them to.
  isDoneWith(finds) {
    return this.letsRest && finds.length > 0 && finds.every(this.hasFound);
  }

  choose(id) {
    this.chosen = MODES.find((mode) => mode.id === id);
    this.keep();
  }

  turn(id) {
    if (!this.own.delete(id)) this.own.add(id);
    this.keep();
  }

  letRest(letsRest) {
    this.letsRest = letsRest;
    this.keep();
  }

  keep() {
    this.store();
    for (const tell of this.listeners) tell();
  }

  store() {
    const { chosen, own, letsRest, isNewcomer } = this;
    remember(STORED_AS, { id: chosen.id, own: [...own], letsRest, isNewcomer });
  }
}
