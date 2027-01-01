import { DanceBelt } from './danceBelt.js';
import { DanceMusic } from './danceMusic.js';
import { DanceRound } from './danceRound.js';
import { ENCORE, NOTHING, ROUNDS } from './danceSteps.js';
import { AFTER, AFTER_AGAIN, BEFORE, CLAP_TO_BEGIN, ENCORE_BEGINS, ENCORE_IS_OVER, ENOUGH, JOIN, JOIN_AGAIN, MILVI_BEGINS, MOPS, MUSIC_IS_OVER, NEXT_ROUND, NO_MISTAKES, ONE_MORE, ONE_MORE_QUESTION, PAUSE_KEPT, ROUND_BEGINS, SOLO, SOME_OF_YOUR_OWN, STARTED_LATE, STOOD_NICELY } from './danceWords.js';
import { firstThenOthers, inTurn } from './inTurn.js';
import { POLKA_FOR_A_PAIR_AND_A_HALF } from './tunes.js';

const KEYS = { ArrowLeft: '<', KeyA: '<', ArrowRight: '>', KeyD: '>', ArrowDown: 'o', ArrowUp: 'o', KeyS: 'o', KeyW: 'o', Space: 'o', Enter: 'o' };
// So many of Tiiu's last four bars, and she takes it for an encore.
const CLAPS_ALONG = 4;
const CLAP_STAYS = 600;
const SAYS_FOR = 2.6;

// "Pooleteise paari tants": one couple is one too few, until you come. Nobody counts what you clap: what differs becomes a version of its own.
export class Dance {
  constructor(hall) {
    this.hall = hall;
    this.name = 'dance';
    this.belt = new DanceBelt((sign) => this.clap(sign));
    this.music = new DanceMusic(hall.sound);
    this.reset();
  }

  reset() {
    this.isDancedTonight = false;
  }

  save() {
    return { isDancedTonight: this.isDancedTonight };
  }

  restore({ isDancedTonight = false } = {}) {
    this.isDancedTonight = isDancedTonight;
  }

  get memory() {
    return this.hall.memory;
  }

  // Milvi has no hand free for a fourth thing, so this one hangs on the notice board.
  get answer() {
    return { text: this.isDancedTonight ? JOIN_AGAIN : JOIN, does: () => this.begin() };
  }

  arrive(room) {
    this.room = room;
    this.floor = room.company.floor;
    room.hangBelt(this.memory.figure);
    this.stop();
  }

  leave() {
    this.stop();
    this.belt.rollUp();
    this.floor?.close();
  }

  stop() {
    this.round = this.comes = null;
    this.belt.hide();
    this.music.stop();
  }

  begin() {
    const { hall, memory } = this;
    this.evening = memory.dances;
    hall.tell(this.staged(firstThenOthers(BEFORE, this.evening)), () => {
      if (!this.floor.isOpen) this.gather();
      const mops = this.floor.dancers.filter(({ id }) => !hall.company.isHere(id)).map(({ id }) => ({ ...MOPS[id], shows: this.viewOf(id) }));
      this.say(mops, () => this.beginRound(0));
    });
  }

  // Whoever has to be there when everybody gets up may be away tonight.
  staged(lines) {
    const shown = lines.filter(({ by }) => this.hall.company.isHere(by));
    const starts = shown.findIndex(({ cue }) => cue === 'gather');
    return shown.map(({ cue, shows, ...line }, i) => ({ ...line, shows: starts >= 0 && i > starts ? shows ?? 'dance' : undefined, does: () => cue && this.gather() }));
  }

  gather() {
    this.floor.gather(ROUNDS.map(({ partner }) => partner));
    this.belt.rollOut();
  }

  // On the floor one looks at whoever speaks without leaving one's place.
  say(lines, onEnd) {
    this.hall.tell(lines.map(({ cue, ...line }) => ({ shows: this.viewOf(line.by), ...line })), onEnd);
  }

  viewOf(id) {
    if (id === 'milvi') return 'musician';
    return id === this.floor.partner?.id ? 'dance' : 'other couple';
  }

  // The belt is already laid out, and begins to run with the first clap.
  beginRound(index) {
    const { hall } = this;
    const plan = ROUNDS[index] ?? ENCORE;
    this.index = index;
    const { partner } = plan;
    const begins = plan === ENCORE ? [] : [hall.company.isHere(partner) ? ROUND_BEGINS[partner] : MILVI_BEGINS[partner]];
    this.say(begins, () => {
      hall.show('dance');
      this.comes = plan;
    });
  }

