import { CARD, BACK_CELL, cellOf } from './cardFaces.js';
import { CardRow } from './cardRow.js';
import { spoken } from './cardNames.js';

const $ = (id) => document.getElementById(id);

// The cards you hold, at the bottom of the screen, above them those that somebody holds out to you, and the few things you can do.
export class CardHand {
  constructor(sheet) {
    this.sheet = sheet;
    this.panel = $('cards');
    this.chip = $('cards-chip');
    this.passing = $('cards-pass');
    this.cheers = $('cards-cheers');
    this.own = new CardRow($('cards-hand'), { draw: (card) => this.drawFace(card), onTap: (index) => this.tap(this.own, index) });
    this.offered = new CardRow($('cards-offer'), { draw: () => this.drawBack(), onTap: (index) => this.tap(this.offered, index) });
    this.asked = null;
    this.chosen = -1;
    this.passing.addEventListener('click', () => this.pass());
    this.cheers.addEventListener('click', () => this.onCheers());
    $('cards-leave').addEventListener('click', () => this.onLeave());
    $('cards-answers').addEventListener('click', (event) => {
      const index = [...$('cards-answers').querySelectorAll('button')].indexOf(event.target.closest('button'));
      if (index >= 0) this.answer(index);
    });
    // Or enter would press the button that was clicked last, and not play.
    this.panel.addEventListener('click', (event) => event.target.closest('button')?.blur());
  }

  get cards() {
    return this.own.cards;
  }

  // `order` says where a card belongs in the hand, and `isSpecial` which ones carry a golden line.
  open({ order, isSpecial = () => false, onLeave, onCheers }) {
    Object.assign(this, { order, isSpecial, onLeave, onCheers });
    this.showChip(null);
    this.panel.classList.add('on');
    document.body.classList.add('at-cards');
  }

  close() {
    this.settle();
    this.hold([]);
    this.offer([]);
    this.panel.classList.remove('on');
    document.body.classList.remove('at-cards');
  }

