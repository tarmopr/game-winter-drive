import { SWITCHES } from './modes.js';
import { Sheet, choiceButton } from './sheet.js';

const $ = (id) => document.getElementById(id);
const openers = document.querySelectorAll('.plan');

// What the player would like to do tonight.
export class EveningSheet extends Sheet {
  constructor(mode) {
    super($('plans'), openers);
    this.mode = mode;
    mode.listeners.push(() => this.draw());
    $('plans-rest').addEventListener('click', () => mode.letRest(!mode.letsRest));
    this.draw();
  }

  draw() {
    const { mode } = this;
    for (const opener of openers) opener.querySelector('b').textContent = mode.chosen.name;
    this.fill($('plans-kinds'), mode.choices.map((kind) => choiceButton(kind, mode.chosen === kind, () => mode.choose(kind.id))));
    this.fill($('plans-switches'), SWITCHES.map((one) => choiceButton(one, mode.has(one.id), () => mode.turn(one.id))));
    $('plans-switches').hidden = !mode.isOwn;
    if (mode.isOwn && this.isOpen) $('plans-switches').scrollIntoView({ block: 'nearest' });
    $('plans-rest').hidden = !mode.hasSomethingToRest;
    $('plans-rest').setAttribute('aria-pressed', mode.letsRest);
  }
}
