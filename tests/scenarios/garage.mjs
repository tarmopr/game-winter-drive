import { setup, carOutside, visitGarage } from '../helpers.mjs';
export default async (page, shot) => {
  await setup(page, { hud: true, drive: false });
  const say = (name, ok, extra = '') => console.log(`GARAGE ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  const enter = async () => page.waitForFunction(() => harmakyla.indoors.room && !harmakyla.indoors.isMoving, null, { timeout: 15000 });
  const out = async () => page.waitForFunction(() => !harmakyla.indoors.isAway && !harmakyla.indoors.isMoving, null, { timeout: 15000 });
  await page.evaluate(async () => {
    const a = harmakyla;
    a.wildlife.wait = 1e9;
    const { CARS } = await import('/js/cars.js');
    const { shared } = await import('/js/lighting.js');
    Object.assign(globalThis, { CARS, shared, V: a.garageVisit, G: a.garage });
    globalThis.lamps = () => ['uMoonColor', 'uSkyUp', 'uSkySide', 'uGroundBounce', 'uVanLampColor'].map((n) => shared[n].value.toArray().join());
    globalThis.to = async (id) => {
      for (let n = 0; n < CARS.length && V.car.id !== id; n++) await V.step(1);
    };
    globalThis.en = () => document.querySelector('#say-en').textContent;
    globalThis.until = (f, most = 60) => {
      for (let i = 0; i < most * 4; i++) {
        if (f()) return true;
        adv(0.25);
      }
      return f();
    };
  });
  say(
    'a new driver has one car',
    await page.evaluate(() => G.earned.length === 1 && harmakyla.car.car.id === 'punane' && document.querySelector('#title-garage').hidden),
  );
  const earns = await page.evaluate(() => {
    const a = harmakyla,
      by = {
        mossu: () => {
          a.keepsakes.rounds = 1;
        },
        sapakas: () => a.album.found.add('pastor ride'),
        taatsun: () => a.album.found.add('bus'),
        sirje: () => a.album.found.add('turakas'),
        simman: () => a.album.found.add('singers evening'),
        jonnipunn: () => a.album.found.add('tractor'),
        mull: () => a.album.found.add('beat maie'),
        esimees: () => a.album.found.add('beat rein'),
        viuh: () => a.album.found.add('beat linda'),
        kahlaja: () => a.album.found.add('burbot'),
        'külgkorv': () => a.album.found.add('one ski'),
        eilne: () => a.album.found.add('yesterday'),
        kolmas: () => a.album.found.add('good swap'),
        kolhoosnik: () => a.album.found.add('hot water'),
        kärt: () => {
          for (let i = 0; i < 8; i++) a.todo.done.add('chore' + i);
        },
      };
    return Object.entries(by).map(([id, does]) => {
      const car = CARS.find((c) => c.id === id);
      if (id === 'mossu') Object.defineProperty(a.keepsakes, 'rounds', { value: 0, writable: true, configurable: true });
      const before = G.isEarned(car);
      does();
      return [id, before, G.isEarned(car)];
    });
  });
  say(
    'each deed earns its own car',
    earns.every(([, b, a]) => !b && a),
    JSON.stringify(earns.filter(([, b, a]) => b || !a)),
  );
  await page.evaluate(() => {
    G.isEarned = (c) => c.id !== 'kärt';
    G.showNews();
  });
  say('title offers the garage', await page.evaluate(() => !document.querySelector('#title-garage').hidden));
  await page.evaluate(() => {
    globalThis.outside = lamps();
    globalThis.night = harmakyla.car.environment;
  });
  await page.click('#title-garage');
  await enter();
  say(
    'opens from the title',
    await page.evaluate(
      () =>
        document.body.classList.contains('in-garage') &&
        harmakyla.game.state === 'title' &&
        getComputedStyle(document.querySelector('#title')).display === 'none',
    ),
  );
  await page.evaluate(() => to('kärt'));
  say(
    'locked under a sheet',
    await page.evaluate(
      () =>
        Boolean(V.room.sheet) &&
        !harmakyla.car.root.visible &&
        document.querySelector('#garage-take').hidden &&
        /Eight lines/.test(document.querySelector('#garage-en').textContent),
    ),
  );
  say(
    'locked cannot be taken',
    await page.evaluate(() => {
      V.take();
      adv(1);
      return harmakyla.indoors.isAway && harmakyla.garage.memory.chosen === 'punane';
    }),
  );
  for (const id of ['mull', 'esimees', 'viuh', 'kahlaja', 'paasik', 'jonnipunn', 'kolhoosnik', 'külgkorv', 'eilne', 'kolmas', 'punane', 'mossu']) {
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction((id) => V.car.id === id && !V.isSwapping, id);
  }
  say('new one waits under its sheet', await page.evaluate(() => Boolean(V.room.sheet) && !harmakyla.car.root.visible));
  say(
    'sheet comes off',
    await page.evaluate(() => {
      adv(3);
      return !V.room.sheet && harmakyla.car.root.visible && G.memory.seen.includes('mossu');
    }),
  );
  await page.keyboard.press('Escape');
  await out();
  say(
    'leaving changes nothing',
    await page.evaluate(() => harmakyla.car.car.id === 'punane' && harmakyla.car.root.parent === harmakyla.scene && G.memory.chosen === 'punane'),
  );
  say(
    'village has its lights back',
    await page.evaluate(
      () =>
        lamps().join() === outside.join() &&
        harmakyla.car.environment === night &&
        !harmakyla.renderer.shadowMap.enabled &&
        harmakyla.game.state === 'title',
    ),
  );

  const before = await carOutside(page);
  await page.evaluate(() => {
    const { show } = V;
    globalThis.unstick = () => { V.show = show; };
    V.show = () => { throw new Error('the door is stuck'); };
    globalThis.addEventListener('unhandledrejection', (event) => {
      event.preventDefault();
      globalThis.complaint = event.reason.message;
    }, { once: true });
    V.open();
  });
  await page.waitForFunction(() => harmakyla.indoors.isMoving);
  await page.waitForFunction(() => !harmakyla.indoors.isMoving);
  const after = await carOutside(page);
  const complaint = await page.evaluate(() => globalThis.complaint);
  say('when it does not open, the car, its lights and its reflections are back outside', complaint === 'the door is stuck' && after.isSeen && !after.isIndoors && JSON.stringify(after) === JSON.stringify(before), JSON.stringify({ before, after, complaint }));
  await page.evaluate(() => unstick());
  const visit = await visitGarage(page);
  say('and the next try gets in and out', visit.isRight, visit.report);
};
