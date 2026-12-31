import { setup } from '../helpers.mjs';

// Between the driver's seat and a warm room: getting out, the way round the house, the knock, the greeting, and all of it back again.
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`VISITS ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await setup(page, { hud: true, drive: true });
  await page.evaluate(async () => {
    const a = harmakyla;
    a.wildlife.wait = 1e9;
    const { houses, obstacles, groundHeight } = await import('/js/layout.js');
    const { distanceToObstacle } = await import('/js/colliders.js');
    const { Way } = await import('/js/way.js');
    const { HOSTS } = await import('/js/hosts.js');
    globalThis.STOP = { steer: 0, throttle: 0, brake: 0, handbrake: true, look: 0 };
    globalThis.T = a.stories.traffic;
    globalThis.one = (id) => T.neighbours.find(({ who }) => who.id === id);
    globalThis.said = () => document.querySelector('#say-en').textContent;
    globalThis.homeOf = (id) => houses.find((house) => house.id === id);
    globalThis.farAway = () => a.placeCar(150, 45, 0);
    globalThis.everybodyHome = () => { T.talking = null; for (const neighbour of T.neighbours) { neighbour.reset(); Object.assign(neighbour, { rests: Infinity, talksAgainAt: Infinity }); } a.game.messageUntil = 0; };
    // Near enough to hear them, and out of their way.
    globalThis.watch = (id, metres = 9) => {
      const { x, z, front, right, yaw, driveSide, entrance: { across, from } } = homeOf(id);
      const [out, aside] = [from + metres, across - driveSide * 4];
      a.placeCar(x + front.x * out + right.x * aside, z + front.z * out + right.z * aside, yaw + Math.PI / 2);
    };
    globalThis.runTraffic = (seconds, each = () => {}) => { for (let passed = 0; passed < seconds; passed += 0.05) { a.time += 0.05; T.update(0.05); a.limelight.settle(0.05); a.game.messageUntil = 0; if (each(passed) === false) return passed; } return seconds; };
    globalThis.arrives = (neighbour, id) => { neighbour.stayAt(id, Infinity); neighbour.visitor.beInCar(); neighbour.visitor.goIn(id); };
    globalThis.pairs = () => T.neighbours.flatMap((neighbour) => [...new Set([neighbour.who.home, ...neighbour.who.errands])].map((id) => [neighbour, id]));
    const STEPS_AND_ROOM = -3;
    globalThis.free = (neighbour, id) => {
      const { visitor: { boarding, body } } = neighbour;
      const door = T.doorOf(id);
      const way = new Way([boarding.beside, boarding.behindCar, ...door.wayFrom(boarding.behindCar).slice(0, STEPS_AND_ROOM)]);
      const solids = obstacles.filter((solid) => solid !== body && Math.hypot(solid.x - door.middle.x, solid.z - door.middle.z) < 30);
      let least = Infinity;
      for (let gone = 0; gone < way.length; gone += 0.15) for (const solid of solids) least = Math.min(least, distanceToObstacle(solid, way.at(gone).x, way.at(gone).z));
      return least;
    };
    globalThis.HOSTS = HOSTS;
    globalThis.groundHeight = groundHeight;
  });

  const greetings = await page.evaluate(() => pairs().filter(([{ who }, id]) => id !== who.home && id !== 'korts' && !(HOSTS[id]?.welcomes[who.id]?.length === 2 && [...HOSTS[id].welcomes[who.id], HOSTS[id].goodbye].every((line) => line.length === 2 && line.every(Boolean)))).map(([{ who }, id]) => `${who.id}>${id}`));
  say('everybody who opens a door has a welcome for everybody who knocks, in two languages', greetings.length === 0, greetings.join(' '));

  const ways = await page.evaluate(() => {
    everybodyHome();
    farAway();
    return pairs().map(([neighbour, id]) => { neighbour.stayAt(id, Infinity); const least = free(neighbour, id); neighbour.stayAt(neighbour.who.home, Infinity); return [`${neighbour.who.id}>${id}`, least]; }).filter(([, least]) => least < 0.2);
  });
  say('nothing stands in the way between any car and any door', ways.length === 0, JSON.stringify(ways));

  const visits = await page.evaluate(() => {
    const wrong = [];
    for (const [neighbour, id] of pairs()) {
      everybodyHome();
      farAway();
      const { visitor, car, who } = neighbour;
      const found = { jump: 0, floats: 0, doorOpened: false, carOpened: false };
      let last = null;
      const step = () => {
        found.carOpened ||= car.isDoorOpen;
        found.doorOpened ||= T.doorOf(id).isOpen;
        if (visitor.isAfoot && last) found.jump = Math.max(found.jump, Math.hypot(visitor.at.x - last.x, visitor.at.z - last.z));
        const { x, z } = T.doorOf(id).middle;
        if (visitor.isAfoot && Math.hypot(visitor.at.x - x, visitor.at.z - z) > 3) found.floats = Math.max(found.floats, Math.abs(visitor.height - groundHeight(visitor.at.x, visitor.at.z)));
        last = visitor.isAfoot ? { ...visitor.at } : null;
      };
      arrives(neighbour, id);
      const wentIn = runTraffic(90, () => { step(); return !visitor.isInside; });
      const arrival = { ...found };
      Object.assign(found, { doorOpened: false, carOpened: false });
      visitor.comeOut(id);
      const cameOut = runTraffic(90, () => { step(); return !visitor.isInCar; });
      const isFine = [arrival, found].every(({ jump, floats, doorOpened, carOpened }) => doorOpened && carOpened === visitor.boarding.hasDoor && jump < 0.12 && floats < 0.12) && wentIn < 60 && cameOut < 60;
      if (!isFine) wrong.push([who.id, id, wentIn, cameOut, arrival, { ...found }]);
    }
    return wrong;
  });
  say('all of them get out, go in at the door, come out of it and get in, with their feet on the ground and without a jump', visits.length === 0, JSON.stringify(visits));

  const greeting = await page.evaluate(() => {
    everybodyHome();
    harmakyla.surprises.found.delete('at the door');
    watch('kuuse');
    harmakyla.game.delivered.add('kuuse');
    arrives(one('ants'), 'kuuse');
    const heard = [];
    for (let i = 0; i < 260 && !one('ants').visitor.isGreeting; i++) { harmakyla.game.messageUntil = Math.min(harmakyla.game.messageUntil, harmakyla.time); adv(0.2, STOP); }
    for (let i = 0; i < 40 && one('ants').visitor.isGreeting; i++) { if (heard.at(-1) !== said()) heard.push(said()); adv(0.2, STOP); if (i === 26) harmakyla.render(); }
    return { heard, expected: HOSTS.kuuse.welcomes.ants.map(([, english]) => `“${english}”`), isFound: harmakyla.surprises.found.has('at the door') };
  });
  say('one hears both of them at the door, and it is remembered', greeting.isFound && greeting.expected.every((line) => greeting.heard.includes(line)), JSON.stringify(greeting));

  await page.evaluate(() => {
    everybodyHome();
    arrives(one('ants'), 'kuuse');
    for (let i = 0; i < 260 && !one('ants').visitor.isGreeting; i++) { harmakyla.game.messageUntil = Math.min(harmakyla.game.messageUntil, harmakyla.time); adv(0.2, STOP); }
    adv(4.6, STOP);
    harmakyla.render();
  });
  await shot('photo');

  say('nobody walks into the car of the player', await page.evaluate(() => {
    everybodyHome();
    const ants = one('ants');
    farAway();
    arrives(ants, 'kuuse');
    runTraffic(6);
    const { visitor } = ants;
    const { front } = homeOf('kuuse');
    const [x, z] = [visitor.at.x + front.x * 2.2, visitor.at.z + front.z * 2.2];
    harmakyla.placeCar(x, z, homeOf('kuuse').yaw + Math.PI / 2);
    runTraffic(25);
    const isWaiting = visitor.isAfoot && Math.hypot(visitor.at.x - x, visitor.at.z - z) > 1.1;
    farAway();
    runTraffic(60, () => !visitor.isInside);
    return isWaiting && visitor.isInside;
  }));

  say('they have time for a word on the way from the car to the door', await page.evaluate(() => {
    everybodyHome();
    farAway();
    const ranger = one('ranger');
    arrives(ranger, 'soo');
    runTraffic(9);
    const { x, z } = ranger.visitor.at;
    harmakyla.placeCar(x + 3.4, z + 3.4, 0.8);
    ranger.talksAgainAt = 0;
    for (let i = 0; i < 40 && !ranger.isTalking; i++) { harmakyla.game.messageUntil = 0; adv(0.25, STOP); }
    const stood = { ...ranger.visitor.at };
    adv(2, STOP);
    const stands = Math.hypot(ranger.visitor.at.x - stood.x, ranger.visitor.at.z - stood.z) < 0.05;
    return ranger.isTalking && stands;
  }), await page.evaluate(() => said()));

  say('a new evening leaves no open door and nobody in the snow', await page.evaluate(() => {
    everybodyHome();
    farAway();
    const { visitor, car } = one('sirje');
    arrives(one('sirje'), 'mae');
    runTraffic(60, () => !visitor.host);
    const { host, door } = visitor;
    everybodyHome();
    runTraffic(3);
    return Boolean(host) && !host.root.parent && !door.isOpen && !door.root.visible && !visitor.person.root.visible && !car.isDoorOpen && visitor.isInside;
  }));
};
