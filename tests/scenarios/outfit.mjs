import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`OUTFIT ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  page.setDefaultTimeout(6000);
  await setup(page, { hud: true });
  const { keyboard: k } = page;
  const ev = (f, x) => page.evaluate(f, x);
  const body = () => ev(() => document.body.className);
  const worn = () => ev(() => harmakyla.outfit.unlocked.filter((piece) => harmakyla.outfit.isOn(piece)).map(({ name }) => name).sort().join());
  const chip = (label) => page.locator('#wardrobe-racks button', { hasText: label }).first();
  const drive = (seconds, input = {}) => ev(([seconds, input]) => adv(seconds, { steer: 0, throttle: 0, brake: 0, handbrake: false, look: 0, ...input }), [seconds, input]);

  await ev(() => {
    harmakyla.begin();
    adv(0.2);
    at(0, 30);
  });
  await k.press('o');
  say('O opens the wardrobe, empty at first', /dressing/.test(await body()) && (await ev(() => document.querySelectorAll('#wardrobe-racks button:enabled').length)) === 0);
  await k.press('o');
  say('O closes it, back on the road', !/dressing|halted/.test(await body()));

  const lines = await ev(() => harmakyla.outfit.earn(3).length);
  say('three lines bring the cover, and it goes on at once', lines === 1 && (await worn()) === 'cover', `${lines} ${await worn()}`);
  await ev(() => harmakyla.outfit.earn(5));
  say('nothing is given twice', (await ev(() => harmakyla.outfit.earn(5).length)) === 0);
  await ev(() => harmakyla.outfit.earn(58));
  say('a heap of presents is announced once and left in the wardrobe', (await worn()) === 'cover');

  await ev(() => harmakyla.setHalted(true));
  await page.click('#open-outfit');
  await chip('Antlers').click();
  await chip('Spruce wreath').click();
  say('a wreath takes the place of the nose', (await worn()) === 'cover,wreath', await worn());
  await chip('Mitten pattern').click();
  await chip('Skirt stripes').click();
  say('one coat at a time', (await worn()) === 'skirt,wreath', await worn());
  await chip('Potatoes').click();
  await chip('Pig').click();
  say('one load at a time', (await worn()) === 'pig,skirt,wreath' && (await ev(() => harmakyla.trailer.name)) === 'pig', await worn());
  await chip('Fairy lights').click();
  await page.waitForTimeout(500);
  await shot('wardrobe');
  await k.press('Escape');
  say('from the pause menu it returns there', !/dressing/.test(await body()) && /halted/.test(await body()) && (await ev(() => document.activeElement.id)) === 'open-outfit');
  await ev(() => harmakyla.setHalted(false));

  await drive(4, { throttle: 1 });
  const loaded = await ev(() => harmakyla.physics.speed);
  await shot('pig');
  const follows = await ev(() => {
    const { trailer, pose, car } = harmakyla;
    const hook = car.car.shape.tail;
    const { x, z } = trailer.root.position;
    return { away: Math.hypot(x - pose.x, z - pose.z) + hook, fold: Math.abs(trailer.heading - harmakyla.physics.yaw) };
  });
  say('the trailer rolls along behind', follows.away > 1.6 && follows.away < 2.2 && follows.fold < 0.2, JSON.stringify(follows));
  let fold = 0;
  for (let i = 0; i < 14; i++) {
    await drive(0.5, { brake: 1, steer: 1 });
    fold = Math.max(fold, await ev(() => Math.abs(Math.atan2(Math.sin(harmakyla.trailer.heading - harmakyla.physics.yaw), Math.cos(harmakyla.trailer.heading - harmakyla.physics.yaw)))));
  }
  say('it folds in reverse, but never through the car', fold > 0.5 && fold <= 1.25, fold.toFixed(2));

  await ev(() => at(0, 130));
  const answers = await ev(() => [0, 1, 2, 3].map(() => harmakyla.trailer.answer()).filter(Boolean).length);
  say('the pig answers every other time', answers === 2, answers);
  await ev(() => {
    harmakyla.outfit.toggle(harmakyla.outfit.unlocked.find(({ name }) => name === 'pig'));
    at(0, 30);
  });
  await drive(4, { throttle: 1 });
  const alone = await ev(() => harmakyla.physics.speed);
  say('without it the car is quicker', alone > loaded + 0.3, `${loaded.toFixed(1)} ${alone.toFixed(1)}`);

  const kept = await worn();
  await page.reload();
  await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 30000 });
  say('the clothes stay on after a reload', (await ev(() => localStorage.getItem('harmakyla-extras'))).includes('"skirt":true'), kept);

  const tins = await ev(async () => {
    const { TODO_TASKS } = await import('/js/todoPages.js');
    localStorage.setItem('harmakyla-todo', JSON.stringify(TODO_TASKS.map(({ id }) => id)));
    harmakyla.outfit.earn(58);
    const { outfit, car } = harmakyla;
    const paint = outfit.unlocked.find(({ name }) => name === 'paint');
    const pressed = Array.from({ length: car.car.paints.length + 1 }, () => {
      outfit.toggle(paint);
      return outfit.colourOf(car.car);
    });
    outfit.toggle(outfit.unlocked.find(({ name }) => name === 'pig'));
    return { pressed, tins: car.car.paints.length };
  });
  say('the paint goes round and starts again', tins.pressed.at(-2) === 0 && tins.pressed.at(-1) === 1, JSON.stringify(tins));
  await page.reload();
  await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 30000 });
  say('the game starts with a trailer on', await ev(() => harmakyla.trailer.name === 'pig' && Number.isFinite(harmakyla.trailer.root.position.x)));
};
