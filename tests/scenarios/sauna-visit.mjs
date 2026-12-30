import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  await setup(page, { hud: true });
  const say = (name, ok, extra = '') => console.log(`SAUNA ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  const enter = async () => page.waitForFunction(() => harmakyla.indoors.room && !harmakyla.indoors.isMoving, null, { timeout: 9000 });
  const out = async () => page.waitForFunction(() => !harmakyla.indoors.isAway && !harmakyla.indoors.isMoving, null, { timeout: 9000 });
  await page.evaluate(async () => {
    const a = harmakyla;
    localStorage.removeItem('harmakyla-sauna');
    a.stories.saunaVisit.memory = { isWelcome: false, visits: 0, chats: 0, whiskings: 0 };
    const L = await import('/js/layout.js');
    globalThis.L = L;
    globalThis.V = a.stories.saunaVisit;
    globalThis.go = (x, z, yaw) => {
      a.physics.placeAt(x, z, yaw);
      a.pose = a.physics.snapshot();
      a.chase.snap(a.physics, a.pose);
    };
    globalThis.atGate = (h) => {
      const g = h.gate;
      go(g.x, g.z, Math.atan2(h.x - g.x, h.z - g.z));
    };
    globalThis.away = () => {
      go(100, 0, 0);
      adv(1);
    };
    globalThis.barn = L.houses.find((h) => h.id === 'kuur');
    globalThis.until = (f, most = 60) => {
      for (let i = 0; i < most * 4; i++) {
        if (f()) return true;
        adv(0.25);
      }
      return f();
    };
    globalThis.en = () => document.querySelector('#say-en').textContent;
  });
  say(
    'wants wood first',
    await page.evaluate(() => {
      atGate(L.sauna);
      return until(() => /going cold/.test(en()), 40) && !harmakyla.choice.isOpen;
    }),
  );
  say(
    'and still wants it',
    await page.evaluate(() => {
      away();
      until(() => !harmakyla.game.isTalking, 12);
      atGate(L.sauna);
      return until(() => /without wood/.test(en()), 40);
    }),
  );
  say(
    'logs at the barn',
    await page.evaluate(() => {
      away();
      until(() => !harmakyla.game.isTalking, 12);
      atGate(barn);
      return until(() => V.hasLogs, 40);
    }),
  );
  say(
    'a round remembers the logs',
    await page.evaluate(() => {
      const kept = V.save();
      V.reset();
      V.restore(kept);
      return V.hasLogs && V.isWoodWanted;
    }),
  );
  say(
    'a broken fence will do',
    await page.evaluate(async () => {
      const { breakables } = await import('/js/colliders.js');
      const f = breakables.find((b) => b.kind === 'fence');
      V.hasLogs = false;
      const before = V.wood;
      harmakyla.breakables.bringDown(f, { x: 0, z: 0, vx: 5, vz: 0 });
      const then = V.wood;
      harmakyla.breakables.reset();
      V.hasLogs = true;
      return before === null && then === 'pickets';
    }),
  );
  say(
    'invites with wood',
    await page.evaluate(() => {
      away();
      until(() => !harmakyla.game.isTalking, 14);
      atGate(L.sauna);
      return until(() => harmakyla.choice.isOpen && V.isInviting, 40);
    }),
  );
  await page.evaluate(() => {
    document.querySelector('#title').style.display = 'none';
    harmakyla.choice.pick(0);
    until(() => !harmakyla.stroll.isGoing, 8);
  });
  await enter();
  say(
    'welcomed on the bench',
    await page.evaluate(() => until(() => harmakyla.choice.isOpen, 60) && harmakyla.surprises.found.has('sauna bench') && V.memory.visits === 1),
  );
  say(
    'chat to its end',
    await page.evaluate(() => {
      harmakyla.choice.pick(2);
      const seen = new Set();
      for (let i = 0; i < 120 && !harmakyla.choice.isOpen; i++) {
        seen.add(en());
        adv(0.25);
      }
      return seen.size >= 3 && harmakyla.choice.isOpen;
    }),
  );
  say(
    'whisked',
    await page.evaluate(() => {
      harmakyla.choice.pick(1);
      return until(() => V.company.whisk.visible, 20) && until(() => harmakyla.choice.isOpen, 40) && !V.company.whisk.visible;
    }),
  );
  const throwOnce = () =>
    page.evaluate(() => {
      const a = harmakyla;
      a.choice.pick(0);
      const was = V.degrees;
      let door = false;
      for (let i = 0; i < 240 && !a.choice.isOpen && !a.indoors.isMoving; i++) {
        adv(0.25);
        door ||= V.room.doorOpenFor > 0;
      }
      return {
        rose: V.degrees - was,
        degrees: V.degrees,
        door,
        pekka: V.company.isPresent('pekka'),
        ants: V.company.isPresent('ants'),
        leaving: a.indoors.isMoving,
        density: V.room.steam.density,
      };
    });
  const log = [];
  for (let i = 0; i < 8; i++) {
    const t = await throwOnce();
    log.push(t);
    if (t.leaving) break;
  }
  console.log(
    'throws ' +
      JSON.stringify(
        log.map((t) => [Math.round(t.degrees), t.door ? 'door' : '', t.pekka ? 'P' : '', t.ants ? 'A' : '', t.leaving ? 'out' : ''].join('')),
      ),
  );
  say('water heats it', log[0].rose > 6 && log[0].rose < 9);
  say(
    'Pekka leaves first',
    log.some((t) => !t.pekka && t.ants),
  );
  say(
    'then Ants',
    log.some((t) => !t.ants && !t.leaving),
  );
  say('and then you', log.at(-1).leaving && (await page.evaluate(() => harmakyla.surprises.found.has('last on the bench'))));
  await out();
  say(
    'steaming in the snow',
    await page.evaluate(() => V.steamsFor > 5 && /snowdrift/.test(en()) && !harmakyla.renderer.shadowMap.enabled && !harmakyla.chauffeur.isDriving),
  );
  await page.evaluate(() => {
    adv(2.5);
    harmakyla.render();
  });
  await shot('out');
  say(
    'welcome without wood later',
    await page.evaluate(() => {
      away();
      until(() => !harmakyla.game.isTalking, 14);
      atGate(L.sauna);
      return until(() => harmakyla.choice.isOpen && V.isInviting, 40);
    }),
  );
  await page.evaluate(() => {
    harmakyla.choice.pick(0);
    until(() => !harmakyla.stroll.isGoing, 8);
  });
  await enter();
  say(
    'everybody is back',
    await page.evaluate(
      () => until(() => harmakyla.choice.isOpen, 60) && V.company.isPresent('pekka') && V.company.isPresent('ants') && V.degrees < 79,
    ),
  );
  await page.evaluate(() => harmakyla.choice.pick(3));
  await page.evaluate(() => adv(6));
  await out();
  say('out by choice', await page.evaluate(() => !harmakyla.indoors.isAway));
};
