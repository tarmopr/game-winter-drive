import { recall, remember } from './storage.js';
import { THINGS, inEuros } from './things.js';

const NEWS_STAYS = 5;

const panel = document.getElementById('purse');
const [sum, boot] = panel.children;

// Small change, and what lies in the boot, kept from one evening to the next.
export class Purse {
  constructor({ game, sound }) {
    Object.assign(this, { game, sound });
    const { cents = 0, kohukesed = 0, things = { kohuke: kohukesed }, hasTankard = false, tankard = hasTankard ? 'beer' : null } = recall('purse') ?? {};
    this.cents = cents;
    this.things = things;
    this.tankard = tankard;
    this.newsUntil = 0;
    this.show();
  }

  // The news takes the place of the sum for a few seconds.
  earn(cents, news) {
    this.cents += cents;
    if (cents) this.sound.coins(cents);
    this.tell(cents ? `+${inEuros(cents)} ${news}` : news);
  }

  pay(cents) {
    if (this.cents < cents) return false;
    if (!cents) return true;
    this.cents -= cents;
    this.sound.coins(cents);
    this.tell(`−${inEuros(cents)}`);
    return true;
  }

  count(id) {
    if (id === 'tankard') return this.hasTankard ? 1 : 0;
    return this.things[id] ?? 0;
  }

  // In the order in which things lie in the boot.
  get aboard() {
    return Object.keys(THINGS).filter((id) => this.count(id));
  }

  add(id, count = 1) {
    this.things[id] = this.count(id) + count;
    this.changed();
  }

  take(id) {
    if (!this.things[id]) return false;
    this.things[id]--;
    this.changed();
    return true;
  }

  get hasTankard() {
    return this.tankard !== null;
  }

  addTankard(drink) {
    this.tankard = drink;
    this.changed();
  }

  takeTankard() {
    const drink = this.tankard;
    this.tankard = null;
    this.changed();
    return drink;
  }

  tell(news) {
    this.news = news.trim();
    this.newsUntil = this.game.clock + NEWS_STAYS;
    this.changed();
  }

  changed() {
    remember('purse', { cents: this.cents, things: this.things, tankard: this.tankard });
    this.show();
  }

  show() {
    const isNews = this.game.clock < this.newsUntil;
    const aboard = this.aboard.reduce((sum, id) => sum + this.count(id), 0);
    const money = this.cents ? inEuros(this.cents) : '';
    sum.textContent = isNews ? this.news : money;
    boot.textContent = aboard && !isNews ? `${money && ', '}${aboard} in the boot` : '';
    panel.classList.toggle('news', isNews);
  }

  update() {
    if (!this.newsUntil || this.game.clock < this.newsUntil) return;
    this.newsUntil = 0;
    this.show();
  }
}
