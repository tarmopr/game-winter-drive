import { setup } from '../helpers.mjs';
// Turns once round at a few places in every weather and counts broken pixels (NaN or infinite) in each stage of the picture.
export default async (page, shot) => {
  await setup(page);
  console.log(
    await page.evaluate(async () => {
      const a = harmakyla,
        r = a.renderer,
        T = await import('three');
      const half = (t) => {
        const b = new Uint16Array(t.width * t.height * 4);
        r.readRenderTargetPixels(t, 0, 0, t.width, t.height, b);
        let n = 0;
        for (let i = 0; i < b.length; i++) if ((b[i] & 0x7c00) === 0x7c00 && (i & 3) !== 3) n++;
        return n / 3;
      };
      const black = (t) => {
        const b = new Uint16Array(t.width * t.height * 4);
        r.readRenderTargetPixels(t, 0, 0, t.width, t.height, b);
        let n = 0;
        for (let i = 0; i < b.length; i += 4) if (!b[i] && !b[i + 1] && !b[i + 2]) n++;
        return n;
      };
      const gl = r.getContext();
      const out = [];
      const { skyEvents } = await import('/js/sky.js');
      const sizes = [...a.game.delivered];
      for (const done of [0, 2, 4, 5, 7, 8]) {
        skyEvents.uAurora.value = done === 4 ? 1 : 0;
        skyEvents.uStarGlow.value.set(done === 4 ? 1 : 0, 0);
        skyEvents.uStarHead.value.set(0.3, 0.4, -0.8).normalize();
        skyEvents.uStarTail.value.set(0.1, 0.5, -0.8).normalize();
        a.game.delivered.clear?.();
        const ids = (await import('/js/layout.js')).deliveries;
        ids.slice(0, done).forEach((h) => a.game.delivered.add(h.id ?? h));
        adv(done ? 3 : 1);
        a.weather?.settle?.();
        for (const [road, i] of [
          [0, 100],
          [0, 500],
          [1, 60],
        ]) {
          at(road, i);
          adv(0.3);
          a.render();
          const s = {};
          let worst = [0, 0, 0];
          const p = a.camera.position.clone();
          for (let k = 0; k < 36; k++) {
            const y = (k * Math.PI) / 18;
            look(p.x, p.y, p.z, p.x + Math.sin(y) * 10, p.y - 1.5, p.z + Math.cos(y) * 10);
            a.post.render(a.scene, a.camera);
            [a.post.sceneTarget, a.post.airTarget, a.post.compositeTarget].forEach((t, j) => {
              worst[j] = Math.max(worst[j], Math.round(j === 2 ? black(t) : half(t)));
            });
          }
          a.freeCamera = false;
          out.push(`delivered ${done} road ${road}/${i}: ${worst[0] + worst[1] === 0 && worst[2] < 9 ? 'whole' : 'BROKEN'} ${worst}`);
        }
      }
      return 'gl error ' + gl.getError() + '\n' + out.join('\n');
    }),
  );
};
