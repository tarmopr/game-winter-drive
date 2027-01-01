import { setup } from '../helpers.mjs';

// Rein's car park for men of straw: who stands there, the fourteenth, heads that only turn while nobody looks, and skittles.
export default async (page, shot) => {
  const say = (name, ok) => console.log(`PARK ${ok === true ? 'ok' : 'BAD'} ${name} ${ok === true ? '' : JSON.stringify(ok)}`);
  await setup(page, { hud: true, drive: false, traffic: false });
  await page.evaluate(async () => {
    const a = harmakyla;
    const { toomas, carPark } = a.stories;
    const { houses } = await import('/js/layout.js');
    const { Vector3 } = await import('three');
    const { breakables } = await import('/js/colliders.js');
    const h = houses.find(({ id }) => id === 'lounatalu');
    Object.assign(globalThis, { a, toomas, MOST_THOUSANDS: 380, carPark, parking: carPark.parking, found: a.surprises.found, heard: [], across: Math.atan2(h.right.x, h.right.z), Vector3, breakables });
    a.begin();
    a.setHalted(false);
    a.wildlife.wait = 1e9;
    a.evenings.evening.aboard = [];
    a.game.delivered.add(h.id);
    const tell = a.game.say.bind(a.game);
    a.game.say = (estonian, english, ...rest) => { heard.push(english); tell(estonian, english, ...rest); };
    globalThis.hasHeard = (words) => heard.some((line) => line.includes(words));
    globalThis.spot = (x, out) => ({ x: h.x + h.right.x * x + h.front.x * out, z: h.z + h.right.z * x + h.front.z * out });
    globalThis.standsAt = (x, out, turn = 0) => { const { x: atX, z } = spot(x, out); a.placeCar(atX, z, across + turn); adv(0.1); };
    globalThis.inDrive = () => standsAt(-11.9, 2, -Math.PI / 2);
    globalThis.until = (isDone, most = 40) => { for (let i = 0; i < most * 10 && !isDone(); i++) { a.game.messageUntil = Math.min(a.game.messageUntil, a.time + 1.5); if (a.choice.isOpen) a.choice.close(); adv(0.1); } return Boolean(isDone()); };
    globalThis.seat = () => { a.stroll.stop(); toomas.reset(); Object.assign(toomas, { times: 2, isInCar: true, hasReadNote: true, hasHeardWhy: true }); toomas.sitInCar(); };
    globalThis.isOffered = () => a.deeds.atHand?.says[1] === 'Park Toomas';
    globalThis.emptyPark = () => { a.album.found.delete('fourteen'); found.delete('fourteen'); carPark.reset(); a.breakables.reset(); };
    globalThis.start = () => { emptyPark(); seat(); inDrive(); until(isOffered, 10); a.deeds.do(); return a.stroll.act === parking; };
    globalThis.fallen = () => carPark.men.filter(({ piece }) => piece.isBroken).length;
    globalThis.onGrid = ({ solids: [solid] }) => a.physics.grid.near(solid.x, solid.z).includes(solid);
    globalThis.turned = () => carPark.men.filter(({ head }) => Math.abs(head) > 0.3).length;
  });

  say('nobody stands there before the first one has been passed on', await page.evaluate(() => { inDrive(); adv(1); return (!carPark.isThere && !carPark.men.some(({ piece }) => onGrid(piece))) || { isThere: carPark.isThere }; }));
  say('a tree that comes down there crushes nobody who is not there', await page.evaluate(() => {
    const [{ piece }] = carPark.men;
    a.breakables.crushUnder({ heading: 0, isOver: (solid) => solid === piece.solids[0] });
    return !piece.isBroken;
  }));
  say('they do not turn up while somebody stands in the yard', await page.evaluate(() => { a.album.found.add('tahma-toomas'); adv(2); return !carPark.isThere; }));
  say('thirteen stand there once one has been away, and one place is free', await page.evaluate(() => {
    at(0, 100); adv(1);
    standsAt(-4, 10.8); adv(1);
    const present = carPark.men.filter(({ piece }) => onGrid(piece)).length;
    return (carPark.isThere && carPark.root.visible && present === 13 && !onGrid(carPark.free.piece) && carPark.signPieces.every(onGrid) && until(() => hasHeard('almost full tonight'), 10)) || { present, heard };
  }));
  say('all of them together cost less than a second car', await page.evaluate(() => {
    const { info } = a.renderer;
    const cost = () => { a.render(); const { autoReset } = info; info.autoReset = false; info.reset(); a.render(); info.autoReset = autoReset; return info.render.triangles / 1000; };
    standsAt(-6, 11);
    const withThem = cost();
    carPark.root.visible = false;
    const more = withThem - cost();
    carPark.root.visible = true;
    return more < MOST_THOUSANDS || { more };
  }));
  say('without a man of straw there is nothing to park', await page.evaluate(() => { toomas.reset(); inDrive(); adv(2); return carPark.deed === null; }));
  say('with one in the back somebody mentions the place', await page.evaluate(() => { carPark.reset(); seat(); at(0, 100); return until(() => hasHeard('thirteen of them stand'), 20); }));
  say('he can be parked from wherever the free place is seen', await page.evaluate(() => {
    const places = [[-11.9, 2, -Math.PI / 2], [-4, 10.8, 0], [5, 10.4, Math.PI]];
    const refused = places.filter((place) => { carPark.reset(); standsAt(...place); return !until(isOffered, 6); });
    return refused.length === 0 || { refused };
  }));
  say('whoever stands on the free place is told so', await page.evaluate(() => {
    carPark.reset(); carPark.said.add('rumour'); heard.length = 0;
    standsAt(1.3, 9.6);
    return (until(() => hasHeard('standing in front of it'), 8) && !isOffered()) || { heard };
  }));
  say('nothing is offered before his note has been read', await page.evaluate(() => {
    carPark.reset(); toomas.hasReadNote = false; inDrive(); adv(3);
    const { deed } = carPark;
    toomas.hasReadNote = true;
    return deed === null;
  }));
  say('the well keeps quiet while somebody may be parked', await page.evaluate(() => { carPark.reset(); inDrive(); until(() => carPark.deed, 6); return Boolean(carPark.deed) && !a.stories.wells.isWelcomeToAsk; }));
  say('not while a parcel is due there', await page.evaluate(() => { a.game.delivered.delete('lounatalu'); adv(1.5); const { deed } = carPark; a.game.delivered.add('lounatalu'); return deed === null; }));

  for (const [name, width, height] of [['wide', 960, 540], ['upright', 390, 844]]) {
    await page.setViewportSize({ width, height });
    say(`the fourteenth is carried to his place, and then all of them look: ${name}`, await page.evaluate(() => {
      heard.length = 0;
      const isGoing = start();
      const wasCarried = until(() => toomas.root.visible && toomas.root.parent === a.scene, 2);
      until(() => parking.act === parking.stare);
      adv(0.3);
      a.render();
      const inPicture = (point) => { const { x, y } = new Vector3().copy(point).project(a.camera); return Math.abs(x) < 1 && Math.abs(y) < 1; };
      const { free, men, crowd } = carPark;
      const seen = men.filter(({ face }) => inPicture(face)).length;
      const { x, z } = a.camera.position;
      const facing = men.filter((man) => Math.cos(Math.atan2(x - man.x, z - man.z) - man.heading - man.head) > 0.5).length;
      const lines = ['Place fourteen', 'season ticket', 'counted the heads'].filter((line) => !hasHeard(line));
      return (isGoing && wasCarried && carPark.isFull && !toomas.isInCar && !toomas.root.visible && onGrid(free.piece) && carPark.signs.pancakes.visible && crowd.places[free.index].looks && inPicture(free.face) && seen > 7 && facing === 14 && lines.length === 0 && found.has('fourteen')) || { isGoing, wasCarried, seen, facing, lines };
    }));
    await shot(name);
    say(`and one is back in the car: ${name}`, await page.evaluate(() => (until(() => !a.stroll.isGoing, 10) && a.isAtTheWheel && carPark.deed === null)));
  }
  await page.setViewportSize({ width: 960, height: 540 });
  say('a fresh press cuts the stare short', await page.evaluate(() => {
    start();
    until(() => parking.act === parking.stare);
    adv(1.5);
    const wasGoing = a.stroll.isGoing;
    a.keys.add('enter'); adv(0.2); a.keys.delete('enter');
    return (wasGoing && !a.stroll.isGoing) || { wasGoing };
  }));
  say('whoever is called away keeps him', await page.evaluate(() => {
    start(); adv(1.5);
    a.stroll.stop();
    return (toomas.isInCar && toomas.root.parent === a.car.body && !carPark.isFull) || { isInCar: toomas.isInCar, isFull: carPark.isFull };
  }));
  say('called away after he has been paid for, he stays', await page.evaluate(() => {
    start();
    until(() => parking.act === parking.walkOff);
    a.stroll.stop();
    return (!toomas.isInCar && carPark.isFull) || { isInCar: toomas.isInCar, isFull: carPark.isFull };
  }));
  say('and it counts, although nobody looked back', await page.evaluate(() => {
    start();
    until(() => parking.act === parking.walkOff);
    a.stroll.stop();
    adv(0.5);
    return found.has('fourteen');
  }));
  say('the lamps are as they were before', await page.evaluate(() => {
    a.headlights = true;
    start();
    const wereOff = !a.headlights;
    a.stroll.stop();
    return (wereOff && a.headlights) || { wereOff };
  }));
  say('a season ticket lasts until the next evening', await page.evaluate(() => {
    emptyPark();
    const before = carPark.isFull;
    a.album.found.add('fourteen'); carPark.reset();
    const after = carPark.isFull && onGrid(carPark.free.piece);
    emptyPark();
    return (!before && after) || { before, after };
  }));
  say('the fourteenth and whoever has fallen are still so after a break', await page.evaluate(() => {
    emptyPark(); carPark.fill(carPark.men[3].looks);
    const [{ piece }] = carPark.men;
    a.physics.grid.remove(piece.solids[0]);
    a.breakables.bringDown(piece, { x: 0, z: 0, vx: 0, vz: -3 });
    const [saved, broken] = JSON.parse(JSON.stringify([carPark.save(), a.breakables.save()]));
    const { looks } = carPark.free;
    emptyPark();
    const isEmpty = !carPark.isFull && !piece.isBroken;
    carPark.restore(saved); a.breakables.restore(broken);
    return (isEmpty && carPark.isFull && carPark.free.looks === looks && piece.isBroken && carPark.crowd.places[0].isLying) || { saved, isEmpty };
  }));

  say('heads turn while nobody looks, and not before', await page.evaluate(() => {
    emptyPark(); toomas.reset();
    heard.length = 0;
    const see = (x, out, toX, toOut, seconds) => { const [from, to] = [spot(x, out), spot(toX, toOut)]; look(from.x, a.physics.y + 1.6, from.z, to.x, a.physics.y + 1, to.z, 60); a.camera.updateMatrixWorld(); for (let i = 0; i < seconds * 10; i++) carPark.keepEyeOnThem(0.1); return turned(); };
    const atFirst = see(-5, 10.5, 6, 10.5, 2);
    const unseen = see(-5, 10.5, -30, 10.5, 2);
    standsAt(18, 11);
    const whileSeen = turned() - see(-5, 10.5, 6, 10.5, 2);
    a.game.messageUntil = 0;
    see(-5, 10.5, 6, 10.5, 0.2);
    return (atFirst === 0 && unseen > 6 && whileSeen === 0 && hasHeard('the other way before')) || { atFirst, unseen, whileSeen, heard };
  }));
  say('a car that goes along a row takes all of it with it, and hardly slows down', await page.evaluate(() => {
    carPark.reset(); found.delete('skittles');
    standsAt(-6.5, 13.4);
    adv(4);
    const speeds = [];
    let most = 0;
    for (let i = 0; i < 60 && !found.has('skittles'); i++) { adv(0.1, { steer: 0, throttle: 1, brake: 0, look: 0 }); most = Math.max(most, fallen()); speeds.push(Math.hypot(a.physics.vx, a.physics.vz)); }
    return (found.has('skittles') && most === 7 && Math.min(...speeds.slice(30)) > 2) || { most, slowest: Math.min(...speeds.slice(30)) };
  }));
  await shot('skittles');
  say('one push is enough for the row', await page.evaluate(() => {
    carPark.reset(); a.breakables.reset(); found.delete('skittles');
    inDrive();
    const { piece } = carPark.men[0];
    a.physics.grid.remove(piece.solids[0]);
    a.breakables.bringDown(piece, { x: 0, z: 0, vx: Math.sin(across) * 3, vz: Math.cos(across) * 3 });
    let most = 0;
    for (let i = 0; i < 120 && !found.has('skittles'); i++) { adv(0.1); most = Math.max(most, fallen()); }
    return found.has('skittles') || { most };
  }));
  say('he falls as slowly the second time as the first', await page.evaluate(() => {
    const { piece } = carPark.free;
    const falls = () => {
      carPark.reset(); a.breakables.reset(); carPark.fill(carPark.free.looks); inDrive();
      a.physics.grid.remove(piece.solids[0]);
      a.breakables.bringDown(piece, { x: 0, z: 0, vx: 0, vz: -2 });
      let lasts = 0;
      while (!piece.body.isResting && lasts < 200) { a.breakables.update(1 / 30); lasts++; }
      carPark.breakables.mend(piece);
      return lasts;
    };
    const times = [falls(), falls(), falls()];
    return (times[0] > 8 && Math.max(...times) - Math.min(...times) <= 1) || { times };
  }));
  say('straw takes no fence and no tree with it', await page.evaluate(() => {
    carPark.reset(); a.breakables.reset(); inDrive();
    for (const { piece } of carPark.men.slice(0, 7)) {
      a.physics.grid.remove(piece.solids[0]);
      a.breakables.bringDown(piece, { x: 0, z: 0, vx: -a.stories.carPark.men[0].x, vz: 0, heading: across - Math.PI / 2 });
    }
    adv(3);
    const others = breakables.filter((piece) => piece.isBroken && piece.kind !== 'strawMan' && piece.kind !== 'parkingSign').map(({ kind }) => kind);
    return others.length === 0 || { others };
  }));
  say('nothing stands in the way of a car where nobody stands', await page.evaluate(() => {
    const [man] = carPark.men;
    carPark.reset(); a.breakables.reset();
    a.physics.grid.remove(man.piece.solids[0]);
    a.breakables.bringDown(man.piece, { x: 0, z: 0, vx: 0, vz: -3 });
    const saved = JSON.parse(JSON.stringify(a.breakables.save()));
    a.breakables.reset(); a.mode.choose('quiet'); carPark.reset();
    a.breakables.restore(saved); a.breakables.reset();
    const isSolid = onGrid(man.piece);
    a.mode.choose('everything'); carPark.reset();
    return !isSolid;
  }));
  say('a delivery can be paid for, whatever was broken there', await page.evaluate(() => {
    const kinds = [...new Map(breakables.filter(({ house, strength }) => house && strength < Infinity).map((piece) => [piece.kind, piece])).values()];
    const silent = [];
    const earn = a.purse.earn.bind(a.purse);
    a.purse.earn = (cents, news) => { if (cents || typeof news !== 'string') silent.push(news ?? 'nothing'); };
    for (const { kind, house } of kinds) { a.breakables.upset.clear(); a.breakables.upset.set(house, kind); a.tips.give(house); if (silent.at(-1) === 'nothing') silent[silent.length - 1] = kind; }
    a.purse.earn = earn;
    return (kinds.length > 8 && silent.length === 0) || { silent, kinds: kinds.length };
  }));
  say('the paper does not count straw', await page.evaluate(() => {
    carPark.reset(); a.breakables.reset();
    const { breakages } = a.news.counts;
    const { piece } = carPark.men[0];
    a.physics.grid.remove(piece.solids[0]);
    a.breakables.bringDown(piece, { x: 0, z: 0, vx: 0, vz: -3 });
    return piece.isBroken && a.news.counts.breakages === breakages;
  }));
  say('honking there is answered from the door, once', await page.evaluate(() => {
    a.game.delivered.add('lounatalu'); a.breakables.reset(); carPark.reset(); heard.length = 0; standsAt(-3, 10.8); until(() => a.stories.yards.mayAnswer, 10);
    const answers = [carPark.hearHorn(), Boolean(carPark.attraction), carPark.hearHorn()];
    return (answers[0] && answers[1] && !answers[2] && hasHeard('No honking')) || { answers, heard };
  }));
  say('they get up again, but not while somebody looks or stands there', await page.evaluate(() => {
    carPark.reset(); a.breakables.reset();
    inDrive();
    const [man] = carPark.men;
    a.physics.grid.remove(man.piece.solids[0]);
    a.breakables.bringDown(man.piece, { x: 0, z: 0, vx: 0, vz: -3 });
    adv(3);
    const watch = (isLookedAt) => { const to = isLookedAt ? spot(6, 12) : spot(-30, 12); const from = spot(-6, 11); look(from.x, a.physics.y + 1.6, from.z, to.x, a.physics.y + 1, to.z, 60); a.camera.updateMatrixWorld(); for (let i = 0; i < 90; i++) carPark.keepEyeOnThem(0.1); return man.piece.isBroken; };
    const liesWhileSeen = watch(true);
    const liesUnseen = watch(false);
    return (liesWhileSeen && !liesUnseen && onGrid(man.piece)) || { liesWhileSeen, liesUnseen };
  }));
  say('fallen signs are put up while one is away', await page.evaluate(() => {
    const sign = carPark.signPieces.at(-1);
    a.physics.grid.remove(sign.solids[0]);
    a.breakables.bringDown(sign, { x: 0, z: 0, vx: 1, vz: 0 });
    const wasBroken = sign.isBroken;
    at(0, 100); adv(1);
    return (wasBroken && !sign.isBroken && onGrid(sign)) || { wasBroken };
  }));
  say('whoever wants no strangers has an empty yard', await page.evaluate(() => { a.mode.choose('quiet'); at(0, 100); adv(1); const { isThere } = carPark; a.mode.choose('everything'); return !isThere; }));
};
