import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  await setup(page, { hud: true });
  await page.evaluate(async () => {
    const L = await import('/js/layout.js');
    harmakyla.paused = true;
    harmakyla.titleBlend = 0;
    for (const h of L.deliveries) harmakyla.game.deliver(h);
    adv(3);
    harmakyla.render();
  });
  console.log('before 6.5 s of play', await page.evaluate(() => document.getElementById('end').className));
  await page.evaluate(() => {
    adv(4);
    harmakyla.render();
  });
  await shot('card');
  await page.click('#end-close');
  await page.evaluate(() => {
    adv(1);
    harmakyla.render();
  });
  await shot('free');
  await page.click('#again');
  await page.evaluate(() => {
    adv(1);
    harmakyla.render();
  });
  await shot('again');
  console.log(
    await page.evaluate(() =>
      JSON.stringify([
        harmakyla.game.state,
        harmakyla.game.delivered.size,
        harmakyla.game.elapsed.toFixed(1),
        document.getElementById('dest-name').textContent,
        getComputedStyle(document.getElementById('dest-arrow')).display,
        document.body.className,
      ]),
    ),
  );
};
