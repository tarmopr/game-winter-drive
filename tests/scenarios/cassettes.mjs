import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  await setup(page, { hud: true });
  console.log(
    'TAPE',
    await page.evaluate(() => {
      const a = harmakyla;
      adv(1);
      a.game.messageUntil = 0;
      const c = a.stories.cassettes;
      return [...c.lost].map(([find, t]) => find + ' ' + [t.spot.x, t.spot.z].map((v) => v.toFixed(0))).join(' | ');
    }),
  );
  for (let i = 0; i < 5; i++) {
    await page.evaluate((i) => {
      const a = harmakyla;
      const c = a.stories.cassettes;
      [globalThis.tapeName, globalThis.t] = [...c.lost].find(([, tape]) => !tape.takesOffAt);
      const s = t.spot;
      const f = { x: Math.sin(s.yaw), z: Math.cos(s.yaw) };
      a.game.messageUntil = 0;
      // approach from 26 m before along the road
      const yaw = s.yaw + Math.PI;
      const L = { x: Math.cos(yaw), z: -Math.sin(yaw) };
      globalThis.near = (d, off = 2.8) => {
        const bx = s.x + L.x * off - Math.sin(yaw) * d,
          bz = s.z + L.z * off - Math.cos(yaw) * d;
        a.physics.placeAt(bx, bz, yaw);
        a.pose = a.physics.snapshot();
        a.chase.snap(a.physics, a.pose);
      };
      near(22);
      a.freeCamera = false;
      adv(0.4);
      a.game.messageUntil = 0;
      adv(0.05);
      a.render();
    }, i);
    await shot('far' + i);
    await page.evaluate((i) => {
      const a = harmakyla;
      const s = t.spot;
      const f = { x: Math.sin(s.yaw), z: Math.cos(s.yaw) };
      near(9);
      const y = t.thing.root.position.y;
      look(s.x + f.x * 1.5 - f.z * 0.3, y + 0.8, s.z + f.z * 1.5 + f.x * 0.3, s.x, y + 0.15, s.z, 34);
      adv(0.2);
      a.game.messageUntil = 0;
      adv(0.02);
      a.render();
    }, i);
    await shot('near' + i);
    console.log(
      'TAPE',
      await page.evaluate(() => {
        const a = harmakyla;
        a.freeCamera = false;
        near(3);
        a.game.messageUntil = 0;
        const f = tapeName;
        let out = '';
        for (let k = 0; k < 260; k++) {
          a.advance(1 / 60);
          a.album.afterDrawing();
        }
        out =
          f +
          ' said "' +
          document.getElementById('say-en').textContent +
          '" radio ' +
          a.radio.isOn +
          ' guest ' +
          Boolean(a.radio.guest) +
          ' caption ' +
          document.getElementById('radio-en').textContent +
          ' songs ' +
          a.radio.stations.find((s) => s.id === 'harmakyla').songs.length +
          ' left ' +
          a.stories.cassettes.lost.size;
        a.render();
        return out;
      }),
    );
    if (i < 1) await shot('got' + i);
  }
  console.log(
    'TAPE',
    await page.evaluate(() => {
      const a = harmakyla;
      adv(6);
      const s = document.getElementById('say-en').textContent;
      adv(60);
      return s + ' | radio after ' + a.radio.isOn + ' stored ' + localStorage.getItem('harmakyla-tapes');
    }),
  );
};
