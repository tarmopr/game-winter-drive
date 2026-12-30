import { setup } from '../helpers.mjs';
// Drives with the real loop and logs what the dog does and when
export default async (page) => {
  await setup(page);
  console.log(
    await page.evaluate(() => {
      const a = harmakyla,
        p = a.passenger,
        log = [];
      a.titleBlend = 0;
      const s = a.sound;
      for (const k of ['bark', 'howl', 'horn', 'yelp']) s[k] = () => log.push('  sound ' + k);
      const run = (label, sec, step) => {
        let last = '';
        log.push(label);
        for (let t = 0; t < sec; t += 0.25) {
          step?.();
          adv(0.25);
          const now =
            Object.entries(p.pose)
              .filter(([k, v]) => typeof v === 'number' && Math.abs(v) > 0.35)
              .map(([k, v]) => k + (v < 0 ? '-' : ''))
              .join('+') || 'still';
          if (now !== last) {
            log.push('  ' + t.toFixed(2) + 's ' + now);
            last = now;
          }
        }
      };
      a.wildlife.wait = 1e9;
      at(0, 60);
      run('cruise 12', 5, () => autopilot(0.02, 0, 12));
      run('hard brake', 3, () => {
        a.physics.vx *= 0.55;
        a.physics.vz *= 0.55;
      });
      run('idle 48 s', 48);
      at(0, 480);
      autopilot(1.5, 0, 12);
      a.wildlife.meet(a.physics, 'fox');
      run('fox ahead', 4, () => autopilot(0.02, 0, 8));
      return log.join('\n');
    }),
  );
};
