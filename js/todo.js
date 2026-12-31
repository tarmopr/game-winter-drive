import { recall, remember } from './storage.js';
import { TODO_PAGES, TODO_TASKS } from './todoPages.js';

const PAGE_DONE = ['Leht täis. Muri keerab teise külje.', 'That page is done. Muri turns it over.'];
const LIST_DONE = ['Nimekiri sai otsa. Muri läks uut paberit otsima.', 'The list is finished. Muri has gone to look for more paper.'];
const IDEA = 'Muri mõte';
const SLIP_STAYS = 5.5;
const GOALS_SHOWN = 3;

const $ = (id) => document.getElementById(id);

const elementId = (id) => id.replaceAll(' ', '-');

export class TodoList {
  constructor(village) {
    const { game, surprises, sound, passenger, outfit, slip, album } = village;
    Object.assign(this, { village, game, surprises, sound, passenger, outfit, slip, album });
    const stored = recall('todo');
    this.done = new Set(Array.isArray(stored) ? stored.filter((id) => TODO_TASKS.some((task) => task.id === id)) : []);
    this.presents = this.outfit.earn(this.done.size);
    this.entries = new Map(TODO_TASKS.map((task) => [task.id, this.entry(task)]));
    this.lists = TODO_PAGES.map(({ tasks }) => this.list(tasks));
    $('todo-lists').append(...this.lists);
    $('todo-back').addEventListener('click', () => this.turnTo(this.page - 1));
    $('todo-on').addEventListener('click', () => this.turnTo(this.page + 1));
    this.catchUp();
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

  // Whether anybody comes tonight who could help with it.
  isPossible({ id, finds = [id], isUseful }) {
    return finds.some((find) => this.village.mode.leadsTo(find)) && (isUseful?.(this.village) ?? true);
  }

  // One idea at a time, for whoever has nothing to deliver.
  get nextIdea() {
    const { mode } = this.village;
    const idea = mode.has('hints') && this.unfinished.find((task) => this.isPossible(task));
    return idea ? [IDEA, idea.clue] : ['', ''];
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
    this.labelOutfit();
    this.turnTo(this.lastPage ?? this.page);
    this.lastPage = null;
  }

  // What waits for the car, and how far away the next thing is.
  labelOutfit() {
    const { unlocked, locked: [next] } = this.outfit;
    $('open-outfit').disabled = !unlocked.length;
    $('next-piece').textContent = next ? `${unlocked.length ? 'More for the car' : 'Something for the car'} after ${next.after} lines` : '';
  }

  update() {
    const finished = this.unfinished.find((task) => this.isFinished(task));
    if (finished) this.tick(finished);
    if (!this.presents.length || this.village.mode.isQuiet || this.village.stories.races.lastWord || this.game.isTalking || this.game.isWrappingUp || this.game.state === 'title') return;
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
    this.slip.show({ text: clue, remark: `${this.progress} on Muri's list`, isCrossed: true, seconds: SLIP_STAYS });
    this.sound.pencil();
  }

  // Whatever the lines crossed off since then have brought for the car.
  unpack(before) {
    if (before === this.done.size) return;
    remember('todo', [...this.done]);
    this.presents.push(...this.outfit.earn(this.done.size));
  }
}
