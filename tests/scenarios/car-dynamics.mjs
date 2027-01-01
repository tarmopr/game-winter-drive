import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  await setup(page, { hud: true });
  const say = (name, ok, extra = '') => console.log(`CARS ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  const rows = await page.evaluate(async () => {
    const { CARS } = await import('/js/cars.js');
    const { CarPhysics } = await import('/js/carPhysics.js');
    const L = await import('/js/layout.js');
    const { x: X, z: Z } = L.LAKE;
    const dt = 1 / 120;
    const make = (car, surface) => {
      const p = new CarPhysics(car.dynamics);
      p.surface = () => surface(p.dynamics);
      p.collide = () => {};
      p.placeAt(X, Z, 0);
      p.px = p.pz = 0;
      p.go = (input, s) => {
        for (let i = 0; i < s / dt; i++) {
          p.step({ steer: 0, throttle: 0, brake: 0, handbrake: false, ...input }, dt);
          p.px += p.x - X;
          p.pz += p.z - Z;
          p.x = X;
          p.z = Z;
          p.turned = (p.turned ?? 0) + p.yawRate * dt;
          p.maxDrift = Math.max(p.maxDrift ?? 0, Math.abs(Math.atan2(p.lateral, Math.max(1, p.speed))));
        }
        return p;
      };
      return p;
    };
    const road = () => ({ grip: 0.52, drag: 0.05, edge: -1, deep: 0, steadiness: 1 });
    const deep = (d) => ({ grip: 0.4, drag: 0.05 + (0.41 + 0.26) * d.heldBySnow, edge: 9, deep: 1, steadiness: 1 });
    const ice = () => ({ grip: 0.13, drag: 0.02, edge: 0, deep: 0, steadiness: 0.2 });
    const deg = (r) => Math.round(r * 57.3);
    return CARS.map((car) => {
      const o = { id: car.id, toFront: car.dynamics.drive.toFront };
      let p = make(car, road);
      let t = 0;
      while (p.speed < 10 && t < 20) {
        p.go({ throttle: 1 }, 0.05);
        t += 0.05;
      }
      o.to36 = +t.toFixed(1);
      while (p.speed < 15 && t < 40) {
        p.go({ throttle: 1 }, 0.05);
        t += 0.05;
      }
      o.to54 = +t.toFixed(1);
      p.go({ throttle: 1 }, 30);
      o.top = +(p.speed * 3.6).toFixed(0);
      p = make(car, road);
      p.vz = 12;
      p.pz = 0;
      p.go({ brake: 1 }, 0.01);
      let b = 0;
      while (p.speed > 0.3 && b < 20) {
        p.go({ brake: 1 }, 0.05);
        b += 0.05;
      }
      o.stop = +p.pz.toFixed(1);
      const turn = (v, input, s) => {
        const q = make(car, road);
        q.vz = v;
        q.go({ steer: 1, ...input }, s);
        return q;
      };
      p = turn(9, {}, 1.6);
      o.coast = deg(p.turned) + '/' + deg(p.maxDrift);
      p = turn(9, { throttle: 1 }, 1.6);
      o.gas = deg(p.turned) + '/' + deg(p.maxDrift);
      p = turn(9, { throttle: 1 }, 4);
      o.gas4 = deg(p.turned) + '/' + deg(p.maxDrift) + '@' + (p.speed * 3.6).toFixed(0);
      p = turn(11, { handbrake: true }, 1.0);
      p.go({ steer: 0, throttle: 0.6 }, 2);
      o.hand = deg(p.turned) + '/' + deg(p.maxDrift);
      p = make(car, road);
      p.vz = Math.min(18, car.dynamics.topSpeed);
      p.go({ steer: 1, brake: 0.25 }, 2);
      o.dab = deg(p.maxDrift);
      p = make(car, deep);
      p.go({ throttle: 1 }, 12);
      o.deep = +(p.speed * 3.6).toFixed(1);
      p = make(car, ice);
      p.go({ throttle: 1, steer: 1 }, 10);
      o.ice = +(p.turned / 6.283).toFixed(1);
      p = make(car, road);
      p.vz = 4;
      p.go({ steer: 1, throttle: 0.35 }, 5);
      o.slow = deg(p.turned);
      const bend = (steer) => {
        const q = make(car, road);
        q.vz = 12;
        let lift = 0;
        for (let i = 0; i < 30; i++) lift = Math.max(lift, q.go({ steer, throttle: 0.5 }, 0.05).lift);
        return { turned: q.turned * 57.3, lift: lift * 57.3 };
      };
      const straightOn = (v, input) => {
        const q = make(car, road);
        q.vz = v;
        return q.go(input, 1.5).turned * 57.3;
      };
      o.sides = { left: bend(1), right: bend(-1), onGas: straightOn(6, { throttle: 1 }), onBrake: straightOn(12, { brake: 1 }) };
      return o;
    });
  });
  const of = Object.fromEntries(rows.map((r) => [r.id, r])),
    drift = (r) => +r.gas4.split('/')[1].split('@')[0],
    turned = (s) => +s.split('/')[0];
  for (const row of rows) console.log(`measured ${JSON.stringify(row)}`);
  say('eighteen cars', rows.length === 18);
  // An engine at the back, five and a half metres of limousine, four tonnes of bus, the long wheelbase of a lorry, the pace of a tractor, a single wheel right behind the rider or a single one in front that soon slides keep the driven wheels where they are.
  const LETS_GO_LATE = 'eilne';
  const HOLDS_ITS_TAIL = ['sapakas', 'mull', 'esimees', 'paasik', 'jonnipunn', 'kolhoosnik', 'külgkorv', 'kolmas'];
  say(
    'rear drive swings its tail, front and four wheel drive do not',
    rows.filter((r) => !HOLDS_ITS_TAIL.includes(r.id)).every((r) => (r.toFront ? drift(r) < 15 : drift(r) > 45)),
    rows.map((r) => r.id + ' ' + drift(r)).join(', '),
  );
  say(
    'gas pushes a front drive car wide',
    rows.every((r) =>
      r.toFront === 1 ? turned(r.gas) < turned(r.coast) - 4 : r.toFront ? true : r.id === LETS_GO_LATE || HOLDS_ITS_TAIL.includes(r.id) || turned(r.gas) > turned(r.coast) + 4,
    ),
    rows.map((r) => `${r.id} ${turned(r.coast)}>${turned(r.gas)}`).join(', '),
  );
  const late = of[LETS_GO_LATE];
  say('the one with everything behind its axle goes wide on the gas at first', turned(late.gas) < turned(late.coast), `${late.coast} coasting, ${late.gas} on the gas`);
  say('then its tail comes round', drift(late) > 45, `${late.gas4} four seconds later`);
  say('and takes the nose far with it', turned(late.gas4) > 2.5 * turned(late.gas));
  const isLopsided = ({ sides: { left, right, onGas, onBrake } }) => Math.abs(left.turned + right.turned) > 0.5 || Math.abs(onGas) > 0.5 || Math.abs(onBrake) > 0.5;
  say('only the one with a basket tells left from right', rows.filter(isLopsided).map(({ id }) => id).join() === 'külgkorv');
  say(
    'it pulls to the right on the throttle and to the left on the brake, and the basket flies in right bends alone',
    of['külgkorv'].sides.onGas < -2 && of['külgkorv'].sides.onBrake > 2 && of['külgkorv'].sides.right.lift > 4 && of['külgkorv'].sides.left.lift === 0,
    JSON.stringify(of['külgkorv'].sides),
  );
  say(
    'the 4x4 wades',
    of.metsis.deep > 2 * Math.max(...rows.filter((r) => !['metsis', 'jonnipunn', 'kahlaja', 'kolhoosnik'].includes(r.id)).map((r) => r.deep)),
    rows.map((r) => r.id + ' ' + r.deep).join(', '),
  );
  say(
    'a tractor hardly notices deep snow',
    of.jonnipunn.deep > 0.6 * of.jonnipunn.top && rows.every((r) => ['jonnipunn', 'kahlaja'].includes(r.id) || r.deep < 0.55 * r.top),
    rows.map((r) => `${r.id} ${(r.deep / r.top).toFixed(2)}`).join(', '),
  );
  say('a boat on balloons does not notice it at all', of.kahlaja.deep > 0.95 * of.kahlaja.top, `${of.kahlaja.deep} of ${of.kahlaja.top} km/h`);
  const LIES_DOWN = 'kolmas';
  say(
    'light braking in a fast bend stays calm',
    rows.every((r) => r.id === LIES_DOWN || r.dab < 16),
    rows.map((r) => `${r.id} ${r.dab}`).join(', '),
  );
  const heights = await page.evaluate(async () => {
    const { REAR_DRIVE, Dynamics } = await import('/js/carDynamics.js');
    const { CarPhysics } = await import('/js/carPhysics.js');
    const { LAKE } = await import('/js/layout.js');
    return [0.4, 0.7].map((height) => {
      const p = new CarPhysics(new Dynamics({ drive: REAR_DRIVE, mass: 820, balance: 0.5, wheelbase: 2.29, height, clearance: 0.17, wheels: { radius: 0.292, width: 0.155 }, pull: 2700, power: 27000, topSpeed: 21 }));
      p.surface = () => ({ grip: 0.52, drag: 0.05, edge: -1, deep: 0, steadiness: 1 });
      p.collide = () => {};
      p.placeAt(LAKE.x, LAKE.z, 0);
      p.vz = 12;
      let turned = 0;
      let mostInFront = 0;
      for (let i = 0; i < 144; i++) {
        p.step({ steer: 1, throttle: 0, brake: 0.5, handbrake: false }, 1 / 120);
        Object.assign(p, { x: LAKE.x, z: LAKE.z });
        turned += p.yawRate * 0.4775;
        mostInFront = Math.max(mostInFront, p.loads().frontLoad / p.dynamics.weight);
      }
      return { height, turned: +turned.toFixed(1), inFront: +mostInFront.toFixed(3), leans: +(p.bodyRoll * 57.3).toFixed(1) };
    });
  });
  const [low, tall] = heights;
  say(
    'a taller car leans more, dives onto its front wheels and turns in harder',
    tall.leans > low.leans * 1.4 && tall.inFront > low.inFront + 0.02 && low.inFront > 0.5 && tall.turned > low.turned + 2,
    JSON.stringify(heights),
  );
  const held = await page.evaluate(async () => {
    const { REAR_DRIVE, Dynamics } = await import('/js/carDynamics.js');
    const inSnow = (clearance, radius, width) => new Dynamics({ drive: REAR_DRIVE, mass: 820, balance: 0.5, wheelbase: 2.29, height: 0.5, clearance, wheels: { radius, width }, pull: 2700, power: 27000, topSpeed: 21 }).heldBySnow;
    const { CARS } = await import('/js/cars.js');
    return { punane: CARS.find(({ id }) => id === 'punane').dynamics.heldBySnow, ordinary: inSnow(0.17, 0.292, 0.155), high: inSnow(0.24, 0.292, 0.155), above: inSnow(0.35, 0.292, 0.155), tall: inSnow(0.17, 0.34, 0.155), wide: inSnow(0.17, 0.292, 0.205) };
  });
  say(
    'snow holds a high car less, a tall tyre a little less and a wide one a little more',
    held.punane === 1 && held.ordinary === 1 && held.high < 0.6 && held.above > 0 && held.above < held.high && held.tall < 1 && held.tall > 0.9 && held.wide > 1 && held.wide < 1.1,
    JSON.stringify(held),
  );
  const seen = await page.evaluate(async () => {
    const THREE = await import('three');
    const { CARS } = await import('/js/cars.js');
    const { car: model, pose, passenger } = harmakyla;
    const own = model.car;
    const level = { ...pose, x: 0, y: 0, z: 0, orientation: new THREE.Quaternion(), bodyPitch: 0, bodyRoll: 0, bodyHeave: 0, steer: 0, suspension: [0, 0, 0, 0], spin: [0, 0, 0, 0] };
    const sizes = CARS.map((car) => {
      model.change(car);
      model.pose(level, { window: 0, ...passenger });
      const { clearance, stance } = car.dynamics;
      const [from, to] = stance.halfTrack ? [-stance.halfTrack * 0.7, stance.halfTrack * 0.7] : [-stance.track * 0.8, stance.track * 0.3];
      let belly = Infinity;
      const at = new THREE.Vector3();
      model.coach.root.traverse(({ geometry, matrixWorld }) => {
        const spots = geometry?.attributes.position;
        for (let i = 0; i < (spots?.count ?? 0); i++) {
          const { x, y } = at.fromBufferAttribute(spots, i).applyMatrix4(matrixWorld);
          if (x > from && x < to) belly = Math.min(belly, y);
        }
      });
      const drawn = [0, 2].flatMap((i) => {
        const { radius, width } = car.dynamics.tyreOf(stance.wheels[i]);
        const { min, max } = new THREE.Box3().setFromObject(model.wheels[i].spin, true);
        const [middle, tyre] = [(min.y + max.y) / 2, { left: -Infinity, right: Infinity }];
        model.wheels[i].spin.traverse(({ geometry, matrixWorld }) => {
          const spots = geometry?.attributes.position;
          for (let k = 0; k < (spots?.count ?? 0); k++) {
            const { x, y } = at.fromBufferAttribute(spots, k).applyMatrix4(matrixWorld);
            if (Math.abs(y - middle) < radius * 0.5) continue;
            tyre.left = Math.max(tyre.left, x);
            tyre.right = Math.min(tyre.right, x);
          }
        });
        return [(max.y - min.y) / 2 - radius, tyre.left - tyre.right - width];
      });
      const off = [belly - clearance, ...drawn].map((metres) => Math.round(metres * 1000));
      return { id: car.id, off };
    });
    model.change(own);
    return sizes;
  });
  const CLEAT = 11;
  say(
    'every car is drawn as high and on wheels as large as it drives',
    seen.every(({ off }) => off.every((millimetres) => Math.abs(millimetres) <= CLEAT)),
    seen.map(({ id, off }) => `${id} ${off.join('/')}`).join(', ') + ' mm off',
  );
  const jumps = await page.evaluate(async () => {
    const { physics, garage } = harmakyla;
    const own = harmakyla.car.car.id;
    const overRidges = (dynamics) => {
      physics.dynamics = dynamics;
      at(0, 150);
      autopilot(5, 0, 10);
      const seen = { highest: 0, landings: 0, wasUp: false };
      autopilot(10, 0, 10, 1.2, 1, () => {
        seen.highest = Math.max(seen.highest, physics.tail.height);
        const { isUp } = physics.tail;
        if (seen.wasUp && !isUp) seen.landings++;
        seen.wasUp = isUp;
      });
      return { landings: seen.landings, highest: Math.round(seen.highest * 1000) };
    };
    garage.handOver('kolhoosnik');
    const empty = physics.dynamics;
    const lorry = { empty: overRidges(empty), loaded: overRidges(empty.carrying({ mass: 1200, at: -1.76, height: 1.5 })) };
    garage.handOver('paasik');
    lorry.bus = overRidges(physics.dynamics);
    garage.handOver(own);
    return lorry;
  });
  say('an empty lorry jumps over the ridges in the snow', jumps.empty.landings > 5 && jumps.empty.highest > 20, JSON.stringify(jumps.empty));
  say('with a load on it stays down', jumps.loaded.landings === 0, JSON.stringify(jumps.loaded));
  say('and nobody else notices them', jumps.bus.highest === 0 && jumps.bus.landings === 0, JSON.stringify(jumps.bus));
  const sunk = await page.evaluate(async () => {
    const { driveHeight } = await import('/js/layout.js');
    const { physics } = harmakyla;
    const below = () => driveHeight(physics.x, physics.z) - physics.y;
    at(0, 214);
    adv(0.5);
    const onTheRoad = below();
    autopilot(2, 0, 8);
    adv(1.1, { steer: -0.8, throttle: 1, brake: 0, handbrake: false, look: 0 });
    adv(1.2, { steer: 0, throttle: 1, brake: 0, handbrake: false, look: 0 });
    return { onTheRoad: +onTheRoad.toFixed(2), deep: physics.offroad, inTheField: +below().toFixed(2) };
  });
  say('a car sinks into deep snow and not into the road', sunk.onTheRoad < 0.05 && sunk.deep > 0.9 && sunk.inTheField > 0.07, JSON.stringify(sunk));
  say(
    'every car gets out of deep snow',
    rows.every((r) => r.deep > 7),
  );
  say(
    'no two alike',
    new Set(rows.map((r) => [r.to54, r.top, r.stop, r.coast, r.gas].join())).size === rows.length &&
      Math.max(...rows.map((r) => r.to54)) > 1.4 * Math.min(...rows.map((r) => r.to54)),
    rows.map((r) => `${r.id} ${r.to54}s ${r.stop}m`).join(', '),
  );
  say(
    'doughnuts in every car',
    rows.every((r) => r.ice > 1.2),
    rows.map((r) => r.ice).join(' '),
  );
  await page.evaluate(async () => {
    globalThis.CARS = (await import('/js/cars.js')).CARS;
    globalThis.L = await import('/js/layout.js');
    harmakyla.wildlife.wait = 1e9;
    harmakyla.todo && 0;
  });
  for (const r of rows) {
    const m = await page.evaluate((id) => {
      const a = harmakyla;
      a.car.change(CARS.find((c) => c.id === id));
      at(0, 40);
      adv(0.5);
      a.chauffeur.takeWheel();
      let far = 0,
        sum = 0,
        stuck = 0;
      for (let i = 0; i < 56; i++) {
        adv(0.5);
        far = Math.max(far, L.roadEdge(a.physics.x, a.physics.z));
        sum += Math.abs(a.physics.speed);
      }
      a.chauffeur.handBack();
      return [+far.toFixed(1), +(sum / 56).toFixed(1)];
    }, r.id);
    say('Muri drives ' + r.id, m[0] < 1.5 && m[1] > 4.5, m.join(' m off, m/s '));
  }
  say(
    'advice once',
    ...(await page.evaluate(() => {
      const a = harmakyla,
        G = a.garage;
      a.car.change(CARS.find((c) => c.id === 'metsis'));
      G.memory.advised = ['punane'];
      at(0, 60);
      let n = 0,
        last = '';
      for (let i = 0; i < 60; i++) {
        autopilot(0.5, 0, 8);
        const t = document.querySelector('#say-en').textContent;
        if (/goes through drifts/.test(t) && t !== last) n++;
        last = t;
      }
      return [n === 1 && JSON.parse(localStorage['harmakyla-garage']).advised.includes('metsis'), n];
    })),
  );
};
