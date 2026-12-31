import { setup } from '../helpers.mjs';

// The bog: how it carries a car, what grows on it, and what its open water has to say.
export default async (page) => {
  const say = (name, ok, extra = '') => console.log(`BOG ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await setup(page, { hud: true, drive: true, traffic: false });
  await page.evaluate(async () => {
    const { stories, game, deeds, surprises, purse, physics } = harmakyla;
    const { bogTrack, driveHeight, groundHeight, isOnBareIce, nearestOnRoad, roads } = await import('/js/layout.js');
    const { BOG, POOLS, nearestPool } = await import('/js/bogLand.js');
    const { OPEN_WATER } = await import('/js/bog.js');
    const { quakeUniforms: { uQuake: { value: rings } } } = await import('/js/quake.js');
    const PARKED = { steer: 0, throttle: 0, brake: 0, handbrake: true };
    const track = roads.indexOf(bogTrack);
    const hush = () => { game.messageUntil = 0; };
    const text = () => document.getElementById('say').innerText;
    const wait = (isTrue, atMost = 20) => { for (let i = 0; i < atMost * 4 && !isTrue(); i++) adv(0.25, PARKED); return isTrue(); };
    const standBy = ({ x, z }) => { at(track, nearestOnRoad(bogTrack, x, z).index, 0.8, 1); hush(); adv(0.5, PARKED); };
    const honk = () => { hush(); harmakyla.honk(); wait(() => !stories.bog.isAnswering); };
    stories.moose.hasMet = true;
    globalThis.B = { bog: stories.bog, BOG, POOLS, OPEN_WATER, bogTrack, track, rings, driveHeight, groundHeight, isOnBareIce, nearestPool, deeds, surprises, purse, physics, hush, text, wait, standBy, honk, PARKED };
    adv(9);
  });
  const ev = (f, x) => page.evaluate(f, x);
  const isFound = (find) => ev((find) => B.surprises.found.has(find), find);

  say('the road is even enough to drive on', await ev(() => B.bogTrack.samples.every(({ x, z }, i, all) => !i || Math.abs(B.groundHeight(x, z) - B.groundHeight(all[i - 1].x, all[i - 1].z)) < 0.22)));
  say('no pool reaches the road', await ev(() => B.bogTrack.samples.every(({ x, z }) => B.nearestPool(x, z).distance > B.bogTrack.halfWidth + 1)));
  say('a car stands on the ice of every pool', await ev(() => B.POOLS.every(({ x, z, level }) => B.isOnBareIce(x, z) && Math.abs(B.driveHeight(x, z) - level) < 0.02)));
  const rings = await ev(() => { at(B.track, 72, 1, 1); B.hush(); const seen = []; for (let i = 0; i < 16; i++) { autopilot(0.5, B.track, 10); seen.push(B.rings.w); } return seen; });
  say('the ground sways under a car that drives', Math.max(...rings) > 0.03 && Math.max(...rings) <= 0.1, Math.max(...rings).toFixed(3));
  say('which Muri notices', await isFound('quaking bog'));
  say('and comes to rest again', await ev(() => { adv(6, B.PARKED); return B.rings.w < 0.002; }));
  say('beside the bog nothing sways', await ev(() => { at(B.track, 20, 1, 1); autopilot(3, B.track, 10); return B.rings.w < 0.002; }));
  const highest = await ev(async () => {
    const { CARS } = await import('/js/cars.js');
    const crossing = (id) => {
      harmakyla.car.change(CARS.find((car) => car.id === id));
      at(B.track, 72, 1, 1);
      let most = 0;
      for (let i = 0; i < 8; i++) { autopilot(0.5, B.track, 7); most = Math.max(most, B.rings.w); }
      return most;
    };
    const seen = ['mull', 'punane', 'esimees'].map(crossing);
    harmakyla.car.change(CARS.find(({ id }) => id === 'punane'));
    return seen;
  });
  say('the heavier the car, the higher the rings', highest[0] > 0.016 && highest[1] > highest[0] * 1.5 && highest[2] > highest[1] * 1.3, highest.map((height) => height.toFixed(3)).join(' '));

  await ev(() => B.standBy(B.bog.patch));
  say('something red shows under the snow', await ev(() => B.wait(() => /Something red/.test(B.text()))));
  await ev(() => { B.deeds.do(); B.wait(() => !B.bog.patch.berries.visible, 6); });
  say('it can be dug up, once', (await isFound('bog berries')) && (await ev(() => B.purse.count('cranberries') === 1 && !B.bog.deed)));

  await ev(() => B.standBy(B.OPEN_WATER));
  say('the open water bubbles', await ev(() => B.wait(() => /Open water/.test(B.text()))));
  await ev(() => B.honk());
  say('it answers a horn with a burp', await ev(() => B.wait(() => /burped/.test(B.text()))));
  await ev(() => { B.wait(() => !B.bog.water.isStirred); B.honk(); });
  say('then with a wellington', (await isFound('bog gives back')) && (await ev(() => /left wellington/.test(B.text()) && B.bog.lying.id === 'wellington')));
  await ev(() => { B.wait(() => !B.bog.water.isStirred); B.honk(); });
  say('and waits until that is taken', await ev(() => B.wait(() => /Take that one first/.test(B.text())) && B.bog.lying.id === 'wellington'));
  await ev(() => { B.deeds.do(); B.wait(() => B.purse.count('wellington')); B.wait(() => !B.bog.water.isStirred); B.honk(); B.wait(() => B.bog.lying); });
  say('then with a jug', await ev(() => B.purse.count('wellington') === 1 && B.bog.lying?.id === 'jug'));
  say('what lies there is still there after a break', await ev(() => { const saved = JSON.parse(JSON.stringify(B.bog.save())); B.bog.reset(); B.bog.restore(saved); return B.bog.lying.id === 'jug' && B.bog.hasDug; }));
  await ev(() => { B.wait(() => B.bog.deed); B.deeds.do(); B.wait(() => B.purse.count('jug')); B.wait(() => !B.bog.water.isStirred); B.honk(); });
  say('and then there is nothing left', await ev(() => B.wait(() => /hundred years/.test(B.text())) && B.purse.count('jug') === 1));
};
