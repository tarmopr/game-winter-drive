import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  page.setDefaultTimeout(9000);
  await setup(page, { hud: true });
  const { keyboard: k } = page;
  const ev = (f, x) => page.evaluate(f, x);
  const say = (name, ok, extra = '') => console.log(`KEYS ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  const body = () => ev(() => document.body.className);
  const lights = () => ev(() => `${harmakyla.headlights}/${harmakyla.highBeam}`);

  await ev(() => adv(1));
  const seen = [await lights()];
  for (let i = 0; i < 3; i++) {
    await k.press('KeyL');
    seen.push(await lights());
  }
  say('L goes low, high, off and round again', seen.join() === 'true/false,true/true,false/false,true/false', seen.join(' '));
  await k.press('KeyY');
  say('Y does nothing', (await lights()) === seen[0]);

  const station = () => ev(() => document.querySelector('#radio span').textContent + (harmakyla.radio.station?.id ?? harmakyla.radio.isOn));
  const before = await station();
  await k.press('KeyT');
  say('T tunes the radio', before !== (await station()), `${before} ${await station()}`);

  await k.press('KeyK');
  say('K gives Muri the wheel', await ev(() => harmakyla.chauffeur.isDriving));
  await k.press('KeyK');
  say('and takes it back', await ev(() => !harmakyla.chauffeur.isDriving));

  const arrives = () => page.waitForFunction(() => harmakyla.indoors.room && !harmakyla.indoors.isMoving);
  const returns = () => page.waitForFunction(() => !harmakyla.indoors.isAway && !harmakyla.indoors.isMoving);
  await k.press('KeyG');
  say('G opens the garage', await arrives().then(() => true, () => false));
  await k.press('KeyG');
  say('and G leaves it', await returns().then(() => true, () => false));

  await k.press('KeyB');
  say('B opens the album', /leafing/.test(await body()));
  await k.press('Escape');
  await ev(() => harmakyla.setHalted(false));

  await k.press('KeyN');
  say('N opens the map', /mapping/.test(await body()));
  await k.press('KeyN');
  say('and N folds it, back on the road', !/mapping|halted/.test(await body()));

  const openPrint = async () => {
    await k.press('KeyF');
    await page.waitForTimeout(300);
    await page.click('#photo-shoot');
    await page.waitForFunction(() => document.body.classList.contains('has-photo'));
  };
  await openPrint();
  await page.waitForTimeout(700);
  await shot('print');
  await page.click('#photo-exit');
  say('Exit leaves the photo mode at once', !/posing|has-photo/.test(await body()));
  await openPrint();
  await page.click('#photo-again');
  say('Another one stays in it', /posing/.test(await body()) && !/has-photo/.test(await body()));
  await page.click('#photo-shoot');
  await page.waitForFunction(() => document.body.classList.contains('has-photo'));
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.bringToFront();
  await page.click('#photo-copy');
  await page.waitForTimeout(700);
  const copied = await ev(async () => {
    const [item] = await navigator.clipboard.read();
    const picture = await createImageBitmap(await item.getType('image/png'));
    return `${document.querySelector('#photo-copy').textContent} ${picture.width}x${picture.height}`;
  });
  say('Copy puts the picture on the clipboard', /^Copied \d{3,}x\d{3,}$/.test(copied), copied);
};
