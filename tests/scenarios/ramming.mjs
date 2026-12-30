import { setup } from '../helpers.mjs';
export default async (page) => {
  await setup(page);
  console.log(
    await page.evaluate(async () => {
      const P = harmakyla.physics;
      const L = await import('/js/layout.js');
      const C = await import('/js/colliders.js');
      const O = L.obstacles;
      const res = {};
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const HULL = [
        [1.12, 0.76],
        [0, 0.78],
        [-1.1, 0.76],
      ];
      const overlap = () => {
        let m = 9;
        for (const [z, r] of HULL) {
          const x = P.x + Math.sin(P.yaw) * z,
            zz = P.z + Math.cos(P.yaw) * z;
          for (const o of P.grid.near(x, zz)) {
            if (o.kind === 'brush') continue;
            m = Math.min(m, C.distanceToObstacle(o, x, zz) - r);
          }
        }
        return m;
      };
      const by = {};
      for (const o of O) (by[o.kind + (o.box ? '-box' : '')] ??= []).push(o);
      const bad = [];
      for (const [k, list] of Object.entries(by)) {
        let n = 0,
          pass = 0,
          worst = 9,
          maxV = 0,
          shove = 0;
        const pick = list.length > 60 ? Array.from({ length: 60 }, () => list[Math.floor(rnd() * list.length)]) : list;
        for (const o of pick) {
          if (Math.abs(o.x) > 300 || Math.abs(o.z) > 300) continue;
          for (const reverse of [0, 1]) {
            let a = 0,
              ok = false;
            const D = (o.box ? Math.hypot(o.hx, o.hz) : o.r) + 5;
            for (let t = 0; t < 14 && !ok; t++) {
              a = rnd() * 6.283;
              P.placeAt(o.x - Math.sin(a) * D, o.z - Math.cos(a) * D, a + (reverse ? Math.PI : 0));
              ok = overlap() > 0.3;
            }
            if (!ok) continue;
            const v = reverse ? -5 : 11;
            P.vx = Math.sin(P.yaw) * v;
            P.vz = Math.cos(P.yaw) * v;
            n++;
            let min = 9,
              lx = P.x,
              lz = P.z,
              jump = 0;
            for (let i = 0; i < 240; i++) {
              P.step({ steer: 0, throttle: reverse ? 0 : 1, brake: reverse ? 1 : 0, handbrake: false }, 1 / 120);
              if (i % 4 === 3) {
                min = Math.min(min, overlap());
                const j = Math.hypot(P.x - lx, P.z - lz);
                jump = Math.max(jump, j);
                lx = P.x;
                lz = P.z;
              }
            }
            worst = Math.min(worst, min);
            shove = Math.max(shove, jump);
            const past = (P.x - o.x) * Math.sin(a) + (P.z - o.z) * Math.cos(a);
            if (min < -0.12) bad.push([k, o.x.toFixed(1), o.z.toFixed(1), 'overlap', min.toFixed(2), 'past', past.toFixed(1)].join(' '));
            if (!Number.isFinite(P.x)) bad.push('NaN ' + k);
          }
        }
        res[k] = `${list.length} objects, ${n} hits, deepest overlap ${worst.toFixed(2)} m, biggest move/33ms ${shove.toFixed(2)} m`;
      }
      return (
        Object.entries(res)
          .map((r) => r.join(': '))
          .join('\n') +
        '\nBAD ' +
        bad.length +
        '\n' +
        bad.slice(0, 20).join('\n')
      );
    }),
  );
};
