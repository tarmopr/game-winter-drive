import { setup, visitGarage } from '../helpers.mjs';

// Mall, her cat and her boat on the lake: when they go, whom they leave a note for, what bites and what does not, and who gets the boat.
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`FISH ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  const curtain = () => page.waitForFunction(() => !harmakyla.indoors.isMoving);
  await setup(page, { hud: true, drive: false });
  await page.evaluate(async () => {
    const a = harmakyla;
    a.begin();
    a.wildlife.wait = 1e9;
    const { houses } = await import('/js/layout.js');
    const FAR = 500;
    globalThis.jarve = houses.find(({ id }) => id === 'jarve');
    globalThis.I = a.stories.iceFishing;
    globalThis.said = () => document.querySelector('#say-en').textContent;
    globalThis.hush = () => { a.game.messageUntil = 0; };
    globalThis.goFar = () => { at(0, FAR); hush(); adv(1); };
    globalThis.goTo = () => { const { x, z } = I.camp.holeAt; a.placeCar(x + 3.5, z - 5, Math.atan2(-3.5, 5)); hush(); };
    globalThis.waitFor = (isTrue, seconds = 40) => { for (let t = 0; t < seconds && !isTrue(); t += 0.25) adv(0.25); return isTrue(); };
    globalThis.offerDeed = () => { I.talk.stop(); waitFor(() => { hush(); return I.deed; }, 8); return I.deed; };
    globalThis.startAgain = () => { a.album.found.delete('burbot'); a.surprises.found.delete('burbot'); a.album.waiting.length = 0; I.reset(); goFar(); goTo(); waitFor(() => I.hasMet); };
    globalThis.catchIt = () => { a.purse.add('sausage'); offerDeed().does(); return waitFor(() => I.offer.isOpen || I.state === 'home', 60); };
  });

  say('she stays at home as long as she is waiting for a delivery', await page.evaluate(() => { goFar(); return !I.isOut && !I.camp.root.visible; }));
  say('then she goes, once nobody is near', await page.evaluate(() => {
    harmakyla.game.delivered.add('jarve');
    at(roadOf('ice'), 30);
    adv(1);
    const waited = !I.isOut;
    goFar();
    return waited && I.isOut;
  }));
  say('a note hangs on her door, and nobody comes to visit', await page.evaluate(() => {
    const { traffic } = harmakyla.stories;
    const ranger = traffic.neighbours.find(({ who }) => who.id === 'ranger');
    const goals = [0, 2, 4, 6].map((trips) => traffic.errandFor({ who: ranger.who, trips, isAtHome: true }));
    return /cat is in charge/.test(harmakyla.surprises.noteOnDoorOf(jarve)[1]) && !goals.includes('jarve') && goals.some(Boolean);
  }));
  say('she is on the lake, and solid', await page.evaluate(() => { goTo(); adv(0.2); return I.camp.root.visible && I.camp.bodies.every((body) => harmakyla.physics.grid.near(body.x, body.z).includes(body)); }));
  say('she says what is missing', await page.evaluate(() => waitFor(() => I.hasMet) && /burbot wants sausage/.test(said())), await page.evaluate(() => said()));
  await page.evaluate(() => { adv(2); harmakyla.render(); });
  await shot('waiting');
  say('without a sausage there is nothing to offer', await page.evaluate(() => offerDeed() === null));
  say('something else is a present, and no bait', await page.evaluate(() => {
    const { gifts } = harmakyla.stories;
    harmakyla.purse.add('kohuke');
    gifts.give('kohuke', gifts.taker);
    return I.state === 'waiting' && /had a sniff/.test(said());
  }));
  say('she hushes whoever honks', await page.evaluate(() => { hush(); adv(0.5); harmakyla.honk(); return /think it is morning/.test(said()); }));
  say('the sausage goes under the ice', await page.evaluate(() => { harmakyla.purse.add('sausage'); offerDeed().does(); return I.state === 'biting' && harmakyla.purse.count('sausage') === 0; }));
  say('the fish comes up, and only then', await page.evaluate(() => {
    adv(3);
    const isBelow = !I.camp.fish.root.visible;
    adv(3.5);
    harmakyla.render();
    return isBelow && I.camp.fish.root.visible;
  }));
  await shot('caught');
  say('it goes into the album', await page.evaluate(() => waitFor(() => I.state === 'caught') && harmakyla.surprises.found.has('burbot')));
  say('she offers the boat', await page.evaluate(() => waitFor(() => I.offer.isOpen) && harmakyla.choice.isOpen && harmakyla.album.found.has('burbot')));
  await page.evaluate(() => harmakyla.choice.pick(0));
  await curtain();
  say('one can climb aboard at once', await page.evaluate(() => { adv(0.5); return harmakyla.car.car.id === 'kahlaja' && !I.isOut && !I.camp.root.visible && harmakyla.garage.memory.told.includes('kahlaja'); }));
  const garage = await visitGarage(page);
  say('the boat stands in the garage, and on the road again afterwards', garage.isRight, garage.report);
  say('nothing of the camp is left in the way', await page.evaluate(() => I.camp.bodies.every((body) => !harmakyla.physics.grid.near(body.x, body.z).includes(body))));
  say('she does not go fishing twice', await page.evaluate(() => { goFar(); adv(2); return !I.isOut; }));

  say('the boat can wait in the garage', await page.evaluate(() => {
    startAgain();
    if (!catchIt()) return false;
    harmakyla.choice.pick(1);
    adv(1);
    const isStillThere = I.isOut;
    goFar();
    adv(1);
    return isStillThere && !I.isOut && !harmakyla.choice.isOpen;
  }));
  say('driving off means the garage as well', await page.evaluate(() => {
    startAgain();
    catchIt();
    adv(3, { steer: 0, throttle: -1, brake: 1, handbrake: false, look: 0 });
    return !I.offer.isOpen && !harmakyla.choice.isOpen && I.state === 'caught';
  }));
  say('with a trailer on the hook there is no choice', await page.evaluate(() => {
    const { trailer } = harmakyla;
    trailer.load(new Set(['potatoes']));
    trailer.load = () => {}; // A new ornament would dress the car afresh, and this trailer is not from the dressing room.
    startAgain();
    harmakyla.purse.add('sausage');
    offerDeed().does();
    waitFor(() => I.state === 'caught' && /cat steers/.test(said()), 60);
    const goesByItself = /cat steers/.test(said()) && !harmakyla.choice.isOpen;
    delete trailer.load;
    trailer.load(new Set());
    return goesByItself;
  }));
  say('a new evening clears the lake', await page.evaluate(() => {
    startAgain();
    catchIt();
    I.reset();
    adv(0.2);
    return !I.isOut && !harmakyla.choice.isOpen && I.attraction === null;
  }));
  say('from then on the cat wants something else', await page.evaluate(() => { harmakyla.album.found.add('burbot'); I.reset(); return /tuna/.test(harmakyla.surprises.newsAt(jarve)[1]); }));
};
