import { setup } from '../helpers.mjs';
export default async (page) => {
  await setup(page, { hud: true });
  const say = (name, ok, extra = '') => console.log(`CARD ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await page.evaluate(() => {
    const a = harmakyla;
    for (const k of ['pub', 'purse']) localStorage.removeItem('harmakyla-' + k);
    Object.assign(a.stories.pub.memory, { isOpen: true, visits: 2, told: 0, debt: 0, age: 'young', known: [] });
    a.purse.things = {};
    globalThis.P = a.stories.pub;
    globalThis.until = (f, most = 60) => {
      for (let i = 0; i < most * 4; i++) {
        if (f()) return true;
        adv(0.25);
      }
      return f();
    };
    globalThis.en = () => document.querySelector('#say-en').textContent;
    P.goIn();
  });
  await page.waitForFunction(() => harmakyla.indoors.room && !harmakyla.indoors.isMoving, null, { timeout: 9000 });
  say(
    'asks if you know it',
    await page.evaluate(() => {
      until(() => harmakyla.choice.isOpen, 30);
      harmakyla.choice.pick(2);
      const games = harmakyla.choice.answers.length;
      harmakyla.choice.pick(0);
      return games === 4 && harmakyla.choice.answers.length === 3;
    }),
  );
  // The taught game is dealt the same way every time, with a card in it that does not fit. The fourteen after it are not.
  await page.evaluate(async () => {
    const { makeRandom } = await import('/js/util.js');
    const byChance = Math.random;
    Math.random = makeRandom(7);
    globalThis.leaveItToChance = () => { Math.random = byChance; };
  });
  say(
    'teaches',
    await page.evaluate(() => {
      harmakyla.choice.pick(1);
      let seen = new Set();
      for (let i = 0; i < 200 && !P.cards.isOn; i++) {
        seen.add(en());
        adv(0.25);
      }
      return P.cards.isOn && seen.size >= 4;
    }),
  );
  say(
    'deals six',
    await page.evaluate(
      () => until(() => P.cards.hand.asked || P.cards.bout.length > 0, 30) && document.querySelectorAll('#cards-hand button').length >= 5,
    ),
  );
  say(
    'keyboard',
    await page.evaluate(() => {
      until(() => P.cards.hand.asked?.playable.length > 0, 120);
      const g = P.cards,
        n = g.hands[0].length;
      harmakyla.indoors.press('ArrowRight');
      const chosen = g.hand.chosen;
      harmakyla.indoors.press('Enter');
      until(() => g.hands[0].length !== n || !g.isOn, 4);
      return chosen >= 0 && g.hands[0].length < n;
    }),
  );
  say(
    'only what fits',
    await page.evaluate(() => {
      const g = P.cards;
      until(() => g.hand.asked && g.rules.next.act === 'defend' && g.hand.asked.playable.length < g.hands[0].length, 200);
      if (!g.hand.asked) return false;
      const i = g.hand.cards.findIndex((c) => !g.hand.asked.playable.includes(c));
      const n = g.hands[0].length;
      document.querySelectorAll('#cards-hand button')[i].click();
      adv(0.5);
      return g.hands[0].length === n && !!g.hand.asked;
    }),
  );
  say(
    'mid-game leaving',
    await page.evaluate(() => {
      const g = P.cards;
      document.querySelector('#cards-leave').click();
      const off = !g.isOn && !document.body.classList.contains('at-cards');
      until(() => harmakyla.choice.isOpen, 20);
      return off && harmakyla.choice.answers.length === 4 && !P.memory.known.length;
    }),
  );
  // Dealt like this, three of them used to hand each other the same cards for ever.
  say(
    'nobody goes round in circles',
    await page.evaluate(async () => {
      const { Turakas } = await import('/js/turakas.js');
      const { makeRandom } = await import('/js/util.js');
      const rules = new Turakas({ random: makeRandom(11679) });
      for (let turn = 0; turn < 1000 && !rules.isOver; turn++) {
        const card = rules.advise();
        card ? rules.play(card) : rules.pass();
      }
      return rules.isOver;
    }),
  );
  const res = await page.evaluate(() => {
    leaveItToChance();
    const a = harmakyla;
    const out = { games: 0, you: 0, draw: 0, other: 0, bad: [], secs: [] };
    a.choice.pick(2);
    a.choice.pick(0);
    a.choice.pick(0);
    for (let n = 0; n < 14; n++) {
      const g = P.cards;
      let t = 0,
        turns = 0;
      while (g.isOn && t < 900) {
        if (g.hand.asked) {
          turns++;
          const c = n % 3 === 1 ? (g.rules.next.act === 'attack' ? g.rules.playable[0] : null) : g.rules.advise();
          const shown = g.hand.cards.length,
            real = g.rules.hands[0].length;
          if (shown !== real) out.bad.push('hand ' + shown + '/' + real);
          if (g.bout.length !== g.rules.table.length) out.bad.push('bout');
          const all = [...g.rules.pack, ...g.hands.flat(), ...g.bout.flatMap(({ attack, cover }) => (cover ? [attack, cover] : [attack])), ...g.beaten];
          if (new Set(all).size !== 36) out.bad.push('cards ' + new Set(all).size);
          c ? g.hand.pick(g.hand.cards.indexOf(c)) : g.hand.pass();
        }
        adv(0.1);
        t += 0.1;
      }
      if (g.isOn) {
        out.bad.push('endless', { next: g.rules.next, asked: !!g.hand.asked, hands: g.rules.hands.map((hand) => hand.length), takenInARow: g.rules.takenInARow });
        break;
      }
      out.games++;
      out.secs.push(Math.round(t));
      const l = g.rules.loser;
      l === null ? out.draw++ : l === 0 ? out.you++ : out.other++;
      for (let i = 0; i < 900 && !a.choice.isOpen; i++) {
        a.indoors.press('Enter');
        adv(0.05);
      }
      if (!a.choice.isOpen) {
        out.bad.push('no question');
        break;
      }
      if (n < 13) a.choice.pick(0);
    }
    return out;
  });
  say('fourteen games', res.games === 14 && !res.bad.length, JSON.stringify(res));
  say(
    'one kohuke an evening',
    await page.evaluate((o) => harmakyla.purse.count('kohuke') === (o ? 1 : 0) && harmakyla.surprises.found.has('turakas'), res.other > 0),
  );
  say(
    'back to the bar',
    await page.evaluate(() => {
      const a = harmakyla;
      a.choice.pick(2);
      adv(1);
      return a.choice.answers.length === 4 && P.memory.known.join() === 'turakas';
    }),
  );
  await page.evaluate(() => {
    harmakyla.choice.pick(3);
    adv(7);
  });
  await page.waitForFunction(() => !harmakyla.indoors.isAway && !harmakyla.indoors.isMoving, null, { timeout: 9000 });
  say(
    'outside again',
    await page.evaluate(() => {
      adv(1);
      return !document.body.classList.contains('indoors');
    }),
  );
};
