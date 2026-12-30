export default async (page, shot) => {
  await page.addInitScript(() => {
    globalThis.claude = {
      hot: {
        snapshot(f) {
          globalThis.snap = f;
        },
        ready(cb) {
          globalThis.cb = cb;
          cb(JSON.parse(sessionStorage.getItem('s') || '{}'));
        },
      },
    };
  });
  await page.reload();
  await page.waitForFunction(() => document.body.classList.contains('ready'));
  await page.click('#start');
  await page.waitForTimeout(400);
  console.log('first target:', await page.textContent('#dest-name'));
  await page.evaluate(() => {
    const g = harmakyla.game;
    g.delivered.add('kase');
    g.delivered.add('oja');
    harmakyla.physics.placeAt(-14, 10, 3);
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => sessionStorage.setItem('s', JSON.stringify(snap())));
  await page.reload();
  await page.waitForFunction(() => document.body.classList.contains('ready'));
  await page.waitForTimeout(500);
  console.log(
    'after reload:',
    await page.evaluate(() =>
      JSON.stringify({
        s: harmakyla.game.state,
        d: [...harmakyla.game.delivered],
        x: harmakyla.physics.x,
        z: harmakyla.physics.z,
        left: document.getElementById('count').textContent,
      }),
    ),
  );
};
