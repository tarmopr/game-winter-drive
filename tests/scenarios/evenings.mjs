import { setup } from '../helpers.mjs';
const PRE = 'harmakyla-';
export default async (page, shot) => {
  await setup(page, { hud: true, drive: false, traffic: true });
  // each evening: drive half, save, reload, continue
  for (const [k, rounds] of [
    ['post', 1],
    ['firewood', 2],
    ['sauerkraut', 3],
    ['spruce', 4],
    ['sauna', 5],
    ['singers', 6],
  ].filter(([k]) => k === process.env.EVE)) {
    await page.evaluate(
      ([PRE, rounds]) => {
        harmakyla.game.state = 'title';
        localStorage.clear();
        localStorage.setItem(PRE + 'rounds', rounds);
      },
      [PRE, rounds],
    );
    await page.reload();
    await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
    await page.evaluate(() => {
      harmakyla.paused = true;
      harmakyla.adaptResolution = () => {};
    });
    await setup(page, { hud: true, drive: false, traffic: true });
    if (k === 'firewood') {
      await page.evaluate(() => {
        const a = harmakyla;
        adv(0.2);
        a.render();
      });
      await shot('title');
    }
    console.log(
      'EVE',
      await page.evaluate((k) => {
        const a = harmakyla;
        const e = a.evenings;
        const t = [e.evening.name, 'picker', !e.picker.parentElement.hidden, e.picker.value];
        document.getElementById('start').click();
        adv(1);
        for (const h of e.evening.stops.slice(0, 5)) a.game.deliver(h);
        adv(6);
        a.game.elapsed = 100;
        a.saveRound();
        return t.join(' ') + ' saved ' + JSON.parse(localStorage.getItem('harmakyla-round')).game.evening;
      }, k),
    );
    await page.reload();
    await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
    await page.evaluate(() => {
      harmakyla.paused = true;
      harmakyla.adaptResolution = () => {};
    });
    await setup(page, { hud: true, drive: false, traffic: true });
    console.log(
      'EVE',
      await page.evaluate(() => {
        const a = harmakyla;
        const e = a.evenings;
        const label = document.getElementById('start').textContent;
        document.getElementById('start').click();
        adv(1);
        const L = a.evenings;
        const open = [...a.game.delivered];
        return [
          label,
          e.evening.name,
          document.getElementById('say-en').textContent,
          document.getElementById('count').textContent,
          'aboard ' + L.aboard.length,
          'pieces ' + L.roofLoad.pile.filter((p) => p.visible).length,
          'smoke ' + a.chimneySmoke.draught.value.join('').slice(0, 30),
          'next ' + a.game.target.marker.house.id,
        ].join(' | ');
      }),
    );
    await page.evaluate(() => {
      const a = harmakyla;
      a.game.messageUntil = 0;
      adv(0.2);
      a.render();
    });
    await shot(k);
    await page.evaluate(() => {
      const a = harmakyla;
      const p = a.pose;
      look(p.x + 3, p.y + 2.6, p.z + 3.4, p.x, p.y + 1.7, p.z, 40);
      a.render();
    });
    await shot(k + 'z');
    console.log(
      'STATE',
      await page.evaluate(() => {
        const a = harmakyla;
        return [
          a.stories.santa.state,
          a.stories.santa.sackAboard.visible,
          JSON.stringify(a.errands.current),
          a.evenings.aboard
            .map((id) => {
              const r = a.evenings.party.people[id].root;
              return id + r.parent?.uuid?.slice(0, 4) + r.position.toArray().map((v) => v.toFixed(2)) + r.visible;
            })
            .join(' '),
        ].join(' | ');
      }),
    );
  }
  // where the party is going comes last
  console.log(
    'EVE',
    await page.evaluate(() => {
      const a = harmakyla;
      const seen = [];
      let guard = 0;
      while (a.game.remaining && guard++ < 9) {
        const h = a.game.target.marker.house;
        seen.push(h.id);
        a.physics.placeAt(h.gate.x, h.gate.z, 0);
        adv(1.2);
      }
      const comesTooEarly = a.evenings.carriesPeople && seen.indexOf(a.evenings.evening.lastStop.id) !== seen.length - 1;
      return 'order ' + seen + ' state ' + a.game.state + (comesTooEarly ? ' BAD last stop too early' : '');
    }),
  );
};
