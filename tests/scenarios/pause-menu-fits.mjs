export default async (page, shot) => {
  const pages = await page.evaluate(async () => {
    const a = harmakyla;
    document.getElementById('loading').style.display = 'none';
    document.getElementById('start').click();
    document.querySelector('#turn button').click();
    a.game.begin();
    for (const f of ['tune', 'leap', 'kratt']) a.surprises.found.add(f);
    a.todo.unfinished.slice(0, 11).forEach(({ id }) => a.todo.done.add(id));
    a.outfit.earn(a.todo.done.size);
    for (let i = 0; i < 30; i++) a.advance(1 / 60);
    const { TODO_PAGES } = await import('/js/todoPages.js');
    return TODO_PAGES.length;
  });
  await page.waitForTimeout(300);
  for (const [w, h] of [
    [360, 640],
    [375, 667],
    [390, 780],
    [568, 320],
    [667, 262],
    [667, 330],
    [844, 390],
    [874, 292],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(() => harmakyla.setHalted(true));
    const tallest = await page.evaluate((pages) => {
      const heights = Array.from({ length: pages }, (_, i) => { harmakyla.todo.turnTo(i); return document.getElementById('halt').scrollHeight; });
      return heights.indexOf(Math.max(...heights));
    }, pages);
    await page.evaluate((tallest) => harmakyla.todo.turnTo(tallest), tallest);
    await page.waitForTimeout(350);
    const m = () =>
      page.evaluate(() => {
        const h = document.getElementById('halt');
        return h.scrollHeight + '/' + h.clientHeight + (h.scrollWidth > h.clientWidth ? ' WIDE' : '');
      });
    const plain = await m();
    await page.evaluate(() => {
      const last = document.querySelector('#todo ul.on li:last-child button');
      last.disabled || last.click();
    });
    await page.waitForTimeout(60);
    console.log(w + 'x' + h, 'plain', plain, 'hint', await m());
    await shot(w + 'x' + h);
  }
};
