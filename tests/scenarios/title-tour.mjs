export default async (page, shot) => {
  const st = () =>
    page.evaluate(
      () =>
        [
          harmakyla.tour.view?.name ?? '-',
          document.body.className.replace(/ready|steers-with-buttons/g, '').trim(),
          harmakyla.game.state,
          harmakyla.physics.x | 0,
          harmakyla.physics.z | 0,
        ] + '',
    );
  await page.evaluate(() => {
    const a = harmakyla;
    a.paused = false;
    a.tour.waited = 28.5;
    globalThis.g = [];
    let l = performance.now();
    const f = (t) => {
      g.push([a.tour.view?.name, t - l]);
      l = t;
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  console.log('A before', await st());
  await page.waitForTimeout(2500);
  console.log('B after 30s', await st());
  await page.waitForTimeout(6000);
  console.log('C untouched', await st());
  await page.mouse.move(600, 300);
  await page.waitForTimeout(100);
  console.log('D mouse moved', await st());
  await page.waitForTimeout(5500);
  console.log('E next view', await st());
  const seen = [];
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => {
      harmakyla.tour.clock = 9.9;
    });
    await page.waitForTimeout(1900);
    seen.push(await st());
  }
  console.log('F', seen.join(' / '));
  console.log(
    'G frames',
    await page.evaluate(() => {
      const by = {};
      for (const [n, t] of g) (by[n ?? 'title'] ??= []).push(t);
      return Object.entries(by)
        .map(([n, l]) => {
          l.sort((a, b) => a - b);
          return n + ' ' + l[l.length >> 1].toFixed(0) + '/' + l.at(-1).toFixed(0);
        })
        .join(', ');
    }),
  );
  await page.waitForTimeout(6500);
  console.log('G2', await st());
  const q = await page.evaluate(() => {
    const r = document.getElementById('start').getBoundingClientRect();
    return [r.x + r.width / 2, r.y + r.height / 2];
  });
  if (process.env.TOUCH) await page.touchscreen.tap(...q);
  else {
    await page.mouse.move(q[0] + 90, q[1] - 50);
    await page.waitForTimeout(400);
    await page.click('#start', { timeout: 4000 });
  }
  await page.waitForTimeout(300);
  await shot('_cut');
  await page.waitForTimeout(1500);
  console.log('H started', await st());
  await shot('_go');
  console.log('I animals left', await page.evaluate(() => harmakyla.wildlife.active.length + ' groups ' + harmakyla.tour.view));
};