  // What everybody has to keep in mind: the trump, or what the cards are said to be.
  showChip(chip) {
    this.chip.classList.toggle('on', chip !== null);
    if (!chip) return;
    const { draw, says: [estonian, english] } = chip;
    const canvas = this.chip.querySelector('canvas');
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, canvas.width, canvas.height);
    draw(c, canvas.width);
    this.chip.querySelector('b').textContent = estonian;
    this.chip.querySelector('small').textContent = english;
    this.chip.setAttribute('aria-label', english);
  }

  hold(cards) {
    this.own.hold([...cards].sort((a, b) => this.order(a) - this.order(b)));
    this.mark();
  }

  // Somebody else's cards, held out with their backs to you. Your own make room.
  offer(cards) {
    this.panel.classList.toggle('drawing', cards.length > 0);
    this.offered.hold(cards);
    this.mark();
  }

  picture(cell, label) {
    const button = document.createElement('button');
    button.setAttribute('aria-label', label);
    button.append(this.paint(cell));
    return button;
  }

  paint([column, row]) {
    const canvas = Object.assign(document.createElement('canvas'), { width: CARD.width, height: CARD.height });
    canvas.getContext('2d').drawImage(this.sheet, column * CARD.width, row * CARD.height, CARD.width, CARD.height, 0, 0, CARD.width, CARD.height);
    return canvas;
  }

  drawFace(card) {
    const button = this.picture(cellOf(card), spoken(card));
    button.classList.toggle('special', this.isSpecial(card));
    return button;
  }

  drawBack() {
    return this.picture(BACK_CELL, 'a card, face down');
  }

  // The card you took shows its face.
  turnOver(card) {
    const button = this.offered.buttonOf(card);
    button.append(this.paint(cellOf(card)));
    button.classList.add('taken');
  }

  mark() {
    const { asked, own, offered } = this;
    for (const row of [own, offered]) {
      const isPlayable = (card) => asked?.row === row && asked.playable.includes(card);
      for (const button of row.buttons) button.disabled = !isPlayable(button.card);
      row.mark('dull', (card) => asked?.row === row && !isPlayable(card));
      row.mark('chosen', (_, i) => asked?.row === row && i === this.chosen);
    }
    this.passing.classList.toggle('on', Boolean(asked?.pass));
  }

  // The cards that are pushed up, or picked to go down on the table.
  raise(cards) {
    this.own.mark('raised', (card) => cards.includes(card));
  }

  say([estonian, english]) {
    $('cards-et').textContent = estonian;
    $('cards-en').textContent = english;
  }

  // Which cards can be tapped, and what happens then. `pass` is what the button for not playing says, if that is allowed.
  // `onTouch` hears which card the arrow keys have come to, and `onEnter` is for games where a tap does not play the card yet.
  ask({ row = this.own, playable, onPick, pass = null, onPass, onTouch, onEnter }) {
    this.asked = { row, playable, onPick, pass, onPass, onTouch, onEnter };
    if (pass) this.write(this.passing, pass);
    this.chosen = -1;
    this.mark();
  }

  write(button, [estonian, english]) {
    button.querySelector('b').textContent = estonian;
    button.querySelector('small').textContent = english;
  }

  // Things to say with the cards that are picked, and a hint what else can be done.
  suggest(answers, hint = ['', '']) {
    this.answers = answers;
    const room = $('cards-answers');
    room.classList.add('on');
    const text = Object.assign(document.createElement('p'), { innerHTML: '<b lang="et"></b> <small></small>' });
    this.write(text, hint);
    room.replaceChildren(...(hint[0] ? [text] : []), ...answers.map(({ says }, i) => {
      const button = Object.assign(document.createElement('button'), { type: 'button', innerHTML: `<kbd>${i + 1}</kbd><span><b lang="et"></b><small></small></span>` });
      this.write(button, says);
      return button;
    }));
  }

  answer(index) {
    this.answers[index]?.does();
  }

  tap(row, index) {
    if (this.asked?.row === row) this.pick(index);
  }

  pick(index) {
    const { row, playable, onPick } = this.asked ?? {};
    const card = row?.cards[index];
    if (card && playable.includes(card)) onPick(card);
  }

  pass() {
    if (this.asked?.pass) this.asked.onPass();
  }

  settle() {
    this.asked = null;
    this.answers = [];
    this.chosen = -1;
    $('cards-answers').classList.remove('on');
    $('cards-answers').replaceChildren();
    this.raise([]);
    this.mark();
  }

  canCheer(isPossible) {
    this.cheers.classList.toggle('on', isPossible);
  }

  // Arrows go through the cards that fit, Up picks the chosen one, Enter plays, Down passes, and a number says what stands next to it.
  press(code) {
    if (!this.asked) return false;
    const [, number] = /^(?:Digit|Numpad)([1-4])$/.exec(code) ?? [];
    if (number) {
      this.answer(number - 1);
      return true;
    }
    const way = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[code];
    if (way) this.choose(way);
    else if (['ArrowDown', 'KeyS'].includes(code)) this.pass();
    else if (['Enter', 'Space'].includes(code) && this.asked.onEnter) this.asked.onEnter();
    else if (['Enter', 'Space', 'ArrowUp', 'KeyW'].includes(code) && this.chosen >= 0) this.pick(this.chosen);
    else return false;
    return true;
  }

  choose(way) {
    const { row: { cards }, playable, onTouch } = this.asked;
    const { length } = cards;
    for (let step = 1, from = this.chosen < 0 && way < 0 ? 0 : this.chosen; step <= length; step++) {
      const index = (from + way * step + length * 2) % length;
      if (!playable.includes(cards[index])) continue;
      this.chosen = index;
      break;
    }
    this.mark();
    onTouch?.(cards[this.chosen]);
  }
}
