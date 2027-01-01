import { setup } from '../helpers.mjs';

// Kalju and his horse Raudi: their round, the talk beside the car, what the horse sees, and everybody who shares the road with them.
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`RIDE ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await setup(page, { hud: true, drive: true, travellers: true });
  await page.evaluate(async () => {
    const a = harmakyla;
    a.wildlife.wait = 1e9;
    const { distanceToObstacle } = await import('/js/colliders.js');
    const { stories: { kaljusRide, traffic, postman }, surprises: { found }, physics, limelight } = a;
    Object.assign(globalThis, { K: kaljusRide, found, distanceToObstacle });
    globalThis.STOP = { steer: 0, throttle: 0, brake: 0, handbrake: true, look: 0 };
    globalThis.said = () => document.querySelector('#say-en').textContent;
    globalThis.hush = () => { K.talk.stop(); a.game.messageUntil = 0; };
    globalThis.wait = (seconds, isDone, input = STOP) => { for (let i = 0; i < seconds * 4 && !isDone(); i++) adv(0.25, input); return isDone(); };
    // Only his own clock runs, which is much faster than the whole game.
    globalThis.rideOn = (seconds, each) => { for (let passed = 0; passed < seconds; passed += 0.05) { K.update(0.05); limelight.settle(0.05); a.game.messageUntil = 0; each(); } };
    globalThis.farAway = () => a.placeCar(-150, -60, 0);
    // Nobody else on the road, and he is where the test wants him.
    globalThis.startAt = (metres) => {
      for (const neighbour of traffic.neighbours) neighbour.stayAt(neighbour.who.home, Infinity);
      postman.root.visible = false;
      K.reset();
      Object.assign(K, { isOut: true, metres });
      K.place();
      hush();
    };
    globalThis.standAhead = (metres, aside, turn = 0) => { const { x, z, heading } = K.spotAt(K.metres + metres, aside); a.placeCar(x, z, heading + turn); };
    globalThis.OPPOSITE = -3.6;
    const bends = (metres) => Math.max(...[10, 20, 30, 40, 50].map((ahead) => Math.abs(Math.sin(K.spotAt(metres + ahead, 0).heading - K.spotAt(metres, 0).heading))));
    globalThis.STRAIGHT = Array.from({ length: Math.floor(K.round.length) }, (_, metres) => metres).sort((one, other) => bends(one) - bends(other))[0];
    // Past him in the other lane, at a steady speed.
    globalThis.passBy = (speed, aside = OPPOSITE) => {
      startAt(STRAIGHT + 12);
      const heard = [];
      hush();
      for (let metres = STRAIGHT + 50; metres > STRAIGHT; metres -= speed * 0.05) {
        const { x, z, heading } = K.spotAt(metres, aside);
        a.placeCar(x, z, heading + Math.PI);
        if (!K.isTelling) a.game.messageUntil = 0;
        physics.vx = -Math.sin(heading) * speed; physics.vz = -Math.cos(heading) * speed;
        adv(0.05, { ...STOP, handbrake: false });
        if (said() && heard.at(-1) !== said()) heard.push(said());
      }
      return heard;
    };
    globalThis.meet = () => {
      startAt(STRAIGHT);
      standAhead(20, OPPOSITE, Math.PI);
      postman.rideOnUnseen();
      return wait(30, () => K.isBesideCar && K.isTelling);
    };
    globalThis.refuse = () => { meet(); hush(); K.refuse(); adv(0.2, STOP); hush(); };
    // Over the road in front of the horse, the way a driver would do it: turned across, at a crawl.
    globalThis.driveAcross = (ahead, turn) => {
      const { x, z, heading } = K.spotAt(K.metres + ahead, -4.2);
      const way = heading - turn;
      a.placeCar(x, z, way);
      for (let i = 0; i < 60 && K.spirit?.leavesAt === Infinity; i++) {
        physics.vx = Math.sin(way) * 3; physics.vz = Math.cos(way) * 3;
        adv(0.05, { ...STOP, handbrake: false });
      }
      physics.vx = physics.vz = 0;
      return Boolean(K.spirit && K.spirit.leavesAt < Infinity);
    };
  });

  const round = await page.evaluate(() => {
    farAway();
    startAt(0);
    let [metres, stood, longest, closest, walked, trotted, bent, before] = [0, 0, 0, 9, 0, 0, 0, 0];
    const gapTo = ({ x, z }) => Math.min(9, ...harmakyla.physics.grid.near(x, z).filter((one) => !K.bodies.includes(one) && one.kind !== 'brush').map((one) => distanceToObstacle(one, x, z)));
    rideOn(700, () => {
      metres += K.metres < before ? 0 : K.metres - before;
      before = K.metres;
      stood = K.isStopped ? stood + 0.05 : 0;
      longest = Math.max(longest, stood);
      if (K.speed < 1.8) walked += 0.05; else trotted += 0.05;
      closest = Math.min(closest, gapTo(K.spot), gapTo(K.behind));
      bent = Math.max(bent, Math.abs(Math.sin(K.spot.heading - K.behind.heading)));
    });
    return { metres: Math.round(metres), longest, closest, walked: Math.round(walked), trotted: Math.round(trotted), bent };
  });
  say('round the village: never stuck, touches nothing, at a trot, and uphill at a walk', round.metres > 1300 && round.longest < 3 && round.closest > 0.3 && round.walked > 10 && round.trotted > round.walked && round.bent < 0.75, JSON.stringify(round));

  const planted = await page.evaluate(() => {
    farAway();
    startAt(STRAIGHT);
    const { horse } = K.rig;
    const lowest = 0.02;
    let [slides, deepest] = [0, 0];
    const last = new Map();
    for (const speed of [1.5, 3.4]) {
      K.speed = speed;
      horse.update(2, speed, 0);
      for (let i = 0; i < 200; i++) {
        horse.update(1 / 60, speed, speed / 60);
        for (const leg of horse.legs) {
          const height = leg.foot.position.y + horse.trunk.position.y - 0.155 * Math.cos(leg.foot.rotation.x);
          const at = leg.foot.position.z;
          deepest = Math.min(deepest, height);
          if (height < lowest && last.has(leg)) slides = Math.max(slides, Math.abs(at - last.get(leg) + speed / 60));
          if (height < lowest) last.set(leg, at); else last.delete(leg);
        }
      }
      last.clear();
    }
    return { slides, deepest };
  });
  say('a hoof on the ground stays where it is, and none goes through it', planted.slides < 0.03 && planted.deepest > -0.04, JSON.stringify(planted));

  say('he stops beside a car that waits, and tells who does the thinking', await page.evaluate(() => {
    found.delete('one horsepower');
    return meet() && found.has('one horsepower') && /Raudi/.test(said()) && !distanceToCar();
    function distanceToCar() { const { x, z, yaw } = harmakyla.physics; return [K.spot, K.behind].some((at) => distanceToObstacle({ box: true, x, z, yaw, hx: 0.8, hz: 1.88 }, at.x, at.z) < 0.6); }
  }), await page.evaluate(() => said()));
  await page.evaluate(() => { adv(1.5, STOP); harmakyla.render(); });
  await shot('talk');

  const refused = await page.evaluate(() => {
    found.delete('cross on the road');
    const heard = new Set();
    const isSo = wait(90, () => { heard.add(said()); return K.spirit; });
    wait(30, () => { heard.add(said()); return !K.talk.isGoing; });
    const { metres } = K;
    adv(5, STOP);
    return { isSo, stays: K.metres === metres, hasSaid: [...heard].some((line) => /made a cross/.test(line)), isSnowing: K.devil.mesh.visible, ears: K.rig.horse.ears.rotation.x };
  });
  say('Raudi refuses to go on, ears back, and Kalju knows what one did about it', refused.isSo && refused.stays && refused.hasSaid && refused.isSnowing && refused.ears < -0.4, JSON.stringify(refused));
  await page.evaluate(() => { adv(0.1, STOP); harmakyla.render(); });
  await shot('refuses');

  const cross = await page.evaluate(() => {
    refuse();
    const along = driveAcross(20, 0.2);
    refuse();
    const behind = driveAcross(-3, Math.PI / 2);
    refuse();
    const isMade = driveAcross(7, Math.PI / 2);
    adv(1, STOP);
    const { metres } = K;
    const isThanked = wait(8, () => found.has('cross on the road'));
    standAhead(-20, OPPOSITE);
    const wentOff = wait(60, () => K.metres > metres + 5);
    return { along, behind, isMade, isThanked, wentOff, isGone: !K.devil.mesh.visible };
  });
  say('only a track across the road, in front of the horse, makes the cross', !cross.along && !cross.behind && cross.isMade && cross.isThanked && cross.wentOff && cross.isGone, JSON.stringify(cross));

  say('whoever drives away from it all: he gets going without them', await page.evaluate(() => { refuse(); farAway(); adv(1, STOP); const isLeft = !K.spirit && !K.devil.mesh.visible; const { metres } = K; adv(6, STOP); return isLeft && K.metres > metres + 3; }));

  const politely = await page.evaluate(() => { found.delete('tipped hat'); const heard = passBy(6); return { heard, isFound: found.has('tipped hat') }; });
  say('whoever passes slowly gets a lifted hat', politely.isFound && politely.heard.some((line) => /tips his hat/.test(line)), JSON.stringify(politely.heard));
  const fast = await page.evaluate(() => { found.delete('tipped hat'); const heard = passBy(17); return { heard, isFound: found.has('tipped hat') }; });
  say('whoever tears past gets a word, and no hat', !fast.isFound && fast.heard.some((line) => /drove slower|in a hurry/i.test(line)), JSON.stringify(fast.heard));

  // From the edge of the road to the middle of one's own lane.
  const veered = await page.evaluate(() => [0.4, -0.35, -0.7, -1.05].map((aside) => {
    startAt(STRAIGHT);
    K.talksAgainAt = Infinity;
    standAhead(26, aside);
    const { x, z, yaw } = harmakyla.physics;
    let [closest, side] = [9, 0];
    const past = STRAIGHT + 42;
    for (let i = 0; i < 900 && K.metres < past; i++) {
      K.update(0.05); harmakyla.limelight.settle(0.05); harmakyla.game.messageUntil = 0;
      side = Math.min(side, K.aside);
      for (const at of [K.spot, K.behind]) closest = Math.min(closest, distanceToObstacle({ box: true, x, z, yaw, hx: 0.8, hz: 1.88 }, at.x, at.z));
    }
    return { aside, isPast: K.metres >= past, closest, side };
  }));
  say('round a car that is parked in his way, wherever in the lane', veered.every(({ isPast, closest, side }) => isPast && closest > 0.57 && side < -1), JSON.stringify(veered));

  say('whoever waits in their own lane is not left waiting', await page.evaluate(() => {
    startAt(STRAIGHT);
    standAhead(26, -0.7);
    return wait(40, () => K.isBesideCar && K.isTelling);
  }));

  const bored = await page.evaluate(() => {
    found.delete('cross on the road');
    refuse();
    const { metres } = K;
    wait(80, () => !K.spirit);
    const isPatient = Boolean(K.spirit) && K.metres === metres;
    const wentOff = wait(40, () => K.metres > metres + 5);
    return { isPatient, wentOff, isGone: !K.devil.mesh.visible, isCross: found.has('cross on the road') };
  });
  say('without a cross it gets bored in the end, and he goes on', bored.isPatient && bored.wentOff && bored.isGone && !bored.isCross, JSON.stringify(bored));

  const farOff = await page.evaluate(() => {
    startAt(STRAIGHT);
    standAhead(-25, 0);
    K.hearHorn();
    adv(0.5, STOP);
    const isAnswered = K.isTelling;
    refuse();
    K.told.reminders = 0;
    let [reminders, before] = [0, ''];
    for (let i = 0; i < 500; i++) { adv(0.25, STOP); const line = K.isTelling ? said() : ''; if (line && line !== before) reminders++; before = line; }
    return { isAnswered, reminders };
  });
  say('an answer to a horn can be read, and three hints and a farewell are enough', farOff.isAnswered && farOff.reminders === 4, JSON.stringify(farOff));

  say('a bump: the sleigh stays where it is, and he asks about the brakes', await page.evaluate(() => {
    startAt(STRAIGHT);
    K.talksAgainAt = Infinity;
    const { physics } = harmakyla;
    const { x, z, heading } = K.behind;
    harmakyla.placeCar(x - Math.sin(heading) * 7, z - Math.cos(heading) * 7, heading);
    physics.vx = Math.sin(heading) * 9; physics.vz = Math.cos(heading) * 9;
    const isAsked = wait(5, () => { harmakyla.game.messageUntil = 0; return K.isTelling && /brake in every corner/.test(said()); }, { ...STOP, handbrake: false });
    return isAsked;
  }));

  say('the horn: Raudi answers, and they wait', await page.evaluate(() => {
    startAt(STRAIGHT);
    standAhead(-14, 0);
    const { sound } = harmakyla;
    const { neigh } = sound;
    let neighs = 0;
    sound.neigh = (...how) => { neighs++; neigh.apply(sound, how); };
    K.hearHorn();
    sound.neigh = neigh;
    return neighs === 1 && wait(8, () => K.isStopped);
  }));

  const treat = await page.evaluate(() => {
    found.delete('treat for raudi');
    const hasMet = meet(); hush();
    const { taker } = harmakyla.stories.gifts;
    if (taker?.id !== 'raudi') return `${hasMet} ${taker?.id} ${K.distance} ${K.speed}`;
    taker.receives('sausage');
    const isPicky = !found.has('treat for raudi');
    taker.receives('apple');
    return isPicky && found.has('treat for raudi');
  });
  say('an apple out of the boot makes a friend for ever, a sausage does not', treat === true, treat);

  say('his door has a note while he is out, and he is at home when the post comes for him', await page.evaluate(() => {
    startAt(400); standAhead(20, OPPOSITE);
    const { surprises, stories: { traffic } } = harmakyla;
    const note = surprises.noteOnDoorOf({ id: 'nurme' })?.[1];
    const { isNeededAt } = traffic;
    traffic.isNeededAt = (id) => id === 'nurme';
    adv(0.2, STOP);
    const { isOut } = K;
    farAway();
    K.metres = Array.from({ length: 1000 }, (_, metres) => metres).find((metres) => { const at = K.spotAt(metres, 0); return Math.hypot(at.x - harmakyla.physics.x, at.z - harmakyla.physics.z) > 170; });
    K.update(0.05); K.update(0.05);
    const isHome = !K.isOut && !K.root.visible && !surprises.noteOnDoorOf({ id: 'nurme' }) && K.spectacle.length === 0;
    traffic.isNeededAt = isNeededAt;
    K.update(0.05);
    return /ring the horse/.test(note) && isOut && isHome && K.isOut;
  }));

  say('a saved round remembers him', await page.evaluate(() => { startAt(333); K.told.chats = 2; const kept = JSON.parse(JSON.stringify(K.save())); K.reset(); K.restore(kept); return K.metres === 333 && K.told.chats === 2; }));

  const passed = await page.evaluate(() => {
    farAway(); startAt(0);
    const { traffic } = harmakyla.stories;
    const helgi = traffic.neighbours.find(({ who }) => who.id === 'helgi');
    helgi.setOff(helgi.who.errands[0]);
    const { traveller } = helgi;
    let [seconds, closest] = [0, 9];
    const run = (dt) => { harmakyla.time += dt; traffic.update(dt); K.update(dt); harmakyla.limelight.settle(dt); harmakyla.game.messageUntil = 0; };
    while (!(traveller.leg === 'ahead' && traveller.metres > 30) && seconds < 60) { run(0.05); seconds += 0.05; }
    const { x, z, tx, tz } = traveller.track.pose(traveller.metres + 45);
    const best = Array.from({ length: Math.floor(K.round.length) }, (_, metres) => ({ metres, ...K.spotAt(metres, 0) }))
      .filter(({ heading }) => Math.abs(Math.sin(heading) * tx + Math.cos(heading) * tz) > 0.8)
      .sort((one, other) => Math.hypot(one.x - x, one.z - z) - Math.hypot(other.x - x, other.z - z))[0];
    K.metres = best.metres; K.speed = 3; K.place();
    harmakyla.placeCar(x + Math.cos(best.heading) * 60, z - Math.sin(best.heading) * 60, 0);
    const isSameWay = Math.sin(best.heading) * tx + Math.cos(best.heading) * tz > 0;
    const past = () => { const at = helgi.place; const { x, z } = K.spot; return ((x - at.x) * tx + (z - at.z) * tz) < -9; };
    seconds = 0;
    while (!past() && seconds < 60) {
      run(0.05); seconds += 0.05;
      for (const at of [K.spot, K.behind]) closest = Math.min(closest, Math.hypot(helgi.place.x - at.x, helgi.place.z - at.z));
    }
    return { isSameWay, seconds: Math.round(seconds), closest };
  });
  say('a neighbour gets past him', passed.seconds < 45 && passed.closest > 1.1, JSON.stringify(passed));

  const bus = await page.evaluate(async () => {
    const { alongMainRoadAt, onMainRoad } = await import('/js/traffic.js');
    const { bus } = harmakyla;
    Object.assign(bus.memory, { isRunning: true, wasOnTime: true });
    bus.reset(); startAt(300);
    const along = alongMainRoadAt(K.spotAt(K.metres, 0));
    const { x, z, tx, tz } = onMainRoad(along);
    harmakyla.placeCar(x - tz * 25, z + tx * 25, 0);
    bus.appear(along - bus.direction * 40);
    adv(0.1, STOP);
    let [closest, seconds] = [99, 0];
    const ahead = ({ x, z }) => (x - bus.body.x) * Math.sin(bus.body.yaw) + (z - bus.body.z) * Math.cos(bus.body.yaw);
    while (Math.max(ahead(K.spot), ahead(K.behind)) > -12 && seconds < 40) {
      adv(0.1, STOP); seconds += 0.1;
      for (const at of [K.spot, K.behind]) if (Math.abs(ahead(at)) < 5) closest = Math.min(closest, bus.bearingOf(at).aside - bus.body.hx);
    }
    const seen = { seconds: Math.round(seconds), closest, metres: K.metres, speed: K.speed };
    bus.reset();
    return seen;
  });
  say('the bus gets past him', bus.seconds < 25 && bus.closest > 0.5, JSON.stringify(bus));

  say('nobody is on the road with a horse while there is a race', await page.evaluate(() => {
    refuse();
    adv(1, STOP);
    const { races } = harmakyla.stories;
    races.race = {};
    K.update(0.05);
    const isAway = !K.root.visible && !K.taker && !K.isOut && !K.devil.mesh.visible && !K.talk.isGoing;
    races.race = null;
    return isAway;
  }));
};
