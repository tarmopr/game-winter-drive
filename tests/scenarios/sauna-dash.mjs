import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  await setup(page, { hud: true });
  console.log(
    await page.evaluate(() => {
      const a = harmakyla,
        S = a.sauna;
      a.titleBlend = 0;
      a.wildlife.wait = 1e9;
      a.sound.start();
      const o = [];
      const say = () => document.getElementById('say-et').textContent;
      const honk = () => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyH' }));
      const put = () => {
        a.physics.placeAt(184, 49, -1.2);
        a.pose = a.physics.snapshot();
        a.chase.snap(a.physics, a.pose);
      };
      put();
      // 1 honking 60 times: how often does he run, lines
      a.passenger.stopped = 0;
      let runs = 0,
        quiet = [],
        n = 0;
      const lines = new Set();
      for (let i = 0; i < 60; i++) {
        honk();
        adv(0.6);
        a.passenger.settle();
        if (S.stage) {
          runs++;
          quiet.push(n);
          n = 0;
          let t = 0;
          while (S.stage && t < 40) {
            adv(0.5);
            t += 0.5;
            a.passenger.settle();
            lines.add(say());
          }
        } else {
          n++;
          lines.add(say());
        }
        adv(5);
        a.passenger.settle();
        put();
      }
      o.push('runs ' + runs + ' of 60, quiet honks before each ' + quiet.join(','));
      o.push([...lines].join('\n'));
      // 2 car parked on the path
      put();
      S.startDash();
      adv(1.2);
      a.physics.placeAt(179.5, 59.6, 0.3);
      let min = 9,
        stuck = 0;
      for (let i = 0; i < 240; i++) {
        adv(1 / 30);
        if (S.stage === 'out' || S.stage === 'back') {
          const g = S.guest.root.position;
          const r = S.gapToCar(a.physics, g.x, g.z);
          min = Math.min(min, r.gap);
          if (S.speed < 0.1) stuck++;
        }
      }
      o.push('parked on path: gap ' + min.toFixed(2) + ' waiting frames ' + stuck + ' line ' + say());
      a.physics.placeAt(184, 49, -1.2);
      let t = 0;
      while (S.stage && t < 40) {
        adv(0.5);
        t += 0.5;
      }
      o.push('moved away: finished in ' + t + ' s');
      // 3 car charging along the path at him
      S.startDash();
      adv(2.0);
      min = 9;
      a.physics.placeAt(172, 60.2, 1.6);
      for (let i = 0; i < 200; i++) {
        a.override = { steer: 0, throttle: 1, brake: 0, handbrake: false, look: 0 };
        a.advance(1 / 60);
        const g = S.guest.root.position;
        if (S.stage === 'out') min = Math.min(min, S.gapToCar(a.physics, g.x, g.z).gap);
      }
      o.push('car charging: closest ' + min.toFixed(2) + ' NaN ' + [S.guest.root.position.x, S.heading].some(Number.isNaN));
      // 4 drive straight at the open water
      S.reset();
      o.push('after reset stage ' + S.stage + ' door ' + S.doorOpen + ' visible ' + S.guest.root.visible);
      let into = 0;
      for (const [x, z, yaw] of [
        [178, 49, -0.9],
        [160, 66, 2.4],
        [167, 48, 0],
        [156, 56, 1.57],
        [176, 61, -1.9],
      ]) {
        a.physics.placeAt(x, z, yaw);
        for (let i = 0; i < 240; i++) {
          a.override = { steer: 0, throttle: 1, brake: 0, handbrake: false, look: 0 };
          a.advance(1 / 60);
          const P = a.physics;
          for (const l of [-1.8, 0, 1.8]) {
            const dx = P.x + Math.sin(P.yaw) * l - 167.2,
              dz = P.z + Math.cos(P.yaw) * l - 57.6;
            const s = Math.sin(Math.atan2(-0.947, -0.32)),
              c = Math.cos(Math.atan2(-0.947, -0.32));
            if (Math.abs(dx * c - dz * s) < 0.85 && Math.abs(dx * s + dz * c) < 1.25) into++;
          }
        }
      }
      o.push('car frames over open water ' + into);
      const g = a.wildlife.grid;
      return o.join('\n');
    }),
  );
  console.log(
    await page.evaluate(async () => {
      const L = await import('/js/layout.js');
      const C = await import('/js/colliders.js');
      let bad = [];
      for (const p of L.saunaPath.slice(6)) {
        const o = L.obstacles.find((o) => C.distanceToObstacle(o, p.x, p.z) < 0.25);
        if (o) bad.push(p.x.toFixed(1) + ',' + p.z.toFixed(1) + ' ' + o.kind);
      }
      return 'path obstacles: ' + (bad.join(' ') || 'none');
    }),
  );
};
