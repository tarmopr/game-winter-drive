import { setup } from '../helpers.mjs';

// The barn one drives through: who threshes in it, what the neighbours swap, and whose legs hang from the beam.
const beginEvening = async (page) => {
  await setup(page, { hud: true, drive: false });
  await page.evaluate(async () => {
    const a = harmakyla;
    a.begin();
    a.wildlife.wait = 1e9;
    // Left waiting, Muri honks too, and startles somebody.
    a.passenger.onHonk = () => {};
    const { THRESHING_BARN, barnDistance, houses } = await import('/js/layout.js');
    const { SWAPS } = await import('/js/rehepappWords.js');
    const R = a.stories.rehepapp;
    const TRACK = a.game_roads.findLastIndex(({ kind }) => kind === 'track');
    const THINGS = ['goldenGrain', 'bundle', 'rye', 'devilsGold'];
    Object.assign(globalThis, { a, R, SWAPS, TRACK, P: a.physics, B: THRESHING_BARN, barnDistance });
    globalThis.said = () => document.querySelector('#say-en').textContent;
    globalThis.button = () => { const deed = document.getElementById('deed'); return deed.classList.contains('on') ? deed.querySelector('small').textContent : null; };
    globalThis.hush = () => { a.game.messageUntil = 0; };
    globalThis.waitFor = (isTrue, seconds = 40) => { for (let t = 0; t < seconds && !isTrue(); t += 0.25) adv(0.25); return Boolean(isTrue()); };
    globalThis.goFar = () => { at(0, 300); hush(); adv(0.5); document.querySelector('#say-en').textContent = ''; };
    globalThis.driveIn = () => { a.placeCar(B.x, B.z, B.yaw); hush(); };
    globalThis.inBoot = () => THINGS.filter((thing) => a.purse.count(thing)).join();
    globalThis.startAgain = (memory = {}) => {
      goFar();
      for (const { found } of [a.album, a.surprises]) for (const find of ['hat of gold', 'both legs']) found.delete(find);
      for (const thing of THINGS) while (a.purse.count(thing)) a.purse.take(thing);
      R.keepInMind({ stage: 'strangers', had: [], visits: 0, ...memory });
      R.reset();
    };
    globalThis.hearOut = (seconds = 60) => waitFor(() => !R.talk.isGoing && !a.game.isTalking, seconds);
    globalThis.leaveAnswered = () => { if (a.choice.isOpen) a.choice.pick(a.choice.answers.length - 1); };
    globalThis.pressOnce = (says) => waitFor(() => { leaveAnswered(); if (!R.talk.isGoing) hush(); return button() === says && !a.choice.isOpen; }) && (a.deeds.do(), true);
    globalThis.pledge = () => { driveIn(); return pressOnce('Hand over the bad mood'); };
    globalThis.stopAt = (id) => { const { yard, x, z } = houses.find((house) => house.id === id); a.placeCar(yard.x, yard.z, Math.atan2(x - yard.x, z - yard.z)); hush(); return waitFor(() => { leaveAnswered(); hush(); return a.surprises.host?.id === id; }, 60); };
    globalThis.swapAt = (id) => stopAt(id) && pressOnce('Swap') && R.memory.had.includes(id);
    globalThis.withSwaps = (...had) => { startAgain({ stage: 'swapping', had }); a.purse.add('bundle'); };
    globalThis.untilAsked = () => { driveIn(); return waitFor(() => { if (!R.talk.isGoing) hush(); return a.choice.isOpen; }, 120); };
    globalThis.through = (id) => {
      a.garage.handOver(id);
      at(TRACK, 20, 0, 1);
      let hardest = 0;
      let isIn = false;
      const { thump } = a.sound;
      a.sound.thump = (loudness) => { hardest = Math.max(hardest, loudness); };
      const leave = (report) => { a.sound.thump = thump; return report; };
      for (let t = 0; t < 40; t += 0.1) {
        autopilot(0.1, TRACK, 6, 0);
        const isInside = barnDistance(P.x, P.z) < 0;
        if (isIn && !isInside) return leave(hardest ? `${id} bumps ${hardest.toFixed(1)}` : '');
        isIn ||= isInside;
      }
      return leave(`${id} stays ${isIn ? 'inside' : 'outside'}`);
    };
  });
};