  // Whoever taps quickly through the talk is there before the others.
  whenReady() {
    if (!this.comes || !this.floor.isReady()) return;
    this.take(this.comes);
    this.comes = null;
    if (this.index === 0) this.hall.game.say(`Milvi: „${CLAP_TO_BEGIN.says[0]}“`, `“${CLAP_TO_BEGIN.says[1]}”`, CLAP_STAYS);
  }

  take({ steps, beat }) {
    this.round = new DanceRound({ steps: inTurn(steps, this.evening), beat }, { tune: POLKA_FOR_A_PAIR_AND_A_HALF, musician: this.music, belt: this.belt, onSolo: () => this.solo() });
    this.isWaiting = true;
    this.belt.runTo(this.round.step);
    this.belt.show();
  }

  press(code) {
    if (!this.round || !KEYS[code]) return false;
    this.clap(KEYS[code]);
    return true;
  }

  clap(sign) {
    const { round, hall } = this;
    if (!round || hall.village.halted) return;
    this.floor.strike(sign);
    hall.sound.clapMittens();
    if (this.isWaiting) {
      this.isWaiting = false;
      hall.game.messageUntil = 0;
      this.music.begin(round.time);
      return;
    }
    round.clap(sign);
  }

  // Said at once, by whoever is there to hear a solo.
  get cheers() {
    return SOLO.find(({ by }) => this.hall.company.isHere(by));
  }

  // The silence has been broken, and that is the best thing that could happen to it.
  solo() {
    const { hall } = this;
    hall.surprises.found.add('solo clap');
    this.floor.stare();
    const line = this.cheers;
    if (!line || this.round.tally.solos > 1) return;
    const { name, pitch } = hall.voiceOf(line.by);
    hall.sound.mumble(4, pitch);
    hall.game.say(`${name}: „${line.says[0]}“`, `“${line.says[1]}”`, SAYS_FOR);
  }

  update(dt) {
    if (!this.floor?.isOpen) return;
    this.whenReady();
    const { round } = this;
    if (round && !this.isWaiting) round.update(dt);
    this.floor.update(dt, this.isWaiting ? null : round);
    if (round?.isOver) this.endRound(round);
  }

  endRound(round) {
    const { index, hall, memory } = this;
    const { kept } = round.tally;
    this.stop();
    if (index === ROUNDS.length - 1 && round.figure.some((sign) => sign !== NOTHING)) hall.keepInMind({ figure: round.figure.join('') });
    if (index < ROUNDS.length - 1) {
      this.say(this.remarksOn(round), () => this.offerNext(index + 1));
      return;
    }
    if (index === ROUNDS.length) {
      hall.surprises.found.add('encore');
      this.say(ENCORE_IS_OVER, () => this.finish());
      return;
    }
    hall.surprises.found.add('folk dance');
    this.isDancedTonight = true;
    hall.keepInMind({ dances: memory.dances + 1 });
    if (kept >= CLAPS_ALONG) this.say(ENCORE_BEGINS, () => this.beginRound(ROUNDS.length));
    else this.say([...this.remarksOn(round), MUSIC_IS_OVER, STARTED_LATE], () => this.finish());
  }

  remarksOn(round) {
    const { company } = this.hall;
    const { tally: { met, own, made, solos }, due, hasBeenClapped } = round;
    if (!hasBeenClapped) return [STOOD_NICELY[this.index]];
    if (this.index === 1 && company.isHere('rein')) {
      if (!solos) return [PAUSE_KEPT];
      if (this.cheers !== SOLO[1]) return [SOLO[1]];
    }
    if (met === due && !own && !made && !solos) return [NO_MISTAKES];
    return [inTurn(SOME_OF_YOUR_OWN.filter(({ by }) => company.isHere(by)), this.evening + this.index)];
  }

  offerNext(index) {
    const { hall } = this;
    hall.ask([
      { text: NEXT_ROUND, does: () => {
        this.floor.moveUp();
        this.beginRound(index);
      } },
      { text: ENOUGH, does: () => this.goBack() },
    ]);
  }

  finish() {
    const { hall, memory: { figure } } = this;
    this.room.hangBelt(figure);
    this.say(this.evening ? inTurn(AFTER_AGAIN, this.evening - 1) : AFTER, () => {
      hall.pose('milvi', ONE_MORE_QUESTION, [
        { text: ONE_MORE, does: () => {
          this.belt.rollUp();
          this.floor.close();
          hall.company.settleDown();
          hall.cutTo('milvi');
          this.begin();
        } },
        { text: ENOUGH, does: () => this.goBack() },
      ]);
      hall.show('musician');
    });
  }

  goBack() {
    const { hall, floor } = this;
    this.stop();
    this.belt.rollUp();
    floor.close();
    hall.company.settleDown();
    hall.cutTo('milvi');
    hall.atDesk();
  }
}
