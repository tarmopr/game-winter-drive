import { setup } from '../helpers.mjs';

export default async (page, shot) => {
  await setup(page, { hud: true });
  const say = (name, ok, extra = '') => console.log(`OWN WAY ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await page.evaluate(async () => {
    const a = harmakyla;
    a.wildlife.wait = 1e9;
    const { CARS } = await import('/js/cars.js');
    const { OWN_WAY_OF } = await import('/js/ownWays.js');
    const { GARAGE_PICTURES, OWN_WAYS } = await import('/js/ownWayPictures.js');
    const HANDS_OFF = { steer: 0, throttle: 0, brake: 0, handbrake: false, look: 0 };
    Object.assign(globalThis, {
      a, CARS, OWN_WAY_OF, GARAGE_PICTURES, OWN_WAYS, HANDS_OFF,
      use: (id) => a.car.change(CARS.find((car) => car.id === id)),
      hasDone: (id) => a.surprises.found.has(OWN_WAY_OF.get(id)),
    });
  });

  say('every car has something it likes', await page.evaluate(() => CARS.every(({ id }) => OWN_WAYS[OWN_WAY_OF.get(id)]?.car === id)));

  say('an unlocked car goes into the album without a word', await page.evaluate(() => {
    const before = a.album.found.has('new sapakas');
    a.album.found.add('pastor ride');
    for (let waited = 0; waited < 20 && !a.garage.memory.told.includes('sapakas'); waited++) adv(1);
    return !before && a.album.found.has('new sapakas') && !a.surprises.found.has('new sapakas') && !a.album.waiting.length;
  }));

  say('its picture comes with the first drive', await page.evaluate(() => {
    use('sapakas');
    at(0, 520);
    autopilot(6, 0, 9);
    return a.surprises.found.has('new sapakas');
  }));

  const everyday = await page.evaluate(() => ['punane', 'taatsun', 'sirje', 'metsis', 'viuh', 'kahlaja', 'jonnipunn', 'sapakas', 'mossu', 'paasik', 'esimees'].filter((id) => {
    use(id);
    at(0, 520);
    autopilot(14, 0, 11);
    return hasDone(id);
  }));
  say('nothing comes by itself on an ordinary drive', !everyday.length, everyday.join());

  const accordion = await page.evaluate(() => {
    let sighs = 0;
    const { accordionSighs } = a.sound;
    a.sound.accordionSighs = () => { sighs++; };
    use('simman');
    at(0, 520);
    autopilot(12, 0, 8);
    const reached = a.stories.ownWays.share;
    adv(1.2, { ...HANDS_OFF, brake: 1 });
    a.sound.accordionSighs = accordionSighs;
    return { reached, sighs, left: a.stories.ownWays.share };
  });
  say('a hard stop wakes the accordion, once', accordion.reached > 0.05 && accordion.sighs === 1 && accordion.left === 0, JSON.stringify(accordion));

  // Keys know only all or nothing: full gas in turns with none, and short taps at the wheel.
  say('and with keys alone it can sleep to the end', await page.evaluate(async () => {
    const { nearestOnRoad, roads } = await import('/js/layout.js');
    const { samples } = roads[0];
    use('simman');
    at(0, 520);
    let [gas, sinceTap, side] = [0, 1, 0];
    for (let passed = 0; passed < 60 && !hasDone('simman'); passed += 0.05) {
      const { x, z, yaw, speed } = a.physics;
      const goal = samples[(nearestOnRoad(roads[0], x, z).index + Math.round(6 + speed * 0.9)) % samples.length];
      const turn = Math.atan2(goal.x - x, goal.z - z) - yaw;
      const off = Math.atan2(Math.sin(turn), Math.cos(turn));
      if (speed < 7) gas = 1;
      if (speed > 8) gas = 0;
      sinceTap += 0.05;
      if (sinceTap > 0.35 && Math.abs(off) > 0.05) [sinceTap, side] = [0, Math.sign(off)];
      adv(0.05, { ...HANDS_OFF, throttle: gas, steer: sinceTap < 0.1 ? side : 0 });
    }
    return hasDone('simman');
  }));

  say('what the album knows already is no news in the next round', await page.evaluate(() => {
    let chimes = 0;
    const { chime } = a.sound;
    a.sound.chime = () => { chimes++; };
    a.surprises.found.delete('said its name');
    a.album.found.add('said its name');
    use('viuh');
    at(0, 520);
    adv(0.1);
    a.stories.ownWays.measure = () => 1;
    adv(0.1);
    a.sound.chime = chime;
    a.album.found.delete('said its name');
    return hasDone('viuh') && !chimes;
  }));

  say('from the driver’s seat the picture still shows the car', await page.evaluate(() => {
    const { chase } = a;
    const before = chase.mode;
    while (!chase.isInSeat) chase.next();
    use('taatsun');
    at(0, 520);
    adv(0.2);
    const isSeen = Boolean(a.stories.ownWays.placeOf('new taatsun')?.viewpoint);
    chase.mode = before;
    return isSeen;
  }));

  say('a crooked stop spills the folders', await page.evaluate(() => {
    use('sirje');
    at(0, 520);
    autopilot(12, 0, 18);
    adv(5, { ...HANDS_OFF, brake: 1, handbrake: true, steer: 1 });
    return a.physics.speed < 1 && !hasDone('sirje');
  }));

  say('nothing counts while Muri drives', await page.evaluate(() => {
    use('simman');
    at(0, 520);
    adv(0.1);
    a.chauffeur.takeWheel();
    const { x, z } = a.physics;
    adv(12);
    const { share } = a.stories.ownWays;
    a.chauffeur.handBack();
    return Math.hypot(a.physics.x - x, a.physics.z - z) > 20 && share === 0;
  }));

  say('a car that is done says what came of it', await page.evaluate(() => {
    const read = (id) => { a.garageVisit.index = CARS.findIndex((car) => car.id === id); a.garageVisit.labelOwnWay(); return document.getElementById('garage-way-en').textContent; };
    const wish = read('viuh');
    a.album.found.add('said its name');
    return wish === OWN_WAYS['said its name'].clue[1] && read('viuh') === OWN_WAYS['said its name'].caption[1];
  }));

  await page.evaluate(() => { use('esimees'); at(0, 560); autopilot(4, 0, 4); harmakyla.render(); });
  await shot('motorcade');
};
