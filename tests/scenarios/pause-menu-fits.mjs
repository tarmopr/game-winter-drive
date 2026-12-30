export default async (page, shot) => {
  await page.evaluate(() => {
    const a = harmakyla;
    document.getElementById('loading').style.display = 'none';
    document.getElementById('start').click();
    document.querySelector('#turn button').click();
    a.game.begin();
    for (const f of ['tune', 'leap', 'kratt']) a.surprises.found.add(f);
    a.todo.unfinished.slice(0, 11).forEach(({ id }) => a.todo.done.add(id));
    a.outfit.earn(a.todo.done.size);
    for (let i = 0; i < 30; i++) a.advance(1 / 60);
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
    await page.evaluate(() => {
      harmakyla.setHalted(true);
      harmakyla.todo.turnTo(2);
    });
    await page.waitForTimeout(350);
    const m = () =>
      page.evaluate(() => {
        const h = document.getElementById('halt');
        return h.scrollHeight + '/' + h.clientHeight + (h.scrollWidth > h.clientWidth ? ' WIDE' : '');
      });
    const plain = await m();
    const hinted = [];
    for (const n of [12]) {
      await page.evaluate((n) => {
        const b = document.querySelector(`#todo ul.on li:nth-child(${n}) button`);
        b.disabled || b.click();
      }, n);
      await page.waitForTimeout(60);
      hinted.push(await m());
    }
    console.log(w + 'x' + h, 'plain', plain, 'hint', hinted.join(' '));
    await shot(w + 'x' + h);
  }
};
