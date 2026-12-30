const $ = (id) => document.getElementById(id);

// The card under a thing that is being looked at: what it is, and what can be done with it. Whoever opens the card gets the presses.
export class ThingsCard {
  constructor() {
    this.host = null;
    $('things-previous').addEventListener('click', () => this.host.step(-1));
    $('things-next').addEventListener('click', () => this.host.step(1));
    $('things-leave').addEventListener('click', () => this.host.goOut());
  }

  open(host, leaves) {
    this.host = host;
    $('things-leave').setAttribute('aria-label', leaves);
    $('things-leave').title = leaves;
    document.body.classList.add('at-things');
  }

  close() {
    this.host = null;
    document.body.classList.remove('at-things');
  }

  // deeds: what the buttons say and do, in both languages.
  show({ name, about, note, deeds, isAlone }) {
    $('things-et').textContent = name[0];
    $('things-en').textContent = name[1];
    $('things-note').textContent = note;
    $('things-about-et').textContent = about[0];
    $('things-about-en').textContent = about[1];
    $('things').classList.toggle('alone', isAlone);
    $('things-deeds').replaceChildren(...deeds.map(({ says: [estonian, english], does }) => {
      const button = Object.assign(document.createElement('button'), { type: 'button' });
      button.append(Object.assign(document.createElement('b'), { lang: 'et', textContent: estonian }), Object.assign(document.createElement('small'), { textContent: english }));
      button.addEventListener('click', () => {
        button.blur();
        does();
      });
      return button;
    }));
  }

  // Walks through the buttons.
  move(step) {
    const buttons = [...$('things-deeds').children];
    if (!buttons.length) return;
    const from = buttons.indexOf(document.activeElement);
    buttons[from < 0 ? 0 : (from + step + buttons.length) % buttons.length].focus();
  }
}
