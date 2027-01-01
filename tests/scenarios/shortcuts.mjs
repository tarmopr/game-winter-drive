import { setup } from '../helpers.mjs';

const { PART = '1/1' } = process.env;
const [part, parts] = PART.split('/').map(Number);

export default async (page) => {
  await setup(page, { hud: true, drive: false, travellers: true });
  await page.addScriptTag({ type: 'module', content: "globalThis.S = await import('/tests/shortcuts.js')" });
  await page.waitForFunction(() => globalThis.S);
  const { shortcuts, missing } = await page.evaluate(() => ({ shortcuts: S.shortcuts, missing: S.missing() }));
  console.log(`FIND ${missing.length ? 'BAD lacks' : 'complete'} ${missing.join(', ')}`);

  const chosen = process.env.ONLY?.split(',') ?? shortcuts.filter((_, i) => i % parts === part - 1);
  for (const name of chosen) {
    const started = Date.now();
    const result = await page.evaluate((find) => S.find(find).catch((error) => error.stack), name);
    console.log(`FIND ${result === true ? 'ok' : 'BAD'} ${name} ${((Date.now() - started) / 1000).toFixed(1)}s ${result === true ? '' : result}`);
  }
};
