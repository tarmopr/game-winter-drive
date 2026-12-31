import { setup, visitGarage } from '../helpers.mjs';

// Leena at the beach, three children in a fort at Kivi, and the ski that both of them need.
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`SKI ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  const curtain = () => page.waitForFunction(() => !harmakyla.indoors.isMoving);
  await setup(page, { hud: true, drive: false });
  await page.evaluate(async () => {
    const a = harmakyla;
    a.begin();
    a.wildlife.wait = 1e9;
    const { FORT } = await import('/js/snowFort.js');
    const { nearestRoad } = await import('/js/layout.js');
    Object.assign(globalThis, { a, O: a.stories.oneSki });
    globalThis.said = () => document.querySelector('#say-en').textContent;
    globalThis.hush = () => { a.game.messageUntil = 0; };
    globalThis.goFar = () => { at(0, 500); hush(); adv(1); };
    globalThis.toLeena = () => { const { x, z } = O.leena.berth; a.placeCar(x - 6, z + 1, 1.7); hush(); };
    globalThis.toFort = () => { const { x, z } = nearestRoad(FORT.x, FORT.z); a.placeCar(x, z, 2.2); hush(); };
    globalThis.waitFor = (isTrue, seconds = 40) => { for (let t = 0; t < seconds && !isTrue(); t += 0.25) adv(0.25); return Boolean(isTrue()); };
    globalThis.offersDeed = (seconds = 12) => { waitFor(() => { hush(); return O.deed; }, seconds); return O.deed?.says[1] ?? null; };
    globalThis.quiet = () => waitFor(() => !O.talk.isGoing && !O.flight);
    globalThis.startAgain = () => { a.album.found.delete('one ski'); a.surprises.found.delete('one ski'); a.album.waiting.length = 0; O.reset(); goFar(); };
    globalThis.fetchSki = () => { toLeena(); waitFor(() => O.hasMet) && quiet(); toFort(); offersDeed(); O.deed.does(); return waitFor(() => O.ski === 'car') && quiet(); };
    globalThis.bringSki = () => { fetchSki(); toLeena(); offersDeed(); O.deed.does(); return waitFor(() => O.offer.isOpen || (O.isDone && !O.isAtBeach), 60); };
  });

  say('she waits at the beach, solid, with one wheel in the snow', await page.evaluate(() => { toLeena(); adv(0.3); return O.leena.root.visible && O.leena.machine.root.rotation.z > 0 && a.physics.grid.near(O.leena.body.x, O.leena.body.z).includes(O.leena.body); }));
  say('she says what is missing, and where it is', await page.evaluate(() => waitFor(() => O.hasMet) && waitFor(() => /Kivi/.test(said()), 20)), await page.evaluate(() => said()));
  await page.evaluate(() => a.render());
  await shot('leena');
  say('without the ski there is nothing to do for her', await page.evaluate(() => quiet() && offersDeed(4) === null));
  say('she does not wait for a horn', await page.evaluate(() => { quiet(); hush(); a.honk(); return /waiting for the ice/.test(said()); }));
  say('the second honk is for the sauna', await page.evaluate(() => { quiet(); hush(); adv(3); quiet(); hush(); a.honk(); adv(2); return a.horn.heard.has('ranna'); }));

  say('and nobody at the sauna talked into it', await page.evaluate(() => { a.stories.saunaVisit.askedFrom = null; toLeena(); const isLeena = []; for (let t = 0; t < 6; t += 0.25) { adv(0.25); if (O.hasTheFloor) isLeena.push(/^$|Leena/.test(document.querySelector('#say-et').textContent) && !a.choice.isOpen); } quiet(); hush(); return isLeena.every(Boolean); }));

  say('the fort asks for a password', await page.evaluate(() => { toFort(); return waitFor(() => /Password/.test(said()), 20); }));
  await page.evaluate(() => a.render());
  await shot('fort');
  say('Muri knows it', await page.evaluate(() => offersDeed()) === 'Muri says the password');
  say('and the ski comes flying', await page.evaluate(() => { O.deed.does(); const isFlying = waitFor(() => O.flight, 30); return isFlying && O.flying.visible && !O.fort.ski.visible; }));
  say('it rides on the car, and the flag on a broom', await page.evaluate(() => waitFor(() => O.ski === 'car') && O.aboard.visible && !O.flying.visible && O.fort.broom.visible));
  await page.evaluate(() => a.render());
  await shot('aboard');
  say('it is still there after a break', await page.evaluate(() => {
    const kept = O.save();
    O.reset();
    const isBack = O.ski === 'mast';
    O.restore(kept);
    return isBack && O.ski === 'car' && O.hasMet;
  }));
  say('the sauna behind her waits until she has it', await page.evaluate(() => { toLeena(); const offered = new Set(); for (let t = 0; t < 8; t += 0.25) { hush(); adv(0.25); hush(); offered.add(a.choice.isOpen ? 'a question' : a.deeds.atHand?.says[1]); } offered.delete(undefined); return [...offered].join(); }) === "Leena's ski");
  say('it fits', await page.evaluate(() => { const says = offersDeed(); a.deeds.do(); return says === "Leena's ski" && waitFor(() => O.ski === 'machine') && !O.aboard.visible && O.leena.machine.root.rotation.z === 0 && a.surprises.found.has('one ski'); }));
  say('she offers the machine', await page.evaluate(() => waitFor(() => O.offer.isOpen) && a.choice.isOpen));
  await page.evaluate(() => a.render());
  await shot('offer');
  await page.evaluate(() => a.choice.pick(0));
  await curtain();
  say('one can ride off at once', await page.evaluate(() => { adv(0.5); return a.car.car.id === 'külgkorv' && !O.isAtBeach && !O.leena.root.visible && !a.physics.grid.near(O.leena.body.x, O.leena.body.z).includes(O.leena.body); }));
  await page.evaluate(() => a.render());
  await shot('saddle');
  const garage = await visitGarage(page);
  say('the machine stands in the garage, and on the road again afterwards', garage.isRight, garage.report);

  say('the machine can wait in the garage', await page.evaluate(() => {
    startAgain();
    if (!bringSki()) return false;
    a.choice.pick(1);
    adv(1);
    const isStillThere = O.isAtBeach;
    goFar();
    return isStillThere && !O.isAtBeach && !a.choice.isOpen;
  }));
  say('driving off means the garage as well', await page.evaluate(() => {
    startAgain();
    bringSki();
    adv(3, { steer: 0, throttle: -1, brake: 1, handbrake: false, look: 0 });
    return !O.offer.isOpen && !a.choice.isOpen && /give directions/.test(said());
  }));
  say('whoever comes to the fort first may pass, and the ski stays', await page.evaluate(() => { startAgain(); toFort(); offersDeed(); O.deed.does(); return waitFor(() => /hands off the mast/.test(said()), 20) && quiet() && O.ski === 'mast'; }));
  say('and is not asked again on the way back', await page.evaluate(() => { goFar(); toFort(); return offersDeed(6) === null; }));
  say('and is handed over to whoever has heard about it', await page.evaluate(() => { goFar(); return fetchSki(); }));
  say('the children hush whoever honks', await page.evaluate(() => { quiet(); hush(); a.honk(); return /seconds of quiet/.test(said()); }));
  say('from then on the flag flies from the broom, and nobody waits at the beach', await page.evaluate(() => { a.album.found.add('one ski'); O.reset(); return !O.isAtBeach && O.fort.broom.visible && O.attraction === null; }));
};
