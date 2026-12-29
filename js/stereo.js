import { TAPES } from './tunes.js';

const SCALE = { from: 87, to: 109, step: 1 };

const $ = (id) => document.getElementById(id);
const share = (frequency) => `${((frequency - SCALE.from) / (SCALE.to - SCALE.from)) * 100}%`;
const paint = ([red, green, blue]) => `rgb(${[red, green, blue].map((part) => Math.round(255 * part ** (1 / 2.2))).join(' ')})`;

// The face of the car stereo, opened from the pause menu: a dial for the stations and a shelf for the cassettes.
export class Stereo {
  constructor(radio, { onClose }) {
    Object.assign(this, { radio, onClose });
    for (let at = SCALE.from; at <= SCALE.to; at += SCALE.step) $('stereo-scale').append(this.tick(at));
    $('stereo').addEventListener('click', ({ target }) => {
      const button = target.closest('[data-channel]');
      if (!button) return;
      radio.choose(button.dataset.channel);
      this.draw();
    });
    $('close-stereo').addEventListener('click', () => this.close());
  }

  tick(at) {
    const mark = document.createElement('i');
    mark.style.left = share(at);
    if (at % 4 === 0) mark.textContent = at;
    return mark;
  }

  get isOpen() {
    return document.body.classList.contains('tuning');
  }

  open() {
    document.body.classList.add('tuning');
    this.draw();
    $('close-stereo').focus();
  }

  close() {
    document.body.classList.remove('tuning');
    this.onClose();
  }

  button({ id, name, about, frequency }) {
    const button = Object.assign(document.createElement('button'), { type: 'button' });
    button.dataset.channel = id ?? '';
    button.append(Object.assign(document.createElement('b'), { lang: 'et', textContent: name }), Object.assign(document.createElement('small'), { textContent: about }));
    if (frequency) button.prepend(Object.assign(document.createElement('span'), { textContent: frequency.toLocaleString('et') }));
    button.setAttribute('aria-pressed', this.radio.chosen === id);
    return button;
  }

  cassette({ find }) {
    const tape = this.radio.tapes.find(({ id }) => id === find);
    if (!tape) return Object.assign(document.createElement('div'), { className: 'cassette', textContent: 'Still in the snow' });
    const button = this.button(tape);
    button.classList.add('cassette');
    button.style.setProperty('--label', paint(tape.label));
    return button;
  }

  draw() {
    const { radio } = this;
    const tuned = radio.stations.find(({ id }) => id === radio.chosen);
    $('stereo-needle').hidden = !tuned;
    if (tuned) $('stereo-needle').style.left = share(tuned.frequency);
    $('stereo-stations').replaceChildren(this.button({ id: null, name: 'Vaikus', about: 'Radio off, just the engine' }), ...radio.stations.map((station) => this.button(station)));
    $('stereo-tapes').replaceChildren(...TAPES.map((tape) => this.cassette(tape)));
  }
}
