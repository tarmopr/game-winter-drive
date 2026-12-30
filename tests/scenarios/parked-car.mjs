import { setup } from '../helpers.mjs';
// Stands still all over the map and only steers. Nothing may move.
export default async (page) => {
  await setup(page);
  console.log(
    await page.evaluate(() => {
      const a = harmakyla,
        P = a.physics;
      const spots = [];
      a.game_roads.forEach((r, ri) => {
        for (let i = 3; i < r.samples.length - 3; i += Math.max(6, Math.floor(r.samples.length / 16))) spots.push([ri, i, 1.2, 1]);
      });
      for (let i = 20; i < 700; i += 70) spots.push([0, i, 6, 1]);
      const run = (spot, drive) => {
        at(...spot);
        for (let k = 0; k < 20; k++) P.step({ steer: 0, throttle: 0, brake: 0, handbrake: false, look: 0 }, 1 / 60);
        const { x, z, yaw } = P;
        for (let k = 0; k < 300; k++) P.step({ steer: 0, throttle: 0, brake: 0, handbrake: false, look: 0, ...drive(k / 60) }, 1 / 60);
        return { moved: Math.hypot(P.x - x, P.z - z), turned: Math.abs(Math.atan2(Math.sin(P.yaw - yaw), Math.cos(P.yaw - yaw))) };
      };
      const out = [];
      for (const [name, drive] of Object.entries({
        straight: () => ({}),
        left: () => ({ steer: -1 }),
        right: () => ({ steer: 1 }),
        'left-right': (t) => ({ steer: Math.floor(t) % 2 ? 1 : -1 }),
        handbrake: () => ({ steer: 1, handbrake: true }),
      })) {
        const all = spots.map((s) => ({ ...run(s, drive), s }));
        const worst = all.reduce((p, q) => (q.moved > p.moved ? q : p));
        const turned = Math.max(...all.map((q) => q.turned));
        const mean = all.reduce((p, q) => p + q.moved, 0) / all.length;
        out.push(
          `${worst.moved < 0.05 && turned < 0.02 ? 'STILL' : 'MOVES'} ${name}: mean ${mean.toFixed(2)} m, worst ${worst.moved.toFixed(2)} m at ${worst.s}, turned ${(turned * 57.3).toFixed(1)} deg, over 5 cm ${all.filter((q) => q.moved > 0.05).length}/${all.length}`,
        );
      }
      return out.join('\n');
    }),
  );
};
