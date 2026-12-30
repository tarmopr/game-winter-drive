import { setup } from '../helpers.mjs';
export default async (page) => {
  await setup(page, { hud: true });
  const say = (name, ok, extra = '') => console.log(`PUB ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  const enter = async () => page.waitForFunction(() => harmakyla.indoors.room && !harmakyla.indoors.isMoving, null, { timeout: 6000 });
  const out = async () => page.waitForFunction(() => !harmakyla.indoors.isAway && !harmakyla.indoors.isMoving, null, { timeout: 9000 });
  await page.evaluate(async () => {
    const a = harmakyla;
    for (const k of ['pub', 'purse']) localStorage.removeItem('harmakyla-' + k);
    Object.assign(a.stories.pub.memory, { isOpen: false, visits: 0, told: 0, debt: 0, age: 'grown' });
    a.purse.cents = 0;
    const L = await import('/js/layout.js');
    globalThis.pub = L.houses.find((h) => h.id === 'korts');
    globalThis.go = (x, z, yaw) => {
      a.physics.placeAt(x, z, yaw);
      a.pose = a.physics.snapshot();
      a.chase.snap(a.physics, a.pose);
    };
    globalThis.atPub = () => {
      const g = pub.gate,
        y = pub.doorstep;
      go(g.x + (y.x - g.x) * 0.3, g.z + (y.z - g.z) * 0.3, Math.atan2(y.x - g.x, y.z - g.z));
    };
    globalThis.until = (f, most = 60) => {
      for (let i = 0; i < most * 2; i++) {
        if (f()) return true;
        adv(0.5);
      }
      return f();
    };
    globalThis.near = () => {
      const s = a.stories.pastor.root.position,
        r = L.nearestOnRoad(L.roads[0], s.x, s.z);
      go(r.x, r.z, Math.atan2(r.tx, r.tz));
    };
    globalThis.en = () => document.querySelector('#say-en').textContent;
  });
  say(
    'locked at first',
    await page.evaluate(() => {
      atPub();
      return until(() => /locked/.test(en()), 40) && !harmakyla.choice.isOpen;
    }),
  );
  say(
    'pastor asks',
    await page.evaluate(() => {
      const a = harmakyla;
      a.game.delivered.add('kase');
      adv(0.1);
      go(150, 0, 0);
      adv(0.2);
      near();
      return until(() => a.stories.pastor.state === 'asking' && a.choice.isOpen);
    }),
  );
  say(
    'pastor boards',
    await page.evaluate(() => {
      const a = harmakyla;
      a.choice.pick(0);
      return until(() => a.stories.pastor.isAboard, 12);
    }),
  );
  say(
    'pastor chats',
    await page.evaluate(() => {
      const a = harmakyla;
      go(100, 0, 0);
      return until(() => a.stories.pastor.chats > 0, 30);
    }),
  );
  say(
    'invites at the pub',
    await page.evaluate(() => {
      const a = harmakyla;
      atPub();
      return until(() => a.choice.isOpen && a.stories.pub.isInviting, 30);
    }),
  );
  await page.evaluate(() => {
    harmakyla.choice.pick(0);
    until(() => !harmakyla.stroll.isGoing, 8);
  });
  await enter();
  say(
    'inside, welcomed',
    await page.evaluate(() => {
      const a = harmakyla;
      return until(() => a.choice.isOpen, 30) && a.surprises.found.has('urmo') && a.renderer.shadowMap.enabled;
    }),
  );
  const drink = (id) =>
    page.evaluate(async (id) => {
      const a = harmakyla;
      const { drinkOf } = await import('/js/drinks.js');
      a.choice.pick(1);
      a.drinksMenu.pick(drinkOf(id));
      const before = a.stories.pub.drunk.toFixed(1);
      const ok = until(() => a.choice.isOpen && !a.stories.pub.company.barman.isBusy, 50);
      return JSON.stringify([ok, before, a.stories.pub.memory.debt, en()]);
    }, id);
  let d = JSON.parse(await drink('pilku'));
  say('first beer free', d[0] && d[1] === '4.2' && d[2] === 0);
  d = JSON.parse(await drink('vaikus'));
  say('second on the tab', d[0] && d[1] === '9.8' && d[2] === 140);
  d = JSON.parse(await drink('oovaht'));
  say('no third', d[1] === '9.8' && /limit/.test(d[3]));
  say(
    'story to its end',
    await page.evaluate(() => {
      const a = harmakyla;
      let n = 0;
      a.choice.pick(0);
      const seen = new Set();
      for (let i = 0; i < 120 && !a.choice.isOpen; i++) {
        seen.add(en());
        adv(0.5);
      }
      return a.choice.isOpen && seen.size >= 4;
    }),
  );
  say(
    'hurried story',
    await page.evaluate(() => {
      const a = harmakyla;
      a.choice.pick(0);
      for (let i = 0; i < 8 && !a.choice.isOpen; i++) {
        adv(0.1);
        a.indoors.press('Enter');
      }
      return a.choice.isOpen;
    }),
  );
  const clock = await page.evaluate(() => harmakyla.game.elapsed);
  await page.evaluate(() => {
    const a = harmakyla;
    a.choice.pick(3);
    adv(7);
  });
  await out();
  say('round clock stood still', await page.evaluate((c) => Math.abs(harmakyla.game.elapsed - c) < 0.5, clock));
  say(
    'Muri drives home',
    await page.evaluate(() => {
      const a = harmakyla;
      adv(2, { steer: 1, throttle: 1, brake: 0, handbrake: false, look: 0 });
      return a.chauffeur.isDriving && a.chauffeur.isInCharge && !a.renderer.shadowMap.enabled;
    }),
  );
  say(
    'gives the wheel back',
    await page.evaluate(() => {
      const a = harmakyla;
      let n = 0;
      while (a.chauffeur.isInCharge && n++ < 200) adv(1);
      return !a.chauffeur.isDriving && n > 20 && n < 100;
    }),
    await page.evaluate(() => Math.hypot(harmakyla.physics.x - pub.gate.x, harmakyla.physics.z - pub.gate.z).toFixed(0) + ' m away'),
  );
  say(
    'open the next time',
    await page.evaluate(() => {
      const a = harmakyla;
      go(150, 0, 0);
      adv(1);
      atPub();
      return until(() => a.choice.isOpen && a.stories.pub.isInviting, 30);
    }),
  );
  say(
    'driving off closes it',
    await page.evaluate(() => {
      const a = harmakyla;
      adv(2, { steer: 0, throttle: 0, brake: 1, handbrake: false, look: 0 });
      return !a.choice.isOpen && !a.stories.pub.isInviting;
    }),
  );
  say(
    'debt paid later',
    await page.evaluate(() => {
      const a = harmakyla;
      a.purse.cents = 500;
      go(150, 0, 0);
      adv(1);
      atPub();
      until(() => a.choice.isOpen, 30);
      a.choice.pick(0);
      return until(() => !a.stroll.isGoing, 8);
    }),
  );
  await enter();
  say(
    'kvass and debt',
    await page.evaluate(async () => {
      const a = harmakyla;
      const { drinkOf } = await import('/js/drinks.js');
      until(() => a.choice.isOpen, 30);
      a.choice.pick(1);
      a.drinksMenu.pick(drinkOf('kvass'));
      until(() => a.choice.isOpen, 50);
      return a.purse.cents === 320 && a.stories.pub.memory.debt === 0;
    }),
    await page.evaluate(() => harmakyla.purse.cents + ''),
  );
  await page.evaluate(() => {
    const a = harmakyla;
    a.choice.pick(3);
    adv(7);
  });
  await out();
  say('sober driver drives', await page.evaluate(() => !harmakyla.chauffeur.isDriving));
};
