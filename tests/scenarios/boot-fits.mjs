import { setup } from '../helpers.mjs';

const SIZES = [[360, 640], [390, 780], [568, 320], [667, 330], [844, 390], [1180, 820]];

// The card under a thing keeps off its neighbours on every phone, also with the most buttons there are.
export default async (page, shot) => {
  await setup(page, { hud: true, drive: false });
  await page.evaluate(() => {
    const a = harmakyla;
    a.playsUpright = true;
    a.begin();
    const { x, z } = a.snowman.place;
    a.placeCar(x + 5, z - 3, 0);
    adv(1);
    a.purse.things = { kohuke: 12, coffee: 1, egg: 1, candle: 3, sparkler: 1 };
    a.bootVisit.open();
  });
  await page.waitForFunction(() => harmakyla.indoors.room && !harmakyla.indoors.isMoving, null, { timeout: 20000 });
  await page.evaluate(() => { adv(5.5); });
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(250);
    const problems = await page.evaluate(() => {
      adv(0.5);
      harmakyla.render();
      const buttons = [...document.querySelectorAll('#things button')].map((button) => [button.innerText || button.ariaLabel, button.getBoundingClientRect()]);
      const isOut = ({ left, top, right, bottom }) => left < 0 || top < 0 || right > innerWidth || bottom > innerHeight;
      const overlap = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      const lying = buttons.filter(([, box], i) => isOut(box) || box.height < 30 || buttons.some(([, other], j) => j !== i && overlap(box, other)));
      return [...lying.map(([name]) => name), document.querySelectorAll('#things-deeds button').length === 4 ? '' : 'not four deeds'].filter(Boolean).join(', ');
    });
    console.log(`FITS ${problems ? 'BAD' : 'ok'} ${width}x${height} ${problems}`);
    await shot(`${width}x${height}`);
  }
};
