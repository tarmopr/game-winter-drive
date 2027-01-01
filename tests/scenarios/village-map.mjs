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
  say('it shows every house and corner', places === 40, places);
  say('nobody has been visited yet', (await stateOf('tamme')) === 'unseen' && (await ev(() => document.querySelector('#map-count').textContent)) === '0 of 25 houses visited');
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
    for (const find of ['tamme', 'tractor', 'milk lorry', 'milk delivered', 'urmo', 'tea by the lake']) harmakyla.surprises.found.add(find);
    adv(0.2);
  });
  say('the small map of a computer shows the whole village', await ev(() => harmakyla.game.chart.metres === 500 && !harmakyla.game.chart.isOffTheMap({ x: 245, z: 0 })));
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

  const sign = () => ev(() => ({ name: document.querySelector('#dest-name').textContent, info: document.querySelector('#dest-info').textContent, goal: harmakyla.game.wayfinder.goal?.id ?? null }));
  say('a click on a place points the arrow there', (await sign()).goal === 'korts');
  await ev(() => {
    harmakyla.setHalted(false);
    at(0, 0);
    adv(0.3);
  });
  const guided = await sign();
  say('the sign names it and tells how far', guided.name === (await ev(() => harmakyla.map.places.find(({ id }) => id === 'korts').name[0])) && /^\d+ m$/.test(guided.info), JSON.stringify(guided));
  await ev(() => harmakyla.render());
  await shot('guided');
  const kept = await ev(() => harmakyla.roundSoFar().wayfinder.id);
  say('it is remembered with the round', kept === 'korts', kept);
  const delivery = await ev(() => {
    const { gate } = harmakyla.game.target.marker.house;
    harmakyla.physics.placeAt(gate.x, gate.z, 0);
    adv(0.2);
    const near = document.querySelector('#dest-info').textContent;
    adv(1);
    return { near, delivered: harmakyla.game.delivered.size, goal: harmakyla.game.wayfinder.goal?.id };
  });
  say('a delivery on the way still works', delivery.delivered === 1 && delivery.goal === 'korts', JSON.stringify(delivery));
  const arrived = await ev(async () => {
    const { houses } = await import('/js/layout.js');
    const { gate } = houses.find(({ id }) => id === 'korts');
    harmakyla.physics.placeAt(gate.x, gate.z, 0);
    adv(0.3);
    const info = document.querySelector('#dest-info').textContent;
    adv(4);
    return { info, goal: harmakyla.game.wayfinder.goal, sign: document.querySelector('#dest-name').textContent };
  });
  say('on arrival the arrow lets it go', /^Kohal/.test(arrived.info) && arrived.goal === null, JSON.stringify(arrived));
  await page.click('#chart-button');
  await page.click('#point-arrow');
  const pressed = await ev(() => [document.querySelector('#point-arrow').getAttribute('aria-pressed'), harmakyla.game.wayfinder.goal?.id, document.querySelectorAll('#map-sheet .goal').length]);
  await page.click('#point-arrow');
  say('the button points it and lets it go', pressed[0] === 'true' && pressed[1] && pressed[2] === 1 && (await sign()).goal === null, pressed.join());
  await page.click('[data-place="lake"]');
  await shot('goal');
  await k.press('Escape');
  const lake = await ev(async () => {
    const { iceRoad } = await import('/js/layout.js');
    const { x, z } = iceRoad.samples[4];
    harmakyla.physics.placeAt(x, z, 0);
    adv(4);
    return harmakyla.game.wayfinder.goal;
  });
  say('the lake is reached at its shore', lake === null);
};
