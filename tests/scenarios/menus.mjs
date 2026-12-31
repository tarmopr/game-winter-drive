import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`MENU ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  page.setDefaultTimeout(6000);
  const k = page.keyboard,
    ev = (f, x) => page.evaluate(f, x),
    w = (ms) => page.waitForTimeout(ms);
  const focus = () =>
    ev(() => {
      const e = document.activeElement;
      return e.id || e.className || e.tagName + ':' + e.textContent.slice(0, 20);
    });
  const body = () => ev(() => document.body.className);
  const state = () => ev(() => harmakyla.game.state);
  await page.addStyleTag({ content: '*{transition:none!important}' });
  const ready = () => page.waitForFunction(() => globalThis.harmakyla && document.body.classList.contains('ready'), null, { timeout: 60000 });
  await ev(() => {
    harmakyla.paused = true;
  });
  const adv = (s) =>
    ev((s) => {
      const a = harmakyla;
      a.override = { steer: 0, throttle: 0, brake: 0, handbrake: false, look: 0 };
      for (let i = 0; i < s * 30; i++) a.advance(1 / 30);
      a.override = null;
    }, s);
  // changelog from the title
  await k.press('ArrowDown');
  say('first arrow finds the start button', (await focus()) === 'start', await focus());
  let seen = [];
  for (let i = 0; i < 8 && !seen.includes('version'); i++) {
    await k.press('ArrowDown');
    seen.push(await focus());
  }
  say('arrows reach the version', seen.includes('version'), seen.join('>'));
  await k.press('Enter');
  await page.waitForFunction(() => document.querySelectorAll('#changelog section').length > 5, null, { timeout: 5000 }).catch(() => {});
  say(
    'changelog lists the versions',
    await ev(() => {
      const s = [...document.querySelectorAll('#changelog section')];
      return (
        s.length > 20 &&
        s.every((x) => x.querySelectorAll('li').length > 0 && !/Invalid/.test(x.textContent)) &&
        s.filter((x) => x.matches('.played')).length === 1 &&
        s[0].matches('.played')
      );
    }),
    await ev(() => document.querySelector('#changelog section h3')?.textContent),
  );
  await shot('log');
  const top = () => ev(() => document.querySelector('#changelog-pages').scrollTop);
  await k.press('PageDown');
  await w(400);
  const far = await top();
  await k.press('ArrowDown');
  await w(300);
  say('keys scroll it', far > 0 && (await top()) > far, `${far}`);
  await k.press('KeyW');
  say('no driving behind it', (await state()) === 'title');
  await k.press('Escape');
  say('escape closes it', !/reading/.test(await body()) && (await focus()) === 'version' && (await state()) === 'title');
  // lists
  const evening = await ev(() => document.querySelector('#calendar').value);
  await ev(() => document.querySelector('#title .plan').focus());
  await k.press('Enter');
  await k.press('ArrowRight');
  for (let i = 0; i < 9 && (await focus()) !== 'calendar'; i++) await k.press('ArrowDown');
  say(
    'arrows reach a list and leave it alone',
    (await focus()) === 'calendar' && (await ev(() => document.querySelector('#calendar').value)) === evening,
    await focus(),
  );
  await k.press('Escape');
  say('escape closes the kinds of evening', /plan/.test(await focus()) && !/at-sheet/.test(await body()), await focus());
  await ev(() => document.activeElement.blur());
  await k.press('Enter');
  say('enter starts', (await state()) === 'driving');
  await adv(4);
  await k.press('Escape');
  say('escape pauses', /halted/.test(await body()) && (await focus()) === 'resume');
  await shot('halt');
  await k.press('ArrowRight');
  say('right to new evening', (await focus()) === 'new-evening', await focus());
  await k.press('ArrowDown');
  const row = await focus();
  await k.press('ArrowLeft');
  const left = await focus();
  say(
    'down to the extras and along',
    ['radio', 'take-photo', 'muri-drives', 'open-album', 'garage-door'].includes(row) && left !== row,
    `${row}>${left}`,
  );
  await ev(() => document.querySelector('#open-album').focus());
  await k.press('Enter');
  say('album opens', /leafing/.test(await body()) && (await focus()) === 'close-album');
  await k.press('Escape');
  say('and closes to its button', !/leafing/.test(await body()) && (await focus()) === 'open-album');
  await ev(() => document.querySelector('#radio').focus());
  await k.press('Space');
  await k.press('ArrowDown');
  const tuned = await focus();
  await k.press('Enter');
  say('a station by keys', await ev(() => /tuning/.test(document.body.className)), tuned);
  await k.press('Escape');
  say('radio closes', (await focus()) === 'radio');
  const isOnList = () => ev(() => Boolean(document.activeElement.closest('#todo-lists')));
  for (let i = 0; i < 12 && !(await isOnList()); i++) await k.press('ArrowRight');
  say("over to Muri's list", await isOnList(), await focus());
  await k.press('Enter');
  say('a hint unfolds', await ev(() => document.querySelectorAll('#todo-lists [aria-expanded=true]').length === 1));
  await k.press('Escape');
  say('escape drives on', !/halted/.test(await body()) && (await state()) === 'driving');
  // the album by keys
  await ev(() => {
    const a = harmakyla;
    for (const f of ['fox', 'sauna', 'pike'].filter((f) => a.album.cards.has(f)).concat([...a.album.cards.keys()].slice(0, 3))) a.album.admit([f]);
    a.setHalted(true);
    a.album.open();
  });
  await k.press('ArrowDown');
  await k.press('Enter');
  const one = await ev(() => [...harmakyla.album.cards.values()].findIndex((c) => c.classList.contains('large')));
  await k.press('ArrowRight');
  const two = await ev(() => [...harmakyla.album.cards.values()].findIndex((c) => c.classList.contains('large')));
  await k.press('Escape');
  const still = /leafing/.test(await body());
  await k.press('Escape');
  say('album pictures by keys', one >= 0 && two >= 0 && one !== two && still && !/leafing/.test(await body()), `${one} ${two}`);
  // colour
  say(
    'colour button shows it is on',
    await ev(() => {
      const a = harmakyla;
      const paint = [...document.querySelectorAll('#wardrobe-racks button')][0];
      a.outfit.earn(9);
      a.outfit.paints = {};
      a.wardrobe.open(() => {});
      const out = [paint.getAttribute('aria-pressed')];
      for (let i = 0; i < a.car.car.paints.length; i++) {
        paint.click();
        out.push(paint.getAttribute('aria-pressed'));
      }
      globalThis.pressed = out;
      paint.click();
      a.wardrobe.close();
      return out[0] === 'false' && out.at(-1) === 'false' && out.slice(1, -1).every((p) => p === 'true') && out.length > 3;
    }),
    await ev(() => pressed.join()),
  );
  await shot('paint');
  // new evening
  await ev(() => {
    const a = harmakyla;
    a.setHalted(false);
    const h = a.game.evening.stops[0];
    a.game.deliver(h);
  });
  await adv(2);
  const before = await ev(() => ({ evening: harmakyla.evenings.evening.name, x: harmakyla.physics.x, saved: harmakyla.roundSoFar() }));
  await k.press('KeyP');
  await k.press('ArrowRight');
  await k.press('Enter');
  const title = await ev(() => ({
    state: harmakyla.game.state,
    cls: document.body.className,
    start: document.querySelector('#start').textContent,
    fresh: document.querySelector('#fresh').hidden ? null : document.querySelector('#fresh').textContent,
    evening: harmakyla.evenings.evening.name,
    picker: !document.querySelector('#evening').parentElement.hidden,
    say: document.querySelector('#say').className,
  }));
  say(
    'back at the title',
    title.state === 'title' &&
      !/driving|halted|finished/.test(title.cls) &&
      title.start === 'Start driving' &&
      /^Continue, 1 of/.test(title.fresh) &&
      title.evening !== before.evening &&
      title.picker &&
      title.say === '',
    JSON.stringify(title),
  );
  await adv(1);
  await ev(() => harmakyla.render());
  await shot('title');
  await page.click('#title .plan');
  await page.selectOption('#evening', 'firewood');
  await page.selectOption('#calendar', 'vastlapaev');
  await page.click('#plans .done');
  await adv(0.5);
  await ev(() => document.activeElement.blur());
  await k.press('Enter');
  say(
    'another evening begins',
    (await state()) === 'driving' &&
      (await ev(
        () => harmakyla.evenings.evening.name === 'firewood' && !harmakyla.game.delivered.size && harmakyla.stories.calendar.holidays.length > 0,
      )),
  );
  await adv(2);
  await k.press('KeyP');
  await page.click('#new-evening');
  await adv(1);
  await page.click('#fresh'); // nothing happened yet in this one, so nothing to go back to, or the old one
  say('the second button continues or starts', (await state()) === 'driving');
  // refresh keeps a finished world
  await ev(() => {
    const a = harmakyla;
    for (const h of a.game.evening.stops) if (!a.game.delivered.has(h.id)) a.game.deliver(h);
    a.kratt.fetched = ['rake', 'bucket', 'whisk'];
    a.kratt.keepInMind();
  });
  await adv(9);
  say('the last card listens to keys', await ev(() => document.querySelector('#end').classList.contains('on')));
  await k.press('ArrowRight');
  const endFocus = await focus();
  await k.press('Escape');
  say(
    'escape closes the card',
    endFocus === 'end-close' && (await ev(() => !document.querySelector('#end').classList.contains('on'))) && !/halted/.test(await body()),
    endFocus,
  );
  const was = await ev(() => {
    harmakyla.saveRound();
    return harmakyla.roundSoFar();
  });
  await page.reload();
  await ready();
  await page.addStyleTag({ content: '*{transition:none!important}' });
  await ev(() => {
    harmakyla.paused = true;
  });
  const offers = await ev(() => [document.querySelector('#start').textContent, document.querySelector('#fresh').textContent]);
  await page.click('#fresh');
  const now = await ev(() => ({
    round: harmakyla.roundSoFar(),
    state: harmakyla.game.state,
    cls: document.body.className,
    tools: harmakyla.kratt.tools.filter((t) => t.lost.root.visible).length,
  }));
  const differs = Object.keys(was).filter((key) => JSON.stringify(was[key]) !== JSON.stringify(now.round[key]));
  say(
    'a refresh after the last stop keeps everything',
    offers.join() === 'Start driving,Keep driving' && now.state === 'finished' && /finished/.test(now.cls) && !now.tools && !differs.length,
    JSON.stringify({ offers, state: now.state, tools: now.tools, differs }),
  );
  if (differs.length) console.log('MENU differs ' + JSON.stringify(differs.map((d) => [was[d], now.round[d]])).slice(0, 600));
  await adv(3);
  say('and nobody is asked twice', (await state()) === 'finished');
};
