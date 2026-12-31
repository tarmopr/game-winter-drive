// A phone may take the graphics away from a game in the background. It has to come back by itself, with the round still there.
export default async (page) => {
  await page.click('#start');
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    for (const id of ['kase', 'oja']) harmakyla.game.delivered.add(id);
    harmakyla.isTheOldPage = true;
    const graphics = harmakyla.renderer.getContext().getExtension('WEBGL_lose_context');
    graphics.loseContext();
    setTimeout(() => graphics.restoreContext(), 300);
  });
  await page.waitForFunction(() => globalThis.harmakyla && !harmakyla.isTheOldPage && document.body.classList.contains('ready'), null, { timeout: 60000 });
  console.log('GRAPHICS built afresh');
  await page.click('#start');
  await page.waitForTimeout(500);
  const delivered = await page.evaluate(() => [...harmakyla.game.delivered]);
  console.log('GRAPHICS', delivered.length === 2 ? 'the round goes on' : 'the round is LOST', JSON.stringify(delivered));
};
