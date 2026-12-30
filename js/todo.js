import { CarExtras } from './carExtras.js';
import { recall, remember } from './storage.js';
import { TODO_PAGES, TODO_TASKS } from './todoPages.js';

const EXTRAS = [
  { name: 'cover', after: 3, label: 'Knitted cover', line: ['Muri kudus kapotile sooja katte.', 'Muri has knitted a warm cover for the bonnet.'] },
  { name: 'antlers', after: 6, label: 'Antlers', line: ['Autole kasvasid sarved. Ja nina.', 'The car has grown antlers. And a nose.'] },
  { name: 'paint', after: 9, label: 'Paint', line: ['Tamme Jaan leidis kuurist värvi.', 'Jaan at Tamme found some paint in the shed.'] },
  { name: 'pike', after: 12, label: 'Golden pike', line: ['Haug saatis kuldse sugulase.', 'The pike has sent you a golden relative.'] },
];
const PAGE_DONE = ['Leht täis. Muri keerab teise külje.', 'That page is done. Muri turns it over.'];
const LIST_DONE = ['Nimekiri sai otsa. Muri läks uut paberit otsima.', 'The list is finished. Muri has gone to look for more paper.'];
const SLIP_STAYS = 5.5;
const GOALS_SHOWN = 3;

const $ = (id) => document.getElementById(id);

const elementId = (id) => id.replaceAll(' ', '-');

export class TodoList {
  constructor(village, environment) {
    const { game, surprises, sound, passenger, car, slip, album } = village;
    Object.assign(this, { village, game, surprises, sound, passenger, car, slip, album });
    const stored = recall('todo');
    this.done = new Set(Array.isArray(stored) ? stored.filter((id) => TODO_TASKS.some((task) => task.id === id)) : []);
    this.worn = { ...recall('extras') };
    this.paints = recall('paints') ?? { punane: this.worn.paint ?? 0 };
    this.extras = new CarExtras(car, environment);
    this.presents = [];
    this.entries = new Map(TODO_TASKS.map((task) => [task.id, this.entry(task)]));
    this.lists = TODO_PAGES.map(({ tasks }) => this.list(tasks));
    $('todo-lists').append(...this.lists);
    this.buttons = new Map(EXTRAS.map((extra) => [extra.name, this.button(extra)]));
    $('todo-extras').append(...this.buttons.values());
    $('todo-back').addEventListener('click', () => this.turnTo(this.page - 1));
    $('todo-on').addEventListener('click', () => this.turnTo(this.page + 1));
    this.catchUp();
    car.whenChanged(() => this.dress());
    this.turnTo(this.unfinishedPage);
  }

  entry({ id, clue, hint: [, english] }) {
    const entry = document.createElement('li');
    const button = Object.assign(document.createElement('button'), { type: 'button' });
    const hint = Object.assign(document.createElement('div'), { id: `hint-${elementId(id)}`, textContent: english });
    button.append(Object.assign(document.createElement('span'), { textContent: clue }), document.createElement('small'));
    button.setAttribute('aria-controls', hint.id);
    button.addEventListener('click', () => this.unfold(hint.hidden ? id : null));
    entry.append(button, hint);
    return entry;
  }

  list(tasks) {
    const list = document.createElement('ul');
    list.append(...tasks.map(({ id }) => this.entries.get(id)));
    return list;
  }

  unfold(chosen) {
    for (const [id, entry] of this.entries) {
      const [button, hint] = entry.children;
      hint.hidden = id !== chosen;
      button.setAttribute('aria-expanded', id === chosen);
      if (id === chosen) entry.scrollIntoView({ block: 'nearest' });
    }
  }

  get unfinishedPage() {
    return Math.max(0, TODO_PAGES.findIndex(({ tasks }) => tasks.some(({ id }) => !this.done.has(id))));
  }

  turnTo(page) {
    this.page = (page + TODO_PAGES.length) % TODO_PAGES.length;
    const { title: [estonian, english], tasks } = TODO_PAGES[this.page];
    this.lists.forEach((list, i) => list.classList.toggle('on', i === this.page));
    $('todo-page').replaceChildren(Object.assign(document.createElement('b'), { lang: 'et', textContent: estonian }), Object.assign(document.createElement('span'), { textContent: ` ${english}` }));
    $('todo-number').textContent = `${this.page + 1}/${TODO_PAGES.length}`;
    $('todo-number').ariaLabel = `Page ${this.page + 1} of ${TODO_PAGES.length}, ${tasks.filter(({ id }) => this.done.has(id)).length} of ${tasks.length} lines done`;
    this.unfold(null);
  }

  tallyOf({ id, finds = [id], tally }) {
    return tally?.(this.village) ?? [finds.filter((find) => this.album.found.has(find) || this.surprises.found.has(find)).length, finds.length];
  }

  isFinished(task) {
    const [reached, wanted] = this.tallyOf(task);
    return reached >= wanted;
  }

