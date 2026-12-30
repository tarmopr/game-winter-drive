import { setup } from '../helpers.mjs';

// What gives way to a car, and that it takes the energy which the table asks for.
export default async (page) => {
  await setup(page);
  const lines = await page.evaluate(async () => {
    const { breakables, distanceToObstacle } = await import('/js/colliders.js');
    const { CARS } = await import('/js/cars.js');
    const a = harmakyla;
    const { physics } = a;
    const out = [];
    const check = (name, isTrue, seen = '') => out.push(`${isTrue ? 'KNOCK ok' : 'KNOCK WRONG'} ${name} ${seen}`);
    const NOTHING = { steer: 0, throttle: 0, brake: 0, handbrake: false };
    a.wildlife.wait = 1e9;

    const isClear = (solid, own, angle, from, halfWidth) => {
      for (let back = from; back > 0.4; back -= 0.4) {
        const [x, z] = [solid.x - Math.sin(angle) * back, solid.z - Math.cos(angle) * back];
        if (physics.grid.near(x, z).some((o) => !own.includes(o) && o.kind !== 'soft' && distanceToObstacle(o, x, z) < halfWidth)) return false;
      }
      return true;
    };
    const ram = (piece, energy, nose) => {
      const speed = Math.sqrt((2 * energy) / physics.dynamics.mass);
      const [solid] = piece.solids;
      const ways = solid.box ? [solid.yaw, solid.yaw + Math.PI] : Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2);
      const angle = ways.find((way) => isClear(solid, piece.solids, way, nose * 2 + 1, 1.5));
      if (angle === undefined) return null;
      physics.placeAt(solid.x - Math.sin(angle) * (nose + 0.35), solid.z - Math.cos(angle) * (nose + 0.35), angle);
      physics.vx = Math.sin(angle) * speed;
      physics.vz = Math.cos(angle) * speed;
      for (let i = 0; i < 120; i++) physics.step(NOTHING, 1 / 120);
      a.breakables.update(1 / 60);
      const fell = Boolean(piece.isBroken);
      a.breakables.reset();
      return { fell, speed };
    };

    for (const id of ['punane', 'sapakas', 'paasik']) {
      const car = CARS.find((candidate) => candidate.id === id);
      a.car.change(car);
      for (const kind of ['sign', 'youngSpruce', 'appleTree', 'pole']) {
        const tried = breakables.filter((piece) => piece.kind === kind).map((piece) => [ram(piece, piece.strength * 0.6, car.shape.nose), ram(piece, piece.strength * 1.8, car.shape.nose)]).filter(([gentle, hard]) => gentle && hard).slice(0, 12);
        const wrong = tried.filter(([gentle, hard]) => gentle.fell || !hard.fell);
        check(`${id} ${kind}`, tried.length > 1 && !wrong.length, `${tried.length} tried, ${wrong.length} wrong, falls below ${Math.round(tried[0]?.[1].speed * 3.6)} km/h`);
      }
    }

    a.car.change(CARS[0]);
    const lit = breakables.find(({ kind, body }) => kind === 'pole' && body.lamp);
    const tree = breakables.find(({ kind }) => kind === 'youngSpruce');
    const solidsOf = ({ solids }) => solids.filter((solid) => physics.grid.near(solid.x, solid.z).includes(solid)).length;
    const [before, bright] = [solidsOf(lit), a.lights.levelOf?.(lit.body.lamp)];
    for (const piece of [lit, tree]) {
      for (const solid of piece.solids) physics.grid.remove(solid);
      a.breakables.bringDown(piece, { vx: 9, vz: 0 });
    }
    adv(4);
    const loose = () => lit.body.wires.map(({ wire, end }) => wire.ends[end].loose);
    check('the wires have snapped', loose().every((share) => share === 1), loose().join(' '));
    check('they are out of the way', solidsOf(lit) === 0 && solidsOf(tree) === 0);
    const saved = JSON.parse(JSON.stringify(a.breakables.save()));
    check('what fell is saved', saved.length >= 2, JSON.stringify(saved));
    a.breakables.reset();
    check('by the next evening they stand again', solidsOf(lit) === before && a.breakables.save().length === 0 && loose().every((share) => share === 0), `${bright ?? ''}`);
    a.breakables.restore(saved);
    adv(0.2);
    check('a saved round finds them on the ground', JSON.stringify(a.breakables.save()) === JSON.stringify(saved) && solidsOf(tree) === 0);
    a.breakables.reset();

    a.breakables.restore([[0, null], [3, 1.2]]);
    check('a round saved by an older version breaks nothing', a.breakables.save().length === 0);

    // from: which way the car comes, as seen from the thing. Each of them has something behind it that must stop the car.
    const AGAINST_SOMETHING = [
      { kind: 'stoneWall', from: [0, 1] }, { kind: 'stoneWall', from: [0, -1] },
      { kind: 'shelter', from: [0, 1] }, { kind: 'shelter', nth: 2, from: [1, 0] },
      { kind: 'woodpile', from: [1, 0] },
    ];
    const NOSE = CARS[0].shape.nose;
    const driveAt = ({ kind, nth = 0, from: [right, front] }, energy) => {
      const piece = breakables.filter((candidate) => candidate.kind === kind)[nth];
      const [solid] = piece.solids;
      const [cos, sin] = [Math.cos(solid.yaw), Math.sin(solid.yaw)];
      const [outX, outZ] = [cos * right + sin * front, -sin * right + cos * front];
      const away = NOSE + 0.3 + (right ? solid.hx : solid.hz);
      const speed = Math.sqrt((2 * energy(piece)) / physics.dynamics.mass);
      physics.placeAt(solid.x + outX * away, solid.z + outZ * away, Math.atan2(-outX, -outZ));
      [physics.vx, physics.vz] = [-outX * speed, -outZ * speed];
      let nearest = Infinity;
      for (let i = 0; i < 90; i++) {
        adv(1 / 60, NOTHING);
        nearest = Math.min(nearest, (physics.x - solid.x) * outX + (physics.z - solid.z) * outZ);
      }
      return { fell: piece.isBroken, nearest, wreck: a.breakables.wrecks.at(-1) };
    };
    for (const attempt of AGAINST_SOMETHING) {
      const gentle = driveAt(attempt, ({ strength }) => strength * 0.5);
      a.breakables.reset();
      const hard = driveAt(attempt, ({ strength }) => strength * 2 + 30000);
      const { backedBy } = breakables.find(({ kind }) => kind === attempt.kind).body;
      const behind = backedBy && hard.wreck ? hard.wreck.bits.filter(({ place }) => (place.x - backedBy.x) * backedBy.nx + (place.z - backedBy.z) * backedBy.nz < -0.01).length : 0;
      a.breakables.reset();
      check(`${attempt.kind} from ${attempt.from}: falls to a hard hit only, and what is behind it stops the car`, !gentle.fell && hard.fell && hard.nearest > 1.2 && !behind, `${hard.nearest.toFixed(2)} m, ${behind} bits behind the wall`);
    }
    const swing = driveAt({ kind: 'swing', from: [0, 1] }, ({ strength }) => strength * 3);
    check('the garden swing gives way', swing.fell && swing.nearest < 1);
    a.breakables.reset();

    const fences = breakables.filter(({ kind }) => kind === 'fence');
    const reaches = ({ solids: [pole] }) => fences.find(({ solids: [fence] }) => { const away = Math.hypot(fence.x - pole.x, fence.z - pole.z); return away > 2 && away < 6; });
    const above = breakables.find((piece) => piece.kind === 'pole' && reaches(piece));
    const under = reaches(above);
    a.breakables.bringDown(above, { vx: 1, vz: 1, heading: Math.atan2(under.solids[0].x - above.solids[0].x, under.solids[0].z - above.solids[0].z) });
    adv(4);
    check('a pole breaks the fence it falls on', under.isBroken);
    a.breakables.reset();

    const [post] = tree.solids;
    physics.placeAt(post.x, post.z - CARS[0].shape.nose - 0.4, 0);
    physics.vz = 13;
    let closest = Infinity;
    for (let i = 0; i < 40; i++) {
      adv(1 / 60);
      const inside = physics.z + physics.dynamics.stance.reach.front - post.z;
      if (!tree.isBroken || inside < 0.3 || inside > 1.5) continue;
      closest = Math.min(closest, Math.tan(tree.body.topple.angle) - inside);
    }
    check('a tree leans over in front of the bumper, not inside the car', closest > -0.2 && closest < Infinity, closest.toFixed(2));
    a.breakables.reset();

    const { looseThings } = a.stories;
    for (const kind of ['bale', 'kicksled', 'goal']) {
      const thing = looseThings.things.find((candidate) => candidate.home.kind === kind);
      const from = { x: thing.solid.x, z: thing.solid.z };
      physics.placeAt(from.x, from.z - 3.4, 0);
      physics.vz = 9;
      adv(3);
      const moved = Math.hypot(thing.solid.x - from.x, thing.solid.z - from.z);
      check(`the ${kind} is pushed`, moved > 0.5 && moved < 60, `${moved.toFixed(1)} m`);
    }
    return out;
  });
  for (const line of lines) console.log(line);
};
