import { setup } from '../helpers.mjs';
export default async (page) => {
  await setup(page, { hud: true });
  const state = () =>
    page.evaluate(() => {
      const s = document.getElementById('sound');
      const v = (q) => getComputedStyle(s.querySelector(q)).display;
      return s.textContent + ' loud ' + v('.loud') + ' silent ' + v('.silent');
    });
  await page.evaluate(() => {
    harmakyla.playsUpright = true;
  });
  const r = [await state()];
  await page.locator('#sound').click();
  r.push(await state());
  await page.locator('#sound').click();
  r.push(await state());
  console.log(r.join(' | '));
  console.log(JSON.stringify((await page.locator('#hud').ariaSnapshot()).match(/button "[^"]+"/g)));
};
