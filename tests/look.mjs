// Opens the game, stops its clock and hands the page to a scenario: node look.mjs <scenario.mjs> [width] [height] [quality]
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { GAME, OUT, launch, serve, needNoNetwork } from './browser.mjs';
import { failOnBrokenMaths } from './strict-shaders.mjs';

const [scenario, width = 960, height = 540, quality = 'high'] = process.argv.slice(2);
const { NAME = path.basename(scenario, '.mjs'), TOUCH, STRICT, NEWCOMER, SAME } = process.env;

const stop = (why) => {
  console.log(why);
  process.exit(1);
};

// Chance decides who is out tonight. This makes it decide the same way every time.
const throwTheSameDice = () => {
  let last = 1;
  Math.random = () => (last = (last * 16807) % 2147483647) / 2147483647;
};

const { url } = serve(GAME);
const browser = await launch();
const context = await browser.newContext({ viewport: { width: +width, height: +height }, isMobile: Boolean(TOUCH), hasTouch: Boolean(TOUCH) });
const page = await context.newPage();
let hasStarted = false;
page.on('console', (message) => {
  if (['error', 'warning'].includes(message.type())) console.log(`[${message.type()}]`, message.text().slice(0, 1800));
  if (/Shader Error/.test(message.text())) stop(`SHADER FAILED ${message.text().match(/ERROR:.*/)?.[0] ?? ''}`);
});
page.on('pageerror', (error) => {
  const report = `PAGEERR ${error.stack?.slice(0, 800)}`;
  if (hasStarted) console.log(report);
  else stop(report);
});
await needNoNetwork(page);
if (SAME) await page.addInitScript(throwTheSameDice);
if (STRICT) await page.addInitScript(failOnBrokenMaths);
await page.addInitScript((chosen) => {
  if (!localStorage.getItem('harmakyla-quality')) localStorage.setItem('harmakyla-quality', chosen);
}, quality);
if (!NEWCOMER) {
  await page.addInitScript(() => {
    if (!localStorage.getItem('harmakyla-mode')) localStorage.setItem('harmakyla-mode', '{"id":"everything"}');
  });
}

await page.goto(url);
await page.waitForFunction(() => document.body.classList.contains('ready') || /could not start/.test(document.getElementById('load-text').textContent), null, { timeout: 40000 }).catch(() => {});
if (!(await page.evaluate(() => document.body.classList.contains('ready')))) stop(`did not start: ${await page.textContent('#load-text')}`);
hasStarted = true;
await page.evaluate(() => Object.assign(harmakyla, { paused: true, scale: 1, adaptResolution: () => {} }));
if (SAME) await page.evaluate(throwTheSameDice);

const shot = (name) => page.screenshot({ path: path.join(OUT, `${NAME}-${name}.jpg`), type: 'jpeg', quality: 92 });
const { default: play } = await import(pathToFileURL(path.resolve(scenario)));
await play(page, shot);
await browser.close();
process.exit(0);
