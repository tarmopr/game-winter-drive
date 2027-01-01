import { setup } from '../helpers.mjs';

// The player drives Raudi and Kalju minds the car: who may, how the horse goes, what the keys do meanwhile, and how everybody gets back.
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`REINS ${ok ? 'ok' : 'WRONG'} ${name} ${extra}`);
  const ask = async (name, question) => {
    const [ok, extra] = await page.evaluate(question);
    say(name, ok, typeof extra === 'string' ? extra : JSON.stringify(extra ?? ''));
  };
  await setup(page, { hud: true, drive: true, travellers: true });
  await page.evaluate(async () => {
    const a = harmakyla;
    a.wildlife.wait = 1e9;
    const { distanceToObstacle } = await import('/js/colliders.js');
    const { roadEdge, houses, roads: [mainRoad] } = await import('/js/layout.js');
    const { APART } = await import('/js/horseAndSleigh.js');
    const { stories: { kaljusRide: K, traffic, postman, reins: R }, surprises: { found }, physics } = a;
    Object.assign(globalThis, { K, R, found, roadEdge, houses, mainRoad, D: R.driving });
    globalThis.STOP = { steer: 0, throttle: 0, brake: 0, handbrake: true, look: 0 };
    globalThis.NONE = { ...STOP, handbrake: false };
    globalThis.GO = { ...NONE, throttle: 1 };
    globalThis.WHOA = { ...NONE, brake: 1 };
    globalThis.said = () => document.querySelector('#say-en').textContent;
    globalThis.hush = () => { K.talk.stop(); a.game.messageUntil = 0; };
    globalThis.away = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
    a.album.found.add('raudi shod');
    found.add('raudi shod');
    for (const neighbour of traffic.neighbours) neighbour.stayAt(neighbour.who.home, Infinity);
    postman.root.visible = false;
    const bends = (m) => Math.max(...[10, 20, 30, 40, 50].map((n) => Math.abs(Math.sin(K.spotAt(m + n, 0).heading - K.spotAt(m, 0).heading))));
    const straight = Array.from({ length: Math.floor(K.round.length) }, (_, m) => m).sort((p, q) => bends(p) - bends(q))[0];
    // Kalju stops beside the car, on a straight piece of the road.
    globalThis.meet = () => {
      R.reset();
      K.reset();
      Object.assign(K, { isOut: true, metres: straight });
      K.place();
      hush();
      const { x, z, heading } = K.spotAt(straight + 20, -3.6);
      a.placeCar(x, z, heading + Math.PI);
      postman.rideOnUnseen();
      for (let i = 0; i < 120 && !(K.isBesideCar && K.isTelling); i++) adv(0.25, STOP);
    };
    globalThis.mount = () => { meet(); R.take(); hush(); adv(0.1, NONE); };
    // Horse and sleigh somewhere else, in the middle of the road.
    globalThis.goTo = (x, z, heading) => {
      D.startFrom({ x: x + Math.sin(heading) * APART, z: z + Math.cos(heading) * APART, heading }, { x, z, heading }, K.bodies);
      R.arrive();
    };
    globalThis.bend = () => Math.abs(Math.atan2(Math.sin(D.horse.heading - D.sleigh.heading), Math.cos(D.horse.heading - D.sleigh.heading)) * 180 / Math.PI);
    // How deep he stands in a spruce, as a part of its branches: brushing past it in a turn is no harm.
    globalThis.deepInSpruce = () => Math.max(0, ...physics.grid.near(D.horse.x, D.horse.z).filter(({ branches }) => branches).map((one) => 1 - away(one, D.horse) / one.branches));
    globalThis.touches = () => [D.horse, D.sleigh].some(({ x, z }) => physics.grid.near(x, z).some((one) => one.kind !== 'brush' && !K.bodies.includes(one) && distanceToObstacle(one, x, z) < 0.15));
  });

  await ask('Kalju offers it', () => { meet(); const hasOffered = () => said().includes('Shall we swap'); for (let i = 0; i < 400 && !hasOffered(); i++) adv(0.25, STOP); return [hasOffered() && !K.spirit, said()]; });
  await ask('not before Raudi is shod', () => { const { album } = harmakyla; album.found.delete('raudi shod'); found.delete('raudi shod'); meet(); const { mayTake } = R; album.found.add('raudi shod'); found.add('raudi shod'); return [!mayTake, mayTake]; });
  const curtain = () => page.waitForFunction(() => !harmakyla.indoors.isMoving, null, { timeout: 20000 });
  await page.evaluate(() => { meet(); globalThis.early = harmakyla.deeds.atHand?.says[1]; R.told.add('offer'); adv(0.1, STOP); globalThis.button = harmakyla.deeds.atHand?.says[1]; harmakyla.deeds.do(); });
  await curtain();
  await ask('the button', () => [early !== button && button === 'Take the reins' && R.isHeld, { early, button }]);
  await ask('who is where', () => {
    mount();
    const a = harmakyla;
    const at = a.car.body.worldToLocal(K.rig.owner.head.getWorldPosition(K.eye.clone()));
    return [found.has('at the reins') && away(a.physics, D.sleigh) < 0.1 && Math.abs(at.x) < 0.7 && at.y > 0.8 && at.y < 1.5 && !a.car.occupants.cab.visible && away(a.car.root.position, R.parked) < 0.3, at.toArray().map((n) => Number(n.toFixed(2)))];
  });

  await ask('one word, and he walks on by himself', () => {
    mount();
    adv(0.3, GO);
    hush();
    let [off, metres, fastest] = [0, 0, 0];
    for (let i = 0; i < 700 && !found.has('loose reins'); i++) {
      adv(0.25, NONE);
      metres += D.speed * 0.25;
      fastest = Math.max(fastest, D.speed * 3.6);
      off = Math.max(off, roadEdge(D.horse.x, D.horse.z));
    }
    return [found.has('loose reins') && off < 0.6 && fastest < 10, { metres: Math.round(metres), off: off.toFixed(2), fastest: fastest.toFixed(1) }];
  });
  await ask('at a trot', () => { mount(); let fastest = 0; for (let i = 0; i < 32; i++) { adv(0.25, GO); fastest = Math.max(fastest, D.speed * 3.6); } return [fastest > 14 && fastest < 19.5, fastest.toFixed(1)]; });
  await ask('whoa', () => { const from = { ...D.sleigh }; adv(4, WHOA); const stopped = away(from, D.sleigh); return [D.isStanding && stopped > 2 && stopped < 12, stopped.toFixed(1)]; });
  await ask('holding him longer moves nothing, a second word a few steps back', () => {
    mount();
    adv(2, GO);
    adv(5, WHOA);
    const stood = { ...D.sleigh };
    adv(4, WHOA);
    const crept = away(stood, D.sleigh);
    adv(0.5, NONE);
    adv(12, WHOA);
    const back = away(stood, D.sleigh);
    return [crept < 0.02 && back > 1.5 && back < 3.2, { crept: crept.toFixed(2), back: back.toFixed(1) }];
  });
  await ask('whatever one does, he runs into nothing, and the shafts stay on him', () => {
    let [hits, sharpest, deepest] = [0, 0, 0];
    for (const steer of [1, -1, 0.5, -0.5]) {
      mount();
      for (let i = 0; i < 60; i++) {
        adv(0.25, { ...GO, steer: i % 20 < 14 ? steer : 0 });
        hits += touches() ? 1 : 0;
        sharpest = Math.max(sharpest, bend());
        deepest = Math.max(deepest, deepInSpruce());
      }
    }
    return [hits === 0 && sharpest < 40 && deepest < 0.6, { hits, sharpest: Math.round(sharpest), deepest: deepest.toFixed(2) }];
  });
  await ask('nobody gets stuck for good', () => {
    let longest = 0;
    for (const seed of [3, 7, 11]) {
      mount();
      let [turn, still] = [seed, 0];
      for (let i = 0; i < 160; i++) {
        if (i % 8 === 0) turn = (turn * 137 + 71) % 256;
        const from = { ...D.horse };
        adv(0.25, { ...GO, steer: turn / 128 - 1 });
        still = away(from, D.horse) < 0.02 && !D.isRefusing ? still + 0.25 : 0;
        longest = Math.max(longest, still);
      }
    }
    return [longest < 6, longest];
  });

  await ask('the keys of a car', () => {
    mount();
    const a = harmakyla;
    const press = (code) => dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
    const station = a.radio.chosen;
    for (const code of ['KeyL', 'KeyV', 'KeyK', 'KeyT', 'KeyH']) { press(code); adv(0.2, NONE); }
    hush();
    return [!a.headlights && !a.wipers.areMoving && !a.chauffeur.isDriving && R.isHeld && R.told.has('neighs') && a.radio.chosen === station, { lights: a.headlights, wipers: a.wipers.areMoving, muri: a.chauffeur.isDriving }];
  });
  await ask('back to the road', () => { mount(); const { x, z, heading } = D.sleigh; goTo(x + Math.cos(heading) * 9, z - Math.sin(heading) * 9, heading + 1); const off = roadEdge(D.sleigh.x, D.sleigh.z); harmakyla.rescue(); adv(0.2, NONE); return [off > 3 && roadEdge(D.sleigh.x, D.sleigh.z) < 0.5 && R.isHeld, off.toFixed(1)]; });
  await ask('he stops at the pub, once', () => {
    mount();
    const { gate } = houses.find(({ id }) => id === 'korts');
    const metres = Array.from({ length: Math.floor(K.round.length) }, (_, m) => m).sort((p, q) => away(K.spotAt(p, 1.25), gate) - away(K.spotAt(q, 1.25), gate))[0];
    const { x, z, heading } = K.spotAt(metres - 22, 1.25);
    goTo(x, z, heading);
    for (let i = 0; i < 80 && !found.has('usual stop'); i++) adv(0.25, GO);
    adv(3.2, GO);
    const stood = D.speed;
    const line = said();
    for (let i = 0; i < 48; i++) adv(0.25, GO);
    return [found.has('usual stop') && stood < 0.05 && D.speed > 2, { stood, line, then: D.speed.toFixed(1) }];
  });
  await ask('a parcel by horse', () => {
    mount();
    const a = harmakyla;
    const { game } = a;
    const before = game.remaining;
    const { gate } = game.target.marker.house;
    goTo(gate.x, gate.z, 0);
    for (let i = 0; i < 60 && game.remaining === before; i++) adv(0.25, WHOA);
    return [game.remaining === before - 1 && found.has('parcel by horse'), { before, after: game.remaining, line: said() }];
  });

  await ask('nothing that is meant for a car comes to a horse', async () => {
    const a = harmakyla;
    const { stories: { eksitaja, nightShop }, game } = a;
    mount();
    const index = 680;
    const { x, z } = mainRoad.samples[index];
    const next = mainRoad.samples[index + 4];
    goTo(x, z, Math.atan2(next.x - x, next.z - z));
    Object.defineProperty(game, 'progress', { configurable: true, get: () => 5 });
    eksitaja.hasMet = false;
    for (let i = 0; i < 48; i++) adv(0.25, GO);
    const isAstray = Boolean(eksitaja.stretch);
    delete game.progress;
    const { front } = houses.find(({ id }) => id === 'kauplus');
    goTo(nightShop.x + front.x * 3.5, nightShop.z + front.z * 3.5, 0);
    adv(4, NONE);
    const { canServe } = nightShop;
    return [!isAstray && canServe && !nightShop.isServing && R.isHeld, { isAstray, canServe }];
  });

  await page.evaluate(() => {
    mount();
    const a = harmakyla;
    const car = { ...R.parked };
    for (let i = 0; i < 40; i++) adv(0.25, GO);
    const gone = away(D.sleigh, car);
    adv(4, WHOA);
    const atOnce = a.deeds.atHand?.says[1];
    adv(3.5, NONE);
    Object.assign(globalThis, { car, gone, atOnce, button: a.deeds.atHand?.says[1] });
    a.deeds.do();
  });
  await curtain();
  await ask('hand back', () => {
    const a = harmakyla;
    adv(1.5, STOP);
    const inSleigh = K.rig.owner.root.parent === K.rig.sleigh.root;
    return [!atOnce && button === 'Hand back the reins' && gone > 20 && !R.isHeld && away(a.physics, car) < 0.3 && a.headlights === car.headlights && a.car.occupants.cab.visible && inSleigh && K.isBesideCar, { button, gone: Math.round(gone), line: said() }];
  });
  await ask('a saved round is one in the car', () => { mount(); adv(8, GO); const saved = harmakyla.roundSoFar(); return [away(saved, R.parked) < 0.01 && away(saved, D.sleigh) > 15, away(saved, D.sleigh).toFixed(0)]; });
  await page.evaluate(() => { harmakyla.render(); });
  await shot('reins');

  // The garage comes last, because there one stays indoors.
  for (const [name, leave] of [['a new round', 'newRound'], ['another evening', 'changeEvening'], ['the wardrobe', 'openWardrobe'], ['the garage', 'openGarage']]) {
    await page.evaluate((leave) => { mount(); adv(3, GO); globalThis.car = { ...R.parked }; harmakyla[leave](); }, leave);
    await ask(name, () => {
      const { physics, game, car: { occupants } } = harmakyla;
      const isOver = !R.isHeld && !game.isByHorse && !document.body.classList.contains('at-reins') && !physics.grid.near(car.x, car.z).includes(R.carBody);
      return [isOver && car.x > 0 && occupants.cab.visible && K.rig.owner.root.parent === K.rig.sleigh.root && K.rig.owner.material === K.rig.wool, away(physics, car).toFixed(1)];
    });
    await page.evaluate(() => { if (harmakyla.wardrobe.isOpen) harmakyla.wardrobe.close(); });
  }
};
