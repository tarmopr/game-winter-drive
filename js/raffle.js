import { RafflePrizes } from './rafflePrizes.js';
import { firstThenOthers, inTurn } from './inTurn.js';
import { inEuros } from './things.js';
import { ALL_THE_SAME, BRING_SOMETHING, CHOOSE, ENOUGH, ENOUGH_WITHOUT_REIN, GRAND_PRIZE, MINUTES, NEXT_TABLE, NUMBERS, ONE_LEFT, PRIZES, REMARKS, TREATED, TREATED_WITHOUT_EVI, TURNING, YOUR_OWN } from './hallWords.js';

const TICKETS_AN_EVENING = 3;
const LOOKS_AT_NUMBER = 0.9;
const ROLLS = [['Vasak', 'The left one'], ['Keskmine', 'The middle one'], ['Parem', 'The right one']];

// The raffle at the village hall, in which every ticket wins. The drum is turned once a visit; the stamp and the applause go with the first ticket of the evening.
export class Raffle {
  constructor(hall) {
    this.hall = hall;
    this.name = 'raffle';
    this.prizes = new RafflePrizes(hall);
    this.reset();
  }

  reset() {
    this.pulled = 0;
  }

  save() {
    return { pulled: this.pulled };
  }

  restore({ pulled = 0 } = {}) {
    this.pulled = pulled;
  }

  arrive(room) {
    Object.assign(this, { room, company: room.company, isDrumTurned: false });
    room.tickets.clear();
    room.stampMark.visible = this.pulled > 0;
    room.showKnob(!this.prizes.memory.grandWins);
    this.reveal();
    this.showTable();
  }

  // Whoever walks out in the middle has won all the same, and whoever closes the game hears of it next time.
  leave() {
    this.reveal();
  }

  showTable() {
    this.room.showPrizes(this.prizes.laid);
  }

  get isSoldOut() {
    return this.pulled >= TICKETS_AN_EVENING;
  }

  get answer() {
    const { price } = this.prizes;
    const [estonian, english] = this.pulled ? ['Veel üks', 'One more ticket'] : ['Võtan loosi', 'Take a ticket'];
    if (this.isSoldOut) return { text: [estonian, english], does: () => this.begin() };
    const costs = price ? [inEuros(price), inEuros(price)] : ['tasuta', 'free'];
    return { text: [`${estonian} (${costs[0]})`, `${english} (${costs[1]})`], does: () => this.begin() };
  }

  begin() {
    const { hall, prizes } = this;
    if (this.isSoldOut) hall.tell([this.company.isHere('rein') ? ENOUGH : ENOUGH_WITHOUT_REIN], () => hall.atDesk());
    else if (hall.purse.cents < prizes.price) this.helpOut();
    else if (this.isDrumTurned) this.offerTickets();
    else this.turnDrum();
  }

  // Somebody pays once. After that, a thing out of the boot is as good as money.
  helpOut() {
    const { hall, prizes } = this;
    if (prizes.memory.wasTreated) {
      hall.tell([BRING_SOMETHING], () => hall.atDesk());
      return;
    }
    hall.keepInMind({ wasTreated: true });
    prizes.owe();
    hall.tell([this.company.isHere('evi') ? TREATED : TREATED_WITHOUT_EVI], () => this.begin());
  }

  turnDrum() {
    const { hall, company, prizes } = this;
    this.isDrumTurned = true;
    hall.tell([{ ...(prizes.isTableEmpty ? ONE_LEFT : inTurn(TURNING, hall.memory.visits - 1)), shows: 'drum' }], () => {});
    company.turnDrum(() => this.offerTickets());
  }

  offerTickets() {
    const { hall, room, prizes } = this;
    hall.talk.stop();
    room.tickets.layOut();
    hall.pose('milvi', prizes.isTableEmpty ? ALL_THE_SAME : CHOOSE, ROLLS.map((text, i) => ({ text, does: () => this.pull(i) })));
    hall.show('tickets');
  }

  pull(index) {
    const ticket = this.prizes.draw();
    this.pulled++;
    this.hall.keepInMind({ unseen: ticket });
    this.hall.sound.card();
    this.room.tickets.pull(index, ticket.number, () => {
      this.hall.sound.riffle();
      this.hall.after(LOOKS_AT_NUMBER, () => this.readOut(ticket));
    });
  }

  readOut(ticket) {
    const { calls, hears } = NUMBERS[ticket.number];
    this.hall.tell([
      { by: 'milvi', says: calls, shows: 'tickets' },
      { by: 'tiiu', says: hears, does: () => this.room.tickets.clear() },
      ...(ticket.isGrand ? this.grandPrize() : this.prize(ticket)),
    ], () => this.finish());
  }

  prize({ prize, wasYours }) {
    const { tickets } = this.prizes.memory;
    const [says, ...afterwards] = wasYours
      ? [YOUR_OWN[0].says, YOUR_OWN[1]]
      : [PRIZES[prize], ...(this.pulled === 1 ? [inTurn(MINUTES, tickets - 1), inTurn(REMARKS, tickets - 1)] : [])];
    const isShown = () => {
      this.room.tickets.clear();
      this.room.pickUp(prize);
      this.reveal();
    };
    return [{ by: 'milvi', says, shows: 'table', does: isShown }, ...afterwards.map((line) => this.staged(line, () => this.showTable()))];
  }

  grandPrize() {
    const [first, ...rest] = firstThenOthers(GRAND_PRIZE, this.prizes.memory.grandWins - 1);
    const isShown = () => {
      this.room.tickets.clear();
      this.reveal();
    };
    return [this.staged(first, isShown), ...rest.map((line) => this.staged(line)), NEXT_TABLE];
  }

  // What happens while a line is being said.
  staged({ with: happening, ...line }, does = () => {}) {
    const happens = { stamp: () => this.company.stampIt(), applause: () => this.company.applaud(), knob: () => this.room.showKnob(false) }[happening];
    return { ...line, does: () => {
      does();
      happens?.();
    } };
  }

  // Muri takes the picture when everybody can see what it is.
  reveal() {
    const { surprises: { found }, memory: { unseen } } = this.hall;
    if (!unseen) return;
    const { isGrand, wasYours } = unseen;
    this.hall.keepInMind({ unseen: null });
    found.add('raffle');
    if (isGrand) found.add('grand prize');
    if (wasYours) found.add('own present');
  }

  finish() {
    this.reveal();
    this.showTable();
    this.hall.atDesk();
  }
}
