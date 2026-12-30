import { setup } from '../helpers.mjs';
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
  await page.evaluate(() => {
    G.isEarned = (c) => c.id !== 'kärt';
    harmakyla.begin();
    adv(9);
  });
  say('news of the cars', await page.evaluate(() => until(() => /waiting for you in the garage/.test(en()), 40)), await page.evaluate(() => en()));
  say(
    'told only once',
    await page.evaluate(() => {
      adv(8);
      return !until(() => /waiting for you in the garage/.test(en()) && harmakyla.game.isTalking, 12);
    }),
  );
  await page.evaluate(() => {
    at(0, 30);
    harmakyla.physics.vx = 5;
    harmakyla.setHalted(true);
  });
  await page.click('#garage-door');
  await enter();
  say('opens from the pause menu', await page.evaluate(() => !harmakyla.halted && V.car.id === 'punane'));
  const where = await page.evaluate(() => [harmakyla.physics.x, harmakyla.physics.z]);
  await page.evaluate(() => to('simman'));
  await page.click('#garage-take');
  await page.evaluate(() => adv(2));
  await out();
  say(
    'takes the van home',
    await page.evaluate(([x, z]) => {
      const a = harmakyla;
      return (
        a.car.car.id === 'simman' &&
        G.memory.chosen === 'simman' &&
        a.car.root.visible &&
        Math.hypot(a.physics.x - x, a.physics.z - z) < 0.1 &&
        Math.hypot(a.physics.vx, a.physics.vz) < 0.1 &&
        a.physics.dynamics.topSpeed === 18.5 &&
        a.sound.carVoice.horn.length === 3
      );
    }, where),
  );
  await page.evaluate(() => {
    adv(0.2);
    harmakyla.render();
  });
  await shot('van');
  say(
    'drives',
    await page.evaluate(() => {
      autopilot(6, 0, 9);
      return Math.hypot(harmakyla.physics.vx, harmakyla.physics.vz) > 5;
    }),
  );
  for (const id of ['kärt', 'sapakas', 'taatsun', 'sirje', 'mossu', 'punane'])
    await page.evaluate((id) => {
      const a = harmakyla;
      a.car.change(CARS.find((c) => c.id === id));
      adv(0.3);
      a.render();
    }, id);
  say(
    'KART greets',
    await page.evaluate(() => {
      const a = harmakyla;
      adv(8);
      a.car.change(CARS.find((c) => c.id === 'kärt'));
      return until(() => /I am KÄRT|Hello again/.test(en()), 30) && a.car.materials.aurora.uniforms.uVoice.value > 0;
    }),
    await page.evaluate(() => en()),
  );
  say(
    'and then keeps quiet',
    ...(await page.evaluate(() => {
      const g = harmakyla.game,
        said = [],
        plain = g.say;
      g.say = function (...line) {
        said.push(line[0]);
        return plain.apply(this, line);
      };
      adv(20);
      const isAnyoneTalking = g.isTalking;
      delete g.say;
      const voice = harmakyla.car.materials.aurora.uniforms.uVoice.value;
      return [!said.some((l) => l.startsWith('KÄRT:')) && voice < 0.01, JSON.stringify({ said, voice, isAnyoneTalking })];
    })),
  );
  await page.evaluate(() => {
    const g = JSON.parse(localStorage['harmakyla-garage']);
    localStorage['harmakyla-garage'] = JSON.stringify({ ...g, chosen: 'sirje' });
    localStorage.removeItem('harmakyla-round');
    harmakyla.game.state = 'title';
  });
  await page.reload();
  await page.waitForFunction(() => globalThis.harmakyla && document.body.classList.contains('ready'), null, { timeout: 60000 });
  say('same car after a reload', await page.evaluate(() => harmakyla.car.car.id === 'sirje' && harmakyla.physics.dynamics.topSpeed === 22.5));
};
