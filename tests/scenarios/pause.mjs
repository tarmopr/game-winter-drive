import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  await setup(page, { hud: true });
  const press = (c) => page.keyboard.press(c);
  await page.evaluate(() => {
    const a = harmakyla;
    a.titleBlend = 0;
    a.sound.start();
    a.paused = false;
    globalThis.R = 0;
    const r = a.render.bind(a);
    a.render = () => {
      R++;
      r();
    };
    globalThis.rafs = 0;
    const q = requestAnimationFrame;
    globalThis.requestAnimationFrame = (f) => {
      rafs++;
      return q.call(window, f);
    };
  });
  const m = () =>
    page.evaluate(async () => {
      const a = harmakyla,
        r = R,
        f = rafs,
        t = a.time,
        e = a.game.elapsed;
      await new Promise((s) => setTimeout(s, 900));
      return JSON.stringify({
        renders: R - r,
        rafs: rafs - f,
        time: +(a.time - t).toFixed(2),
        clock: +(a.game.elapsed - e).toFixed(2),
        audio: a.sound.context.state,
        halted: a.halted,
      });
    });
  console.log('1 running', await m());
  await press('KeyP');
  console.log('2 paused ', await m());
  await shot('paused');
  await press('KeyP');
  console.log('3 resumed', await m());
  await page.click('#pause');
  console.log('4 button ', await m());
  await page.click('#resume');
  console.log('5 resumed', await m());
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'hidden', { value: false, configurable: true });
  });
  console.log('6 tab away', await m());
  await press('Escape');
  console.log('7 escape ', await m());
  await press('KeyP');
  console.log('focus on', await page.evaluate(() => document.activeElement.id));
  await press('Space');
  console.log('8 space on button', await m());
};
