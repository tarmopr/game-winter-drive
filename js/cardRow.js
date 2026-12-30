const NARROWEST = 34;
const GAP = 5;

// A row of cards on the screen, overlapping when there are many. Before they get too narrow to hit, more rows begin.
export class CardRow {
  constructor(element, { draw, onTap }) {
    Object.assign(this, { element, draw });
    this.cards = [];
    element.addEventListener('click', (event) => {
      const index = this.buttons.indexOf(event.target.closest('button'));
      if (index >= 0) onTap(index);
    });
    addEventListener('resize', () => this.spread());
  }

  get buttons() {
    return [...this.element.children];
  }

  buttonOf(card) {
    return this.buttons.find((button) => button.card === card);
  }

  hold(cards) {
    this.cards = cards;
    const known = new Map(this.buttons.map((button) => [button.card, button]));
    this.element.replaceChildren(...cards.map((card) => known.get(card) ?? this.button(card)));
    this.spread();
  }

  button(card) {
    const button = this.draw(card);
    button.type = 'button';
    button.card = card;
    return button;
  }

  spread() {
    const count = this.cards.length;
    if (!count) return;
    const room = this.element.clientWidth;
    const width = this.element.firstElementChild.offsetWidth;
    const mostRows = Number(getComputedStyle(this.element).getPropertyValue('--most-rows'));
    const stepFor = (inRow) => Math.min(width + GAP, (room - width) / Math.max(1, inRow - 1));
    let rows = 1;
    while (rows < mostRows && stepFor(Math.ceil(count / rows)) < NARROWEST) rows++;
    const inRow = Math.ceil(count / rows);
    const step = stepFor(inRow);
    this.element.style.setProperty('--rows', rows);
    this.buttons.forEach((button, i) => {
      const row = Math.floor(i / inRow);
      const inThisRow = row === rows - 1 ? count - inRow * row : inRow;
      const from = (room - width - step * (inThisRow - 1)) / 2;
      button.style.setProperty('--x', `${from + (i - row * inRow) * step}px`);
      button.style.setProperty('--row', rows - 1 - row);
      button.style.zIndex = i;
    });
  }

  mark(name, isMarked) {
    this.buttons.forEach((button, i) => button.classList.toggle(name, isMarked(button.card, i)));
  }
}
