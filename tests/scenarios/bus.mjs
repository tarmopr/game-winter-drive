import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  await setup(page, { hud: true });
  const say = (name, ok, extra = '') => console.log(`BUS ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await page.evaluate(async () => {
    const a = harmakyla;
    a.wildlife.wait = 1e9;
    a.nightSky.shootStar(1e9);
    a.nightSky.lightsIn = 1e9;
    document.querySelector('#title').style.display = 'none';
    a.bus.memory = { isRunning: false, isKnown: false, asked: 0, told: [], hasStopped: false, wasOnTime: false, hasGreeted: false };
    a.bus.reset();
    a.stories.busStop.reset();
    a.purse.things = {};
    globalThis.B = (await import('/js/props.js')).busStop;
    globalThis.T = await import('/js/traffic.js');
    globalThis.M = a.stories.busStop;
    globalThis.bus = a.bus;
    globalThis.go = (x, z, yaw) => {
      a.physics.placeAt(x, z, yaw);
      a.pose = a.physics.snapshot();
      a.chase.snap(a.physics, a.pose);
    };
    globalThis.until = (f, most = 60) => {
      for (let i = 0; i < most * 4; i++) {
        if (f()) return true;
        adv(0.25);
      }
      return f();
    };
    globalThis.et = () => document.querySelector('#say-et').textContent;
    globalThis.atStop = () => {
      const n = { x: Math.sin(B.facing), z: Math.cos(B.facing) };
      go(B.queue.x + n.x * 6.4, B.queue.z + n.z * 6.4, Math.atan2(B.tx, B.tz));
    };
    globalThis.answers = () => [...document.querySelectorAll('#choice button b')].map((b) => b.textContent);
    globalThis.pick = (text) => {
      until(() => a.choice.isOpen, 30);
      const i = answers().indexOf(text);
      if (i < 0) return false;
      a.choice.pick(i);
      return true;
    };
    a.stories.calendar.festivities.forEach((f) => (f.state = 'done'));
  });
  say('asleep under snow', await page.evaluate(() => bus.state === 'asleep' && bus.drift.root.visible && M.person.root.visible && !bus.isOnTheRoad));
  say(
    'the snow comes off from the top',
    ...(await page.evaluate(() => {
      const { drift } = bus;
      const [{ geometry }] = drift.surfaces;
      const highest = (left) => {
        drift.settle(left);
        return geometry.index.array.reduce((top, i) => Math.max(top, geometry.attributes.position.getY(i)), 0);
      };
      const heights = [1, 0.75, 0.5, 0.25].map(highest);
      drift.settle(1);
      return [heights.every((height, i) => i === 0 || height < heights[i - 1] - 0.3), heights.map((height) => height.toFixed(1)).join(' > ')];
    })),
  );
  say(
    'asks when you stay',
    await page.evaluate(() => {
      atStop();
      return until(() => harmakyla.choice.isOpen, 40) && answers().length === 3;
    }),
    await page.evaluate(() => answers().join(', ')),
  );
  say(
    'refuses a lift',
    await page.evaluate(() => {
      pick('Viin su ära?');
      return /kohe/.test(et()) && until(() => harmakyla.choice.isOpen, 20) && answers().length === 2;
    }),
  );
  say(
    'the drift answers the horn',
    await page.evaluate(() => {
      const p = bus.beside(4.4, 9);
      go(p.x, p.z, bus.body.yaw + Math.PI);
      until(() => !harmakyla.game.isTalking, 12);
      adv(0.5);
      bus.distance = 9;
      return bus.hearHorn() && /Hang vastas/.test(et());
    }),
  );
  say(
    'a kohuke opens him up',
    await page.evaluate(() => {
      until(() => !harmakyla.game.isTalking, 12);
      go(100, 0, 0);
      adv(1);
      harmakyla.purse.add('kohuke');
      atStop();
      return pick('Võta kohuke') && harmakyla.purse.count('kohuke') === 0 && until(() => bus.memory.isKnown, 60);
    }),
  );
  await page.evaluate(() => {
    adv(0.6);
    harmakyla.render();
  });
  await shot('tells');
  say(
    'comes along',
    await page.evaluate(() => pick('Lähme bussi juurde') && until(() => M.isAboard, 40) && harmakyla.isCarFull && !M.person.root.visible),
  );
  say(
    'a round remembers him',
    await page.evaluate(() => {
      const kept = M.save();
      M.reset();
      const was = M.isAboard;
      M.restore(kept);
      return !was && M.isAboard;
    }),
  );
  say(
    'marked on the map',
    await page.evaluate(() => {
      adv(0.2);
      return bus.landmark.isShown;
    }),
  );
  say(
    'wakes his bus',
    await page.evaluate(() => {
      const p = bus.beside(4.4, 9.5);
      go(p.x, p.z, bus.body.yaw + Math.PI);
      return until(() => bus.state === 'waking', 60);
    }),
  );
  await page.evaluate(() => {
    adv(5.1);
    harmakyla.render();
  });
  await shot('wakes');
  say(
    'the bus has come',
    await page.evaluate(() => until(() => harmakyla.surprises.found.has('bus'), 40) && bus.memory.isRunning && !M.isHere && !bus.drift.root.visible),
  );
  say('sets off and merges', await page.evaluate(() => until(() => bus.state === 'driving', 60)));
  const along = await page.evaluate(() => {
    const a = harmakyla,
      b = bus;
    const off = Math.abs(b.offCentre - T.LANE_OFF_CENTRE);
    const P = T.poseAt(b.stopAlong - 50, b.direction, T.LANE_OFF_CENTRE);
    // Behind a bicycle nobody is on time.
    const { postman } = a.stories;
    const isNearStop = () => { const { x, z } = postman.spotAt(postman.metres, 0); return Math.hypot(x - B.queue.x, z - B.queue.z) < 150; };
    while (isNearStop()) postman.metres += 60;
    b.appear(b.stopAlong - 60);
    const n = { x: Math.sin(B.facing), z: Math.cos(B.facing) };
    go(B.queue.x + n.x * 7.1, B.queue.z + n.z * 7.1, Math.atan2(-B.tx, -B.tz));
    let hit = 0,
      near = 1e9;
    for (let i = 0; i < 240 && b.state !== 'atStop'; i++) {
      adv(0.1);
      near = Math.min(near, b.distance);
      hit = Math.max(hit, Math.hypot(a.physics.vx, a.physics.vz));
    }
    return { off, hit, state: b.state, near, et: et() };
  });
  say('stops at the bus stop', along.state === 'atStop' && /õigel ajal/.test(along.et) && along.hit < 0.3, JSON.stringify(along));
  await page.evaluate(() => {
    adv(1.6);
    harmakyla.render();
  });
  await shot('stop');
  say('nobody waits there', await page.evaluate(() => !M.person.root.visible && M.attraction === null));
  say(
    'lifts a finger',
    await page.evaluate(() => {
      until(() => !harmakyla.game.isTalking, 12);
      const ok = harmakyla.surprises.found;
      const r = bus.hearHorn();
      adv(0.1);
      return r && ok.has('nod') && ok.has('hello');
    }),
  );
  say('goes on with passengers', await page.evaluate(() => until(() => bus.state === 'driving', 12) && [...bus.model.passengers.aboard.values()].some(({ root }) => root.visible)));
  const queue = await page.evaluate(() => {
    const b = bus;
    b.appear(b.stopAlong + 330);
    const p = T.poseAt(b.along + 30, b.direction, 1.25);
    go(p.x, p.z, p.yaw);
    let push = 0,
      said = '';
    harmakyla.nightSky.shootStar(6);
    harmakyla.surprises.found.delete('langev täht');
    for (let i = 0; i < 200; i++) {
      adv(0.1);
      if (/ei oota/.test(et())) said = et();
      push = Math.max(push, Math.hypot(harmakyla.physics.vx, harmakyla.physics.vz));
    }
    return { speed: b.speed, gap: b.distance, push, said, last: et() };
  });
  say('waits behind your car', queue.speed < 0.1 && queue.gap > 5.5 && queue.push < 0.3 && queue.said !== '', JSON.stringify(queue));
  await page.evaluate(() => {
    harmakyla.render();
  });
  await shot('waits');
  say(
    'drives out of sight and comes back',
    await page.evaluate(() => {
      const p = T.poseAt(bus.along + 500, 1, 1.25);
      go(p.x, p.z, p.yaw);
      const gone = until(() => bus.state === 'away', 5) && !bus.isHere;
      return gone && until(() => bus.isHere, 170) && bus.distance > 95;
    }),
    await page.evaluate(() => Math.round(bus.distance) + ' m away'),
  );
  say(
    'a new evening keeps it running',
    await page.evaluate(() => {
      harmakyla.newRound();
      adv(1);
      return bus.state === 'away' && !M.person.root.visible && !bus.drift.root.visible;
    }),
  );
};
