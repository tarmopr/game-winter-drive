import { setup } from '../helpers.mjs';
export default async (page) => {
  await setup(page);
  console.log(
    await page.evaluate(() => {
      const P = harmakyla.physics,
        o = [],
        v = () => Math.hypot(P.vx, P.vz);
      const run = (s, i) => {
        for (let k = 0; k < s * 120; k++) P.step({ throttle: 0, brake: 0, steer: 0, handbrake: false, ...i }, 1 / 120);
      };
      at(0, 300);
      let t = 0;
      while (v() < 13 && t < 20) {
        run(1 / 60, { throttle: 1 });
        t += 1 / 60;
      }
      o.push('0-13 ' + t.toFixed(1) + 's');
      let d = [P.x, P.z];
      t = 0;
      while (v() > 0.3 && t < 10) {
        run(1 / 60, { brake: 1 });
        t += 1 / 60;
      }
      o.push('brake ' + t.toFixed(1) + 's ' + Math.hypot(P.x - d[0], P.z - d[1]).toFixed(1) + 'm');
      at(0, 300);
      t = 0;
      while (v() < 8 && t < 20) {
        run(1 / 60, { throttle: 1 });
        t += 1 / 60;
      }
      let y = P.yaw;
      run(1, { throttle: 0.4, steer: 1 });
      o.push('turn@8 ' + (P.yaw - y).toFixed(2));
      at(0, 300);
      t = 0;
      while (v() < 11 && t < 20) {
        run(1 / 60, { throttle: 1 });
        t += 1 / 60;
      }
      y = P.yaw;
      run(0.5, { throttle: 0.3, steer: 1, handbrake: true });
      run(0.5, { throttle: 0.3, steer: 1 });
      o.push('handbrake ' + (P.yaw - y).toFixed(2));
      return o.join(' | ');
    }),
  );
};
