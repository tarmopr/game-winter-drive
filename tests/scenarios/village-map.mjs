import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`MAP ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  page.setDefaultTimeout(6000);
  await setup(page, { hud: true });
  const { keyboard: k } = page;
  const ev = (f, x) => page.evaluate(f, x);
  const body = () => ev(() => document.body.className);
  const stateOf = (place) => ev((id) => ['unseen', 'open', 'finished'].find((state) => document.querySelector(`[data-place="${id}"]`).classList.contains(state)), place);
  await ev(() => {
    harmakyla.begin();
    adv(0.2);
  });

  await page.click('#chart-button');
  say('a click on the small map opens the big one', /mapping/.test(await body()) && (await ev(() => harmakyla.halted)));
  const places = await ev(() => document.querySelectorAll('#map-marks button').length);
  say('it shows every house and corner', places === 31, places);
  say('nobody has been visited yet', (await stateOf('tamme')) === 'unseen' && (await ev(() => document.querySelector('#map-count').textContent)) === '0 of 23 houses visited');
  say('tonight’s doors carry a flag', (await ev(() => document.querySelectorAll('#map-marks .waiting').length)) === 8);
  const silent = await ev(() => harmakyla.map.places.filter(({ id }) => {
    harmakyla.map.choose(id);
    return !document.querySelectorAll('#map-finds li').length;
  }).map(({ id }) => id));
  say('every place has a clue to give', !silent.length, silent.join());
  await page.focus('[data-place="tamme"]');
  const before = await ev(() => document.activeElement.dataset.place);
  await k.press('ArrowUp');
  const after = await ev(() => document.activeElement.dataset.place);
  say('arrows walk from place to place', before && after && before !== after, `${before} > ${after}`);
  say('and the page tells about the place', (await ev(() => document.querySelector('#map-name').textContent)).length > 3);
  await k.press('Escape');
  say('escape folds it, back on the road', !/mapping|halted/.test(await body()));

  await ev(() => {
    for (const find of ['tamme', 'urmo', 'tea by the lake']) harmakyla.surprises.found.add(find);
    adv(0.2);
  });
  say('the small map knows who was visited', await ev(() => ['tamme', 'korts'].every((id) => harmakyla.game.chart.visited.has(id)) && harmakyla.game.chart.visited.size === 2));
  await ev(() => harmakyla.setHalted(true));
  await page.click('#open-map');
  say('a finished house is marked', (await stateOf('tamme')) === 'finished');
  say('a house with more to find as well', (await stateOf('korts')) === 'open');
  await page.click('[data-place="korts"]');
  const finds = await ev(() => [...document.querySelectorAll('#map-finds li')].map((entry) => `${entry.className}:${entry.textContent}`));
  say('it hints at what is left', finds.filter((find) => find.startsWith('found')).length === 1 && finds.some((find) => /fool/.test(find)), finds.join(' | '));
  await shot('open');
  await k.press('Escape');
  say('from the pause menu it returns there', !/mapping/.test(await body()) && /halted/.test(await body()) && (await ev(() => document.activeElement.id)) === 'open-map');
};
