import { setup, visitGarage } from '../helpers.mjs';

// The car in Õie's yard, its frozen doors, and the evening of 1987 that comes on at exactly 88.
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`EILNE ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  const curtain = () => page.waitForFunction(() => !harmakyla.indoors.isMoving);
  await setup(page, { hud: true, drive: false });
  await page.evaluate(() => {
    const a = harmakyla;
    a.begin();
    a.wildlife.wait = 1e9;
    const Y = a.stories.yesterdaysCar;
    Object.assign(globalThis, { a, Y, T: a.stories.villageTime });
    globalThis.said = () => document.querySelector('#say-en').textContent;
    globalThis.hush = () => { a.game.messageUntil = 0; };
    globalThis.goFar = () => { at(0, 500); hush(); adv(1); };
    globalThis.toYard = () => { const { x, z } = Y.waiting.berth; a.placeCar(x - 6, z + 1, 1.7); hush(); };
    globalThis.waitFor = (isTrue, seconds = 40) => { for (let t = 0; t < seconds && !isTrue(); t += 0.25) adv(0.25); return Boolean(isTrue()); };
    globalThis.quiet = () => waitFor(() => !Y.talk.isGoing);
    globalThis.awaitDeed = () => { waitFor(() => { if (!Y.talk.isGoing) hush(); return Y.deed; }); return Y.deed?.says[1] ?? null; };
    globalThis.startAgain = () => { a.garage.handOver('punane'); a.album.found.add('answer'); for (const { found } of [a.album, a.surprises]) found.delete('yesterday'); a.album.waiting.length = 0; Y.reset(); goFar(); toYard(); };
    globalThis.pullThrice = () => { for (let i = 0; i < 3; i++) { if (!awaitDeed()) return false; Y.deed.does(); } return waitFor(() => a.surprises.found.has('yesterday'), 10); };
    // The car goes at this many km/h along the southern straight, whatever its engine thinks of it.
    globalThis.driveAt = (kmh, seconds) => {
      at(0, 430);
      const { physics } = a;
      for (let t = 0; t < seconds; t += 1 / 60) {
        const speed = kmh / 3.6;
        Object.assign(physics, { vx: Math.sin(physics.yaw) * speed, vz: Math.cos(physics.yaw) * speed });
        a.advance(1 / 60);
      }
      Object.assign(physics, { vx: 0, vz: 0 });
    };
  });

  say('Õie sweeps a car, and sends one away from it', await page.evaluate(() => { toYard(); return waitFor(() => /Do not touch/.test(said())) && !Y.isGiven; }), await page.evaluate(() => said()));
  say('before her letters have come nobody gets to the door', await page.evaluate(() => { quiet(); hush(); adv(8); return !Y.deed; }));
  say('and she does not wait for a horn', await page.evaluate(() => { quiet(); hush(); a.honk(); return /thought it was him/.test(said()); }));
  say('once she has answered Uno, the car is free', await page.evaluate(() => { startAgain(); return waitFor(() => /yes to Uno|frozen shut/.test(said())) && awaitDeed(); }) === 'Pull the door');
  await page.evaluate(() => a.render());
  await shot('door');
  say('the third pull opens it', await page.evaluate(() => { Y.deed.does(); awaitDeed(); Y.deed.does(); const isShut = !Y.isOpen; awaitDeed(); Y.deed.does(); return isShut && waitFor(() => a.surprises.found.has('yesterday'), 10); }));
  say('nobody speaks of the garage before she has', await page.evaluate(() => { adv(0.5); return !a.game.isTalking || !/garage|Eilne|Yesterday's/.test(said()); }), await page.evaluate(() => said()));
  say('the hen that was missing sits inside', await page.evaluate(() => waitFor(() => /looking for her since yesterday/.test(said()))));
  await page.evaluate(() => a.render());
  await shot('open');
  say('she offers the car', await page.evaluate(() => waitFor(() => { if (!Y.talk.isGoing) hush(); return Y.offer.isOpen; }) && a.choice.isOpen));
  await page.evaluate(() => a.choice.pick(0));
  await curtain();
  say('one can drive off at once', await page.evaluate(() => { adv(0.5); return a.car.car.id === 'eilne' && !Y.isThere && !Y.waiting.root.visible; }));
  const garage = await visitGarage(page);
  say('it stands in the garage, and on the road again afterwards', garage.isRight, garage.report);
  say('the car can wait in the garage', await page.evaluate(() => {
    startAgain();
    if (!pullThrice() || !waitFor(() => { if (!Y.talk.isGoing) hush(); return a.choice.isOpen; })) return false;
    a.choice.pick(1);
    adv(1);
    goFar();
    return !Y.isThere && !a.choice.isOpen;
  }));
  say('a neighbour at the door has Õie to themselves', await page.evaluate(() => {
    startAgain();
    const { hosts } = a.stories.traffic;
    const { isAtDoor } = hosts;
    hosts.isAtDoor = (id) => id === 'vana' || isAtDoor.call(hosts, id);
    adv(0.5);
    const isIn = Y.waiting.isKeeperIn && !Y.deed;
    hosts.isAtDoor = isAtDoor;
    return isIn;
  }));

  say('at the house she calls from the yard', await page.evaluate(() => { startAgain(); return /by the car/.test(a.surprises.newsAt({ id: 'vana' })[1]); }));
  say('and on a later evening she tells of the cat', await page.evaluate(() => { for (const { found } of [a.album, a.surprises]) found.add('yesterday'); a.album.waiting.length = 0; Y.reset(); a.stories.postman.wasSettled = true; return /swept the cat/.test(a.surprises.newsAt({ id: 'vana' })[1]); }));
  say('whoever fetches it from the garage does not find a second one', await page.evaluate(() => { startAgain(); if (!pullThrice()) return false; waitFor(() => { if (!Y.talk.isGoing) hush(); return a.choice.isOpen; }); a.choice.pick(1); a.garage.handOver('eilne'); adv(0.5); return !Y.isThere; }));
  say('a delivery in the magic hour does not move the clock past one', await page.evaluate(() => { const { game } = T; T.reset(); T.strikeMidnight(150); T.game = { progress: 5 }; for (let i = 0; i < 30; i++) T.update(1); const { hours } = T; T.game = game; T.reset(); return hours < 24.3; }));

  await page.evaluate(() => { goFar(); hush(); a.garage.handOver('eilne'); });
  say('at 86 and at 91 nothing happens', await page.evaluate(() => { driveAt(86, 1.5); const isQuiet = !a.stories.backIn1987.isPlaying; driveAt(91, 1.5); return isQuiet && !a.stories.backIn1987.isPlaying; }));
  say('the clocks go by the evening', await page.evaluate(() => Math.floor(T.shown) === 19));
  await page.evaluate(() => { a.radio.choose('owl'); driveAt(50, 0.5); driveAt(88, 0.5); });
  say('at 88 the radio plays an evening of 1987', await page.evaluate(() => { const isOn = a.stories.backIn1987.isPlaying; return isOn && waitFor(() => /Today is yesterday/.test(document.querySelector('#radio-en').textContent), 8); }));
  say('it is in the album', await page.evaluate(() => { waitFor(() => a.surprises.found.has('back in 1987'), 2); return a.surprises.found.has('back in 1987'); }));
  say('it is one in the afternoon, and getting earlier', await page.evaluate(() => { adv(6); const before = T.shown; adv(3); return Math.abs(before - 12.9) < 0.2 && T.shown < before; }), await page.evaluate(() => T.shown.toFixed(2)));
  await page.evaluate(() => { while (!a.chase.isInSeat) a.nextCamera(); adv(0.5); a.render(); });
  await shot('clock');
  say('then the owls are back on the radio', await page.evaluate(() => waitFor(() => !a.stories.backIn1987.isPlaying, 90) && a.radio.channel.id === 'owl'));
  say('and the clocks are right again', await page.evaluate(() => { adv(8); return Math.floor(T.shown) === 19; }));
  say('a tune in the middle of it does not leave the radio off', await page.evaluate(() => {
    driveAt(50, 0.5);
    driveAt(88, 0.5);
    const wasThere = a.stories.backIn1987.isPlaying;
    a.radio.playTune({ bars: 1, ...a.radio.stations[0].songs[0] });
    a.radio.sendGuestHome();
    return wasThere && a.radio.channel.id === 'owl';
  }));
  say('full throttle through 88 is enough', await page.evaluate(() => { driveAt(50, 0.5); at(0, 430); const { physics } = a; Object.assign(physics, { vx: Math.sin(physics.yaw) * 22.5, vz: Math.cos(physics.yaw) * 22.5 }); for (let t = 0; t < 4 && !a.stories.backIn1987.isPlaying; t += 1 / 60) adv(1 / 60, { throttle: 1, brake: 0, steer: 0 }); return a.stories.backIn1987.isPlaying; }), await page.evaluate(() => `at ${(Math.hypot(a.physics.vx, a.physics.vz) * 3.6).toFixed(1)} km/h`));
  say('thirteen strokes, and none after the radio is off', await page.evaluate(() => { a.radio.choose('owl'); adv(3); const { bell } = a.sound; let strokes = 0; a.sound.bell = () => { strokes++; }; driveAt(50, 0.5); driveAt(88, 0.5); adv(4); const heard = strokes; a.radio.choose(null); adv(5); const isSilent = strokes === heard; a.radio.choose('owl'); driveAt(50, 0.5); driveAt(88, 0.5); adv(20); const all = strokes - heard; a.sound.bell = bell; return heard > 0 && isSilent && all === 13; }));
  await page.evaluate(() => { a.radio.choose('owl'); adv(3); });
  say('whoever switches the radio off is back at once', await page.evaluate(() => { driveAt(50, 0.5); driveAt(88, 0.5); const wasThere = a.stories.backIn1987.isPlaying; a.radio.choose(null); adv(8); return wasThere && Math.floor(T.shown) === 19; }));
  say('no other car can do it', await page.evaluate(() => { a.garage.handOver('viuh'); driveAt(50, 0.5); driveAt(88, 0.5); return !a.stories.backIn1987.isPlaying; }));
};
