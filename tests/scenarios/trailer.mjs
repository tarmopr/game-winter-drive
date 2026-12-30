import { setup } from '../helpers.mjs';

// The trailer is as solid as the car: nothing gets into it, and what it meets holds the car back.
export default async (page, shot) => {
  await setup(page);
  const say = (name, ok, extra = '') => console.log(`TRAILER ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await page.evaluate(async () => {
    globalThis.a = harmakyla;
    const { distanceToObstacle } = await import('/js/colliders.js');
    a.wildlife.wait = 1e9;
    a.outfit.earned = Infinity;
    a.outfit.earn = () => [];
    globalThis.hitch = (name) => {
      a.outfit.worn = name ? { [name]: true } : {};
      a.outfit.dress();
    };
    // The deepest that anything solid sits inside the bed or the drawbar, in metres.
    globalThis.inside = () => {
      const { x, z } = a.trailer.root.position;
      const heading = a.trailer.root.rotation.y;
      const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
      let deepest = 0;
      for (const along of [-0.85, -0.5, 0, 0.5, 0.85, 1.4]) {
        for (const aside of along > 1 ? [0] : [-0.55, 0, 0.55]) {
          const at = [x + sin * along + cos * aside, z + cos * along - sin * aside];
          for (const o of a.physics.grid.near(...at)) if (o.kind !== 'brush' && !o.load) deepest = Math.max(deepest, -distanceToObstacle(o, ...at));
        }
      }
      return deepest;
    };
    globalThis.drive = (seconds, input) => {
      let [deepest, slowest] = [0, Infinity];
      for (let i = 0; i < seconds * 60; i++) {
        adv(1 / 60, { steer: 0, throttle: 0, brake: 0, handbrake: false, look: 0, ...input });
        deepest = Math.max(deepest, inside());
        slowest = Math.min(slowest, Math.hypot(a.physics.vx, a.physics.vz));
      }
      return { deepest, slowest };
    };
  });

  const wall = await page.evaluate(async () => {
    const { houses } = await import('/js/layout.js');
    hitch('potatoes');
    const barn = houses.find(({ type }) => type === 'barn') ?? houses[0];
    const [sin, cos] = [Math.sin(barn.yaw), Math.cos(barn.yaw)];
    const away = barn.depth / 2 + 7;
    a.physics.placeAt(barn.x + sin * away, barn.z + cos * away, barn.yaw);
    a.chase.snap(a.physics, a.physics.snapshot());
    const { deepest } = drive(6, { brake: 1 });
    a.render();
    return { id: barn.id, deepest, left: Math.hypot(a.physics.x - barn.x, a.physics.z - barn.z) - barn.depth / 2, tail: a.car.car.shape.tail };
  });
  await shot('wall');
  say('backed into a house it stays outside', wall.deepest < 0.12, JSON.stringify(wall));

  const posts = await page.evaluate(async () => {
    const { obstacles } = await import('/js/layout.js');
    const trees = obstacles.filter(({ kind, breaks, box }) => kind === 'tree' && !breaks && !box);
    const alone = trees.filter((tree) => obstacles.every((o) => o === tree || Math.hypot(o.x - tree.x, o.z - tree.z) > 5)).slice(0, 12);
    return alone.map((tree) => {
      hitch(null);
      a.physics.placeAt(tree.x - 1.05 - tree.r, tree.z - 6, 0);
      hitch('potatoes');
      a.physics.vz = 6;
      return drive(2.5, { throttle: 0.4, steer: 0.35 }).deepest;
    });
  });
  say('drawn past a tree it does not go through the trunk', Math.max(...posts) < 0.12, posts.map((d) => d.toFixed(2)).join(' '));

  const caught = await page.evaluate(async () => {
    const { obstacles } = await import('/js/layout.js');
    const trees = obstacles.filter(({ kind, breaks, box }) => kind === 'tree' && !breaks && !box);
    const alone = trees.find((tree) => obstacles.every((o) => o === tree || Math.hypot(o.x - tree.x, o.z - tree.z) > 7));
    const run = (name) => {
      hitch(null);
      a.physics.placeAt(alone.x, alone.z + 5.5, 0);
      hitch(name);
      drive(3, { brake: 1 });
      return Math.hypot(a.physics.x - alone.x, a.physics.z - alone.z);
    };
    return { alone: run(null), loaded: run('potatoes') };
  });
  say('a tree behind the trailer stops the car', caught.loaded > caught.alone + 1, JSON.stringify(caught));

  const fence = await page.evaluate(async () => {
    const { breakables } = await import('/js/colliders.js');
    const { obstacles, groundHeight } = await import('/js/layout.js');
    const pieces = breakables.filter(({ kind, solids: [solid] }) => kind === 'fence' && solid.box && solid.hx > 0.8);
    const results = pieces.slice(0, 6).map((piece) => {
      const [{ x, z, yaw }] = piece.solids;
      const spots = [yaw, yaw + Math.PI].map((heading) => ({ heading, x: x + Math.sin(heading) * 6.5, z: z + Math.cos(heading) * 6.5 }));
      const free = spots.find((spot) => obstacles.every((o) => Math.hypot(o.x - spot.x, o.z - spot.z) > 3));
      if (!free) return null;
      hitch(null);
      a.physics.placeAt(free.x, free.z, free.heading);
      hitch('potatoes');
      drive(3.5, { brake: 1 });
      const isBroken = piece.isBroken;
      a.breakables.reset();
      return isBroken;
    });
    return results.filter((result) => result !== null);
  });
  say('backed into a fence it breaks the fence', fence.length > 0 && fence.every(Boolean), JSON.stringify(fence));

  const round = await page.evaluate(() => {
    hitch('barrel');
    at(0, 0);
    let [deepest, stops, folded] = [0, 0, 0];
    autopilot(80, 0, 17, 1.2, 1, (k) => {
      const { physics } = a;
      deepest = Math.max(deepest, inside());
      if (k > 200 && Math.hypot(physics.vx, physics.vz) < 3) stops++;
      folded = Math.max(folded, Math.abs(Math.atan2(Math.sin(physics.towing.heading - physics.yaw), Math.cos(physics.towing.heading - physics.yaw))));
    });
    a.render();
    return { deepest, stops, folded };
  });
  await shot('round');
  say('a lap with the sauna goes without a bump', round.deepest === 0 && round.stops === 0 && round.folded < 0.8, JSON.stringify(round));

  const restored = await page.evaluate(() => {
    hitch(null);
    at(0, 40);
    hitch('pig');
    const { trailer } = a;
    return [trailer.root.position.x, trailer.root.position.z, trailer.travelled].every(Number.isFinite);
  });
  say('it may be hitched at any moment', restored);
};
