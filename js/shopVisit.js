import { Browsing } from './browsing.js';
import { ShopRoom } from './shopRoom.js';
import { THINGS, FOR_SALE, inEuros } from './things.js';

const NAME = ['Poeluuk', 'The hatch of the shop'];
const TOO_POOR = ['Selle raha eest võid seda vaadata. Vii enne naabritele pakke.', 'For that money you may look at it. Deliver something first.'];
const WELCOME = ['Kõik, mis on, on leti peal. Mis ei ole, on otsas.', 'Whatever there is, is on the counter. The rest is sold out.'];
const LINE_STAYS = 4.6;
const PITCH = 205;

// At Poe-Maire's counter, where small change turns into something for the boot.
export class ShopVisit extends Browsing {
  constructor(village) {
    super(village);
    this.leaves = 'Good night';
    this.startsAt = 'counter';
    this.sold = {};
    this.stock = FOR_SALE;
  }

  open(onLeave) {
    const { indoors } = this.village;
    this.onLeave = onLeave;
    indoors.enter(this, async () => {
      this.room ??= new ShopRoom(this.village);
      return this.room;
    }, NAME);
  }

  arrive() {
    this.isLeaving = false;
    this.say(WELCOME);
    this.beginBrowsing(FOR_SALE[0]);
  }

  say([estonian, english]) {
    const { game, sound } = this.village;
    sound.mumble(6, PITCH);
    game.say(`Poe-Maire: „${estonian}“`, `“${english}”`, LINE_STAYS);
  }

  updateIndoors() {
    const { company, maire, held } = this.room;
    const { isTalking } = this.village.game;
    maire.person.expression.isTalking = isTalking;
    company.attention = held ? held.model.position : null;
    company.listenTo(isTalking ? 'maire' : null);
  }

  about(id) {
    const { cents, name, about } = THINGS[id];
    const has = inEuros(this.village.purse.cents);
    return { name, about, note: inEuros(cents), deeds: [{ says: ['Ostan', `Buy it. You have ${has}`], does: () => this.buy(id) }] };
  }

  buy(id) {
    const { purse, sound } = this.village;
    const { cents, sold } = THINGS[id];
    if (!purse.pay(cents)) {
      this.say(TOO_POOR);
      return;
    }
    purse.add(id);
    sound.wrapper();
    this.sold[id] = (this.sold[id] ?? -1) + 1;
    this.say(sold[this.sold[id] % sold.length]);
    this.room.sell(id);
    this.describe();
  }

  goOut() {
    if (this.isLeaving) return;
    this.isLeaving = true;
    this.village.thingsCard.close();
    this.village.indoors.leave();
  }

  leave() {
    this.room.putBack();
    this.onLeave();
  }
}
