import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  await setup(page, { hud: true, travellers: true });
  console.log(
    await page.evaluate(async () => {
      const L = await import('/js/layout.js');
      const a = harmakyla,
        P = a.physics,
        G = a.game;
      const out = [];
      for (let n = 0; n < L.deliveries.length; n++) {
        const h = L.deliveries[n];
        const road = L.roads.indexOf(h.gate.road);
        const S = L.roads[road].samples;
        let gi = 0,
          bd = 1e9;
        S.forEach((s, i) => {
          const d = (s.x - h.gate.x) ** 2 + (s.z - h.gate.z) ** 2;
          if (d < bd) {
            bd = d;
            gi = i;
          }
        });
        const back = Math.min(45, gi - 2);
        let dir = 1,
          start = gi - 45;
        if (!L.roads[road].closed && gi < 30) {
          dir = -1;
          start = Math.min(S.length - 3, gi + 45);
        }
        if (h.id === 'ranna') {
          dir = 1;
          start = 1;
        }
        at(road, ((start % S.length) + S.length) % S.length, 1.2, dir);
        a.stories.postman.rideOnUnseen();
        let t = 0;
        const before = G.delivered.size;
        while (t < 25 && !G.delivered.has(h.id)) {
          const v = Math.hypot(P.vx, P.vz);
          const d = Math.hypot(P.x - h.gate.x, P.z - h.gate.z);
          autopilot(1 / 60, road, d < 10 ? 0 : h.id === 'ranna' ? 5 : 9, 1.2, dir);
          if (d < 8.5) {
            a.override = { steer: 0, throttle: 0, brake: v > 0.4 ? 1 : 0, handbrake: v <= 0.4, look: 0 };
            a.advance(1 / 60);
          }
          t += 1 / 60;
        }
        out.push(
          [
            h.id,
            h.gate.road.kind,
            G.delivered.has(h.id),
            +t.toFixed(1),
            +Math.hypot(P.x - h.gate.x, P.z - h.gate.z).toFixed(1),
            +Math.hypot(P.x - h.tree.x, P.z - h.tree.z).toFixed(1),
          ].join(' '),
        );
        if (n === 0) {
          adv(1.2, { steer: 0, throttle: 0, brake: 0, handbrake: true, look: 0 });
          a.render();
          globalThis.mid = 1;
        }
      }
      return out.join('\n') + '\nstate ' + G.state;
    }),
  );
  await page.evaluate(() => {
    adv(3, { steer: 0, throttle: 0, brake: 0, handbrake: true, look: 0 });
    harmakyla.render();
  });
  await shot('end1');
  await page.waitForTimeout(6800);
  await shot('end2');
};
