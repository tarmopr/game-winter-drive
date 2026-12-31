import { setup } from '../helpers.mjs';

// Those who live in the forest: a bear who means to sleep on, three spruces on their way to the bus, and somebody whose name nobody says.
export default async (page) => {
  const say = (name, ok, extra = '') => console.log(`FOLK ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await setup(page, { hud: true, drive: true, traffic: false });
  await page.evaluate(async () => {
    const { stories, game, deeds, choice, surprises, purse, physics } = harmakyla;
    const { DEN, nearestOnRoad, roads } = await import('/js/layout.js');
    const { greyOne: grey, sleeper: bear, walkingTrees: trees } = stories;
    const PARKED = { steer: 0, throttle: 0, brake: 0, handbrake: true };
    const nearest = ({ x, z }) => nearestOnRoad(roads[0], x, z).index;
    const hush = () => { game.messageUntil = 0; };
    const text = () => document.getElementById('say').innerText;
    const wait = (isTrue, atMost = 60) => { for (let i = 0; i < atMost * 4 && !isTrue(); i++) adv(0.25, PARKED); return isTrue(); };
    const standAt = (place, before = 0) => { at(0, nearest(place) - before, 1.2, 1); hush(); adv(0.5, PARKED); };
    const goFar = () => { at(0, 900, 1.2, 1); hush(); adv(1, PARKED); };
    const honk = () => { hush(); return harmakyla.honk(); };
    const brakes = () => { for (let i = 0; i < 40 && physics.speed > 0.3; i++) adv(0.25, { ...PARKED, brake: physics.speed > 1 ? 0.6 : 0, handbrake: physics.speed <= 1 }); };
    const driveOn = (speed, isDone, atMost = 40) => { for (let i = 0; i < atMost * 4 && !isDone(); i++) autopilot(0.25, 0, speed); return isDone(); };
    const setOff = (rest) => { goFar(); grey.leave(); grey.rest = rest; at(0, 585, 1.2, 1); };
    const meet = () => { setOff(0); return driveOn(10, () => grey.isHere); };
    const followHome = () => { meet(); driveOn(10, () => grey.state === 'sits' && grey.distance < 16); brakes(); return wait(() => grey.animal.seated > 0.9, 10); };
    globalThis.F = { grey, bear, trees, DEN, deeds, choice, surprises, purse, hush, text, wait, standAt, goFar, honk, setOff, driveOn, meet, followHome };
    adv(9);
  });
  const ev = (f, x) => page.evaluate(f, x);
  const isFound = (find) => ev((find) => F.surprises.found.has(find), find);

  await ev(() => { F.goFar(); F.standAt(F.DEN, 4); });
  say('a hole in the snow breathes', await ev(() => F.wait(() => /The hole is breathing/.test(F.text()), 8)));
  await ev(() => { F.honk(); F.wait(() => F.surprises.found.has('bear'), 12); });
  say('the bear turns over', await isFound('bear'));
  await ev(() => { F.wait(() => !F.bear.move); F.honk(); F.wait(() => F.surprises.found.has('polite bear'), 12); });
  say('and then puts out a sign', await isFound('polite bear'));
  await ev(() => { F.wait(() => !F.bear.move); F.honk(); });
  say('which he points at from then on', await ev(() => F.wait(() => F.bear.move === 'pointsAtSign' && /pointing at the sign/.test(F.text()), 8)));
  say('a present goes into the paw', await ev(() => { F.wait(() => F.bear.taker); F.hush(); F.purse.add('socks'); harmakyla.stories.gifts.give('socks', F.bear.taker); adv(1); return F.bear.move === 'takesPresent' && Boolean(F.bear.item) && F.purse.count('socks') === 0; }));
  say('from far away he does not hear', await ev(() => { F.goFar(); F.honk(); adv(1); return !F.bear.move && !F.bear.waiting; }));

  await ev(() => F.standAt(F.trees.middle));
  say('three spruces stand by the road', await ev(() => F.wait(() => /Three spruces/.test(F.text()), 8)));
  say('nobody walks with a lace undone', await ev(() => { F.goFar(); adv(25); return F.trees.stop === 0; }));
  await ev(() => { F.standAt(F.trees.middle); F.wait(() => { F.hush(); return F.trees.deed; }, 8); F.deeds.do(); });
  say('the lace can be tied', (await isFound('shoelace')) && (await ev(() => F.trees.isTied && !F.trees.deed)));
  const stops = await ev(() => { const seen = []; for (let i = 0; i < 5; i++) { F.goFar(); adv(20); seen.push(F.trees.stop); } return seen; });
  say('unseen they walk on, a stop at a time, as far as the bus', stops.join() === '1,2,3,3,3', stops.join());
  say('they stand clear of the road and of everything', await ev(() => F.trees.stands.flat().every(({ x, z }) => harmakyla.physics.grid.near(x, z).every((o) => o.kind === 'soft' || o.kind === 'brush' || Math.hypot(o.x - x, o.z - z) > 0.5 || o.x === undefined))));
  await ev(() => { F.standAt(F.trees.middle, 10); F.wait(() => F.surprises.found.has('walking trees'), 10); });
  say('there they wait for the bus', await isFound('walking trees'));

  say('somebody keeps a calm driver company', await ev(() => F.meet() && F.grey.state === 'along'));
  say('and runs beside the road, not on it', await ev(async () => { const { roadEdge } = await import('/js/layout.js'); const seen = []; for (let i = 0; i < 16; i++) { autopilot(0.5, 0, 10); if (F.grey.state === 'along') seen.push([roadEdge(F.grey.animal.x, F.grey.animal.z), F.grey.distance]); } return seen.length > 8 && seen.slice(6).every(([edge, away]) => edge > 0.4 && away < 14); }));
  say('a horn is enough to send him off', await ev(() => { F.honk(); return F.grey.state === 'goes'; }));
  say('he is not there for somebody in a hurry', await ev(() => { F.setOff(8); return !F.driveOn(18, () => F.grey.isHere, 16); }));
  say('where the forest ends he sits down', (await ev(() => F.followHome())) && (await isFound('seen home')));
  say('there he can be thanked, by a polite name', await ev(() => { F.wait(() => { F.hush(); return F.grey.deed; }, 6); F.deeds.do(); const names = F.choice.answers.map(([, english]) => english); F.choice.pick(0); return names.length === 3 && names[2] === 'The wolf' && F.grey.howlingFor === null; }));
  say('and leaves again', await ev(() => F.wait(() => !F.grey.isHere, 40)));
  await ev(() => { F.followHome(); F.wait(() => { F.hush(); return F.grey.deed; }, 6); F.deeds.do(); F.choice.pick(2); });
  say('whoever says the other name is looked at', await ev(() => F.wait(() => F.grey.eyes.flat().filter((eye) => eye.visible).length >= 8, 8)));
  await ev(() => F.wait(() => F.surprises.found.has('said the word'), 8));
  say('and hears about it', await isFound('said the word'));

  await page.reload();
  await page.waitForFunction(() => globalThis.harmakyla?.stories?.walkingTrees);
  await page.click('#start');
  say('the sign and the three at the bus stop are there another day', await ev(() => { const { sleeper, walkingTrees } = harmakyla.stories; return sleeper.hasSign && walkingTrees.isTied && walkingTrees.stop === 3; }));
};
