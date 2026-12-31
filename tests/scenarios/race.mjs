import { setup } from '../helpers.mjs';

// One lap against each of the neighbours: the dare, the bark, the washing line, and every way in which a race can end.
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`RACE ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await setup(page, { hud: true, drive: true, traffic: true });
  await page.evaluate(async () => {
    const a = harmakyla;
    a.wildlife.wait = 1e9;
    const { CARS } = await import('/js/cars.js');
    const { RIVALS, SAME_CAR, LET_ME_BY, CUT_ACROSS, LEFT_ALONE } = await import('/js/rivals.js');
    const { onMainRoad, poseAt } = await import('/js/traffic.js');
    const { distanceToObstacle } = await import('/js/colliders.js');
    Object.assign(globalThis, { RIVALS, SAME_CAR, LET_ME_BY, CUT_ACROSS, LEFT_ALONE, onMainRoad, poseAt, distanceToObstacle });
    globalThis.STOP = { steer: 0, throttle: 0, brake: 0, handbrake: true, look: 0 };
    globalThis.GAS = { steer: 0, throttle: 1, brake: 0, handbrake: false, look: 0 };
    globalThis.T = a.stories.traffic;
    globalThis.R = a.stories.races;
    globalThis.one = (id) => T.neighbours.find(({ who }) => who.id === id);
    globalThis.said = () => document.querySelector('#say-en').textContent;
    globalThis.says = ([, english]) => `“${english}”`;
    globalThis.takeCar = (id) => a.car.change(CARS.find((car) => car.id === id));
    globalThis.everybodyHome = () => { R.reset(); T.talking = null; for (const neighbour of T.neighbours) { neighbour.reset(); neighbour.rests = Infinity; } a.game.messageUntil = 0; };
    globalThis.runFor = (seconds, input, isDone = () => false) => { for (let passed = 0; passed < seconds; passed += 0.1) { if (isDone()) return true; adv(0.1, input); } return isDone(); };
    // Beside somebody on the road, until they have said their line and whatever comes after it.
    globalThis.stopBeside = (id) => {
      everybodyHome();
      a.placeCar(150, 45, 0);
      const neighbour = one(id);
      neighbour.setOffFromCar(neighbour.who.errands[0]);
      const { traveller } = neighbour;
      runFor(60, STOP, () => traveller.leg === 'ahead' && traveller.metres > 25);
      const { x, z, tx, tz } = traveller.track.pose(traveller.metres + 50);
      a.placeCar(x + tz * 2.1, z - tx * 2.1, Math.atan2(-tx, -tz));
      return neighbour;
    };
    // Whatever else is going on in the village may speak first, so it can take more than one stop.
    globalThis.beAsked = (id) => { for (let tries = 0; tries < 3; tries++) { const neighbour = stopBeside(id); if (runFor(25, STOP, () => a.choice.isOpen)) return neighbour; } throw new Error(`${id} does not ask`); };
    globalThis.curtain = async () => { while (a.indoors.isMoving) await new Promise((resolve) => setTimeout(resolve, 50)); };
    globalThis.lineUp = async (id) => {
      const neighbour = beAsked(id);
      a.choice.pick(0);
      await curtain();
      return neighbour;
    };
    globalThis.waitForBark = () => runFor(12, GAS, () => R.race.hasBarked);
    // Holds the car a given distance off the middle of the road, no faster than some speed and no faster than each bend allows.
    globalThis.drive = (seconds, { speed, aside, sideways = 2.4 }, each = () => {}) => {
      const { course, own } = R.race;
      const P = a.physics;
      const bend = (at) => { const [b, p, c] = [-4, 0, 4].map((step) => onMainRoad(at + step)); return Math.abs(Math.atan2((p.x - b.x) * (c.z - p.z) - (p.z - b.z) * (c.x - p.x), (p.x - b.x) * (c.x - p.x) + (p.z - b.z) * (c.z - p.z))) / 4; };
      for (let passed = 0; R.race && passed < seconds; passed += 1 / 30) {
        const at = course.line + own.step * course.direction;
        let wanted = speed;
        for (let ahead = 0; ahead < 60; ahead += 4) wanted = Math.min(wanted, Math.sqrt(sideways / Math.max(1e-3, bend(at + ahead * course.direction)) + 2 * 2 * ahead));
        const goal = poseAt(at + Math.round(4 + P.speed * 0.6) * course.direction, course.direction, aside);
        const turn = Math.atan2(goal.x - P.x, goal.z - P.z) - P.yaw;
        adv(1 / 30, { ...GAS, steer: Math.max(-1, Math.min(1, Math.atan2(Math.sin(turn), Math.cos(turn)) * 2.6)), throttle: P.speed < wanted ? 1 : 0, brake: P.speed > wanted + 0.8 ? 0.7 : 0 });
        each();
      }
    };
  });

  const start = await page.evaluate(async () => {
    takeCar('punane');
    const { postman } = harmakyla.stories;
    const neighbour = beAsked('sirje');
    postman.metres = Array.from({ length: 2000 }, (_, i) => i).reduce((best, metres) => { const { x, z } = postman.spotAt(metres, 0); const away = Math.hypot(x - harmakyla.physics.x, z - harmakyla.physics.z); return away < best.away ? { metres, away } : best; }, { away: Infinity }).metres;
    postman.place();
    harmakyla.choice.pick(0);
    await curtain();
    const { posts, line, direction } = R.race.course;
    const { x, z } = harmakyla.physics;
    adv(2, GAS);
    const still = Math.hypot(harmakyla.physics.x - x, harmakyla.physics.z - z);
    const gap = Math.min(...[-1.3, 0, 1.3].map((along) => distanceToObstacle(neighbour.place, x + Math.sin(harmakyla.physics.yaw) * along, z + Math.cos(harmakyla.physics.yaw) * along))) - 0.8;
    const isBefore = [harmakyla.physics, neighbour.place].every((place) => { const at = onMainRoad(line); return ((place.x - at.x) * at.tx + (place.z - at.z) * at.tz) * direction < -2.5; });
    const isSolid = posts.every((post) => harmakyla.physics.grid.near(post.x, post.z).some((solid) => Math.hypot(solid.x - post.x, solid.z - post.z) < 0.3));
    return { still, gap, postman: postman.distance, isBefore, isSolid, sign: document.querySelector('#race-info').textContent, isShown: getComputedStyle(document.querySelector('#race')).display !== 'none', others: T.neighbours.filter((other) => other !== neighbour && other.isDriving).length };
  });
  say('two cars side by side before the washing line, and nobody moves before the bark', start.still < 0.2 && start.gap > 0.4 && start.isBefore && start.isSolid && start.isShown && start.others === 0 && start.postman > 60, JSON.stringify(start));
  await page.evaluate(() => harmakyla.render());
  await shot('line');

  const taken = await page.evaluate(() => ({ sirje: R.isTaken(one('sirje').who.car), punane: R.isTaken({ id: 'punane' }) }));
  say('the car of the other one is taken, and no other', taken.sirje && !taken.punane);

  const won = await page.evaluate(() => {
    waitForBark();
    const { race } = R;
    let most = 0;
    drive(110, { speed: 40, aside: -0.9, sideways: 3.1 }, () => { most = Math.max(most, race.theirs.off); });
    runFor(3, STOP, () => said() === says(RIVALS.sirje.beaten));
    return { own: race.own.metres, theirs: race.theirs.metres, clock: race.clock, most, found: harmakyla.surprises.found.has('beat sirje'), said: said(), album: harmakyla.album.found.has('beat sirje'), todo: harmakyla.todo.done.has('first race') };
  });
  say('a quick lap wins: a picture, a line on the list, and a word from the loser', won.own >= 1045 && won.found && won.album && won.todo && won.said === await page.evaluate(() => says(RIVALS.sirje.beaten)), JSON.stringify(won));
  say('and the other one keeps to the road and close behind', won.most < 3.4 && won.own - won.theirs < 110, JSON.stringify(won));

  const after = await page.evaluate(() => {
    const { traveller } = one('sirje');
    const isUp = R.line.isUp;
    harmakyla.placeCar(-150, -150, 0);
    adv(0.5, STOP);
    const isDown = !R.line.isUp;
    const goesTo = traveller.to;
    const isHome = runFor(200, STOP, () => traveller.isParked);
    return { isUp, isDown, goesTo, isHome, at: traveller.at, sign: getComputedStyle(document.querySelector('#race')).display };
  });
  say('the washing comes down once nobody looks, and the loser drives on to where they were going', after.isUp && after.isDown && after.isHome && after.at === after.goesTo && after.sign === 'none', JSON.stringify(after));

  const lost = await page.evaluate(async () => {
    await lineUp('ants');
    waitForBark();
    const { race } = R;
    drive(140, { speed: 10.5, aside: -1.7 });
    runFor(3, STOP, () => said() === says(RIVALS.ants.wins));
    return { own: race.own.metres, theirs: race.theirs.metres, said: said(), wins: says(RIVALS.ants.wins), found: harmakyla.surprises.found.has('beat ants'), kinder: R.lapsLost.ants };
  });
  say('a slow lap loses, nothing is lost by it, and the next one is a little easier', lost.theirs >= 1045 && lost.said === lost.wins && !lost.found && lost.kinder === 1, JSON.stringify(lost));

  const heldUp = await page.evaluate(async () => {
    await lineUp('sirje');
    waitForBark();
    const { race } = R;
    const heard = new Set();
    let hardest = 0;
    drive(9, { speed: 40, aside: 0 });
    let before = harmakyla.physics.speed;
    drive(30, { speed: 9, aside: 0 }, () => { heard.add(said()); hardest = Math.max(hardest, harmakyla.physics.speed - before); before = harmakyla.physics.speed; });
    return { heard: heard.has(says(LET_ME_BY)), behind: race.own.metres - race.theirs.metres, hardest };
  });
  say('whoever is held up says so, and does not push', heldUp.heard && heldUp.hardest < 1.2, JSON.stringify(heldUp));

  const strayed = await page.evaluate(() => {
    harmakyla.placeCar(-150, -150, 0);
    runFor(9, STOP, () => !R.isOn);
    return { isOn: R.isOn, said: said(), expected: says(CUT_ACROSS) };
  });
  say('across the fields does not count', !strayed.isOn && strayed.said === strayed.expected, JSON.stringify(strayed));

  const stood = await page.evaluate(async () => {
    await lineUp('helgi');
    waitForBark();
    runFor(30, STOP, () => !R.isOn);
    return { isOn: R.isOn, said: said(), expected: says(LEFT_ALONE) };
  });
  say('whoever stays at the line lets the other one go on alone', !stood.isOn && stood.said === stood.expected, JSON.stringify(stood));

  const same = await page.evaluate(() => {
    takeCar('mossu');
    R.dare(one('heino'));
    const heard = said();
    takeCar('punane');
    return { heard, expected: says(SAME_CAR), asks: harmakyla.choice.isOpen };
  });
  say('nobody races a car like their own', same.heard === same.expected && !same.asks, JSON.stringify(same));

  const anew = await page.evaluate(async () => {
    await lineUp('ranger');
    waitForBark();
    drive(4, { speed: 14, aside: -1.2 });
    const wasOn = R.isOn;
    harmakyla.tidyUp(harmakyla.evenings.named('post'));
    adv(1, STOP);
    return { wasOn, isOn: R.isOn, isUp: R.line.isUp, sign: getComputedStyle(document.querySelector('#race')).display, isUnhurried: one('ranger').traveller.manner === one('ranger').traveller.usually };
  });
  say('a new evening in the middle of a race leaves nothing of it behind', anew.wasOn && !anew.isOn && !anew.isUp && anew.sign === 'none' && anew.isUnhurried, JSON.stringify(anew));

  const places = await page.evaluate(async () => {
    const { LAP, RaceCourse } = await import('/js/raceCourse.js');
    const { houses } = await import('/js/layout.js');
    const { grid } = harmakyla.physics;
    const near = [];
    for (let index = 0; index < LAP; index += 15) for (const direction of [1, -1]) {
      const course = new RaceCourse(grid, onMainRoad(index), direction);
      if (!course.isGoodFor(course.line, grid)) near.push(`${index}: no line`);
      const { x, z } = course.startBeside;
      for (const { id, gate } of houses) if (Math.hypot(gate.x - x, gate.z - z) < 9) near.push(`${index}: ${id}`);
    }
    return near;
  });
  say('from anywhere there is a line not far off, and nobody waits for a parcel beside it', places.length === 0, places.join(', '));

  const closed = await page.evaluate(async () => {
    const neighbour = beAsked('sirje');
    harmakyla.choice.close();
    const drivesOn = runFor(4, STOP, () => neighbour.traveller.speed > 2);
    return { drivesOn, asking: R.asking };
  });
  say('a question that somebody else has closed keeps nobody waiting', closed.drivesOn && !closed.asking, JSON.stringify(closed));

  const dares = await page.evaluate(async () => {
    takeCar('punane');
    const results = {};
    for (const id of Object.keys(RIVALS)) {
      beAsked(id);
      results[id] = [says(RIVALS[id].dares), says(RIVALS[id].daresAgain)].includes(said());
      harmakyla.choice.pick(1);
      results[`${id} drives on`] = runFor(4, STOP, () => one(id).traveller.speed > 2);
    }
    return results;
  });
  say('all of them offer a race after their line, and drive on when it is some other time', Object.values(dares).every(Boolean), JSON.stringify(dares));
};
