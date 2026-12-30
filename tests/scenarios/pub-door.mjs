import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  await setup(page, { hud: true });
  const ev = (f, x) => page.evaluate(f, x);
  const say = (name, ok, extra = '') => console.log(`DOOR ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await ev(async () => {
    const a = harmakyla;
    document.querySelector('#title').style.display = 'none';
    a.nightSky.shootStar(1e9);
    a.nightSky.lightsIn = 1e9;
    a.wildlife.wait = 1e9;
    globalThis.L = await import('/js/layout.js');
    globalThis.C = await import('/js/colliders.js');
    globalThis.pub = L.houses.find((h) => h.type === 'pub');
    globalThis.P = a.stories.pastor;
    globalThis.U = a.stories.pub;
    // rolls up to a place along the road and brakes
    globalThis.rollTo = (spot, yaw, speed = 8, brake = 0.8) => {
      const p = a.physics,
        run = 16;
      p.placeAt(spot.x - Math.sin(yaw) * run, spot.z - Math.cos(yaw) * run, yaw);
      p.vx = Math.sin(yaw) * speed;
      p.vz = Math.cos(yaw) * speed;
      let asked = false;
      for (let i = 0; i < 60 * 9; i++) {
        const v = Math.hypot(p.vx, p.vz),
          left = Math.hypot(spot.x - p.x, spot.z - p.z);
        a.override = { steer: 0, throttle: 0, brake: left < (v * v) / 9 && v > 0.05 ? brake : 0, handbrake: v < 0.05, look: 0 };
        a.advance(1 / 60);
        asked ||= a.choice.isOpen;
      }
      return { asked, open: a.choice.isOpen, v: +p.speed.toFixed(2), d: Math.hypot(p.x - pub.gate.x, p.z - pub.gate.z).toFixed(1) };
    };
    globalThis.along = Math.atan2(pub.gate.tx, pub.gate.tz);
  });
  const res = [];
  for (const [speed, brake] of [
    [8, 0.8],
    [5, 0.4],
    [11, 1],
  ])
    res.push(
      await ev(
        ([speed, brake]) => {
          U.memory.isOpen = false;
          U.reset();
          harmakyla.choice.close();
          P.reset();
          P.sitDown();
          return rollTo(pub.gate, along, speed, brake);
        },
        [speed, brake],
      ),
    );
  say(
    'braking to a stop with the pastor gets the invitation',
    res.every((r) => r.open),
    JSON.stringify(res),
  );
  // decline, watch him walk
  await ev(() => harmakyla.choice.pick(1));
  const walk = await ev(() => {
    const a = harmakyla;
    const box = C;
    const wall = L.obstacles
      .filter((o) => o.box && o.kind === 'house')
      .reduce((b, o) => (Math.hypot(o.x - pub.x, o.z - pub.z) < Math.hypot(b.x - pub.x, b.z - pub.z) ? o : b));
    const posts = L.obstacles.filter((o) => !o.box && o.kind === 'pole' && Math.hypot(o.x - pub.x, o.z - pub.z) < 12);
    let near = 9,
      post = 9,
      t = 0,
      threshold = 9,
      trail = [];
    globalThis.trail = trail;
    while (P.state === 'inviting' && t < 60) {
      a.override = { steer: 0, throttle: 0, brake: 0, handbrake: true, look: 0 };
      a.advance(1 / 60);
      t += 1 / 60;
      const { x, y, z } = P.root.position;
      const h = P.pubDoor.toHouse({ x, z });
      if (P.state !== 'inviting') break;
      if (h.out > pub.entrance.from) threshold = h.across;
      const inDoor = Math.abs(h.across) < 0.4 || h.out < pub.entrance.from;
      if (!inDoor) near = Math.min(near, C.distanceToObstacle(wall, x, z));
      for (const o of posts) post = Math.min(post, C.distanceToObstacle(o, x, z));
      if (Math.round(t * 60) % 60 === 0) trail.push([+h.across.toFixed(1), +h.out.toFixed(1), +(y - L.groundHeight(x, z)).toFixed(2)]);
    }
    return { near: +near.toFixed(2), post: +post.toFixed(2), t: +t.toFixed(1), threshold: +threshold.toFixed(2), state: P.state, trail: trail.length };
  });
  say(
    'he goes round the walls and in by the door',
    walk.near > 0.4 && walk.post > 0.3 && walk.state === 'done' && Math.abs(walk.threshold) < 0.3,
    JSON.stringify(walk) + JSON.stringify(await ev(() => trail)),
  );
  say(
    'stopping again asks again',
    (
      await ev(() => {
        const g = pub.gate;
        adv(5);
        return rollTo(g, along, 7, 0.7);
      })
    ).open,
  );
  await ev(() => {
    const p = harmakyla.physics;
    for (let i = 0; i < 60; i++) {
      harmakyla.override = { steer: 0, throttle: 1, brake: 0, handbrake: false, look: 0 };
      harmakyla.advance(1 / 60);
    }
    for (let i = 0; i < 240; i++) {
      harmakyla.override = { steer: 0, throttle: 0, brake: p.speed > 0.1 ? 1 : 0, handbrake: true, look: 0 };
      harmakyla.advance(1 / 60);
    }
  });
  say(
    'rolling on a little and stopping asks once more',
    await ev(() => harmakyla.choice.isOpen || U.distance > 15),
    await ev(() => `${harmakyla.choice.isOpen} ${U.distance.toFixed(1)}`),
  );
  // every side of the house
  say(
    'a way from every side',
    await ev(() => {
      let worst = 9;
      const wall = L.obstacles
        .filter((o) => o.box && o.kind === 'house')
        .reduce((b, o) => (Math.hypot(o.x - pub.x, o.z - pub.z) < Math.hypot(b.x - pub.x, b.z - pub.z) ? o : b));
      for (let i = 0; i < 24; i++) {
        const at = P.pubDoor.toWorld(Math.cos((i / 24) * 6.283) * 12, Math.sin((i / 24) * 6.283) * 10);
        let from = at;
        const way = P.pubDoor.wayFrom(at);
        for (const to of way.slice(0, -2)) {
          for (let s = 0; s <= 20; s++)
            worst = Math.min(worst, C.distanceToObstacle(wall, from.x + ((to.x - from.x) * s) / 20, from.z + ((to.z - from.z) * s) / 20));
          from = to;
        }
      }
      globalThis.worst = worst;
      return worst > 0.35;
    }),
    await ev(() => worst.toFixed(2)),
  );
  // pictures at the steps and at the door
  await ev(() => {
    const a = harmakyla;
    a.choice.close();
    U.reset();
    P.reset();
    P.sitDown();
    a.placeCar(pub.gate.x, pub.gate.z, along);
    adv(0.5);
    a.choice.pick(1);
    const f = P.pubDoor.toWorld(4.5, 13);
    const y = L.groundHeight(pub.x, pub.z);
    look(f.x, y + 2, f.z, pub.x + pub.front.x * 4, y + 1.6, pub.z + pub.front.z * 4, 42);
    globalThis.untilOut = (o) => {
      for (let i = 0; i < 3000; i++) {
        a.override = { steer: 0, throttle: 0, brake: 0, handbrake: true, look: 0 };
        a.advance(1 / 60);
        const h = P.pubDoor.toHouse(P.root.position);
        if (Math.abs(h.across) < 0.3 && h.out < o) break;
      }
      a.render();
    };
  });
  for (const [n, o] of [
    ['steps', 6.4],
    ['porch', 5.6],
    ['door', 4.75],
  ]) {
    await ev((o) => untilOut(o), o);
    await shot(n);
  }
  await ev(() => {
    adv(0.5);
    harmakyla.render();
  });
  await shot('gone');
  // benches
  const b = await ev(() => {
    const a = harmakyla;
    a.freeCamera = false;
    const { breakables } = C;
    const benches = breakables.filter((p) => p.kind === 'bench');
    const s = benches[0].solids[0];
    const n = L.nearestRoad(s.x, s.z);
    const yaw = Math.atan2(s.x - n.x, s.z - n.z);
    a.placeCar(n.x, n.z, yaw);
    const from = [...(a.pose ? [a.pose.x, a.pose.z] : [])];
    look(n.x + Math.sin(yaw + 0.9) * 5, L.groundHeight(n.x, n.z) + 2.2, n.z + Math.cos(yaw + 0.9) * 5, s.x, L.groundHeight(s.x, s.z) + 0.4, s.z, 50);
    a.advance(1 / 60);
    a.render();
    globalThis.bench = benches[0];
    return { count: benches.length, bits: benches.map((x) => x.body.bits.length) };
  });
  await shot('bench0');
  await ev(() => {
    const a = harmakyla,
      p = a.physics;
    p.vx = Math.sin(p.yaw) * 8;
    p.vz = Math.cos(p.yaw) * 8;
    for (let i = 0; i < 55; i++) {
      a.override = { steer: 0, throttle: 0.6, brake: 0, handbrake: false, look: 0 };
      a.advance(1 / 60);
    }
    a.render();
  });
  await shot('bench1');
  await ev(() => {
    adv(2);
    harmakyla.render();
  });
  await shot('bench2');
  say('a bench breaks', await ev(() => bench.isBroken), JSON.stringify(b) + (await ev(() => document.querySelector('#say-en').textContent)));
};
