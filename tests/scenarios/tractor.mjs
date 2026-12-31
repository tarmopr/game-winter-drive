import { setup, visitGarage } from '../helpers.mjs';

// The tractor behind Tamme: what Jaan says, towing it until it starts, giving it away, and everything that can come in between.
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`TRACTOR ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  const curtain = () => page.waitForFunction(() => !harmakyla.indoors.isMoving);
  await setup(page, { hud: true, drive: false });
  await page.evaluate(async () => {
    const a = harmakyla;
    a.begin();
    a.wildlife.wait = 1e9;
    const { houses } = await import('/js/layout.js');
    const { CARS } = await import('/js/cars.js');
    globalThis.tamme = houses.find(({ id }) => id === 'tamme');
    const HANDS_OFF = { steer: 0, throttle: 0, brake: 0, handbrake: false, look: 0 };
    const STOP = { ...HANDS_OFF, handbrake: true };
    globalThis.T = a.stories.tractor;
    globalThis.said = () => document.querySelector('#say-en').textContent;
    globalThis.drive = (id) => a.car.change(CARS.find((car) => car.id === id));
    globalThis.inYard = () => { a.placeCar(tamme.yard.x, tamme.yard.z + 1, Math.PI); a.game.messageUntil = 0; };
    globalThis.waitFor = (isTrue, seconds = 40) => { for (let t = 0; t < seconds && !isTrue(); t += 0.25) adv(0.25, HANDS_OFF); return isTrue(); };
    globalThis.stop = (seconds = 6) => adv(seconds, STOP);
    globalThis.startAgain = () => { a.album.found.delete('tractor'); a.surprises.found.delete('tractor'); a.album.waiting.length = 0; T.reset(); };
    // Along the village road, with the pole on the hook.
    globalThis.tow = (seconds, speed) => { a.game.messageUntil = 0; autopilot(seconds, 1, speed, 1.2, 1); };
  });

  say('Jaan and his tractor stand in the yard from the first evening on', await page.evaluate(() => T.state === 'waiting' && T.tractor.root.visible && harmakyla.physics.grid.near(-54.5, 45).includes(T.tractor.body)));
  say('he explains himself to whoever stops', await page.evaluate(() => { inYard(); return waitFor(() => T.isAsking) && /since 1987/.test(said()); }), await page.evaluate(() => said()));
  await page.evaluate(() => { adv(1.5); harmakyla.render(); });
  await shot('yard');
  say('good advice gets three different answers', await page.evaluate(() => {
    const answers = [];
    for (let i = 0; i < 3; i++) { T.askedFrom = null; harmakyla.game.messageUntil = 0; waitFor(() => T.isAsking); harmakyla.choice.pick(1); answers.push(said()); }
    return new Set(answers).size === 3;
  }));
  say('afterwards the button offers to tow', await page.evaluate(() => { harmakyla.game.messageUntil = 0; adv(0.5); return /Tow him/.test(document.querySelector('#deed small').textContent) && document.querySelector('#deed').classList.contains('on'); }));
  say('not with a trailer on the hook', await page.evaluate(() => {
    harmakyla.trailer.load(new Set(['potatoes']));
    T.askedFrom = null;
    harmakyla.game.messageUntil = 0;
    adv(3);
    const refuses = /somebody in tow/.test(said()) && !T.isAsking;
    harmakyla.trailer.load(new Set());
    return refuses;
  }));
  say('driving off ends the talk', await page.evaluate(() => {
    T.askedFrom = null;
    harmakyla.game.messageUntil = 0;
    waitFor(() => T.isAsking);
    harmakyla.placeCar(-47, 80, 0);
    adv(0.3);
    return !T.isAsking && !harmakyla.choice.isOpen && T.state === 'waiting';
  }));

  say('a new evening while he talks does not hold the camera', await page.evaluate(() => {
    inYard();
    waitFor(() => T.isAsking);
    const isShown = Boolean(T.attraction);
    T.reset();
    return isShown && !T.attraction;
  }));

  const hitchUp = async (car) => {
    await page.evaluate((id) => { startAgain(); drive(id); inYard(); T.fetchPole(); }, car);
    await curtain();
  };

  for (const car of ['taatsun', 'paasik', 'mossu']) {
    await hitchUp(car);
    const { state, seconds, fold } = await page.evaluate(() => {
      let seconds = 0;
      let fold = 0;
      while (T.state === 'towed' && seconds < 90) { tow(0.5, 8); seconds += 0.5; fold = Math.max(fold, Math.abs(T.towing.heading - harmakyla.physics.yaw)); }
      return { state: T.state, seconds, fold };
    });
    say(`${car} pulls it until it starts`, state === 'running' && seconds > 12 && seconds < 45, `${seconds} s, fold ${fold.toFixed(2)}`);
  }

  await hitchUp('punane');
  say('the pole joins the two', await page.evaluate(() => {
    adv(0.2);
    const { root } = T.tractor;
    const { x, z, yaw } = harmakyla.physics;
    const end = T.tractor.pole.localToWorld(root.position.clone().set(0, 0, 2.3));
    const hook = { x: x + Math.sin(yaw) * T.hookAt, z: z + Math.cos(yaw) * T.hookAt };
    return Math.hypot(end.x - hook.x, end.z - hook.z) < 0.06;
  }));
  say('at a walk it only snores', await page.evaluate(() => { tow(14, 1.5); return T.pulled < 6 && /only snores/.test(said()); }), await page.evaluate(() => `${T.pulled.toFixed(1)} m`));
  say('no bus comes along behind it', await page.evaluate(() => { harmakyla.stories.bus.memory.isRunning = true; return harmakyla.stories.bus.isRoadTaken; }));
  await page.evaluate(() => { tow(12, 8); harmakyla.render(); });
  await shot('towing');
  await page.evaluate(() => { while (T.state === 'towed') tow(0.25, 8); tow(1, 8); harmakyla.render(); });
  await shot('running');
  const coasting = (since) => page.evaluate((since) => {
    tow(3, 4);
    T.startedAt = T.clock - since;
    const before = harmakyla.physics.speed;
    adv(1.5);
    return harmakyla.physics.speed - before;
  }, since);
  const [pushed, alone] = [await coasting(0), await coasting(5)];
  say('it pushes once it runs, and not for long', pushed > alone + 0.7 && pushed < 2.5, `${pushed.toFixed(1)} and ${alone.toFixed(1)} m/s`);
  say('it asks to be stopped, and the car stops them both', await page.evaluate(() => { tow(6, 7); const asked = T.hasAskedToStop; stop(6); return asked && harmakyla.physics.speed < 0.3; }));
  say('then Jaan gives it away', await page.evaluate(() => waitFor(() => T.isAsking) && harmakyla.album.found.has('tractor') && /You have him/.test(said())));
  await page.evaluate(() => { adv(2.5); harmakyla.render(); });
  await shot('gift');
  await page.evaluate(() => harmakyla.choice.pick(0));
  await curtain();
  say('and the player sits on it, on the spot', await page.evaluate(() => {
    adv(1);
    const { car, garage, physics } = harmakyla;
    return car.car.id === 'jonnipunn' && garage.memory.chosen === 'jonnipunn' && !garage.isNew(car.car) && !physics.towing && T.state === 'gone' && !T.tractor.root.visible;
  }));
  await page.evaluate(() => { tow(4, 8); harmakyla.render(); });
  await shot('mine');
  const garage = await visitGarage(page);
  say('the tractor stands in the garage, and on the road again afterwards', garage.isRight, garage.report);
  say('the yard is empty from now on, also on another evening', await page.evaluate(() => { harmakyla.tidyUp(harmakyla.evenings.named('post')); harmakyla.game.begin(); adv(1); return T.state === 'gone' && !harmakyla.physics.grid.near(-54.5, 45).includes(T.tractor.body); }));
  say('and Jaan honks back from home', await page.evaluate(() => { inYard(); adv(9); harmakyla.game.messageUntil = 0; harmakyla.honk(); return /finally have time/.test(said()); }));

  await hitchUp('punane');
  say('another load takes the hook, and he rolls home', await page.evaluate(() => { harmakyla.trailer.load(new Set(['pig'])); adv(0.2); const isHome = T.state === 'waiting' && harmakyla.physics.towing; harmakyla.trailer.load(new Set()); return Boolean(isHome); }));
  await hitchUp('punane');
  say('another car from the garage takes over the pole', await page.evaluate(() => { tow(4, 7); drive('simman'); tow(2, 7); return T.state === 'towed' && harmakyla.physics.towing === T.towing; }));
  say('back to the road takes both along', await page.evaluate(() => { harmakyla.rescue(); adv(0.5); return T.state === 'towed' && T.distance < 8; }));
  say('a new evening in the middle of the gift does not hold the camera', await page.evaluate(() => {
    while (T.state === 'towed') tow(0.5, 8);
    tow(5, 7);
    stop(6);
    waitFor(() => T.isAsking);
    const isShown = Boolean(T.attraction?.viewpoint);
    harmakyla.tidyUp(harmakyla.evenings.named('post'));
    harmakyla.game.begin();
    harmakyla.placeCar(-47, 80, 0);
    adv(1);
    return isShown && !T.attraction && !T.isAsking && T.state === 'gone';
  }));
  await hitchUp('punane');
  say('a new evening finds him at home', await page.evaluate(() => { harmakyla.tidyUp(harmakyla.evenings.named('singers')); return T.state === 'waiting' && !harmakyla.physics.towing; }));
  say('the evening he sings the tractor stands alone', await page.evaluate(() => { harmakyla.game.begin(); harmakyla.game.deliver(tamme); adv(1); inYard(); adv(10); return !T.isAsking && !T.tractor.jaan.root.visible; }));

  await page.evaluate(() => { harmakyla.tidyUp(harmakyla.evenings.named('post')); harmakyla.game.begin(); });
  await hitchUp('kärt');
  await page.evaluate(() => { while (T.state === 'towed') tow(0.5, 8); tow(5, 7); stop(6); waitFor(() => T.isAsking); harmakyla.choice.pick(1); });
  await curtain();
  say('or it goes to the garage, and the car stays', await page.evaluate(() => { adv(0.5); return harmakyla.car.car.id === 'kärt' && T.state === 'gone' && harmakyla.garage.earned.some(({ id }) => id === 'jonnipunn'); }), await page.evaluate(() => `${T.state} ${harmakyla.car.car.id} ${said()}`));
};
