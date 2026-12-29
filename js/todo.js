import { CarExtras, PAINTS } from './carExtras.js';
import { HINTS } from './hints.js';
import { recall, remember } from './storage.js';

const TASKS = [
  { find: 'pastor', clue: 'Make the pastor lose his temper.' },
  { find: 'returned boot', clue: 'Give somebody their boot back.' },
  { find: 'leap', clue: 'Teach an animal to somersault.' },
  { find: 'tune', clue: 'Let the village finish your tune.' },
  { find: 'sauna', clue: 'Hurry somebody out of the sauna.' },
  { find: 'doughnut', clue: 'Bake something on the lake.' },
  { find: 'ice road', clue: 'Cross the lake and wake nobody.' },
  { find: 'pike', clue: 'Meet the one who wears glasses.' },
  { find: 'errands', clue: 'Take four odd things to the right doors.' },
  { find: 'kratt', clue: 'Build a helper out of junk.' },
  { find: 'counting', clue: 'Give the helper a job for life.' },
  { find: 'gossip', clue: 'Listen to those who never speak.' },
];
const EXTRAS = [
  { name: 'cover', after: 3, label: 'Knitted cover', line: ['Muri kudus kapotile sooja katte.', 'Muri has knitted a warm cover for the bonnet.'] },
  { name: 'antlers', after: 6, label: 'Antlers', line: ['Autole kasvasid sarved. Ja nina.', 'The car has grown antlers. And a nose.'] },
  { name: 'paint', after: 9, label: 'Paint', line: ['Tamme Jaan leidis kuurist värvi.', 'Jaan at Tamme found some paint in the shed.'] },
  { name: 'pike', after: 12, label: 'Golden pike', line: ['Haug saatis kuldse sugulase.', 'The pike has sent you a golden relative.'] },
];
const SLIP_STAYS = 5.5;

const $ = (id) => document.getElementById(id);

export class TodoList {
  constructor({ game, surprises, sound, passenger, car }, environment) {
    Object.assign(this, { game, surprises, sound, passenger });
    const stored = recall('todo');
    this.done = new Set(Array.isArray(stored) ? stored.filter((find) => TASKS.some((task) => task.find === find)) : []);
    this.worn = { ...recall('extras') };
    this.extras = new CarExtras(car, environment);
    this.presents = [];
    this.slipUntil = 0;
    this.entries = new Map(TASKS.map((task) => [task.find, this.entry(task)]));
    $('todo-list').append(...this.entries.values());
    this.buttons = new Map(EXTRAS.map((extra) => [extra.name, this.button(extra)]));
    $('todo-extras').append(...this.buttons.values());
    this.dress();
    this.unfold(null);
  }

  entry({ find, clue }) {
    const entry = document.createElement('li');
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: clue });
    const [, english] = HINTS[find].line;
    const hint = Object.assign(document.createElement('div'), { id: `hint-${find.replace(' ', '-')}`, textContent: english });
    button.setAttribute('aria-controls', hint.id);
    button.addEventListener('click', () => this.unfold(hint.hidden ? find : null));
    entry.append(button, hint);
    return entry;
  }

  unfold(chosen) {
    for (const [find, entry] of this.entries) {
      const [button, hint] = entry.children;
      hint.hidden = find !== chosen;
      button.setAttribute('aria-expanded', find === chosen);
      if (find === chosen) entry.scrollIntoView({ block: 'nearest' });
    }
  }

  get unfinished() {
    return [...this.entries.keys()].filter((find) => !this.done.has(find));
  }

  button(extra) {
    const button = Object.assign(document.createElement('button'), { type: 'button' });
    button.addEventListener('click', () => {
      this.worn[extra.name] = extra.name === 'paint' ? ((this.worn.paint ?? 0) + 1) % PAINTS.length : !this.worn[extra.name];
      this.dress();
    });
    return button;
  }

  isUnlocked({ after }) {
    return this.done.size >= after;
  }

  dress() {
    const allowed = Object.fromEntries(EXTRAS.filter((extra) => this.isUnlocked(extra)).map(({ name }) => [name, this.worn[name]]));
    this.extras.wear(allowed);
    remember('extras', this.worn);
    for (const [find, entry] of this.entries) {
      entry.classList.toggle('done', this.done.has(find));
      entry.firstChild.disabled = this.done.has(find);
    }
    for (const extra of EXTRAS) {
      const button = this.buttons.get(extra.name);
      const unlocked = this.isUnlocked(extra);
      button.disabled = !unlocked;
      button.textContent = unlocked ? extra.label : `After ${extra.after}`;
      button.setAttribute('aria-pressed', unlocked && extra.name !== 'paint' && Boolean(this.worn[extra.name]));
    }
    $('todo-count').textContent = `${this.done.size} of ${TASKS.length}`;
  }

  update() {
    const finished = TASKS.find(({ find }) => this.surprises.found.has(find) && !this.done.has(find));
    if (finished) this.tick(finished);
    if (this.game.clock > this.slipUntil) $('slip').classList.remove('on');
    if (!this.presents.length || this.game.isTalking || this.game.state === 'title') return;
    const { line } = this.presents.shift();
    this.passenger.perform('joy');
    this.sound.chime();
    this.game.say(...line, 5.5);
  }

  tick({ find, clue }) {
    this.done.add(find);
    remember('todo', [...this.done]);
    const present = EXTRAS.find(({ after }) => after === this.done.size);
    if (present) {
      this.presents.push(present);
      this.worn[present.name] = present.name === 'paint' ? 1 : true;
    }
    this.dress();
    this.unfold(null);
    $('slip-clue').textContent = clue;
    $('slip-count').textContent = `${this.done.size} of ${TASKS.length} on Muri's list`;
    $('slip').classList.add('on');
    this.slipUntil = this.game.clock + SLIP_STAYS;
    this.sound.pencil();
  }
}
