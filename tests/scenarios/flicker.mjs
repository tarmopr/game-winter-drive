import { setup } from '../helpers.mjs';
// second difference over consecutive frames: |a-2b+c| is ~0 for smooth motion, high for alternation
export default async (page, shot) => {
  await setup(page, { hud: false, travellers: true });
  // He starts anywhere on his round, and whoever meets him here brakes and shakes the picture.
  await page.evaluate(() => { harmakyla.stories.postman.metres = 0; });
  const cases = [
    { name: 'forest', at: [0, 500, 1], speed: 12, noSnow: true },
    { name: 'slow', at: [0, 500, 1], speed: 0.6, noSnow: true, n: 24 },
  ];
  for (const c of cases) {
    const r = await page.evaluate(async (c) => {
      const a = harmakyla;
      const W = innerWidth,
        H = innerHeight;
      a.scene.traverse((o) => {
        if (/snowfall|flakes/i.test(o.name)) o.visible = !c.noSnow;
      });
      if (c.noSnow && a.snowfall) (a.snowfall.object ?? a.snowfall.points ?? a.snowfall.mesh ?? a.snowfall).visible = false;
      const [road, i, dir] = c.at;
      at(road, i, 1.2, dir);
      if (c.look) {
        look(...c.look);
      } else a.freeCamera = false;
      const cv = document.createElement('canvas');
      cv.width = W;
      cv.height = H;
      const g = cv.getContext('2d', { willReadFrequently: true });
      const grab = () => {
        a.render();
        g.drawImage(a.renderer.domElement, 0, 0, W, H);
        const d = g.getImageData(0, 0, W, H).data;
        const l = new Float32Array(W * H);
        for (let k = 0; k < l.length; k++) l[k] = d[k * 4] * 0.3 + d[k * 4 + 1] * 0.59 + d[k * 4 + 2] * 0.11;
        return l;
      };
      autopilot(c.warm ?? 2, road, c.speed, 1.2, dir);
      const f = [];
      const heat = new Float32Array(W * H);
      const n = c.n ?? 16;
      const input = () => (c.speed ? autopilot(1 / 60, road, c.speed, 1.2, dir) : adv(1 / 60));
      for (let k = 0; k < n; k++) {
        input();
        f.push(grab());
        if (f.length > 3) f.shift();
        if (f.length === 3) for (let p = 0; p < heat.length; p++) heat[p] += Math.abs(f[0][p] - 2 * f[1][p] + f[2][p]) / (n - 2);
      }
      let sum = 0,
        hot = 0;
      for (const v of heat) {
        sum += v;
        if (v > 12) hot++;
      }
      const out = g.createImageData(W, H);
      for (let p = 0; p < heat.length; p++) {
        const v = Math.min(255, heat[p] * 8);
        out.data[p * 4] = v;
        out.data[p * 4 + 1] = v > 128 ? (v - 128) * 2 : 0;
        out.data[p * 4 + 2] = f[1][p] * 0.5;
        out.data[p * 4 + 3] = 255;
      }
      g.putImageData(out, 0, 0);
      cv.id = 'heat';
      cv.style.cssText = 'position:fixed;inset:0;z-index:999;width:100%;height:100%';
      return new Promise((res) => {
        globalThis.showHeat = () => document.body.append(cv);
        globalThis.hideHeat = () => cv.remove();
        res(`mean ${(sum / heat.length).toFixed(2)} hot ${((100 * hot) / heat.length).toFixed(2)}%`);
      });
    }, c);
    console.log(c.name, r);
    await shot(c.name + '_f');
    await page.evaluate(() => showHeat());
    await shot(c.name + '_h');
    await page.evaluate(() => hideHeat());
  }
};
