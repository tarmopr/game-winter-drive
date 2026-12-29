import { recall, remember } from './storage.js';

const NEWS_STAYS = 5;

const count = document.getElementById('purse');
const inEuros = (cents) => `${(cents / 100).toFixed(2)} €`;

// Small change, kohukesed and a tankard to share, kept from one evening to the next.
export class Purse {
  constructor({ game, sound }) {
    Object.assign(this, { game, sound });
    const { cents = 0, kohukesed = 0, hasTankard = false } = recall('purse') ?? {};
    this.cents = cents;
    this.kohukesed = kohukesed;
    this.hasTankard = hasTankard;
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

  addKohuke() {
    this.kohukesed++;
    this.changed();
  }

  takeKohuke() {
    if (!this.kohukesed) return false;
    this.kohukesed--;
    this.changed();
    return true;
  }

  addTankard() {
    this.hasTankard = true;
    this.changed();
  }

  takeTankard() {
    this.hasTankard = false;
    this.changed();
  }

  tell(news) {
    this.news = news.trim();
    this.newsUntil = this.game.clock + NEWS_STAYS;
    this.changed();
  }

  changed() {
    remember('purse', { cents: this.cents, kohukesed: this.kohukesed, hasTankard: this.hasTankard });
    this.show();
  }

  show() {
    const isNews = this.game.clock < this.newsUntil;
    const holding = [this.cents && inEuros(this.cents), this.kohukesed && `${this.kohukesed} kohuke${this.kohukesed > 1 ? 'st' : ''}`, this.hasTankard && '1 tankard'].filter(Boolean).join(', ');
    count.textContent = isNews ? this.news : holding;
    count.classList.toggle('news', isNews);
  }

  update() {
    if (!this.newsUntil || this.game.clock < this.newsUntil) return;
    this.newsUntil = 0;
    this.show();
  }
}
