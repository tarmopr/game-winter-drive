// A returning player has the most buttons: a round to go on with, a new one, the garage, and the game to install.
export default async (page, shot) => {
  await page.evaluate(() => {
    const { game } = harmakyla;
    localStorage.setItem('harmakyla-rounds', '3');
    game.delivered.add(game.evening.stops[0].id);
    Object.assign(game, { state: 'driving', elapsed: 90 });
    harmakyla.saveRound();
  });
  await page.reload();
  await page.waitForFunction(() => document.body.classList.contains('ready'));
  await page.evaluate(() => { for (const id of ['title-garage', 'install']) document.getElementById(id).hidden = false; });
  await page.waitForTimeout(1200);
  for (const [width, height] of [[667, 331], [740, 360], [844, 390], [915, 412]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    const title = await page.evaluate(() => document.getElementById('title').scrollHeight);
    console.log(`TITLE ${title <= height ? 'ok' : 'BAD'} ${width}x${height} needs ${title}`);
    await shot(`${width}`);
  }
  await page.evaluate(() => document.querySelector('#title .plan').click());
  const sheet = await page.evaluate(() => { const { scrollHeight, clientHeight } = document.getElementById('plans'); return `${scrollHeight}/${clientHeight}`; });
  console.log(`TITLE ${/^(\d+)\/\1$/.test(sheet) ? 'ok' : 'BAD'} the sheet shows every kind of evening ${sheet}`);
};
