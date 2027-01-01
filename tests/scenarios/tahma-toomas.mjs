import { setup } from '../helpers.mjs';

// Tahma-Toomas: how he gets in, the walk to a door, being caught, and how he comes back.
export default async (page, shot) => {
  const say = (name, ok) => console.log(`TOOMAS ${ok === true ? 'ok' : 'BAD'} ${name} ${ok === true ? '' : JSON.stringify(ok)}`);
  await setup(page, { hud: true, drive: false });
  await page.evaluate(async () => {
    const a = harmakyla;
    const { toomas, slippers, tractor, yesterdaysCar, sausages } = a.stories;
    const { houses } = await import('/js/layout.js');
    const { DOORSTEPS } = await import('/js/toomasWords.js');
    const { shared } = await import('/js/lighting.js');
    Object.assign(globalThis, { a, toomas, tiptoe: toomas.tiptoe, found: a.surprises.found, heard: [], houses: houses.filter(({ id }) => DOORSTEPS[id]), levels: shared.uGroupLevel.value });
    a.begin();
    a.setHalted(false);
    a.wildlife.wait = 1e9;
    a.nightSky.shootStar(1e9);
    a.evenings.evening.aboard = [];
    slippers.places.forEach(({ house }) => slippers.filled.add(house.id));
    tractor.state = 'gone';
    sausages.stage = 'gone';
    yesterdaysCar.takeAway();
    const tell = a.game.say.bind(a.game);
    a.game.say = (estonian, english, ...rest) => { heard.push(english); tell(estonian, english, ...rest); };
    globalThis.hasHeard = (words) => heard.some((line) => line.includes(words));
    globalThis.homeOf = (id) => houses.find((house) => house.id === id);
    globalThis.until = (isDone, most = 40) => { for (let i = 0; i < most * 10 && !isDone(); i++) { a.game.messageUntil = Math.min(a.game.messageUntil, a.time + 1.5); if (a.choice.isOpen) a.choice.close(); adv(0.1); } return Boolean(isDone()); };
    globalThis.hold = (isHeld) => a.keys[isHeld ? 'add' : 'delete']('enter');
    globalThis.standAt = (id, headlights = false) => { const { yard, yaw } = homeOf(id); a.game.delivered.add(id); a.placeCar(yard.x, yard.z, yaw + Math.PI / 2); a.headlights = headlights; };
    globalThis.onTheRoad = () => { a.headlights = true; at(0, 300); };
    globalThis.isOffered = () => a.deeds.atHand?.says[1] === 'Take Toomas to the door';
    globalThis.start = (id) => { standAt(id); until(isOffered); a.deeds.do(); return a.stroll.isGoing; };
    globalThis.seat = () => { a.stroll.stop(); hold(false); toomas.reset(); Object.assign(toomas, { times: 2, isInCar: true, hasReadNote: true, hasHeardWhy: true }); toomas.sitInCar(); };
    globalThis.walkTo = (isThere) => until(() => { hold(tiptoe.watch === 'quiet'); return isThere(); });
  });

  say('nobody sits in the back at the beginning of an evening', await page.evaluate(() => { onTheRoad(); return !until(() => toomas.isInCar, 6); }));
  say('after two deliveries somebody does, and his note can be read', await page.evaluate(() => {
    a.game.delivered.add('kase').add('oja');
    const hasCome = until(() => toomas.isInCar);
    until(() => hasHeard('sooty until the next one'));
    return (hasCome && toomas.root.visible && toomas.root.parent === a.car.body && hasHeard('Thump!') && hasHeard('Pass me on!')) || { heard };
  }));
  await shot('in-the-back');
  say('with the lights on nobody takes him anywhere, and there is a hint', await page.evaluate(() => { standAt('kuuse', true); return (!until(isOffered, 12) && hasHeard('Only the fire brigade')) || { heard }; }));
  say('whoever is still waiting for a parcel does not get him', await page.evaluate(() => { standAt('kivi'); a.game.delivered.delete('kivi'); return !a.game.expects('kivi') || !until(isOffered, 6); }));
  say('in a dark yard he can be taken to the door, and nobody comes out', await page.evaluate(() => { heard.length = 0; standAt('kuuse'); return (until(isOffered) && !heard.some((line) => line.startsWith('“'))) || { heard }; }));

  say('whoever only taps the key that starts it is told how to walk', await page.evaluate(() => {
    globalThis.glow = levels[homeOf('kuuse').windowGroup];
    a.deeds.do();
    hold(true); adv(0.15); hold(false);
    return (until(() => hasHeard('Press and hold to tiptoe'), 5) && tiptoe.speed < 0.01) || { heard };
  }));
  say('they only walk while one presses', await page.evaluate(() => {
    const { travelled } = tiptoe;
    hold(true); adv(1);
    const walked = tiptoe.travelled - travelled;
    hold(false); adv(0.5);
    const stoodAt = tiptoe.travelled;
    adv(1);
    return (walked > 0.5 && tiptoe.travelled - stoodAt < 0.02) || { walked, slid: tiptoe.travelled - stoodAt };
  }));
  say('a light, a shadow at the window, and two scarecrows nobody minds', await page.evaluate(() => {
    walkTo(() => tiptoe.watch === 'looking');
    const isLit = until(() => levels[homeOf('kuuse').windowGroup] > 0.7, 2);
    return (isLit && tiptoe.peeker.mesh.visible && until(() => tiptoe.watch === 'quiet', 5) && hasHeard('Only scarecrows') && tiptoe.act === tiptoe.sneak) || { isLit, heard };
  }));
  await shot('scarecrows');
  say('at the door he is put down, and found', await page.evaluate(() => {
    walkTo(() => toomas.standsAt);
    hold(false);
    const isLeft = toomas.standsAt?.house.id === 'kuuse' && !toomas.isInCar;
    until(() => !a.stroll.isGoing);
    return (isLeft && found.has('tahma-toomas') && hasHeard('chilled to the straw') && Math.abs(levels[homeOf('kuuse').windowGroup] - glow) < 0.01 && !tiptoe.peeker.mesh.visible) || { isLeft, heard };
  }));
  say('he stands beside the steps, and nobody opens that door for anybody', await page.evaluate(() => {
    const { entrance, x, z, right, front } = homeOf('kuuse');
    const { position } = toomas.root;
    const across = (position.x - x) * right.x + (position.z - z) * right.z - entrance.across;
    const out = (position.x - x) * front.x + (position.z - z) * front.z - entrance.to;
    heard.length = 0;
    adv(20);
    return (Math.abs(across) > 1 && Math.abs(across) < 2 && out > 0 && !heard.some((line) => line.startsWith('“'))) || { across, out, heard };
  }));
  say('he goes on to two more doors while nobody looks, and then gets in again', await page.evaluate(() => {
    onTheRoad();
    const doors = new Set();
    until(() => { if (toomas.standsAt) doors.add(toomas.standsAt.house.id); return !toomas.standsAt; }, 90);
    toomas.comesAt.progress = 0;
    until(() => found.has('back again'));
    until(() => hasHeard('The note has names on it now'));
    return (doors.size === 3 && toomas.isInCar && hasHeard('Leida, ') && hasHeard('And you. Again.')) || { doors: [...doors], heard };
  }));

  say('whoever walks on while somebody looks goes home with soot on', await page.evaluate(() => {
    const id = houses.find((house) => !toomas.doors.includes(house.id)).id;
    globalThis.awakeAt = id;
    start(id);
    until(() => { hold(true); return tiptoe.isMarked; });
    hold(false);
    return (found.has('two toomases') && tiptoe.marks.every(({ visible }) => visible)) || { heard };
  }));
  await shot('two-of-them');
  say('he is back in the car, and that house stays awake', await page.evaluate(() => {
    until(() => !a.stroll.isGoing);
    const isOfferedAgain = until(isOffered, 12);
    return (toomas.isInCar && !isOfferedAgain && tiptoe.marks.every(({ visible }) => !visible) && hasHeard('going to sleep tonight')) || { isOfferedAgain, heard };
  }));
  say('whoever does nothing at all goes back to the car', await page.evaluate(() => {
    const id = houses.find((house) => house.id !== awakeAt && !toomas.doors.includes(house.id)).id;
    globalThis.nextId = id;
    start(id);
    return (until(() => !a.stroll.isGoing, 30) && toomas.isInCar && hasHeard('He is in no hurry')) || { heard };
  }));
  say('the key for backwards leads back to the car at once', await page.evaluate(() => {
    start(nextId);
    a.keys.add('down'); adv(0.1); a.keys.delete('down');
    return (!a.stroll.isGoing && toomas.isInCar) || { heard };
  }));
  say('a walk that is broken off leaves nothing behind', await page.evaluate(() => {
    const { windowGroup } = homeOf(nextId);
    const before = levels[windowGroup];
    start(nextId);
    walkTo(() => tiptoe.watch === 'looking');
    adv(0.6);
    hold(false);
    a.stroll.stop();
    adv(0.2);
    return (toomas.isInCar && !a.stroll.isGoing && !tiptoe.peeker.mesh.visible && Math.abs(levels[windowGroup] - before) < 0.01) || { level: levels[windowGroup], before };
  }));
  say('he keeps his seat when the evening is taken up again, and his place at a door', await page.evaluate(() => {
    const aboard = JSON.parse(JSON.stringify(toomas.save()));
    toomas.reset();
    toomas.restore(aboard);
    const isAboard = toomas.isInCar && toomas.root.parent === a.car.body;
    toomas.reset();
    toomas.restore({ ...aboard, isInCar: false, standsAt: 'mae' });
    return (isAboard && toomas.standsAt.house.id === 'mae' && toomas.root.visible && toomas.root.parent === a.scene) || aboard;
  }));
  say('once he has been passed on and parked, he stays away on some evenings, but not when the year turns', await page.evaluate(() => {
    const { calendar } = a.stories;
    a.album.found.add('tahma-toomas').add('fourteen');
    const comes = () => { toomas.reset(); toomas.comesAt.progress = 0; toomas.comesTonight = false; onTheRoad(); return until(() => toomas.isInCar, 10); };
    const { holidays } = calendar;
    calendar.holidays = [];
    const onAnyEvening = comes();
    calendar.celebrate('naarid');
    const whenTheYearTurns = comes();
    calendar.holidays = holidays;
    return (!onAnyEvening && whenTheYearTurns) || { onAnyEvening, whenTheYearTurns };
  }));
  say('whoever wants no strangers does not find him in the car', await page.evaluate(() => { toomas.reset(); toomas.comesTonight = true; toomas.comesAt.progress = 0; a.mode.choose('quiet'); onTheRoad(); const hasCome = until(() => toomas.isInCar, 10); a.mode.choose('everything'); return !hasCome; }));
  say('twice an evening is enough', await page.evaluate(() => { toomas.reset(); toomas.comesTonight = true; toomas.times = 2; toomas.comesAt.progress = 0; onTheRoad(); return !until(() => toomas.isInCar, 15); }));
  say('a real tap on the key is a tap, and not a walk', await (async () => {
    await page.evaluate(() => { seat(); standAt(nextId); until(isOffered); heard.length = 0; });
    await page.keyboard.down('Enter');
    await page.evaluate(() => adv(0.08));
    await page.keyboard.up('Enter');
    return page.evaluate(() => { const isTold = until(() => hasHeard('Press and hold to tiptoe'), 5); a.stroll.stop(); return isTold || { heard }; });
  })());
  say('Muri does not honk while they are on tiptoe', await page.evaluate(() => {
    seat();
    a.passenger.settle();
    const ring = a.horn.ring.bind(a.horn);
    let rings = 0;
    a.horn.ring = (...how) => { if (a.stroll.isGoing) rings++; ring(...how); };
    start(nextId);
    for (let i = 0; i < 10 && a.stroll.isGoing; i++) { hold(tiptoe.watch === 'quiet'); adv(0.2); hold(false); adv(1.8); }
    a.horn.ring = ring;
    a.stroll.stop();
    return rings === 0 || { rings };
  }));
  say('whoever changes the evening in the middle of it ends the walk', await page.evaluate(() => {
    seat();
    start(nextId);
    hold(true); adv(1); hold(false);
    a.mode.choose('quiet');
    adv(0.5);
    const isGoing = a.stroll.isGoing;
    a.mode.choose('everything');
    return (!isGoing && toomas.isInCar) || { isGoing };
  }));
  say('he keeps his seat while Muri drives', await page.evaluate(() => {
    seat();
    onTheRoad();
    adv(1);
    a.chauffeur.toggle();
    adv(1);
    const isSeen = toomas.root.visible;
    a.chauffeur.toggle();
    adv(0.5);
    return (isSeen && toomas.root.visible) || { isSeen };
  }));
  say('nobody starts the next walk like a scarecrow', await page.evaluate(() => {
    seat();
    start(nextId);
    until(() => { hold(true); return tiptoe.isMarked; });
    hold(false);
    until(() => !a.stroll.isGoing);
    const out = a.stroll.hero.arms.map(({ now }) => now.out);
    return out.every((arm) => arm < 0.4) || { out };
  }));
  say('an evening without a delivery is taken up again without him', await page.evaluate(() => {
    toomas.reset();
    const delivered = [...a.game.delivered];
    a.game.delivered.clear();
    toomas.restore(JSON.parse(JSON.stringify(toomas.save())));
    onTheRoad();
    const hasCome = until(() => toomas.isInCar, 180);
    delivered.forEach((id) => a.game.delivered.add(id));
    return !hasCome || { times: toomas.times };
  }));

  await page.evaluate(async () => {
    const { Vector3 } = await import('three');
    const WIDTH = { arm: 0.84, window: 0.45 };
    a.surprises.noteOnDoorOf = () => null;
    a.stories.traffic.out.length = 0;
    // How far from the middle of the picture the outermost of all that belongs in it is: 1 is the edge.
    const outermost = ({ right, groundY }) => {
      a.camera.updateMatrixWorld();
      const { doorway, window, hero } = tiptoe;
      const middles = [hero.root.position, toomas.root.position].map(({ x, y, z }) => [x, y + 1.3, z, WIDTH.arm]);
      const { x, z } = doorway.toWorld(window.across, window.out);
      middles.push([x, groundY + window.up, z, WIDTH.window]);
      return Math.max(...middles.flatMap(([x, y, z, half]) => [-half, half].map((off) => Math.abs(new Vector3(x + right.x * off, y, z + right.z * off).project(a.camera).x))));
    };
    globalThis.spoiltDoors = () => houses.flatMap((house) => {
      seat();
      if (!start(house.id)) return `${house.id}: not offered`;
      const length = tiptoe.remaining;
      let farthest = 0;
      until(() => {
        hold(tiptoe.watch === 'quiet');
        if (tiptoe.watch === 'looking') farthest = Math.max(farthest, outermost(house));
        return tiptoe.act !== tiptoe.sneak;
      }, 60);
      hold(false);
      a.stroll.stop();
      return length > 4 && length < 9 && farthest > 0 && farthest < 0.97 ? [] : `${house.id}: ${length.toFixed(1)} m, ${farthest.toFixed(2)}`;
    });
  });
  const { width, height } = page.viewportSize();
  for (const [shape, size] of [['wide', { width, height }], ['upright', { width: 390, height: 780 }]]) {
    await page.setViewportSize(size);
    await page.waitForFunction(({ width }) => harmakyla.viewport.x === width, size);
    say(`every door has a way to it, and whenever somebody looks, both of them and the window are in the ${shape} picture`, await page.evaluate(() => { document.getElementById('stay-upright')?.click(); a.setHalted(false); const spoilt = spoiltDoors(); return spoilt.length ? spoilt : true; }));
  }
};
