import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  await setup(page, { hud: true });
  console.log(
    await page.evaluate(async () => {
      const L = await import('/js/layout.js');
      const a = harmakyla;
      a.titleBlend = 0;
      a.sound.start();
      const out = [];
      const real = a.game.awaits;
      for (const waiting of [true, false])
        for (const h of L.houses) {
          a.horn.reset();
          a.game.awaits = () => waiting && h.deliver === true;
          a.physics.placeAt(h.gate.x, h.gate.z, h.yaw);
          const said = new Set();
          for (let i = 0; i < 6; i++) {
            dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyH' }));
            adv(8);
            said.add(document.getElementById('say-et').textContent);
          }
          out.push((waiting ? 'W ' : '- ') + h.id + ' ' + said.size + ' ' + [...said][0]);
        }
      a.game.awaits = real;
      return out.join('\n');
    }),
  );
  console.log(
    await page.evaluate(async () => {
      const L = await import('/js/layout.js'),
        Li = await import('/js/lighting.js');
      const a = harmakyla,
        h = L.houses.find((h) => h.id === 'ranna');
      a.game.deliver(h);
      adv(5);
      return 'sauna gate level ' + Li.shared.uGroupLevel.value[h.deliveryIndex];
    }),
  );
  await page.evaluate(async () => {
    const L = await import('/js/layout.js');
    const h = L.houses.find((h) => h.id === 'ranna'),
      g = h.gate;
    const dx = g.x - h.x,
      dz = g.z - h.z,
      d = Math.hypot(dx, dz);
    look(g.x + (dx / d) * 14, h.groundY + 3, g.z + (dz / d) * 14, h.x, h.groundY + 1.5, h.z, 50);
    harmakyla.render();
  });
  await shot('sauna');
};
