import { choose } from '../helpers.mjs';

export default async (page, shot) => {
  const check = async (what, test, given) => console.log(`SETTING ${(await page.evaluate(test, given)) ? 'ok' : 'BAD'} ${what}`);
  const ready = () => page.waitForFunction(() => document.body.classList.contains('ready'));
  const stored = (name, value) => check(`${name} is remembered as ${value}`, ([name, value]) => JSON.parse(localStorage.getItem(`harmakyla-${name}`)) === value, [name, value]);

  await check('the start screen has nothing to pick from but buttons', () => ![...document.querySelectorAll('#title select')].length);
  await page.click('#title .set');
  await check('every setting and every value says what it does', () => [...document.querySelectorAll('#settings section')].every((setting) =>
    setting.querySelector('p').textContent.length > 10
      && setting.querySelectorAll('button').length > 1
      && [...setting.querySelectorAll('button')].every((value) => value.querySelector('small').textContent.length > 10)
      && setting.querySelectorAll('[aria-pressed=true]').length === 1));
  for (const [width, height] of [[667, 331], [915, 412], [412, 915], [360, 640]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => { document.getElementById('settings').scrollTop = 1e4; });
    await check(`at ${width}x${height} nothing sticks out and Done stays in sight`, () => {
      const { top, bottom } = document.querySelector('#settings .done').getBoundingClientRect();
      const isWithin = (one) => one.scrollWidth <= one.clientWidth;
      return top >= 0 && bottom <= innerHeight && isWithin(document.getElementById('settings')) && [...document.querySelectorAll('#settings [aria-pressed]')].every(isWithin);
    });
    await shot(`${width}`);
  }
  await page.setViewportSize({ width: 915, height: 412 });
  await page.click('#settings .done');

  await choose(page, 'Battery', 'Save it');
  await stored('battery', 'save');
  await page.click('#start');
  await page.evaluate(() => { harmakyla.advance(1 / 30); harmakyla.setHalted(true); });
  await choose(page, 'Speed figures', 'On');
  await stored('frame-rate', 'shown');
  await check('and the pause goes on', () => harmakyla.halted && !document.body.classList.contains('at-sheet'));
  await page.evaluate(() => {
    const { game } = harmakyla;
    game.deliver(game.evening.stops[0]);
  });
  await page.click('#halt .set');
  await page.click('#settings button:has(b:text-is("Medium"))');
  await check('another picture says that the game will restart', () => /restarts/.test(document.querySelector('#settings .remark').textContent) && harmakyla.halted);
  await Promise.all([page.waitForEvent('load'), page.click('#settings .done')]);
  await ready();
  await check('and so it does, and the round waits', () => harmakyla.qualityName === 'medium' && /^Continue/.test(document.getElementById('start').textContent));
  await check('and everything is as it was set', () => [...document.querySelectorAll('#settings [aria-pressed=true] b')].map((value) => value.textContent).join() === 'Buttons,Right thumb,Medium,Save it,On');
};
