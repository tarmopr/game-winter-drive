import { FIGURE_LENGTH, NOTHING, STEPS_PER_BAR, barsOfDance } from './danceSteps.js';
import { barsOf } from './tunes.js';

// A phone answers late and a beginner even later.
const WITHIN = 0.19;
const COUNTS_IN = 2 * STEPS_PER_BAR;
const LOOKS_AHEAD = 0.15;

// One round of the dance: where the music is, which claps are due, and what becomes of yours. Nothing can go wrong in it: a clap too few is done by the partner alone, and one too many is woven in.
export class DanceRound {
  constructor({ steps, beat }, { tune, musician, belt, onSolo }) {
    Object.assign(this, { beat, musician, belt, onSolo });
    this.bars = barsOfDance(steps);
    this.tune = barsOf(tune);
    this.time = -COUNTS_IN * beat;
    this.nextBar = -COUNTS_IN / STEPS_PER_BAR;
    this.claps = this.bars.flatMap(({ kind, signs }, bar) => signs.flatMap((sign, i) => (sign === NOTHING ? [] : [this.clapAt(bar * STEPS_PER_BAR + i, sign, kind)])));
    this.figure = Array(FIGURE_LENGTH).fill(NOTHING);
    this.tally = { met: 0, own: 0, solos: 0, kept: 0, made: 0 };
    const whirl = this.bars.flatMap(({ kind }, bar) => (kind === 'whirl' ? [bar * STEPS_PER_BAR] : []));
    this.whirl = { from: whirl[0], length: whirl.length * STEPS_PER_BAR };
    belt.warpUp(this.bars);
  }

  clapAt(step, sign, kind) {
    return { step, sign, kind, at: step * this.beat, isMet: false };
  }

  get step() {
    return this.time / this.beat;
  }

  get seconds() {
    return this.bars.length * STEPS_PER_BAR * this.beat;
  }

  get isOver() {
    return this.time >= this.seconds;
  }

  // Which bar a moment belongs to. Whoever is early means the next one.
  barAt(step) {
    return this.bars[Math.floor(Math.max(0, step + 0.5) / STEPS_PER_BAR)] ?? null;
  }

  get bar() {
    return this.barAt(this.step - 0.5);
  }

  // How far the whirl has come, from 0 to 1.
  get whirled() {
    const { from, length } = this.whirl;
    return Math.min(1, Math.max(0, (this.step - from) / length));
  }

  // The last clap and the next one, as seconds from now.
  get around() {
    let before = null;
    for (const clap of this.claps) {
      if (clap.at > this.time) return { before, after: clap };
      before = clap;
    }
    return { before, after: null };
  }

  update(dt) {
    this.time = this.musician.keepUp(this.time + dt);
    while (this.nextBar < this.bars.length && this.nextBar * STEPS_PER_BAR * this.beat - this.time < LOOKS_AHEAD + this.musician.lag) this.beginBar(this.nextBar++);
    this.belt.runTo(this.step);
    for (const clap of this.claps) {
      if (clap.isMet || clap.isPast || clap.at + WITHIN > this.time) continue;
      clap.isPast = true;
      if (clap.kind !== 'over') this.belt.leaveOut(clap);
    }
  }

  beginBar(index) {
    const after = index * STEPS_PER_BAR * this.beat - this.time;
    if (index < 0) {
      this.musician.countIn(after, this.beat);
      return;
    }
    const { kind } = this.bars[index];
    if (kind !== 'silence' && kind !== 'over') this.musician.play(this.tune[index % this.tune.length], after, this.beat);
    for (const { step } of this.claps) if (Math.floor(step / STEPS_PER_BAR) === index) this.musician.clap(step * this.beat - this.time);
  }

  clap(sign) {
    const { kind } = this.barAt(this.step) ?? {};
    if (this.step < -1 || kind === 'whirl') return;
    if (kind === 'yours') {
      this.invent(sign);
      return;
    }
    const due = this.claps.find((clap) => clap.sign === sign && !clap.isMet && Math.abs(clap.at - this.time) < WITHIN);
    if (due) this.meet(due);
    else if (kind === 'silence') this.clapAlone(sign);
    else this.weaveIn(sign);
  }

  meet(clap) {
    clap.isMet = true;
    this.tally[clap.kind === 'over' ? 'kept' : 'met']++;
    this.belt.weave(clap.step, clap.sign, 'met');
  }

  weaveIn(sign) {
    this.tally.own++;
    this.weaveOwn(sign);
  }

  clapAlone(sign) {
    this.tally.solos++;
    this.weaveOwn(sign);
    this.onSolo();
  }

  // Instead of whatever should have been there, unless that has been clapped already.
  weaveOwn(sign) {
    const step = Math.max(0, Math.round(this.step));
    const planned = this.claps.find((clap) => clap.step === step);
    if (planned?.isMet) {
      this.belt.flash('own');
      return;
    }
    if (planned) planned.isPast = true;
    this.belt.weave(step, sign, 'own');
  }

  // Goes onto the nearest step, and comes back as soon as your two bars are over.
  invent(sign) {
    const step = Math.max(0, Math.round(this.step));
    const turn = Math.floor(step / FIGURE_LENGTH);
    if (turn !== this.turn) this.figure.fill(NOTHING);
    this.turn = turn;
    this.tally.made++;
    this.figure[step % FIGURE_LENGTH] = sign;
    const again = this.clapAt(step + FIGURE_LENGTH, sign, 'echo');
    this.claps = [...this.claps.filter((clap) => clap.step !== again.step), again].sort((a, b) => a.step - b.step);
    this.belt.weave(step, sign, 'met');
    this.belt.weave(again.step, sign, 'due');
  }

  get hasBeenClapped() {
    return Object.values(this.tally).some(Boolean);
  }

  get due() {
    return this.claps.filter(({ kind }) => kind !== 'over').length;
  }
}
