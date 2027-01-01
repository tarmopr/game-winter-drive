import { setup } from '../helpers.mjs';

// What comes to the player on each kind of evening, and that nothing gets lost on the way from one to the next.
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`KIND ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  const check = async (name, isTrue) => {
    const result = await page.evaluate(isTrue);
    say(name, result === true, result === true ? '' : JSON.stringify(result));
  };
  const prepare = () => page.evaluate(() => {
    const a = harmakyla;
    a.wildlife.wait = 1e9;
    globalThis.text = (id) => document.getElementById(id).textContent;
    globalThis.guests = ['moose', 'santa', 'shopVan', 'pastor', 'greyOne', 'eksitaja', 'midnight', 'sausages', 'toomas', 'errands'];
    globalThis.whoComes = () => guests.filter((name) => a.mode.brings(name)).join();
    globalThis.isOut = (name) => { const { state, isInCar, isThere } = a.stories[name]; return isInCar || (name === 'sausages' && isThere) || ['waiting', 'parked', 'standing', 'here'].includes(state); };
  });

  await setup(page, { hud: true, traffic: true });
  await prepare();
  await check('a newcomer begins step by step', () => harmakyla.mode.chosen.id === 'step by step' && harmakyla.mode.isNewcomer);
  await check('the first evening has deliveries, Santa and the moose, and nobody from the forest', () => harmakyla.game.delivers && whoComes() === 'moose,santa,shopVan,errands' || whoComes());
  await check('and nobody who wants to race', () => !harmakyla.mode.has('races') && !harmakyla.mode.leadsTo('beat ants') && !harmakyla.mode.leadsTo('eksitaja'));
  await check('the second one has races and more cars', () => { harmakyla.keepsakes.rounds = 1; return harmakyla.mode.has('races') && harmakyla.mode.has('traffic') && whoComes() === 'moose,santa,shopVan,pastor,sausages,toomas,errands' || whoComes(); });
  await check('from the third one on everybody comes', () => { harmakyla.keepsakes.rounds = 2; return whoComes() === guests.join() || whoComes(); });
  await check('Everything opens it all at once', () => { harmakyla.keepsakes.rounds = 0; harmakyla.mode.choose('everything'); return whoComes() === guests.join() || whoComes(); });

  await page.evaluate(() => {
    const a = harmakyla;
    const [first, second] = a.game.evening.stops;
    for (const house of [first, second]) a.game.delivered.add(house.id);
    a.stories.moose.hasMet = true;
    at(0, 60); adv(1);
    a.mode.choose('quiet'); a.game.messageUntil = 0; adv(1);
  });
  await check('a quiet drive shows no sign, no count and no arrow', () => !text('dest-name') && !text('count') && !harmakyla.game.target && document.getElementById('dest-arrow').style.display === 'none');
  await shot('quiet');
  await check('nobody waits by the road, however long it takes', () => {
    harmakyla.game.roamed = 2000;
    autopilot(50, 0, 11);
    const out = guests.filter(isOut);
    return !out.length && !harmakyla.choice.isOpen || out;
  });
  await check('all windows and trees are lit', async () => {
    const { shared } = await import('/js/lighting.js');
    const levels = shared.uGroupLevel.value;
    return harmakyla.game.evening.stops.every(({ windowGroup, deliveryIndex }) => levels[windowGroup] === 1 && levels[deliveryIndex] === 1);
  });
  await check('what was delivered before still counts afterwards', () => { harmakyla.mode.choose('everything'); adv(1); return harmakyla.game.delivered.size === 2 && /deliver/.test(text('count')) && Boolean(harmakyla.game.target); });
  await check('and who has been met is not met again', () => harmakyla.stories.moose.hasMet);

  await page.evaluate(() => { harmakyla.mode.choose('explorer'); harmakyla.game.roamed = 0; harmakyla.game.messageUntil = 0; at(0, 60); adv(1); });
  await check('an explorer gets an idea of Muri’s instead of an address', () => text('dest-name') === 'Muri mõte' && text('dest-info').length > 5 && !harmakyla.game.target);
  await shot('explorer');
  await check('and strangers come after a while', () => {
    harmakyla.game.roamed = 700;
    autopilot(40, 0, 10);
    return guests.some(isOut);
  });

  await check('deliveries alone bring nobody but the addresses', () => { harmakyla.mode.choose('delivery'); adv(1); return whoComes() === 'errands' && Boolean(harmakyla.game.target) && !harmakyla.mode.has('races') || whoComes(); });

  await check('finished things rest when they are asked to', () => {
    const { mode, surprises } = harmakyla;
    mode.choose('everything');
    for (const find of ['santa', 'santa in the sauna', 'santa at the pub', 'moose']) surprises.found.add(find);
    const before = mode.brings('santa') && mode.brings('moose');
    mode.letRest(true);
    return before && !mode.brings('santa') && !mode.brings('moose') && mode.brings('pastor');
  });

  await page.evaluate(() => { harmakyla.mode.choose('own'); harmakyla.mode.turn('races'); harmakyla.mode.turn('deliveries'); harmakyla.game.elapsed = 60; harmakyla.saveRound(); });
  await page.reload();
  await page.waitForFunction(() => document.body.classList.contains('ready'));
  await setup(page, { hud: true, drive: false });
  await prepare();
  await check('the choice is there another day', () => harmakyla.mode.isOwn && !harmakyla.mode.has('races') && !harmakyla.mode.has('deliveries') && harmakyla.mode.has('strangers') && harmakyla.mode.letsRest);
  await check('the start button does not talk about deliveries', () => text('start') === 'Keep driving' || text('start'));
  await page.evaluate(() => { harmakyla.begin(); adv(1); });
  await check('the round goes on with what was set aside', () => { harmakyla.mode.letRest(false); harmakyla.mode.choose('everything'); adv(1); return harmakyla.game.delivered.size === 2 && harmakyla.stories.moose.hasMet; });

  await page.evaluate(() => { localStorage.removeItem('harmakyla-mode'); localStorage.setItem('harmakyla-rounds', '1'); });
  await page.reload();
  await page.waitForFunction(() => document.body.classList.contains('ready'));
  await check('and can pick an evening, as before', () => !document.getElementById('evening').parentElement.hidden && document.getElementById('tonight').textContent === harmakyla.evenings.evening.title);
  await check('whoever has played before finds everything open', () => harmakyla.mode.chosen.id === 'everything' && !harmakyla.mode.choices.some(({ id }) => id === 'step by step'));

  await prepare();
  const focused = () => page.evaluate(() => document.activeElement.textContent);
  await page.evaluate(() => document.querySelector('#title .plan').focus());
  await page.keyboard.press('Enter');
  say('the sheet opens on what is chosen', (await focused()).startsWith('Everything'));
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  say('arrows and Enter choose', await page.evaluate(() => harmakyla.mode.chosen.id === 'explorer') && (await focused()).startsWith('Explorer'), await focused());
  await page.keyboard.press('Escape');
  say('Escape goes back to the button', await page.evaluate(() => document.activeElement.matches('#title .plan') && !harmakyla.eveningSheet.isOpen) && (await focused()).endsWith('Explorer'));
  await check('the start screen has nothing to deliver', () => /nowhere you have to be/.test(text('tonight')));
};
