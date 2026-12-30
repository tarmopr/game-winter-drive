import { setup } from '../helpers.mjs';

// The slate with the drinks of the Church Pub, and what is under the bar.
export default async (page, shot) => {
  await setup(page, { hud: true });
  const say = (name, ok, extra = '') => console.log(`DRINK ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await page.evaluate(async () => {
    const a = harmakyla;
    globalThis.D = await import('/js/drinks.js');
    globalThis.VESSELS = (await import('/js/vessels.js')).VESSELS;
    globalThis.P = a.stories.pub;
    Object.assign(P.memory, { isOpen: true, visits: 3, told: 0, debt: 0, age: 'grown', hadFreeBeer: true, tasted: [] });
    a.purse.cents = 1000;
    const { x, z } = P.house.gate;
    a.physics.placeAt(x, z, 0);
    globalThis.until = (isTrue, most = 60) => {
      for (let i = 0; i < most * 10 && !isTrue(); i++) adv(0.1);
      return isTrue();
    };
    globalThis.openMenu = () => { until(() => a.choice.isOpen); a.choice.pick(1); };
    globalThis.entries = () => [...document.querySelectorAll('#drinks section button')];
    globalThis.said = () => document.querySelector('#say-en').textContent;
    P.goIn();
  });
  await page.waitForFunction(() => harmakyla.indoors.room && !harmakyla.indoors.isMoving);

  say('every drink has words in two languages, a vessel and a name of its own', await page.evaluate(() => {
    const all = [...D.DRINKS, D.SECRET_DRINK];
    const isWhole = ({ name, about, look, cents }) => [...name, ...about].length === 4 && [...name, ...about].every(Boolean) && look.vessel in VESSELS && cents > 0;
    return all.every(isWhole) && new Set(all.map(({ name }) => name[0])).size === all.length;
  }));
  await page.evaluate(() => openMenu());
  await shot('menu');
  say('lists them all, with pictures that differ', await page.evaluate(() => {
    const pictures = entries().map((entry) => entry.querySelector('canvas').toDataURL());
    return entries().length === D.DRINKS.length && new Set(pictures).size === pictures.length;
  }));
  say('keeps the one under the bar to itself', await page.evaluate(() => !document.querySelector('#drinks').innerText.includes('Koera karv')));
  const before = await page.evaluate(() => document.activeElement === entries()[0]);
  await page.keyboard.press('ArrowDown');
  say('walks with the arrow keys', before && await page.evaluate(() => document.activeElement === entries()[1]));
  say('costs more to take along', await page.evaluate(() => {
    const inGlass = entries()[0].innerText;
    document.querySelector('#drinks-tankard').click();
    return /1\.20 €/.test(inGlass) && /1\.40 €/.test(entries()[0].innerText);
  }));
  await page.keyboard.press('Escape');
  say('Escape goes back to the bar', await page.evaluate(() => !harmakyla.drinksMenu.isOpen && harmakyla.choice.isOpen && harmakyla.indoors.isAway));

  await page.evaluate(() => { openMenu(); entries()[0].focus(); });
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  say('Enter orders, and the menu remembers the taste', await page.evaluate(() => {
    until(() => harmakyla.choice.isOpen);
    const isPoured = P.drunk === 2.2 && harmakyla.purse.cents === 920 && P.memory.tasted.join() === 'heinaline';
    openMenu();
    return isPoured && /tasted/.test(entries()[1].innerText) && !/tasted/.test(entries()[0].innerText);
  }), await page.evaluate(() => `${P.drunk} % ${harmakyla.purse.cents} cents ${P.memory.tasted}`));
  say('Urmo stops at the limit, but not with kvass', await page.evaluate(() => {
    P.drunk = 9;
    harmakyla.drinksMenu.pick(D.drinkOf('oovaht'));
    adv(0.2);
    const isStopped = /limit/.test(said());
    openMenu();
    harmakyla.drinksMenu.pick(D.drinkOf('kvass'));
    until(() => harmakyla.choice.isOpen);
    return isStopped && P.drunk === 9 && P.memory.tasted.includes('kvass');
  }));
  say('the last new taste brings up the bottle under the bar', await page.evaluate(() => {
    P.keepInMind({ tasted: D.DRINKS.map(({ id }) => id).filter((id) => id !== 'morss') });
    openMenu();
    harmakyla.drinksMenu.pick(D.drinkOf('morss'));
    let isTold = false;
    until(() => { isTold ||= /under the bar/.test(said()); return harmakyla.choice.isOpen; });
    openMenu();
    return isTold && entries().length === D.DRINKS.length + 1;
  }));
  say("Muri's own is a find, and nobody gets drunk on it", await page.evaluate(() => {
    harmakyla.drinksMenu.pick(D.SECRET_DRINK);
    until(() => harmakyla.choice.isOpen);
    return harmakyla.surprises.found.has('koera karv') && P.drunk === 9;
  }));
  const orderRound = (cents) => page.evaluate((cents) => {
    harmakyla.purse.cents = cents;
    openMenu();
    document.querySelector('#drinks-round').click();
    const price = entries()[0].innerText;
    harmakyla.drinksMenu.pick(D.drinkOf('kvass'));
    adv(0.2);
    return [price, said(), harmakyla.purse.cents];
  }, cents);
  const [price, refusal, kept] = await orderRound(100);
  say('a round costs six glasses, and is never put on the wall', /7\.20 €/.test(price) && /not stretch/.test(refusal) && kept === 100 && !(await page.evaluate(() => P.memory.debt || P.hasStoodRound)), refusal);
  const [, bell, left] = await orderRound(1000);
  say('the bell rings', /bell/.test(bell) && left === 1000 - 6 * 40 && await page.evaluate(() => P.company.barman.isBusy), left);
  say('everybody gets the same, and the plate its first mark', await page.evaluate(() => {
    until(() => harmakyla.choice.isOpen, 90);
    return harmakyla.surprises.found.has('round') && P.memory.rounds === 1 && Boolean(P.room.plate) && Object.values(P.company.glasses).every(({ vessel }) => vessel === VESSELS[D.drinkOf('kvass').look.vessel]);
  }));
  await shot('plate');
  const [, second] = await orderRound(1000);
  say('one round an evening', /One round/.test(second), second);
  say('leaving puts the menu away', await page.evaluate(() => { openMenu(); P.leave(); return !harmakyla.drinksMenu.isOpen && !document.body.classList.contains('at-drinks'); }));
};
