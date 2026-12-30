import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  await setup(page, { hud: true });
  const say = () => page.evaluate(() => document.getElementById('say-et').textContent + ' | ' + document.getElementById('say-en').textContent);
  await page.evaluate(async () => {
    globalThis.L = await import('/js/layout.js');
    globalThis.log = [];
    const g = harmakyla.game,
      o = g.say.bind(g);
    g.say = (...a) => {
      log.push(g.clock.toFixed(1) + ' ' + a[0] + ' | ' + a[1]);
      o(...a);
    };
    adv(8);
  });
  for (const [v, inp] of [
    [6, { steer: 1, throttle: 1, brake: 0, handbrake: false, look: 0 }],
    [6, { steer: -1, throttle: 1, brake: 0, handbrake: true, look: 0 }],
    [0, { steer: 1, throttle: 1, brake: 0, handbrake: false, look: 0 }],
  ]) {
    await page.evaluate(
      ([v, inp]) => {
        const P = harmakyla.physics,
          R = L.RINK;
        log.push('--- entry ' + v);
        P.placeAt(R.x - Math.cos(R.yaw) * 8, R.z - Math.sin(R.yaw) * 8, Math.PI / 2 - R.yaw);
        P.vx = Math.sin(P.yaw) * v;
        P.vz = Math.cos(P.yaw) * v;
        adv(9, inp);
        harmakyla.render();
      },
      [v, inp],
    );
    await shot('d' + v);
    await page.evaluate(() => adv(9));
  }
  console.log(
    await page.evaluate(() => {
      const r = log.join(' // ');
      log.length = 0;
      return r + ' best ' + localStorage.getItem('harmakyla-doughnuts');
    }),
  );
  // the boot
  console.log(
    await page.evaluate(() => {
      const a = harmakyla,
        h = L.houses.find((h) => h.id === 'kuuse');
      globalThis.H = h;
      const P = a.physics;
      P.placeAt(h.gate.x, h.gate.z, Math.atan2(h.x - h.gate.x, h.z - h.gate.z));
      adv(2);
      const key = () => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyH' }));
      for (let i = 0; i < 4; i++) {
        key();
        adv(7);
      }
      const b = a.horn.boots.find((b) => b.whereabouts === 'snow');
      const q = b?.mesh.position;
      const r = 'boot ' + (q ? Math.hypot(q.x - P.x, q.z - P.z).toFixed(1) + ' m away' : 'none');
      if (q) {
        const back = Math.atan2(P.x - q.x, P.z - q.z);
        P.placeAt(q.x + Math.sin(back) * 2.2, q.z + Math.cos(back) * 2.2, P.yaw);
        adv(0.55);
        a.render();
      }
      return r;
    }),
  );
  await shot('fetch');
  console.log(
    await page.evaluate(() => {
      const a = harmakyla;
      adv(3);
      const P = a.physics;
      const s = a.horn.boots.map((b) => b.whereabouts + (b.mesh.visible ? '*' : '')) + '';
      P.placeAt(H.yard.x, H.yard.z, P.yaw);
      let k = 0;
      while (!a.horn.boots.some((b) => b.flight) && k++ < 1200) adv(1 / 60);
      adv(0.5);
      a.render();
      return s + ' waited ' + (k / 60).toFixed(1);
    }),
  );
  await shot('back');
  console.log(
    await page.evaluate(() => {
      adv(8);
      const a = harmakyla;
      dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyH' }));
      adv(2);
      return a.horn.boots.map((b) => b.whereabouts + (b.mesh.visible ? '*' : '')) + ' found ' + [...a.surprises.found] + '\n' + log.join('\n');
    }),
  );
};
