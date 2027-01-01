import { inTurn } from './inTurn.js';
import { BURNT, COLOURS, HOW_MANY, INTO_FIRE, MISCOUNTED, ON_ANVIL, TOO_COLD, WELL_STRUCK, tapped } from './smithyWords.js';

const PER_BLOW = 0.2;
const SOFT_FROM = 3;
// A fresh iron has lain beside the coals meanwhile.
const NEW_IRON_STARTS_AT = 2;
const SHOWS_COLOUR_AFTER = 1.15;
const STARS_FOR = 1.3;
const ROUNDS = 3;
const BENDS_IN_ROUND = 1;
const ONE_MOMENT = 0.45;
const BLOWS = [['Üks löök', 'One blow'], ['Kaks lööki', 'Two blows'], ['Kolm lööki', 'Three blows']];
const ENOUGH = ['Jätame pooleli', 'Leave it for now'];

// From cold iron to a finished piece: first the colour, then the hammers. Nothing here runs away, and nothing can go wrong for good.
export class Forge {
  constructor(smithy) {
    this.smithy = smithy;
    this.praised = this.forgiven = 0;
  }

  // from: what goes into the fire. into: what it becomes on the anvil. onBurnt: what to keep of an iron that got too hot.
  begin({ from, into, onBurnt, onDone }) {
    Object.assign(this, { from, into, onBurnt, onDone, misses: 0, hasBurnt: false });
    const { company } = this.smithy;
    company.iron.become(from);
    company.iron.coolAtOnce();
    company.atFire();
    this.smithy.moveTo('forge');
    this.blown = 0;
    this.smithy.tell([this.isFirst ? INTO_FIRE.first : INTO_FIRE.again], () => this.askColour());
  }

  askColour() {
    this.smithy.pose('hilja', COLOURS[this.blown], [
      { text: ['Puhun!', 'Blow!'], does: () => this.blow() },
      { text: ['Alasile!', 'To the anvil!'], does: () => this.takeOut() },
      { text: ENOUGH, does: () => this.smithy.breakOff() },
    ]);
  }

  blow() {
    const { company } = this.smithy;
    this.blown++;
    company.pump();
    company.iron.wantedHeat = this.blown * PER_BLOW;
    const isBurnt = this.blown === COLOURS.length;
    this.smithy.after(SHOWS_COLOUR_AFTER, () => (isBurnt ? this.burn() : this.askColour()));
  }

  burn() {
    const { smithy, smithy: { company } } = this;
    company.burn();
    this.hasBurnt = true;
    this.onBurnt();
    smithy.after(STARS_FOR, () => smithy.tell(BURNT[this.from], () => {
      company.iron.become(this.from);
      this.blown = NEW_IRON_STARTS_AT;
      company.iron.coolAtOnce(this.blown * PER_BLOW);
      this.askColour();
    }));
  }

  takeOut() {
    if (this.blown >= SOFT_FROM) {
      this.toAnvil();
      return;
    }
    const line = TOO_COLD[Math.min(this.misses++, TOO_COLD.length - 1)];
    this.smithy.tell([line], () => this.askColour());
  }

  toAnvil() {
    this.smithy.company.atAnvil();
    this.smithy.moveTo('anvil');
    this.round = 0;
    this.smithy.tell([this.isFirst ? ON_ANVIL.first : ON_ANVIL.again], () => this.tap());
  }

  // Never as many as the time before, so that one has to listen. Or to read, with the sound off.
  tap() {
    const others = [1, 2, 3].filter((count) => count !== this.taps);
    this.taps = others[Math.floor(Math.random() * others.length)];
    this.smithy.caption(null);
    this.smithy.company.tap(this.taps, (count) => this.smithy.caption(tapped(count)), () => this.askBlows());
  }

  askBlows() {
    this.smithy.caption(HOW_MANY);
    this.smithy.ask([
      ...BLOWS.map((text, i) => ({ text, does: () => this.strike(i + 1) })),
      { text: ENOUGH, does: () => this.smithy.breakOff() },
    ]);
  }

  strike(blows) {
    const { smithy, smithy: { company } } = this;
    smithy.caption(null);
    company.strike(blows, () => {
      if (this.round === BENDS_IN_ROUND) company.iron.become(this.into);
      const line = blows === this.taps ? inTurn(WELL_STRUCK, this.praised++) : inTurn(MISCOUNTED, this.forgiven++);
      this.round++;
      smithy.tell([line], () => (this.round < ROUNDS ? this.tap() : smithy.after(ONE_MOMENT, () => this.finish())));
    });
  }

  get isFirst() {
    return !this.smithy.memory.forged;
  }

  finish() {
    this.smithy.keepInMind({ forged: this.smithy.memory.forged + 1 });
    this.onDone();
  }
}
