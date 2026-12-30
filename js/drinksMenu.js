import { drawDrink } from './drinkPictures.js';

const PICTURE = { width: 372, height: 300 };
const HANDLE_WITH_CARE = 7;
const GROUPS = [
  { title: ['Õlu', 'Beer'], holds: ({ strength }) => strength > 0 && strength < HANDLE_WITH_CARE },
  { title: ['Rahulikult', 'Handle with care'], holds: ({ strength }) => strength >= HANDLE_WITH_CARE },
  { title: ['Kes juhib', 'For whoever drives'], holds: ({ strength }) => strength === 0 },
];
const WAYS = ['glass', 'round', 'tankard'];

const $ = (id) => document.getElementById(id);
const inEuros = (cents) => `${(cents / 100).toFixed(2)} €`;
const make = (tag, textContent, lang = '') => Object.assign(document.createElement(tag), { textContent, lang });

// The drinks of the Church Pub, on slate: a picture, a name and a warning for each.
export class DrinksMenu {
  constructor() {
    this.pictures = new Map();
    this.order = null;
    for (const way of WAYS) $(`drinks-${way}`).addEventListener('click', () => this.serveIn(way));
    $('close-drinks').addEventListener('click', () => this.close());
    $('drinks-list').addEventListener('click', ({ target }) => {
      const entry = target.closest('button');
      if (entry) this.pick(entry.drink);
    });
  }

  get isOpen() {
    return this.order !== null;
  }

  // An order has the drinks, who tasted what, the money there is, and for each way of serving a price and what comes of it.
  open(order) {
    this.order = order;
    $('drinks-purse').textContent = order.cents ? `${inEuros(order.cents)} in the purse` : 'The purse is empty';
    this.serveIn('glass');
    document.body.classList.add('at-drinks');
    $('drinks-list').scrollTop = 0;
    $('drinks-list').querySelector('button').focus({ preventScroll: true });
  }

  serveIn(way) {
    this.way = way;
    for (const other of WAYS) $(`drinks-${other}`).setAttribute('aria-pressed', other === way);
    const { drinks } = this.order;
    $('drinks-list').replaceChildren(...GROUPS.map(({ title, holds }) => this.group(title, drinks.filter(holds))).filter(Boolean));
  }

  group([estonian, english], drinks) {
    if (!drinks.length) return null;
    const section = document.createElement('section');
    const title = document.createElement('h3');
    title.append(make('span', estonian, 'et'), ' ', make('small', english));
    const entries = document.createElement('div');
    entries.append(...drinks.map((drink) => this.entry(drink)));
    section.append(title, entries);
    return section;
  }

  entry(drink) {
    const { tasted, [this.way]: { priceOf } } = this.order;
    const entry = Object.assign(document.createElement('button'), { type: 'button', drink });
    const words = document.createElement('div');
    const cents = priceOf(drink);
    const figures = document.createElement('p');
    figures.append(make('b', cents ? inEuros(cents) : 'on the house'), make('span', drink.strength ? `${drink.strength.toFixed(1)} %` : 'no alcohol'));
    if (tasted.includes(drink.id)) figures.append(make('i', 'tasted'));
    words.append(make('b', drink.name[0], 'et'), make('small', drink.name[1]), make('p', drink.about[0], 'et'), make('p', drink.about[1]), figures);
    entry.append(this.pictureOf(drink), words);
    return entry;
  }

  pictureOf(drink) {
    if (!this.pictures.has(drink.id)) {
      const picture = Object.assign(document.createElement('canvas'), PICTURE);
      drawDrink(picture, drink);
      this.pictures.set(drink.id, picture);
    }
    return this.pictures.get(drink.id);
  }

  pick(drink) {
    const { does } = this.order[this.way];
    this.putAway();
    does(drink);
  }

  close() {
    const { onClose } = this.order;
    this.putAway();
    onClose();
  }

  putAway() {
    this.order = null;
    document.body.classList.remove('at-drinks');
  }
}
