import { CARD, cellOf, drawSuit, letterOf } from './cardFaces.js';
import { SUITS } from './turakas.js';

const NARROWEST = 34;
const GAP = 5;
const MARKS = ['♥', '♦', '♣', '♠'];
const ENGLISH_SUITS = ['hearts', 'diamonds', 'clubs', 'spades'];

const $ = (id) => document.getElementById(id);
const spoken = ({ suit, rank }) => `${{ 11: 'jack', 12: 'queen', 13: 'king', 14: 'ace' }[rank] ?? rank} of ${ENGLISH_SUITS[suit]}`;
export const nameOf = ({ suit, rank }) => `${letterOf(rank)}${MARKS[suit]}\uFE0E`;
export const suitName = (suit) => [SUITS[suit], ENGLISH_SUITS[suit]];

// The cards you hold, at the bottom of the screen, and the two or three things you can do besides playing one.
export class CardHand {
  constructor(sheet, { onPlay, onPass, onLeave, onCheers }) {
    Object.assign(this, { sheet, onPlay, onPass });
    this.panel = $('cards');
    this.row = $('cards-hand');
    this.passing = $('cards-pass');
    this.cheers = $('cards-cheers');
    this.cards = [];
    this.asked = null;
    this.chosen = -1;
    this.row.addEventListener('click', (event) => {
      const index = [...this.row.children].indexOf(event.target.closest('button'));
      if (index >= 0) this.play(index);
    });
    this.passing.addEventListener('click', () => this.pass());
    this.cheers.addEventListener('click', () => onCheers());
    $('cards-leave').addEventListener('click', () => onLeave());
    addEventListener('resize', () => this.spread());
  }

  open(trump) {
    this.trump = trump;
    const chip = $('cards-trump');
    const canvas = chip.querySelector('canvas');
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, canvas.width, canvas.height);
    drawSuit(c, trump, canvas.width / 2, canvas.height / 2, canvas.width * 0.8);
    chip.setAttribute('aria-label', `Trump: ${ENGLISH_SUITS[trump]}`);
    this.panel.classList.add('on');
    document.body.classList.add('at-cards');
  }

  close() {
    this.asked = null;
    this.hold([]);
    this.panel.classList.remove('on');
    document.body.classList.remove('at-cards');
  }

  // Suits together, low to high, trumps at the right.
  hold(cards) {
    const order = ({ suit, rank }) => (suit === this.trump ? 100 : suit * 20) + rank;
    this.cards = [...cards].sort((a, b) => order(a) - order(b));
    const known = new Map([...this.row.children].map((button) => [button.card, button]));
    this.row.replaceChildren(...this.cards.map((card) => known.get(card) ?? this.draw(card)));
    this.spread();
    this.mark();
  }

  draw(card) {
    const button = document.createElement('button');
    button.type = 'button';
    button.card = card;
    button.setAttribute('aria-label', spoken(card));
    button.classList.toggle('trump', card.suit === this.trump);
    const canvas = Object.assign(document.createElement('canvas'), { width: CARD.width, height: CARD.height });
    const [column, row] = cellOf(card);
    canvas.getContext('2d').drawImage(this.sheet, column * CARD.width, row * CARD.height, CARD.width, CARD.height, 0, 0, CARD.width, CARD.height);
    button.append(canvas);
    return button;
  }

  // Overlaps the cards when there are many, and starts a second row before they get too narrow to hit.
  spread() {
    const count = this.cards.length;
    if (!count) return;
    const room = this.row.clientWidth;
    const width = this.row.firstElementChild.offsetWidth;
    const stepFor = (inRow) => Math.min(width + GAP, (room - width) / Math.max(1, inRow - 1));
    const rows = stepFor(count) < NARROWEST ? 2 : 1;
    const inRow = Math.ceil(count / rows);
    const step = stepFor(inRow);
    this.row.classList.toggle('two-rows', rows === 2);
    [...this.row.children].forEach((button, i) => {
      const row = Math.floor(i / inRow);
      const inThisRow = row === rows - 1 ? count - inRow * row : inRow;
      const from = (room - width - step * (inThisRow - 1)) / 2;
      button.style.setProperty('--x', `${from + (i - row * inRow) * step}px`);
      button.style.setProperty('--row', rows - 1 - row);
      button.style.zIndex = i;
    });
  }

  mark() {
    [...this.row.children].forEach((button, i) => {
      const isPlayable = this.asked?.playable.includes(button.card) ?? false;
      button.disabled = !isPlayable;
      button.classList.toggle('dull', this.asked !== null && !isPlayable);
      button.classList.toggle('chosen', i === this.chosen);
    });
    this.passing.classList.toggle('on', Boolean(this.asked?.pass));
  }

  say([estonian, english]) {
    $('cards-et').textContent = estonian;
    $('cards-en').textContent = english;
  }

  // What can be played now, and what the button for not playing says, if that is allowed.
  ask({ playable, pass }) {
    this.asked = { playable, pass };
    if (pass) {
      this.passing.querySelector('b').textContent = pass[0];
      this.passing.querySelector('small').textContent = pass[1];
    }
    this.chosen = -1;
    this.mark();
  }

  play(index) {
    const card = this.cards[index];
    if (!this.asked?.playable.includes(card)) return;
    this.settle();
    this.onPlay(card);
  }

  pass() {
    if (!this.asked?.pass) return;
    this.settle();
    this.onPass();
  }

  settle() {
    this.asked = null;
    this.chosen = -1;
    this.mark();
  }

  canCheer(isPossible) {
    this.cheers.classList.toggle('on', isPossible);
  }

  // Arrows go through the cards that fit, Enter plays the chosen one, and Down passes.
  press(code) {
    if (!this.asked) return false;
    const way = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[code];
    if (way) this.choose(way);
    else if (['ArrowDown', 'KeyS'].includes(code)) this.pass();
    else if (['Enter', 'Space', 'ArrowUp', 'KeyW'].includes(code) && this.chosen >= 0) this.play(this.chosen);
    else return false;
    return true;
  }

  choose(way) {
    const { length } = this.cards;
    for (let step = 1, from = this.chosen < 0 && way < 0 ? 0 : this.chosen; step <= length; step++) {
      const index = (from + way * step + length * 2) % length;
      if (!this.asked.playable.includes(this.cards[index])) continue;
      this.chosen = index;
      break;
    }
    this.mark();
  }
}