  // Lines that were added to the list after somebody had already done them.
  catchUp() {
    const before = this.done.size;
    for (const task of TODO_TASKS) if (!task.tally && this.isFinished(task)) this.done.add(task.id);
    this.unpack(before);
  }

  get unfinished() {
    return TODO_TASKS.filter(({ id }) => !this.done.has(id));
  }

  get progress() {
    return `${this.done.size} of ${TODO_TASKS.length}`;
  }

  // A few lines to look forward to, from as many pages as possible.
  get nextGoals() {
    const pages = TODO_PAGES.map(({ tasks }) => tasks.filter(({ id }) => !this.done.has(id)));
    const inTurns = TODO_TASKS.flatMap((_, turn) => pages.flatMap((tasks) => tasks[turn] ?? []));
    return inTurns.slice(0, GOALS_SHOWN).map(({ clue }) => clue);
  }

  button(extra) {
    const button = Object.assign(document.createElement('button'), { type: 'button' });
    button.addEventListener('click', () => {
      if (extra.name === 'paint') this.paints[this.car.car.id] = this.colourOf(this.car.car) + 1;
      else this.worn[extra.name] = !this.worn[extra.name];
      this.dress();
    });
    return button;
  }

  // Until Jaan finds his paint, every car wears the colour it came in.
  paintOf({ id }) {
    return this.isUnlocked(EXTRAS.find(({ name }) => name === 'paint')) ? this.paints[id] ?? 0 : 0;
  }

  // Counts round and round, so 0 is always the colour the car came in.
  colourOf(car) {
    return this.paintOf(car) % car.paints.length;
  }

  isOn({ name }) {
    return name === 'paint' ? this.colourOf(this.car.car) > 0 : Boolean(this.worn[name]);
  }

  isUnlocked({ after }) {
    return this.done.size >= after;
  }

  dress() {
    const allowed = Object.fromEntries(EXTRAS.filter((extra) => this.isUnlocked(extra)).map(({ name }) => [name, this.worn[name]]));
    this.extras.wear(allowed);
    this.extras.repaint(this.colourOf(this.car.car));
    remember('extras', this.worn);
    remember('paints', this.paints);
    for (const extra of EXTRAS) {
      const button = this.buttons.get(extra.name);
      const unlocked = this.isUnlocked(extra);
      button.disabled = !unlocked;
      button.textContent = unlocked ? extra.label : `After ${extra.after}`;
      button.setAttribute('aria-pressed', unlocked && this.isOn(extra));
    }
  }

  // What there is left to do once every door has had its delivery.
  fillEndCard() {
    $('end-progress').textContent = this.progress;
    $('end-bar').value = this.done.size / TODO_TASKS.length;
    $('end-goals').replaceChildren(...this.nextGoals.map((clue) => Object.assign(document.createElement('li'), { textContent: clue })));
  }

  // Fills in the list as it stands at the moment somebody looks at it.
  open() {
    for (const task of TODO_TASKS) {
      const entry = this.entries.get(task.id);
      const isDone = this.done.has(task.id);
      const [reached, wanted] = this.tallyOf(task);
      entry.classList.toggle('done', isDone);
      entry.firstChild.disabled = isDone;
      entry.firstChild.lastChild.textContent = isDone || wanted === 1 ? '' : `${reached}/${wanted}`;
    }
    $('todo-count').textContent = this.progress;
    this.turnTo(this.lastPage ?? this.page);
    this.lastPage = null;
  }

  update() {
    const finished = this.unfinished.find((task) => this.isFinished(task));
    if (finished) this.tick(finished);
    if (!this.presents.length || this.game.isTalking || this.game.isWrappingUp || this.game.state === 'title') return;
    this.passenger.perform('joy');
    this.sound.chime();
    this.game.say(...this.presents.shift(), 5.5);
  }

  tick({ id, clue }) {
    this.done.add(id);
    this.unpack(this.done.size - 1);
    this.lastPage = TODO_PAGES.findIndex(({ tasks }) => tasks.some((task) => task.id === id));
    const isPageDone = TODO_PAGES[this.lastPage].tasks.every((task) => this.done.has(task.id));
    if (!this.unfinished.length) this.presents.push(LIST_DONE);
    else if (isPageDone) this.presents.push(PAGE_DONE);
    this.dress();
    this.slip.show({ text: clue, remark: `${this.progress} on Muri's list`, isCrossed: true, seconds: SLIP_STAYS });
    this.sound.pencil();
  }

  // Whatever the lines crossed off since then have brought for the car.
  unpack(before) {
    if (before === this.done.size) return;
    remember('todo', [...this.done]);
    for (const { name, after, line } of EXTRAS.filter((extra) => extra.after > before && this.isUnlocked(extra))) {
      if (name === 'paint') this.paints[this.car.car.id] = 1;
      else this.worn[name] = true;
      this.presents.push(line);
    }
  }
}
