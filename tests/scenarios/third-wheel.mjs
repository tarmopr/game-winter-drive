import { setup, visitGarage } from '../helpers.mjs';

// A van with one wheel in front: when it falls and how it gets up, and the trader who would rather have a rooster.
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`THIRD ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  const curtain = () => page.waitForFunction(() => !harmakyla.indoors.isMoving);
  await setup(page, { hud: true, drive: false });
  await page.evaluate(async () => {
    const a = harmakyla;
    a.begin();
    a.wildlife.wait = 1e9;
    const { roads } = await import('/js/layout.js');
    const K = a.stories.kustasShop;
    const P = a.physics;
    Object.assign(globalThis, { a, K, P, T: P.tipping, BEND: 929, STRAIGHT: 520 });
    const COAST = { throttle: 0, brake: 0, steer: 0, handbrake: false };
    globalThis.said = () => document.querySelector('#say-en').textContent;
    globalThis.hush = () => { a.game.messageUntil = 0; };
    globalThis.waitFor = (isTrue, seconds = 40) => { for (let t = 0; t < seconds && !isTrue(); t += 0.25) adv(0.25); return Boolean(isTrue()); };
    globalThis.goFar = () => { at(0, 300); hush(); adv(1); };
    globalThis.toBend = () => { at(0, BEND, 1.6); hush(); };
    globalThis.forget = () => { for (const { found } of [a.album, a.surprises]) for (const find of ['right way up', 'good swap', 'rooster']) found.delete(find); a.album.waiting.length = 0; for (const thing of ['bowl', 'alarm']) while (a.purse.count(thing)) a.purse.take(thing); };
    globalThis.startAgain = () => { a.garage.handOver('punane'); forget(); K.reset(); goFar(); toBend(); };
    globalThis.awaitDeed = () => { waitFor(() => { if (!K.talk.isGoing) hush(); return K.deed; }); return K.deed?.says[1] ?? null; };
    globalThis.pushUpright = () => { if (awaitDeed() !== 'Push it upright') return false; K.deed.does(); return waitFor(() => a.purse.count('bowl') > 0); };
    globalThis.withRooster = () => { a.album.found.add('rooster'); K.takeAboard(true); };
    globalThis.untilOffered = () => waitFor(() => { if (!K.talk.isGoing) hush(); return K.offer.isOpen; });
    // Into the bend at so many km/h, and what becomes of it.
    globalThis.bend = (kmh, input, seconds = 4) => {
      at(0, STRAIGHT, 0);
      Object.assign(P, { vx: (Math.sin(P.yaw) * kmh) / 3.6, vz: (Math.cos(P.yaw) * kmh) / 3.6 });
      let highest = 0;
      for (let t = 0; t < seconds; t += 1 / 60) { adv(1 / 60, { ...COAST, ...input }); highest = Math.max(highest, T.angle); if (T.hasLanded) break; }
      return { highest, fell: T.hasLanded };
    };
    globalThis.roundTheVillage = (speed) => { at(0, 0); let highest = 0; for (let i = 0; i < 70; i++) { autopilot(1, 0, speed); highest = Math.max(highest, T.angle); } return { highest, laps: Math.hypot(P.x - roads[0].samples[0].x, P.z - roads[0].samples[0].z) }; };
  });

  const others = await page.evaluate(async () => { const { CARS } = await import('/js/cars.js'); return CARS.filter(({ id }) => id !== 'kolmas').filter(({ id }) => { a.garage.handOver(id); return bend(64, { steer: 1 }).highest > 0.02 || bend(50, { steer: 1, brake: 1 }).highest > 0.02; }).map(({ id }) => id); });
  say('no other car lifts a wheel in the same bend', !others.length, others.join());
  await page.evaluate(() => { a.garage.handOver('kolmas'); forget(); });
  say('at a walking pace of thirty nothing happens', await page.evaluate(() => bend(30, { steer: 1 }).highest < 0.02));
  const round = await page.evaluate(() => roundTheVillage(12));
  say('one can drive round the village without a thought of it', round.highest < 0.02, round.highest.toFixed(3));
  say('Muri leans to the inside before it lifts', await page.evaluate(() => { const plain = []; for (const id of ['punane', 'kolmas']) { a.garage.handOver(id); at(0, STRAIGHT, 0); Object.assign(P, { vx: Math.sin(P.yaw) * 10, vz: Math.cos(P.yaw) * 10 }); adv(0.7, { throttle: 0, brake: 0, steer: 1, handbrake: false }); plain.push(a.passenger.lean.value); } return plain[0] * plain[1] < 0; }), await page.evaluate(() => JSON.stringify(a.passenger.lean)));
  say('hard over at fifty lays it on its side', await page.evaluate(() => bend(52, { steer: 1 }).fell));
  say('it is in the album', await page.evaluate(() => { adv(0.2); return a.surprises.found.has('on its side'); }));
  await page.evaluate(() => a.render());
  await shot('down');
  say('the roof does not lie in the ground', await page.evaluate(() => { const { y } = a.car.root.position; return a.car.body.localToWorld(a.camera.position.clone().set(0, 1.2, 0)).y > y - 0.9; }));
  say('the evening can be saved while it lies there, and it stands in the morning', await page.evaluate(() => { const wasDown = T.isDown; a.honk(); adv(0.3); const saved = a.roundSoFar(); return wasDown && T.isDown && !JSON.stringify(saved).includes('tipping'); }));
  say('the body is out of the walls while it lies', await page.evaluate(() => Math.abs(T.aside) > 0.9));
  say('another car from the garage stands on its wheels', await page.evaluate(() => { const wasDown = T.isDown; a.garage.handOver('punane'); adv(0.2); const isUp = T.angle === 0 && !T.isDown; return wasDown && isUp; }));
  say('whoever waits is upright again within seven seconds', await page.evaluate(() => { a.garage.handOver('kolmas'); const { fell } = bend(52, { steer: 1 }); let t = 0; while (T.isDown && t < 12) { adv(0.1, { throttle: 0, brake: 0, steer: 0, handbrake: false }); t += 0.1; } globalThis.upAfter = t; adv(1); return fell && t < 7 && T.angle === 0; }), await page.evaluate(() => `${upAfter.toFixed(1)} s`));
  say('and drives on, or backs out from under a tree', await page.evaluate(() => { return [{ throttle: 1, brake: 0 }, { throttle: 0, brake: 1 }].some((pedals) => { const { x, z } = P; adv(4, { ...pedals, steer: 0, handbrake: false }); return Math.hypot(P.x - x, P.z - z) > 4; }); }));
  say('back to the road helps too', await page.evaluate(() => { bend(52, { steer: 1 }); const wasDown = T.isDown; a.rescue(); adv(0.1); return wasDown && !T.isDown; }));

  say('the trader is open on his side', await page.evaluate(() => { startAgain(); return waitFor(() => /on its side/.test(said())); }), await page.evaluate(() => said()));
  say('somebody who drives on leaves him as he is', await page.evaluate(() => { goFar(); return K.stage === 'down' && waitFor(() => !K.talk.isGoing, 12) && !a.choice.isOpen; }));
  say('he likes a horn', await page.evaluate(() => { toBend(); adv(0.3); hush(); a.honk(); return /A fine horn/.test(said()); }), await page.evaluate(() => said()));
  say('three, and it stands', await page.evaluate(() => pushUpright() && K.stage === 'upright' && a.surprises.found.has('right way up')));
  await page.evaluate(() => a.render());
  await shot('upright');
  say('one bowl, and not a second one', await page.evaluate(() => { for (let i = 0; i < 6; i++) { adv(21); hush(); } return a.purse.count('bowl') === 1; }), await page.evaluate(() => `${a.purse.count('bowl')}`));
  say('whoever gave it away gets another', await page.evaluate(() => { a.purse.take('bowl'); return waitFor(() => { if (!K.talk.isGoing) hush(); return a.purse.count('bowl') > 0; }, 90); }));
  say('after a reload the van still stands', await page.evaluate(() => { const saved = structuredClone(a.roundSoFar()); K.reset(); a.resumeRound(saved); adv(0.5); return K.stage === 'upright' && K.isThere && K.shop.tipping.angle === 0; }));
  say('a reload while it rises finds it upright', await page.evaluate(() => { startAgain(); awaitDeed(); K.deed.does(); adv(1); const saved = structuredClone(a.roundSoFar()); a.resumeRound(saved); adv(0.5); return K.stage === 'upright'; }));
  say('Evi parts with the rooster only for somebody who has one to take to', await page.evaluate(() => { startAgain(); a.album.found.add('rooster'); return K.deed === null; }));
  say('a rooster on the roof comes through a reload', await page.evaluate(() => { startAgain(); pushUpright(); withRooster(); const saved = structuredClone(a.roundSoFar()); K.reset(); a.resumeRound(saved); adv(0.5); return K.isRoosterAboard && K.stage === 'upright'; }));
  say('he answers the horn', await page.evaluate(() => { goFar(); let crows = 0; const { crow } = a.sound; a.sound.crow = () => { crows++; }; K.crowsAt = Infinity; a.honk(); adv(1.5); a.sound.crow = crow; return crows === 1; }));
  say('with a cart on the hook the van goes to the garage', await page.evaluate(() => { startAgain(); pushUpright(); withRooster(); const { trailer } = a; trailer.load(new Set(['potatoes'])); trailer.load = () => {}; awaitDeed(); K.deed.does(); const isBrought = waitFor(() => /bring the van to your garage/.test(said())); delete trailer.load; trailer.load(new Set()); return isBrought && !a.choice.isOpen; }), await page.evaluate(() => said()));
  say('the one who drives off has answered', await page.evaluate(() => { startAgain(); pushUpright(); withRooster(); awaitDeed(); K.deed.does(); if (!untilOffered()) return false; adv(1.5, { throttle: 1, brake: 0, steer: 0, handbrake: false }); return !a.choice.isOpen && /garage/.test(said()); }), await page.evaluate(() => said()));
  say('he leaves with the rooster once nobody looks', await page.evaluate(() => { goFar(); return !K.isThere && !K.isRoosterAboard; }));
  say('the next evening nobody lies by the bend', await page.evaluate(() => { K.reset(); return !K.isThere; }));
  say('a rooster for a van', await page.evaluate(() => { startAgain(); pushUpright(); withRooster(); awaitDeed(); const { says } = K.deed; K.deed.does(); return says[1] === 'Swap the rooster' && untilOffered() && a.surprises.found.has('good swap'); }));
  await page.evaluate(() => a.render());
  await shot('swap');
  await page.evaluate(() => a.choice.pick(0));
  await curtain();
  say('one can drive off at once', await page.evaluate(() => { adv(0.5); return a.car.car.id === 'kolmas' && !K.shop.tilted.visible && K.shop.person.root.visible; }));
  say('without falling over the goods', await page.evaluate(() => { const { x, z } = P; adv(3, { throttle: 0.6, brake: 0, steer: 0, handbrake: false }); return Math.hypot(P.x - x, P.z - z) > 3 && !T.isDown; }));
  const garage = await visitGarage(page);
  say('it stands in the garage, and on the road again afterwards', garage.isRight, garage.report);
};
