import { setup } from '../helpers.mjs';

// The postman on his bicycle: his round, his cold, the cure, and a letter from 1987.
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`POST ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await setup(page, { hud: true, drive: true, travellers: true });
  await page.evaluate(async () => {
    const a = harmakyla;
    a.wildlife.wait = 1e9;
    const { distanceToObstacle } = await import('/js/colliders.js');
    const { houses } = await import('/js/layout.js');
    globalThis.STOP = { steer: 0, throttle: 0, brake: 0, handbrake: true, look: 0 };
    globalThis.P = a.stories.postman;
    globalThis.found = a.surprises.found;
    globalThis.said = () => document.querySelector('#say-en').textContent;
    globalThis.homeOf = (id) => houses.find((house) => house.id === id);
    globalThis.hush = () => { P.talk.stop(); a.game.messageUntil = 0; };
    globalThis.wait = (seconds, isDone, input = STOP) => { for (let i = 0; i < seconds * 4 && !isDone(); i++) adv(0.25, input); return isDone(); };
    // Only his own clock runs, which is much faster than the whole game.
    globalThis.rideOn = (seconds, each) => { for (let passed = 0; passed < seconds; passed += 0.05) { P.update(0.05); a.limelight.settle(0.05); a.game.messageUntil = 0; each(); } };
    globalThis.farAway = () => a.placeCar(150, 45, 0);
    globalThis.distanceToObstacle = distanceToObstacle;
    globalThis.standAhead = (metres, aside) => { const { x, z, heading } = P.spotAt(P.metres + metres, aside); a.placeCar(x, z, heading); };
    globalThis.gapTo = (x, z) => Math.min(9, ...a.physics.grid.near(x, z).filter((one) => one !== P.body && one.kind !== 'brush').map((one) => distanceToObstacle(one, x, z)));
    const bends = (metres) => Math.max(...[10, 20, 30, 40, 50].map((ahead) => Math.abs(Math.sin(P.spotAt(metres + ahead, 0).heading - P.spotAt(metres, 0).heading))));
    globalThis.STRAIGHT = Array.from({ length: 1200 }, (_, metres) => metres).sort((one, other) => bends(one) - bends(other))[0] + 20;
    globalThis.give = (thing) => { const taker = a.stories.gifts.taker; taker.receives(thing); return taker; };
  });

  const round = await page.evaluate(() => {
    farAway();
    P.reset();
    P.metres = 0;
    let [metres, pushed, stood, longest, closest] = [0, 0, 0, 0, 9];
    let before = 0;
    rideOn(1100, () => {
      metres += (P.metres - before + 1e6) % 1e6 > 5e5 ? 0 : P.metres - before;
      before = P.metres;
      pushed += P.isPushing ? 0.05 : 0;
      stood = P.speed < 0.05 ? stood + 0.05 : 0;
      longest = Math.max(longest, stood);
      closest = Math.min(closest, gapTo(P.spot.x, P.spot.z));
    });
    return { metres: Math.round(metres), pushed: Math.round(pushed), longest, closest };
  });
  say('once round the village: he never gets stuck, touches nothing, and pushes where it is steep', round.metres > 2400 && round.longest < 3 && round.closest > 0 && round.pushed > 20 && round.pushed < 500, JSON.stringify(round));

  say('he stops beside a car that waits, and introduces himself through a blocked nose', await page.evaluate(() => {
    farAway(); P.reset(); P.metres = 60; P.update(0.01);
    standAhead(16, -2.1);
    return wait(20, () => found.has('postman')) && P.isStopped && P.distance < 5 && /postbad/.test(said());
  }), await page.evaluate(() => said()));
  await page.evaluate(() => { adv(1.5, STOP); harmakyla.render(); });
  await shot('talk');

  say('a kohuke warms the heart, but not the nose', await page.evaluate(() => { wait(30, () => !P.talk.isGoing); hush(); const { thanks } = give('kohuke'); adv(1, STOP); return !P.isWell && /dothigg/.test(thanks[1]); }), await page.evaluate(() => harmakyla.stories.gifts.taker?.thanks[1]));

  say('he sneezes, and „Terviseks!“ is welcome', await page.evaluate(() => {
    hush(); P.sneezesAt = P.clock;
    if (!wait(6, () => P.deed)) return false;
    const { says, does } = P.deed;
    does(); adv(0.5, STOP);
    return says[0] === 'Terviseks!' && found.has('bless you') && !P.deed && P.talk.isGoing;
  }));

  say('coffee opens the nose, and he finds the letter', await page.evaluate(() => {
    wait(20, () => !P.talk.isGoing); hush();
    const { loves } = give('coffee');
    const isCured = wait(8, () => P.isWell);
    adv(0.5, STOP);
    return loves.coffee && isCured && found.has('cure') && P.stage === 'letter' && /smells again/.test(said());
  }), await page.evaluate(() => said()));

  say('he holds the letter up while he talks about it, and puts it away', await page.evaluate(() => {
    const isHeld = wait(12, () => P.cyclist.held);
    adv(0.5, STOP);
    const isSeen = P.attraction && Math.abs(P.cyclist.held.position.y - 1.4) < 0.2;
    return isHeld && isSeen && wait(20, () => !P.talk.isGoing) && !P.cyclist.held;
  }));

  say('a saved round remembers him', await page.evaluate(() => { const kept = JSON.parse(JSON.stringify(P.save())); P.reset(); P.restore(kept); return P.isWell && P.hasMet && P.metres === kept.metres; }));

  const door = async (id, find) => page.evaluate(([id, find]) => {
    hush();
    const { yard, x, z } = homeOf(id);
    harmakyla.placeCar(yard.x, yard.z, Math.atan2(x - yard.x, z - yard.z));
    const hasFound = wait(45, () => found.has(find));
    const heard = [];
    wait(30, () => { if (heard.at(-1) !== said()) heard.push(said()); return !P.talk.isGoing; });
    return { hasFound, heard, stage: P.stage };
  }, [id, find]);
  const letter = await door('vana', 'letter from 1987');
  say('Õie reads the letter after her usual greeting, and sends an answer', letter.hasFound && letter.stage === 'reply' && letter.heard.some((line) => /my answer: yes/.test(line)), JSON.stringify(letter.heard));
  const answer = await door('metsa', 'answer');
  say('Uno hears it, and has to shave', answer.hasFound && answer.stage === 'settled' && answer.heard.some((line) => /shave/.test(line)), JSON.stringify(answer.heard));

  say('no news of it on the same evening, but on the next one', await page.evaluate(() => { const today = P.newsAt('vana'); P.reset(); return !today && /Three hours|three hours/.test(P.newsAt('vana')[1]) && !P.newsAt('kuuse'); }));

  say('whoever is cured another evening does not find the same letter again', await page.evaluate(() => {
    const { found: kept } = harmakyla.album;
    kept.delete('letter from 1987'); kept.delete('answer');
    const before = P.stage;
    P.metres = 60; P.update(0.01); standAhead(16, -2.1);
    wait(20, () => P.isStopped && P.talk.isGoing); hush();
    P.receive('egg');
    const heard = new Set();
    wait(20, () => { heard.add(said()); return P.isWell && !P.talk.isGoing; });
    P.reset();
    return before === 'letter' && [...heard].some((line) => /goes to Õie/.test(line)) && ![...heard].some((line) => /lining/.test(line));
  }));

  say('the camera stays out of the car, also when the car stands facing him', await page.evaluate(() => {
    hush(); P.metres = 60; P.update(0.01);
    const { x, z, heading } = P.spotAt(P.metres + 14, -1.5);
    harmakyla.placeCar(x, z, heading + Math.PI);
    if (!wait(20, () => P.attraction)) return false;
    const { x: cx, z: cz, yaw } = harmakyla.physics;
    return distanceToObstacle({ box: true, x: cx, z: cz, yaw, hx: 0.8, hz: 1.88 }, P.viewpoint.x, P.viewpoint.z) > 0.3;
  }));

  say('who drives away in the middle of a word is not told the rest', await page.evaluate(() => { const wasTalking = P.talk.isGoing; farAway(); adv(0.5, STOP); return wasTalking && !P.talk.isGoing; }));

  say('the horn: he rings his bell and waits', await page.evaluate(() => {
    hush(); P.metres = 60; P.update(0.01); standAhead(-14, -2.1);
    const { sound } = harmakyla;
    let rings = 0;
    const bell = sound.bicycleBell;
    sound.bicycleBell = (...how) => { rings++; bell.apply(sound, how); };
    P.hearHorn();
    sound.bicycleBell = bell;
    return rings === 1 && wait(8, () => P.isStopped);
  }));

  const tumble = await page.evaluate(() => {
    farAway(); P.reset();
    P.metres = STRAIGHT;
    P.speed = 3;
    P.update(0.01);
    const { x, z, heading } = P.spotAt(P.metres - 20, 0);
    harmakyla.placeCar(x, z, heading);
    harmakyla.physics.vx = Math.sin(heading) * 14; harmakyla.physics.vz = Math.cos(heading) * 14;
    let [closest, lay] = [99, false];
    for (let i = 0; i < 150; i++) { adv(1 / 60 * 2, { steer: 0, throttle: 0.4, brake: 0, handbrake: false, look: 0 }); lay ||= P.isLying; const { x: cx, z: cz, yaw } = harmakyla.physics; const { x: px, z: pz } = P.spot; const [dx, dz] = [px - cx, pz - cz]; const side = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)); const along = Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw)); if (along < 1.9) closest = Math.min(closest, side - 0.8); }
    adv(1, STOP);
    return { lay, closest, isUp: wait(10, () => !P.isDown) };
  });
  say('he dives into the snow before a car reaches him, and gets up again', tumble.lay && tumble.isUp && tumble.closest > 0, JSON.stringify(tumble));

  say('on the evening of the post he is in bed', await page.evaluate(() => {
    const { evenings } = harmakyla;
    const { evening } = evenings;
    evenings.evening = { ...evening, name: 'post' };
    P.update(0.05);
    const isAway = !P.root.visible && !P.taker && P.spectacle.length === 0;
    evenings.evening = evening;
    P.update(0.05);
    return isAway;
  }));

  const passed = await page.evaluate(() => {
    farAway(); P.reset();
    const { traffic } = harmakyla.stories;
    const helgi = traffic.neighbours.find(({ who }) => who.id === 'helgi');
    helgi.setOff(helgi.who.errands[0]);
    const { traveller } = helgi;
    let [seconds, closest] = [0, 9];
    const run = (dt) => { harmakyla.time += dt; traffic.update(dt); P.update(dt); harmakyla.limelight.settle(dt); harmakyla.game.messageUntil = 0; };
    while (!(traveller.leg === 'ahead' && traveller.metres > 30) && seconds < 60) { run(0.05); seconds += 0.05; }
    const { x, z, tx, tz } = traveller.track.pose(traveller.metres + 45);
    let best = [1e9, 0];
    for (let metres = 0; metres < 2600; metres++) { const at = P.spotAt(metres, 0); const off = Math.hypot(at.x - x, at.z - z); if (off < best[0] && Math.sin(at.heading) * tx + Math.cos(at.heading) * tz > 0.8) best = [off, metres]; }
    P.metres = best[1]; P.speed = 3;
    const { heading } = P.spotAt(P.metres, 0);
    harmakyla.placeCar(x + Math.cos(heading) * 60, z - Math.sin(heading) * 60, 0);
    const behind = () => { const at = helgi.place; const { x, z, heading } = P.spot; return (at.x - x) * Math.sin(heading) + (at.z - z) * Math.cos(heading); };
    run(0.05);
    const from = behind();
    seconds = 0;
    while (behind() < 9 && seconds < 60) { run(0.05); seconds += 0.05; closest = Math.min(closest, Math.hypot(helgi.place.x - P.spot.x, helgi.place.z - P.spot.z)); }
    return { from: Math.round(from), seconds: Math.round(seconds), closest };
  });
  say('a neighbour overtakes him', passed.from < -10 && passed.seconds < 45 && passed.closest > 1.1, JSON.stringify(passed));

  const bus = await page.evaluate(async () => {
    const { alongMainRoadAt, onMainRoad } = await import('/js/traffic.js');
    const { bus, stories: { traffic } } = harmakyla;
    for (const neighbour of traffic.neighbours) neighbour.stayAt(neighbour.who.home, Infinity);
    Object.assign(bus.memory, { isRunning: true, wasOnTime: true });
    bus.reset(); P.reset();
    P.metres = 300;
    const along = alongMainRoadAt(P.spotAt(P.metres, 0));
    const { x, z, tx, tz } = onMainRoad(along);
    harmakyla.placeCar(x - tz * 25, z + tx * 25, 0);
    bus.appear(along - bus.direction * 30);
    adv(0.1, STOP);
    let [closest, seconds] = [99, 0];
    const gap = () => { const { x, z } = P.spot; return (x - bus.body.x) * Math.sin(bus.body.yaw) + (z - bus.body.z) * Math.cos(bus.body.yaw); };
    while (gap() > -15 && seconds < 30) { adv(0.1, STOP); seconds += 0.1; if (Math.abs(gap()) < 5) closest = Math.min(closest, bus.bearingOf(P.spot).aside - bus.body.hx); }
    adv(5, STOP);
    const seen = { seconds: Math.round(seconds), closest, back: bus.offCentre };
    bus.reset();
    return seen;
  });
  say('the bus goes round him and back to its lane', bus.seconds < 12 && bus.closest > 0.7 && bus.back > 1, JSON.stringify(bus));

  const { taken } = await page.evaluate(() => ({ taken: harmakyla.stories.gifts.taker?.id }));
  say('nobody takes a present from far away', taken !== 'postman');
};
