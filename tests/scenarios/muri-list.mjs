import { setup } from '../helpers.mjs';

export default async (page, shot) => {
  await setup(page, { hud: true });
  const say = (name, ok, extra = '') => console.log(`LIST ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  const ev = (f, x) => page.evaluate(f, x);
  const whichPage = () => ev(() => document.querySelector('#todo-number').textContent);
  const linesShown = () => ev(() => document.querySelectorAll('#todo ul.on > li').length);
  const total = await ev(async () => {
    const { TODO_TASKS, TODO_PAGES } = await import('/js/todoPages.js');
    globalThis.tasks = TODO_TASKS;
    globalThis.mostOnOnePage = Math.max(...TODO_PAGES.map((page) => page.tasks.length));
    return TODO_TASKS.length;
  });
  say('no page is too long for a phone', await ev(() => mostOnOnePage <= 12));
  say('every line has its own name and a hint in two languages', await ev(() => new Set(tasks.map(({ id }) => id)).size === tasks.length && tasks.every(({ clue, hint }) => clue && hint.length === 2 && hint.every(Boolean))));
  say('every line can be finished', await ev(async () => {
    const { PICTURES } = await import('/js/albumPages.js');
    return tasks.every(({ id, tally, finds = [id] }) => tally || finds.every((find) => PICTURES.has(find)));
  }));

  say('nobody can touch it while it is put away', await ev(() => getComputedStyle(document.querySelector('#todo ul.on')).visibility === 'hidden'));

  await ev(() => {
    for (const find of ['deer', 'fox', 'nod', 'hello']) harmakyla.surprises.found.add(find);
    adv(14);
    harmakyla.setHalted(true);
  });
  say('counts what is done', await ev((total) => document.querySelector('#todo-count').textContent.trim() === `2 of ${total}`, total));
  say('opens on the page of the newest line', /2\/11/.test(await whichPage()), await whichPage());
  const seen = [];
  for (let i = 0; i < 11; i++) {
    seen.push(`${await whichPage()} ${await linesShown()}`);
    await page.click('#todo-on');
  }
  say('the pages go round', new Set(seen).size === 11 && /2\/11/.test(await whichPage()), seen.join(', '));
  await shot('page');

  await ev(async () => {
    harmakyla.setHalted(false);
    const { deliveries } = await import('/js/layout.js');
    for (const house of deliveries) harmakyla.game.deliver(house);
    for (let i = 0; i < 120; i++) adv(0.1);
  });
  const card = await ev(() => ({ list: document.querySelector('#end-list').innerText.replace(/\s+/g, ' '), goals: document.querySelectorAll('#end-goals li').length }));
  say('the end card shows the progress and what is next', card.list.includes(`of ${total}`) && card.goals === 3, JSON.stringify(card));
  await page.click('#end-close');
  await ev(() => adv(1));
  const count = await ev(() => document.querySelector('#count').textContent);
  say('and so does the road afterwards', count.includes(`of ${total}`), count);
};
