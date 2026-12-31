import { SWITCHES } from './modes.js';

const $ = (id) => document.getElementById(id);
const openers = document.querySelectorAll('.plan');

function button(name, about, isOn, onPress) {
  const made = Object.assign(document.createElement('button'), { type: 'button' });
  made.setAttribute('aria-pressed', isOn);
  made.append(Object.assign(document.createElement('b'), { textContent: name }), Object.assign(document.createElement('small'), { textContent: about }));
  made.addEventListener('click', onPress);
  return made;
}

// What the player would like to do tonight, from the start screen or the pause menu.
export class EveningSheet {
  constructor(mode) {
    this.mode = mode;
    mode.listeners.push(() => this.draw());
    for (const opener of openers) opener.addEventListener('click', () => this.open(opener));
    $('close-plans').addEventListener('click', () => this.close());
    $('plans-rest').addEventListener('click', () => mode.letRest(!mode.letsRest));
    this.draw();
  }

  get isOpen() {
    return document.body.classList.contains('planning');
  }

  open(opener) {
    this.opener = opener;
    document.body.classList.add('planning');
    this.draw();
    $('plans-kinds').querySelector('[aria-pressed=true]').focus();
  }

  close() {
    document.body.classList.remove('planning');
    this.opener.focus();
  }

  draw() {
    const { mode } = this;
    for (const opener of openers) opener.querySelector('b').textContent = mode.chosen.name;
    this.fill('plans-kinds', mode.choices.map(({ id, name, about }) => button(name, about, mode.chosen.id === id, () => mode.choose(id))));
    this.fill('plans-switches', SWITCHES.map(({ id, label, about }) => button(label, about, mode.has(id), () => mode.turn(id))));
    $('plans-switches').hidden = !mode.isOwn;
    if (mode.isOwn) $('plans-switches').scrollIntoView({ block: 'nearest' });
    $('plans-rest').setAttribute('aria-pressed', mode.letsRest);
  }

  // Whoever walks through the sheet with the arrow keys stays on the same button.
  fill(id, buttons) {
    const list = $(id);
    const at = [...list.children].indexOf(document.activeElement);
    list.replaceChildren(...buttons);
    list.children[at]?.focus();
  }
}
