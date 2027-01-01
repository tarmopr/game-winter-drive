import { setup } from '../helpers.mjs';

export default async (page, shot) => {
  await setup(page, { hud: true, travellers: true });
  const say = (name, ok, extra = '') => console.log(`KEY ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await page.evaluate(async () => {
    const a = harmakyla;
    // The evening on which the postman is in bed: he likes to chat in front of the bus.
    a.evenings.start(a.evenings.named('post'));
    a.wildlife.wait = 1e9;
    // So does Kalju, who has business at home tonight.
    Object.defineProperty(a.stories.kaljusRide, 'isAwaitedAtHome', { value: true });
    a.stories.kaljusRide.isOut = false;
    a.stories.moose.hasMet = true;
    const { busStop } = await import('/js/props.js');
    const { CARS } = await import('/js/cars.js');
    Object.assign(globalThis, { stop: busStop, bus: a.bus, borrowed: a.stories.borrowedBus, paasik: CARS.find(({ id }) => id === 'paasik') });
    globalThis.et = () => document.querySelector('#say-et').textContent;
    globalThis.until = (f, most) => {
      for (let i = 0; i < most * 4; i++) {
        if (f()) return true;
        adv(0.25);
      }
      return f();
    };
    globalThis.atStop = () => {
      const { queue, facing } = stop;
      a.placeCar(queue.x + Math.sin(facing) * 6.4, queue.z + Math.cos(facing) * 6.4, facing + Math.PI / 2);
    };
    Object.assign(bus.memory, { isRunning: true, wasOnTime: true, hasGivenKey: false });
    bus.reset();
    a.stories.busStop.reset();
  });

  say('is locked at first', await page.evaluate(() => !harmakyla.garage.isEarned(paasik)));
  const wait = await page.evaluate(() => {
    atStop();
    bus.returnsAt = bus.clock + 500;
    const isNoticed = until(() => /ootab ka/.test(et()), 12);
    const begins = bus.clock;
    const comes = until(() => bus.isServing, 60);
    return { isNoticed, comes, after: Math.round(bus.clock - begins), open: until(() => bus.openness > 0.9, 5) };
  });
  say('the bus comes sooner for whoever waits', wait.isNoticed && wait.comes && wait.open && wait.after < 45, JSON.stringify(wait));
  await page.evaluate(() => until(() => /ootasid/.test(et()), 10) && harmakyla.render());
  await shot('handover');
  say('hands over the key', await page.evaluate(() => until(() => /varuvõti/.test(et()), 12) && harmakyla.surprises.found.has('spare key')));
  say('and drives on', await page.evaluate(() => until(() => bus.state !== 'atStop', 20)));
  say('only once', await page.evaluate(() => {
    adv(20);
    return bus.waitedFor === 0 && bus.handover.length === 0;
  }));
  say('waits in the garage', await page.evaluate(() => harmakyla.garage.isEarned(paasik)));

  say('nobody drives two buses', await page.evaluate(() => {
    const a = harmakyla;
    bus.appear(bus.stopAlong - bus.direction * 60);
    const wasHere = bus.isHere;
    a.car.change(paasik);
    a.placeCar(a.physics.x, a.physics.z, a.physics.yaw);
    adv(0.5);
    bus.returnsAt = 0;
    adv(3);
    return wasHere && !bus.isHere && borrowed.passengers.aboard.size === 2;
  }));
  const drive = await page.evaluate(() => {
    const hits = [];
    const { physics } = harmakyla;
    at(0, 300);
    adv(1);
    let slowest = 1e9;
    autopilot(60, 0, 10, 1.2, 1, (k, _, v) => {
      if (k > 600) slowest = Math.min(slowest, v);
    });
    return { slowest: +slowest.toFixed(1), speed: +physics.speed.toFixed(1), said: [...borrowed.said] };
  });
  say('drives along the main road', drive.slowest > 4 && drive.said.includes('starts'), JSON.stringify(drive));
  await page.evaluate(() => harmakyla.render());
  await shot('driving');
  const served = await page.evaluate(() => {
    atStop();
    const opens = until(() => borrowed.openness > 0.9, 8);
    const speaks = until(() => /Väljumine/.test(et()), 25);
    return { opens, speaks, closes: until(() => borrowed.openness < 0.05, 12) };
  });
  say('opens the door at the stop, and closes it', served.opens && served.speaks && served.closes, JSON.stringify(served));
  say('neighbours who come along find their own seats', await page.evaluate(() => {
    const { evenings } = harmakyla;
    const isInBus = () => borrowed.passengers.aboard.get('lepa').root.visible;
    evenings.start(evenings.named('singers'));
    evenings.party.board('lepa');
    adv(0.2);
    const isGone = !isInBus();
    evenings.start(evenings.named('post'));
    adv(0.2);
    return isGone && isInBus();
  }));
};
