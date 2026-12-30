import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  await setup(page, { hud: true });
  await page.evaluate(async () => {
    globalThis.L = await import('/js/layout.js');
    globalThis.S = (await import('/js/lighting.js')).shared;
    const a = harmakyla;
    a.titleBlend = 0;
    a.wildlife.wait = 1e9;
    a.game.messageUntil = 0;
    const snd = a.sound;
    globalThis.heard = [];
    for (const k of ['bark', 'howl', 'horn', 'yelp', 'moo', 'crow', 'hoot', 'knock', 'bell', 'relay']) snd[k] = () => heard.push(k);
  });
  const c = (L) => L;
  await page.evaluate(() => {
    const h = L.houses.find((h) => h.type === 'church');
    const r = L.nearestRoad(h.x, h.z);
    const P = harmakyla.physics;
    P.placeAt(r.x, r.z, Math.atan2(h.x - r.x, h.z - r.z));
    harmakyla.chase.snap(P, P.snapshot());
    adv(1);
    harmakyla.render();
  });
  await shot('ch_on');
  await page.evaluate(() => {
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyL' }));
    adv(1);
    harmakyla.render();
  });
  await shot('ch_off');
  console.log(
    await page.evaluate(() => {
      const o = [];
      for (let i = 0; i < 4; i++) {
        dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyL' }));
        adv(1);
        o.push(document.getElementById('say-en').textContent + ' lit=' + harmakyla.surprises.churchLit);
      }
      return o.join(' | ') + ' heard ' + heard.join(',');
    }),
  );
  console.log(
    await page.evaluate(() => {
      const a = harmakyla,
        P = a.physics,
        out = [];
      for (const h of L.houses.filter((h) => !['flats', 'church'].includes(h.type))) {
        heard.length = 0;
        a.game.messageUntil = 0;
        a.game.delivered = new Set(L.deliveries.map((d) => d.id));
        P.placeAt(h.yard.x, h.yard.z, h.yaw + Math.PI);
        a.surprises.host = null;
        adv(1.5);
        const said = document.getElementById('say-et').textContent;
        const lv = [];
        for (let i = 0; i < 8; i++) {
          adv(0.24);
          lv.push(S.uGroupLevel.value[h.lightGroup]);
        }
        out.push(h.id + ': ' + said + ' [' + heard.join(',') + '] blink ' + lv.join(''));
      }
      return out.join('\n');
    }),
  );
  await page.evaluate(() => {
    const a = harmakyla,
      h = L.houses.find((h) => h.id === 'tamme');
    a.surprises.host = null;
    a.game.messageUntil = 0;
    at(0, 0);
    const P = a.physics;
    P.placeAt(h.yard.x, h.yard.z, h.yaw + Math.PI * 0.8);
    a.chase.snap(P, P.snapshot());
    adv(1.6);
    a.render();
  });
  await shot('yard');
  await page.evaluate(() => {
    const a = harmakyla,
      h = L.houses.find((h) => h.id === 'ranna');
    a.surprises.host = null;
    a.game.messageUntil = 0;
    const P = a.physics;
    P.placeAt(h.yard.x, h.yard.z, h.yaw + Math.PI * 0.8);
    a.chase.snap(P, P.snapshot());
    adv(2.4);
    a.render();
  });
  await shot('sauna');
};
