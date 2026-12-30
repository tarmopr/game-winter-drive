import { setup } from '../helpers.mjs';
// Long random drive with constant encounters: closest gap to the car, obstacle overlaps, encounter counts
export default async (page) => {
  await setup(page);
  console.log(
    await page.evaluate(async () => {
      const a = harmakyla,
        W = a.wildlife,
        P = a.physics;
      a.titleBlend = 0;
      const C = await import('/js/colliders.js');
      const seen = {};
      let min = 9,
        inside = 0,
        frames = 0,
        fail = 0,
        maxLife = 0,
        cost = 0,
        n = 0;
      const T0 = performance.now();
      for (const [i, dir, v] of [
        [430, 1, 14],
        [620, -1, 16],
        [700, 1, 10],
        [20, 1, 14],
      ]) {
        at(0, i, 1.2, dir);
        for (let e = 0; e < 120; e++) {
          if (performance.now() - T0 > 50000) break;
          if (!W.active.length) {
            W.wait = 0;
          }
          autopilot(0.5, 0, v, 1.2, dir, () => {
            for (const h of W.active) {
              frames++;
              seen[h.kind] ??= new Set();
              if (h.seen) seen[h.kind].add(Math.round(h.x / 60) + ':' + Math.round(h.z / 60) + dir);
              const s = Math.sin(P.yaw),
                c = Math.cos(P.yaw),
                l = Math.max(-1.6, Math.min(1.6, (h.x - P.x) * s + (h.z - P.z) * c));
              min = Math.min(min, Math.hypot(h.x - P.x - s * l, h.z - P.z - c * l));
              if (P.grid.near(h.x, h.z).some((o) => o.kind !== 'brush' && C.distanceToObstacle(o, h.x, h.z) < 0.1)) inside++;
              maxLife = Math.max(maxLife, h.clock);
            }
          });
        }
      }
      return JSON.stringify({
        closestToCarCentreline: +min.toFixed(2),
        framesInsideObstacles: inside,
        frames,
        encountersSeen: Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, v.size])),
        maxLife: +maxLife.toFixed(1),
      });
    }),
  );
};
