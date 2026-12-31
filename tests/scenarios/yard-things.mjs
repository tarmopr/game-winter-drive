import { setup } from '../helpers.mjs';

// What stands in the yards: nothing in anybody's way, and what happens when a car comes.
export default async (page) => {
  await setup(page);
  const lines = await page.evaluate(async () => {
    const { breakables, distanceToObstacle } = await import('/js/colliders.js');
    const { houses, roadEdge, isClearOfHouses, obstacles } = await import('/js/layout.js');
    const a = harmakyla;
    const { physics } = a;
    const out = [];
    const check = (name, isTrue, seen = '') => out.push(`${isTrue ? 'YARD ok' : 'YARD BAD'} ${name} ${seen}`);
    a.wildlife.wait = 1e9;
    // Otherwise a greeting may come first, and then nobody mentions the kennel.
    Object.defineProperty(a.game, 'isTalking', { get: () => false });

    const STANDS_IN_YARDS = ['appleTree', 'lilac', 'hedge', 'washing', 'kennel', 'outhouse', 'milkStand', 'hive'];
    const things = breakables.filter(({ kind }) => STANDS_IN_YARDS.includes(kind));
    const nameOf = ({ kind, house }) => `${kind} at ${house.id}`;
    const homes = houses.filter(({ type }) => ['farm', 'cottage'].includes(type));
    const bare = homes.filter((home) => !things.some(({ house }) => house === home));
    check('every farm and cottage has something of its own', !bare.length, bare.map(({ id }) => id).join(' '));
    const missing = STANDS_IN_YARDS.filter((kind) => !things.some((thing) => thing.kind === kind));
    check('there is some of everything', !missing.length, missing.join(' '));

    const pointsOf = (solid) => {
      if (!solid.box) return Array.from({ length: 8 }, (_, i) => [solid.x + Math.cos(i * Math.PI / 4) * solid.r, solid.z + Math.sin(i * Math.PI / 4) * solid.r]);
      const [cos, sin] = [Math.cos(solid.yaw), Math.sin(solid.yaw)];
      return [-1, -0.5, 0, 0.5, 1].flatMap((i) => [-1, 1].map((j) => [solid.x + cos * i * solid.hx + sin * j * solid.hz, solid.z - sin * i * solid.hx + cos * j * solid.hz]));
    };
    const inRoad = things.filter(({ solids }) => solids.some((solid) => pointsOf(solid).some(([x, z]) => roadEdge(x, z) < 0.4)));
    check('nothing stands in a road or a drive', !inRoad.length, inRoad.map(nameOf).join(', '));
    const cellars = obstacles.filter(({ box, hx, hz }) => box && Math.abs(hx - 2.7) < 0.01 && Math.abs(hz - 0.62) < 0.01);
    check('both cellars are clear of roads and houses', cellars.length === 2 && cellars.every((cellar) => pointsOf(cellar).every(([x, z]) => roadEdge(x, z) > 0.4 && isClearOfHouses(x, z, 0.1))), cellars.length);
    const inWall = things.filter(({ kind, solids }) => kind !== 'lilac' && solids.some((solid) => pointsOf(solid).some(([x, z]) => !isClearOfHouses(x, z, 0.1))));
    check('nothing stands in a house', !inWall.length, inWall.map(nameOf).join(', '));
    const grown = ['hedge', 'lilac'];
    const inEachOther = things.filter(({ kind, solids }) => !grown.includes(kind) && solids.some((solid) => {
      const points = pointsOf(solid);
      return obstacles.some((other) => !solids.includes(other) && other.kind !== 'brush' && points.some(([x, z]) => distanceToObstacle(other, x, z) < 0.05));
    }));
    check('nothing stands in anything else', !inEachOther.length, inEachOther.map(nameOf).join(', '));

    const blocked = homes.filter(({ yard, entrance, x, z, right, front, depth }) => {
      const door = { x: x + right.x * entrance.across + front.x * (depth / 2 + 1.2), z: z + right.z * entrance.across + front.z * (depth / 2 + 1.2) };
      return Array.from({ length: 21 }, (_, i) => i / 20).some((t) => {
        const [px, pz] = [yard.x + (door.x - yard.x) * t, yard.z + (door.z - yard.z) * t];
        return things.some(({ solids }) => solids.some((solid) => distanceToObstacle(solid, px, pz) < 0.45));
      });
    });
    check('the way from the drive to the door is free', !blocked.length, blocked.map(({ id }) => id).join(' '));

    const { stance } = physics.dynamics;
    const meet = (kind, speed) => {
      a.breakables.reset();
      for (const piece of things.filter((thing) => thing.kind === kind)) {
        const solid = piece.solids.find(({ box }) => box) ?? piece.solids[0];
        const [toX, toZ] = [piece.house.front.x, piece.house.front.z];
        const from = stance.reach.front + 1.6;
        const isFree = Array.from({ length: 12 }, (_, i) => 1 + i * 0.6).every((away) => obstacles.every((o) => piece.solids.includes(o) || distanceToObstacle(o, solid.x + toX * away, solid.z + toZ * away) > 1.4));
        if (!isFree) continue;
        physics.placeAt(solid.x + toX * from, solid.z + toZ * from, Math.atan2(-toX, -toZ));
        [physics.vx, physics.vz] = [-toX * speed, -toZ * speed];
        adv(0.7, { steer: 0, throttle: 0, brake: 0, handbrake: false });
        return { isBroken: piece.isBroken, said: [...a.breakables.said].length };
      }
      return null;
    };
    for (const kind of ['kennel', 'outhouse', 'washing']) {
      const met = meet(kind, 12);
      check(`the ${kind} gives way, and somebody has something to say`, met?.isBroken && met.said > 0, JSON.stringify(met));
    }
    const nudged = meet('milkStand', 6);
    check('the milk stand does not mind a car', nudged && !nudged.isBroken && nudged.said > 0, JSON.stringify(nudged));
    const hive = meet('hive', 20);
    check('nobody wakes the bees', hive && !hive.isBroken && hive.said > 0, JSON.stringify(hive));
    a.breakables.reset();
    return out;
  });
  for (const line of lines) console.log(line);
};
