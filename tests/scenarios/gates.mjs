import { setup } from '../helpers.mjs';

// Strings of lights over the neighbours' gates: where they fit, what is said, what can drive under them, and that they stay.
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`GATE ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  const start = async () => {
    await setup(page, { hud: true, drive: false });
    await page.evaluate(async () => {
      const a = harmakyla;
      a.begin();
      a.wildlife.wait = 1e9;
      globalThis.L = await import('/js/layout.js');
      globalThis.LIGHTS = a.stories.gateLights;
      globalThis.said = () => document.querySelector('#say-en').textContent;
      globalThis.houseOf = (id) => L.houses.find((house) => house.id === id);
      globalThis.stopAt = ({ x, z }, yaw = 0) => { a.placeCar(x, z, yaw); a.game.messageUntil = 0; };
      globalThis.openRoad = a.game_roads[0].samples.find((place) => L.houses.every(({ gate, yard }) => Math.min(Math.hypot(place.x - gate.x, place.z - gate.z), Math.hypot(place.x - yard.x, place.z - yard.z)) > 25));
      globalThis.gateOf = (id) => a.gates.find(({ house }) => house.id === id);
    });
  };
  await start();

  say('every neighbour with a gate has room for one', await page.evaluate(() => harmakyla.gates.length === 18), await page.evaluate(() => harmakyla.gates.length));
  const lowest = await page.evaluate(() => Math.min(...harmakyla.gates.map(({ middle, posts: [a, b] }) => Math.min(...[0.3, 0.4, 0.5, 0.6, 0.7].map((t) => middle.y - 0.06 - L.groundHeight(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t))))));
  say('the bus fits under every cable', lowest > 3.1, `${lowest.toFixed(2)} m`);

  const refusal = (where, things = 1) => page.evaluate(([where, things]) => {
    harmakyla.purse.things = { lights: things };
    stopAt(where === 'road' ? openRoad : houseOf(where).gate);
    LIGHTS.begin('lights');
    return harmakyla.purse.count('lights') === things && !LIGHTS.work ? said() : 'put up';
  }, [where, things]);
  say('nothing to hang them over on the open road', /no gate here/.test(await refusal('road')), await refusal('road'));
  say('the flats have to hold a meeting first', /meeting/.test(await refusal('korterid')), await refusal('korterid'));
  say('not where the car stands', await page.evaluate(() => {
    const { posts: [post], house: { gate, yard } } = gateOf('soo');
    stopAt(post, Math.atan2(yard.x - gate.x, yard.z - gate.z));
    LIGHTS.begin('lights');
    return !LIGHTS.work && /standing/.test(said());
  }));

  await page.evaluate(() => { const { gate } = houseOf('soo'); stopAt({ x: gate.x - gate.tx * 6, z: gate.z - gate.tz * 6 }, Math.atan2(gate.tx, gate.tz)); LIGHTS.begin('lights'); adv(1); });
  say('one string goes, and the camera steps back to watch', await page.evaluate(() => harmakyla.purse.count('lights') === 0 && harmakyla.attraction?.viewpoint !== undefined));
  say('the bulbs come on one by one', await page.evaluate(() => {
    const level = () => LIGHTS.levels.value[gateOf('soo').index];
    adv(1.6);
    const before = level();
    adv(1.8);
    const during = level();
    adv(2);
    return before === 0 && during > 0 && during < 1 && level() === 1;
  }));
  await page.evaluate(() => harmakyla.render());
  await shot('soo');
  say('the neighbour has a word to say, and the small map knows', await page.evaluate(() => /postman/.test(said()) && harmakyla.game.litGates.map(({ id }) => id).join() === 'soo' && harmakyla.surprises.found.has('gate lights')));
  say('one string to a gate', /shining already/.test(await refusal('soo')));

  await page.evaluate(() => {
    for (const gate of harmakyla.gates.filter(({ isLit }) => !isLit)) {
      harmakyla.purse.things = { lights: 1 };
      stopAt(gate.house.gate);
      LIGHTS.begin('lights');
      LIGHTS.finishWork();
    }
  });
  say('the last gate is a find of its own', await page.evaluate(() => LIGHTS.litHouses.length === 18 && harmakyla.surprises.found.has('every gate') && /Finland/.test(said())));
  const stuck = await page.evaluate(() => harmakyla.gates.flatMap(({ house: { id, gate, yard } }) => {
    const { physics, stories: { postman } } = harmakyla;
    // His round leads past every gate, and he does not make way for a car.
    while (Math.hypot(postman.spotAt(postman.metres, 0).x - gate.x, postman.spotAt(postman.metres, 0).z - gate.z) < 60) postman.metres += 60;
    stopAt(gate, Math.atan2(yard.x - gate.x, yard.z - gate.z));
    const road = harmakyla.game_roads.findIndex(({ kind, samples: [first] }) => kind === 'drive' && Math.hypot(first.x - gate.x, first.z - gate.z) < 0.01);
    autopilot(3.2, road, 5, 0);
    if (Math.hypot(physics.x - gate.x, physics.z - gate.z) >= 7) return [];
    const near = physics.grid.near(physics.x, physics.z).filter(({ x, z }) => Math.hypot(x - physics.x, z - physics.z) < 4).map(({ kind, x, z }) => `${kind} ${x.toFixed(1)} ${z.toFixed(1)}`);
    return [`${id}: stands at ${physics.x.toFixed(1)} ${physics.z.toFixed(1)}, game ${harmakyla.game.state}, near ${near.join(', ')}, heard ${said()}`];
  }));
  say('the way into every yard is still free', !stuck.length, stuck);

  await page.evaluate(() => stopAt(openRoad));
  await page.reload();
  await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 40000 });
  await page.evaluate(() => Object.assign(harmakyla, { paused: true, scale: 1, adaptResolution: () => {} }));
  await start();
  say('they all shine after a reload', await page.evaluate(() => LIGHTS.litHouses.length === 18 && harmakyla.game.litGates.length === 18 && harmakyla.gates.every(({ index, trees }) => LIGHTS.levels.value[index] === 1 && trees.every(({ tree }) => tree.matrix.determinant() > 0.1))));
};
