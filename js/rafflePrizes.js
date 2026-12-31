import { THINGS } from './things.js';
import { HIGHEST } from './raffleNumbers.js';
import { firstThenOthers, inTurn } from './inTurn.js';

const TICKET_COSTS = 50;
export const PRIZES_FIT = 8;
// The grand prize fits into no boot. This goes home instead.
const INSTEAD_OF_MACHINE = ['knob', 'coffee', 'kohuke'];
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

// What the neighbours have found for the raffle, one table after another.
const LOTS = [
  ['alarm', 'cone', 'mandarin', 'coffee', 'doily'],
  ['calendar', 'bolt', 'gingerbread', 'socks', 'egg'],
  ['pigPortrait', 'cranberries', 'candle', 'apple', 'kohuke'],
  ['doily', 'sparkler', 'carrot', 'alarm', 'lights'],
];

// What lies on the table of the raffle, what the next table is made of, and who still gets a ticket for nothing.
// Everything is written down at the moment a ticket is pulled, so nothing is lost by walking out before it has been read aloud.
export class RafflePrizes {
  constructor(hall) {
    this.hall = hall;
    const areKnown = (list) => list.filter((id) => THINGS[id]);
    const { laid, yours, given } = this.memory;
    this.hall.keepInMind({ laid: laid && laid.map((id) => (THINGS[id] ? id : null)), yours: areKnown(yours), given: areKnown(given) });
    if (!laid) this.layTable();
  }

  get memory() {
    return this.hall.memory;
  }

  get laid() {
    return this.memory.laid;
  }

  get isTableEmpty() {
    return !this.laid.some(Boolean);
  }

  // The first one ever is on the house.
  get price() {
    return this.memory.tickets && !this.memory.owed ? TICKET_COSTS : 0;
  }

  get hasPresentOfYours() {
    return this.laid.some((id) => id && this.memory.yours.includes(id));
  }

  // Presents of yours take whatever room the neighbours have left.
  layTable() {
    const { lot, given } = this.memory;
    const found = inTurn(LOTS, lot);
    const room = PRIZES_FIT - found.length;
    const yours = given.slice(0, room);
    this.hall.keepInMind({ laid: [...found.filter((id) => !yours.includes(id)), ...yours], yours, given: given.slice(room), lot: lot + 1 });
  }

  // A present waits for the next table and is worth a ticket at once.
  accept(id) {
    const { given, owed } = this.memory;
    this.hall.keepInMind({ given: given.includes(id) ? given : [...given, id], owed: owed + 1 });
  }

  owe() {
    this.hall.keepInMind({ owed: this.memory.owed + 1 });
  }

  // Pays, wins and carries it to the car. Once the table is empty, only the grand prize is left, and after it the next table is laid.
  draw() {
    const { purse, memory } = this.hall;
    const wasFree = memory.owed > 0 && memory.tickets > 0;
    purse.pay(this.price);
    const left = this.laid.flatMap((id, i) => (id ? [i] : []));
    const news = { tickets: memory.tickets + 1, owed: memory.owed - (wasFree ? 1 : 0) };
    if (!left.length) {
      purse.add(firstThenOthers(INSTEAD_OF_MACHINE, memory.grandWins));
      this.hall.keepInMind({ ...news, grandWins: memory.grandWins + 1 });
      this.layTable();
      return { number: HIGHEST, isGrand: true };
    }
    const spot = pickOne(left);
    const prize = this.laid[spot];
    this.hall.keepInMind({ ...news, laid: this.laid.map((id, i) => (i === spot ? null : id)) });
    purse.add(prize);
    return { number: spot + 1, prize, wasYours: memory.yours.includes(prize) };
  }
}
