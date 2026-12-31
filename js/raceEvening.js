import { RIVALS } from './rivals.js';

const FREE = ['Stardijoon on vaba. Kellega?', 'The start line is free. Who shall it be?'];
const ONCE_MORE = ['Stardijoon ei väsi. Kellega nüüd?', 'The start line never gets tired. Who is next?'];
const ANYBODY = ['Otsin vastase', 'Find somebody to race'];
const SOMEBODY_ELSE = ['Keegi teine', 'Somebody else'];
const LINE_STAYS = 60;
const OFFERS_AT_ONCE = 3;
const DRIVES_OFF_AT = 3;
const STANDS_BELOW = 1;

const answerOf = ({ who }) => [who.name, `in ${who.car.name}`];

// An evening for nothing but racing: who shall it be, one lap, and who is next.
export class RaceEvening {
  constructor(village) {
    this.village = village;
    this.reset();
  }

  reset() {
    this.stopAsking();
    this.from = 0;
    this.hasRaced = false;
    this.isDue = true;
  }

  save() {
    return null;
  }

  get races() {
    return this.village.stories.races;
  }

  get isAsking() {
    return Boolean(this.answers) && this.village.choice.answers === this.answers;
  }

  // Nobody drives against the car they have lent out.
  get rivals() {
    return this.village.stories.traffic.neighbours.filter((neighbour) => RIVALS[neighbour.who.id] && !neighbour.isLentOut);
  }

  get mayAsk() {
    const { mode, game, choice, stories, indoors, stroll } = this.village;
    return mode.startsRacing && game.state === 'driving' && !indoors.isMoving && !indoors.isAway && !choice.isOpen && !stroll.isGoing && !stories.traffic.talking && !this.races.lastWord && this.races.canBegin;
  }

  update() {
    if (this.races.isOn) {
      this.hasRaced = this.isDue = true;
      return;
    }
    if (this.isAsking) {
      if (!this.village.mode.startsRacing || this.village.physics.speed > DRIVES_OFF_AT) this.stopAsking();
      else if (!this.village.game.isTalking) this.sayQuestion();
      return;
    }
    const isInterrupting = this.hasRaced && this.village.game.isTalking;
    if (this.isDue && !isInterrupting && this.mayAsk) this.ask();
  }

  // Whoever has driven off instead can still stop and look for somebody.
  get deed() {
    if (this.isDue || !this.mayAsk || this.village.physics.speed > STANDS_BELOW) return null;
    return { says: ANYBODY, does: () => this.ask() };
  }

  ask() {
    const { game, choice } = this.village;
    const { rivals } = this;
    const offered = Array.from({ length: OFFERS_AT_ONCE }, (_, i) => rivals[(this.from + i) % rivals.length]);
    this.isDue = false;
    this.answers = [...offered.map(answerOf), SOMEBODY_ELSE];
    this.sayQuestion();
    choice.ask(this.answers, (index) => {
      this.answers = null;
      game.messageUntil = 0;
      if (offered[index]) this.races.lineUp(offered[index]);
      else {
        this.from += OFFERS_AT_ONCE;
        this.ask();
      }
    });
  }

  // Whoever else has something to say comes in between. The question belongs to its answers.
  sayQuestion() {
    this.village.game.say(...(this.hasRaced ? ONCE_MORE : FREE), LINE_STAYS);
  }

  stopAsking() {
    if (!this.answers) return;
    const { choice, game } = this.village;
    if (this.isAsking) {
      choice.close();
      game.messageUntil = 0;
    }
    this.answers = null;
  }
}