export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`BARN ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await beginEvening(page);
  const check = async (name, isTrue, extra) => say(name, await page.evaluate(isTrue), extra ? await page.evaluate(extra) : '');
  const picture = async (name) => { await page.evaluate(() => a.render()); await shot(name); };

  const stuck = await page.evaluate(async () => { const { CARS } = await import('/js/cars.js'); startAgain(); const stuck = CARS.map(({ id }) => through(id)).filter(Boolean); a.garage.handOver('punane'); return stuck; });
  say('every car drives in at one end and out at the other', !stuck.length, stuck.join());
  await check('whoever only drives through is not spoken to', () => { startAgain(); hush(); through('punane'); return !R.hasMet && !R.talk.isGoing; });
  await check('three flails are heard from the road, and none inside', () => { startAgain(); let beats = 0; const { flailStrikes } = a.sound; a.sound.flailStrikes = () => { beats++; }; at(0, 990); adv(3); const outside = beats; driveIn(); adv(0.5); beats = 0; adv(2); a.sound.flailStrikes = flailStrikes; return outside > 5 && beats === 0; });
  await check('he threshes alone', () => { startAgain(); driveIn(); return waitFor(() => /thresh alone/.test(said())); }, () => said());
  await check('driving off in the middle ends it', () => { goFar(); return !R.talk.isGoing && !a.game.isTalking; });
  await check('and he asks again, shorter', () => { driveIn(); return waitFor(() => /Take your time/.test(said()), 8); }, () => said());
  await check('a bad mood for a grain of gold', () => { startAgain(); return pledge() && R.memory.stage === 'swapping' && inBoot() === 'goldenGrain'; }, () => inBoot());
  await check('the sack has it now', () => { adv(3); return R.company.sack.scale.x > 1.2; });
  await check('with the grain untouched he sends one out again', () => { goFar(); driveIn(); return waitFor(() => /still have the grain/.test(said())); });

  const silent = await page.evaluate(() => { startAgain({ stage: 'swapping' }); a.purse.add('goldenGrain'); return (a.stories.kaljusRide.isOut = false, Object.keys(SWAPS)).map((id) => (swapAt(id) ? '' : `${id}: ${button()}, ${a.surprises.host?.id}, ${said()}`)).filter(Boolean); });
  say('everybody with a door swaps', !silent.length, silent.join());
  await check('one thing at a time lies in the boot, the last one', () => inBoot() === 'bundle' && a.bootVisit.about('bundle').name[1] === `In the cloth: ${SWAPS[R.memory.had.at(-1)].it[0]}`, () => a.bootVisit.about('bundle').name[1]);
  await check('nobody swaps twice', () => { stopAt('kuuse'); adv(3); return button() !== 'Swap'; });
  await check('after many swaps he hears of the last three', () => { driveIn(); return waitFor(() => /^“And in the end/.test(said()), 60); }, () => said());
  await check('a horn in the middle of it costs him no word', () => { const before = said(); const hasBeenHeard = R.hearHorn(); return hasBeenHeard && said() === before && R.talk.isGoing && R.company.legs.isOnBeam; });
  await check('after three he hears of them all', () => { withSwaps('kuuse', 'metsa', 'pihla'); driveIn(); const told = new Set(); waitFor(() => { told.add(said()); return a.choice.isOpen; }, 90); return ['The gold for coffee grounds.', 'The coffee grounds for a silence.', 'The silence for soot.'].every((swap) => told.has(`“${swap}”`)); }, () => said());
  await check('with one swap it can still get worse', () => { withSwaps('kuuse'); driveIn(); return waitFor(() => /still get worse/.test(said())); });
  await check('nobody swaps for somebody who is out', () => { withSwaps('kuuse'); a.stories.kaljusRide.isOut = true; stopAt('nurme'); adv(2); return button() !== 'Swap'; });
  await page.evaluate(() => { withSwaps('kuuse', 'metsa'); hush(); });
  await page.reload();
  await page.waitForFunction(() => document.body.classList.contains('ready'));
  await beginEvening(page);
  await check('the next evening goes on where the last one ended', () => R.memory.had.join() === 'kuuse,metsa' && R.memory.stage === 'swapping' && R.company.isMoodInSack, () => JSON.stringify(R.memory));
  await check('a cloth nobody remembers is only a cloth', () => { startAgain(); a.purse.add('bundle'); return a.bootVisit.about('bundle').name[1] === 'Something in a cloth'; });

  await check('whoever does not mind gets a hatful', () => { withSwaps('kuuse', 'metsa', 'pihla'); return untilAsked() && a.surprises.found.has('hat of gold') && R.company.holdsOutHat; });
  await picture('asked');
  await check('the gold clinks only while one stands there', () => { let clinks = 0; const { goldFalls } = a.sound; a.sound.goldFalls = () => { clinks++; }; withSwaps('kuuse', 'metsa', 'pihla'); untilAsked(); const heard = clinks; goFar(); clinks = 0; adv(3); a.sound.goldFalls = goldFalls; untilAsked(); return heard > 5 && clinks === 0; });
  await check('whoever drives off with the question open hears it again', () => { goFar(); const isShut = !a.choice.isOpen && !R.company.holdsOutHat; return isShut && R.memory.stage === 'swapping' && untilAsked(); });
  await check('rye stays rye', () => { a.choice.pick(0); adv(1); return inBoot() === 'rye' && R.memory.stage === 'settled' && !R.company.holdsOutHat; }, () => inBoot());
  await check('gold is there for the taking too', () => { withSwaps('kuuse', 'metsa', 'pihla'); untilAsked(); a.choice.pick(1); adv(1); return inBoot() === 'devilsGold'; }, () => inBoot());
  await check('Kalju takes it on the sleigh, and Raudi is not fed with it', () => { goFar(); const { kaljusRide, gifts } = a.stories; kaljusRide.isOut = true; kaljusRide.root.visible = true; a.surprises.found.delete('treat for raudi'); kaljusRide.speed = 0; a.placeCar(kaljusRide.spot.x + 4, kaljusRide.spot.z, 0); const { taker } = kaljusRide; if (!taker) return false; gifts.give('devilsGold', taker); kaljusRide.isOut = false; return inBoot() === '' && /go on the roses/.test(said()) && !a.surprises.found.has('treat for raudi'); }, () => said());
  await check('afterwards they only chat, and nobody swaps', () => { hearOut(); goFar(); driveIn(); const hasChatted = waitFor(() => /hat full yet/.test(said())); stopAt('mae'); adv(2); return hasChatted && button() !== 'Swap'; });

  await check('a horn brings somebody down into the chaff', () => { startAgain({ stage: 'settled' }); driveIn(); adv(0.3); hush(); a.honk(); return waitFor(() => a.surprises.found.has('both legs'), 3) && !R.company.legs.isOnBeam; });
  await picture('fallen');
  await check('he climbs back by himself', () => waitFor(() => R.company.legs.isOnBeam, 10));
  await check('a horn outside is for somebody else', () => { at(0, 990); hush(); adv(1); a.honk(); adv(0.5); return R.company.legs.isOnBeam; });
  await check('driving off while he lies there leaves nothing undone', () => { driveIn(); adv(1); hush(); a.honk(); adv(0.8); goFar(); adv(8); driveIn(); adv(3); return R.company.legs.isOnBeam && R.fellAt === null; });
  await check('the legs are drawn up when a car drives in', () => { goFar(); at(TRACK, 20, 0, 1); hush(); let most = 0; for (let i = 0; i < 140; i++) { autopilot(0.1, TRACK, 7, 0); if (barnDistance(P.x, P.z) < 0) most = Math.max(most, R.company.legs.drawnUp); } return most > 0.8; });
};
