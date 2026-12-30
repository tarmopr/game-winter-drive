import { setup } from '../helpers.mjs';

// The neighbours who drive: from yard to yard, past each other and past the player, and what they say through the window.
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`TRAFFIC ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await setup(page, { hud: true, drive: true, traffic: true });
  await page.evaluate(async () => {
    const a = harmakyla;
    a.wildlife.wait = 1e9;
    const { distanceToObstacle } = await import('/js/colliders.js');
    globalThis.distanceToObstacle = distanceToObstacle;
    const { CARS } = await import('/js/cars.js');
    const { houses } = await import('/js/layout.js');
    globalThis.STOP = { steer: 0, throttle: 0, brake: 0, handbrake: true, look: 0 };
    globalThis.T = a.stories.traffic;
    globalThis.one = (id) => T.neighbours.find(({ who }) => who.id === id);
    globalThis.said = () => document.querySelector('#say-en').textContent;
    globalThis.homeOf = (id) => houses.find((house) => house.id === id);
    globalThis.takeCar = (id) => a.car.change(CARS.find((car) => car.id === id));
    globalThis.everybodyHome = () => { T.talking = null; for (const neighbour of T.neighbours) { neighbour.reset(); neighbour.rests = Infinity; } a.game.messageUntil = 0; };
    // Lets only the traffic run, which is much faster than the whole game.
    globalThis.runTraffic = (seconds, each = () => {}) => { for (let passed = 0; passed < seconds; passed += 0.05) { a.time += 0.05; T.update(0.05); a.limelight.settle(0.05); a.game.messageUntil = 0; if (each(passed) === false) return passed; } return seconds; };
    globalThis.untilAhead = (neighbour, metres) => runTraffic(60, () => !(neighbour.traveller.leg === 'ahead' && neighbour.traveller.metres > metres));
    globalThis.standAhead = ({ traveller }, metres, aside) => { const { x, z, tx, tz } = traveller.track.pose(traveller.metres + metres); a.placeCar(x + tz * aside, z - tx * aside, Math.atan2(-tx, -tz)); };
    globalThis.farAway = () => a.placeCar(150, 45, 0);
    globalThis.gapBetween = (one, other) => Math.min(...[-1.3, 0, 1.3].map((along) => distanceToObstacle(other, one.x + Math.sin(one.yaw) * along, one.z + Math.cos(one.yaw) * along))) - 0.7;
  });

  say('somebody is already on the way when the evening begins', await page.evaluate(() => { T.reset(); return T.neighbours.filter(({ isDriving }) => isDriving).length === 1; }));

  const trip = await page.evaluate(() => {
    everybodyHome();
    farAway();
    const sirje = one('sirje');
    sirje.setOff('mae');
    let hasBacked = false;
    const seconds = runTraffic(240, () => { hasBacked ||= sirje.traveller.isBacking; return !(sirje.traveller.isParked && sirje.traveller.at === 'mae'); });
    const { yard } = homeOf('mae');
    return { hasBacked, seconds, off: Math.hypot(sirje.place.x - yard.x, sirje.place.z - yard.z) };
  });
  say('Sirje backs out, drives over and parks in the yard', trip.hasBacked && trip.seconds < 120 && trip.off < 9, JSON.stringify(trip));

  const evening = await page.evaluate(() => {
    everybodyHome();
    farAway();
    for (const neighbour of T.neighbours) neighbour.rests = Math.random() * 30;
    const { evenings, game } = harmakyla;
    for (const { id } of evenings.evening.stops) game.delivered.add(id);
    const found = { most: 0, stuck: 0, closest: Infinity };
    const standing = new Map();
    runTraffic(1500, () => {
      const driving = T.neighbours.filter(({ isDriving }) => isDriving);
      found.most = Math.max(found.most, driving.length);
      for (const neighbour of driving) {
        const stood = neighbour.traveller.speed < 0.3 ? (standing.get(neighbour) ?? 0) + 0.05 : 0;
        standing.set(neighbour, stood);
        found.stuck = Math.max(found.stuck, stood);
        for (const other of T.neighbours) if (other !== neighbour) found.closest = Math.min(found.closest, gapBetween(neighbour.place, other.place));
      }
    });
    game.delivered.clear();
    return { ...found, trips: T.neighbours.map(({ trips }) => trips) };
  });
  say('twenty-five minutes: everybody gets about, never more than three at once', evening.trips.every((trips) => trips >= 2) && evening.most <= 3, JSON.stringify(evening));
  say('nobody gets stuck, and nobody touches anybody', evening.stuck < 26 && evening.closest > 0);

  say('window to window: Heino stops beside the player, says his line and is found', await page.evaluate(() => {
    everybodyHome();
    farAway();
    const heino = one('heino');
    harmakyla.surprises.found.delete('sleepwalker');
    heino.setOff('korts');
    untilAhead(heino, 25);
    standAhead(heino, 45, 2.1);
    for (let i = 0; i < 60 && !heino.isTalking; i++) { harmakyla.game.messageUntil = 0; adv(0.25, STOP); }
    return heino.isTalking && heino.distance < 5 && heino.traveller.speed < 0.2 && /I am asleep/.test(said()) && harmakyla.surprises.found.has('sleepwalker');
  }), await page.evaluate(() => said()));
  await page.evaluate(() => { adv(0.75, STOP); harmakyla.render(); });
  await shot('photo');
  await page.evaluate(() => { adv(1.2, STOP); harmakyla.render(); });
  await shot('window');
  say('and drives on by himself', await page.evaluate(() => { adv(8, STOP); return !one('heino').isTalking && one('heino').traveller.speed > 2; }));

  const pulledUp = await page.evaluate(() => {
    const results = {};
    for (const neighbour of T.neighbours) {
      everybodyHome();
      farAway();
      neighbour.setOff(neighbour.who.errands[0]);
      untilAhead(neighbour, 25);
      neighbour.traveller.speed = neighbour.traveller.cruises;
      standAhead(neighbour, 60, 2.1);
      T.stoodFor = 1;
      runTraffic(30, () => !neighbour.isTalking);
      results[neighbour.who.id] = neighbour.isTalking && neighbour.distance < 6;
    }
    return results;
  });
  say('all five stop beside whoever stands on the road, however fast they come', Object.values(pulledUp).every(Boolean), JSON.stringify(pulledUp));

  const window = await page.evaluate(() => {
    everybodyHome();
    farAway();
    const heino = one('heino');
    heino.setOff('korts');
    untilAhead(heino, 25);
    standAhead(heino, 45, 2.1);
    for (let i = 0; i < 80 && !heino.isTalking; i++) { harmakyla.game.messageUntil = 0; adv(0.25, STOP); }
    adv(1.5, STOP);
    const { car } = heino;
    const [eye, face] = [car.seenFrom, car.face];
    const me = harmakyla.physics;
    const down = { ...car.windows };
    const areShut = car.eyelids.mesh.visible;
    adv(9, STOP);
    return { down, areShut, up: { ...car.windows }, eyeToFace: eye.distanceTo(face), toMyCar: distanceToObstacle({ box: true, x: me.x, z: me.z, yaw: me.yaw, hx: 0.72, hz: 1.9 }, eye.x, eye.z) };
  });
  say('the window goes down for the talk and up again, and Heino keeps his eyes shut', window.down.driver > 0.9 && window.down.passenger < 0.01 && window.up.driver < 0.05 && window.areShut, JSON.stringify(window));
  say('one looks from between the cars, not through a roof', window.toMyCar > 0 && window.eyeToFace < 1.6);

  say('a car that stands in the lane is driven round', await page.evaluate(() => {
    everybodyHome();
    farAway();
    const ants = one('ants');
    ants.setOff('vana');
    ants.talksAgainAt = Infinity;
    untilAhead(ants, 60);
    standAhead(ants, 40, 0);
    const from = ants.traveller.metres;
    let closest = Infinity;
    runTraffic(40, () => { closest = Math.min(closest, gapBetween(ants.place, { box: true, x: harmakyla.physics.x, z: harmakyla.physics.z, yaw: harmakyla.physics.yaw, hx: 0.8, hz: 1.9 })); return ants.traveller.metres < from + 70; });
    return ants.traveller.metres >= from + 70 && closest > 0;
  }));

  say('whoever cannot get out mentions it', await page.evaluate(() => {
    everybodyHome();
    farAway();
    const { traveller } = one('ants');
    one('ants').setOff('vana');
    runTraffic(20, () => !traveller.isBacking);
    const { x, z, tx, tz } = traveller.track.pose(traveller.metres + 13);
    harmakyla.placeCar(x, z, Math.atan2(-tz, tx));
    for (let i = 0; i < 120 && !one('ants').hasMentionedIt; i++) { harmakyla.game.messageUntil = Math.min(harmakyla.game.messageUntil, harmakyla.time); adv(0.25, STOP); }
    return /You are in my way/.test(said());
  }), await page.evaluate(() => said()));

  say('they answer the horn', await page.evaluate(() => {
    everybodyHome();
    farAway();
    const helgi = one('helgi');
    helgi.setOff('saare');
    untilAhead(helgi, 30);
    standAhead(helgi, 20, 2.1);
    return T.hearHorn() && helgi.greetsUntil > harmakyla.time;
  }));

  say('there is only one Sirje when the player drives hers', await page.evaluate(() => {
    everybodyHome();
    takeCar('sirje');
    adv(0.2, STOP);
    const { isLentOut, car, place } = one('sirje');
    const isGone = isLentOut && !car.root.visible && !harmakyla.physics.grid.near(place.x, place.z).includes(place);
    takeCar('punane');
    adv(0.2, STOP);
    return isGone && harmakyla.physics.grid.near(place.x, place.z).includes(place);
  }));

  say('a note on the door while the owner is out', await page.evaluate(() => {
    everybodyHome();
    const before = harmakyla.surprises.noteOnDoorOf(homeOf('poldu'));
    one('ants').stayAt('vana', Infinity);
    return !before && /third flowerpot/.test(harmakyla.surprises.noteOnDoorOf(homeOf('poldu'))[1]);
  }));

  say('a visitor waits in the car, and has time for a word', await page.evaluate(() => {
    everybodyHome();
    farAway();
    const ranger = one('ranger');
    ranger.stayAt('soo', Infinity);
    const { x, z, yaw } = ranger.place;
    harmakyla.placeCar(x + Math.cos(yaw) * 4, z - Math.sin(yaw) * 4, yaw);
    for (let i = 0; i < 60 && !ranger.isTalking; i++) { harmakyla.game.messageUntil = 0; adv(0.25, STOP); }
    return ranger.isTalking;
  }), await page.evaluate(() => said()));

  say('nobody leaves while a parcel is on its way to them', await page.evaluate(() => {
    everybodyHome();
    farAway();
    const [stop] = harmakyla.evenings.evening.stops;
    return T.neighbours.filter(({ who }) => harmakyla.evenings.evening.stops.some(({ id }) => id === who.home)).every((neighbour) => !T.mayLeave(neighbour)) && T.isExpectingParcel(stop.id);
  }));

  say('nobody sets off while somebody leads the driver astray', await page.evaluate(() => {
    everybodyHome();
    farAway();
    harmakyla.game.misdirection = { turn: 0 };
    for (const neighbour of T.neighbours) neighbour.rests = 0;
    T.letOut();
    const stayed = T.neighbours.every(({ startsAt }) => startsAt === null);
    harmakyla.game.misdirection = null;
    T.letOut();
    return stayed && T.neighbours.some(({ startsAt }) => startsAt !== null);
  }));

  say('a round that goes on finds them where they were', await page.evaluate(() => {
    everybodyHome();
    one('ranger').stayAt('soo', Infinity);
    one('helgi').told = 2;
    const saved = JSON.parse(JSON.stringify(T.save()));
    everybodyHome();
    T.restore(saved);
    return one('ranger').traveller.at === 'soo' && one('helgi').told === 2 && one('ants').isAtHome;
  }));
};
