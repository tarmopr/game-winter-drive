import { setup } from '../helpers.mjs';
export default async (page) => {
  await setup(page);
  console.log(
    await page.evaluate(() => {
      const a = harmakyla;
      a.titleBlend = 0;
      a.sound.start();
      let honks = 0,
        min = 9,
        bad = 0,
        leaps = 0;
      at(0, 40);
      const seen = new Set();
      for (let i = 0; i < 400; i++) {
        if (i % 25 === 0) a.wildlife.wait = 0;
        if (i % 3 === 0) {
          dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyH' }));
          honks++;
        }
        autopilot(0.5, 0, 12);
        const p = a.physics;
        for (const h of a.wildlife.active) {
          if (h.state === 'leaping') leaps++;
          const s = Math.sin(p.yaw),
            c = Math.cos(p.yaw),
            l = Math.max(-1.6, Math.min(1.6, (h.x - p.x) * s + (h.z - p.z) * c));
          min = Math.min(min, Math.hypot(h.x - p.x - s * l, h.z - p.z - c * l));
          if (![h.x, h.y, h.z, h.lift, h.heading].every(Number.isFinite)) bad++;
        }
        seen.add(document.getElementById('say-et').textContent);
      }
      return JSON.stringify({
        honks,
        leapSamples: leaps,
        closest: +min.toFixed(2),
        bad,
        differentLines: seen.size,
        found: [...a.surprises.found].join(','),
      });
    }),
  );
};
