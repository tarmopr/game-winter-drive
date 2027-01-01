import { SYLLABLES } from './songs.js';

const SYLLABLE_LASTS = 0.40;
// Leader and choir overlap: whoever is quick brings it in on her last two syllables.
export const MAY_COME_IN = SYLLABLES - 2;
const LAST = SYLLABLES - 1;
const HELD_LONG_ENOUGH = 0.7;
const AIR_LASTS = 14;
export const WONDERS_AFTER = 7;
const RESTS = 0.9;

// Leads one song: where it is, and what your hand does to it. Nothing can go wrong in it. Without a hand the choir waits, and a hand that falls too soon only leaves somebody singing alone.
// choir is told what happens: leaderSings(line, syllable), sings(line, syllable), holds(), breaksOff(), comesToRest(), wonders() and ends().
export class SongLeading {
  constructor({ lines }, choir) {
    Object.assign(this, { lines, choir, heights: lines.map(() => []) });
    this.beginLine(0);
  }

  beginLine(index) {
    Object.assign(this, { index, phase: 'leader', step: 0, held: 0, waited: 0, rested: 0 });
    this.choir.leaderSings(this.line, 0);
  }

  get line() {
    return this.lines[this.index];
  }

  get syllable() {
    return Math.min(LAST, Math.floor(this.step));
  }

  get isLastLine() {
    return this.index === this.lines.length - 1;
  }

  get isHolding() {
    return this.phase === 'holds';
  }

  get isSinging() {
    return this.phase === 'sings' || this.isHolding;
  }

  get isOver() {
    return this.phase === 'over';
  }

  update(dt, hand) {
    this[this.phase](dt, hand);
  }

  leader(dt, hand) {
    const before = this.syllable;
    this.step += dt / SYLLABLE_LASTS;
    if (this.syllable !== before) this.choir.leaderSings(this.line, this.syllable);
    if (this.step >= MAY_COME_IN && hand.hasRisen) this.comeIn(hand);
    else if (this.step >= SYLLABLES) this.phase = 'waits';
  }

  waits(dt, hand) {
    if (hand.isUp) this.comeIn(hand);
    else this.wait(dt);
  }

  wait(dt) {
    const before = this.waited;
    this.waited += dt;
    if (before < WONDERS_AFTER && this.waited >= WONDERS_AFTER) this.choir.wonders();
  }

  comeIn(hand) {
    this.step = 0;
    this.goOn(hand);
  }

  goOn(hand) {
    this.phase = 'sings';
    this.waited = 0;
    this.sing(hand);
  }

  sing({ height }) {
    this.heights[this.index][this.syllable] = height;
    this.choir.sings(this.line, this.syllable);
    if (this.syllable < LAST) return;
    this.phase = 'holds';
    this.choir.holds();
  }

  sings(dt, hand) {
    if (!hand.isUp) {
      this.phase = 'pauses';
      this.choir.breaksOff();
      return;
    }
    const before = this.syllable;
    this.step += dt / SYLLABLE_LASTS;
    if (this.syllable !== before) this.sing(hand);
  }

  // Goes on from the syllable on which everybody fell silent.
  pauses(dt, hand) {
    if (hand.isUp) this.goOn(hand);
    else this.wait(dt);
  }

  holds(dt, hand) {
    if (hand.isUp && this.held < AIR_LASTS) {
      this.held += dt;
      this.heights[this.index][LAST] = hand.height;
      return;
    }
    this.phase = 'rests';
    this.rested = 0;
    if (this.held < HELD_LONG_ENOUGH) this.choir.breaksOff();
    else this.choir.comesToRest();
  }

  // Somebody has still something to say, or to sing.
  restLonger(seconds) {
    this.rested = -seconds;
  }

  rests(dt) {
    this.rested += dt;
    if (this.rested < RESTS) return;
    if (!this.isLastLine) {
      this.beginLine(this.index + 1);
      return;
    }
    this.phase = 'over';
    this.choir.ends();
  }

  over() {}
}
