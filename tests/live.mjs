// Starts the published game, drives for six seconds and reports the version, the speed and every problem.
import path from 'node:path';
import { OUT, isReady, launch } from './browser.mjs';

const LIVE = 'https://tarmopr.github.io/game-winter-drive/';

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const problems = [];
page.on('response', (response) => response.status() >= 400 && problems.push(`${response.status()} ${response.url()}`));
page.on('pageerror', (error) => problems.push(String(error)));
page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));

await page.goto(LIVE);
await isReady(page);
const version = await page.evaluate(async () => (await import('./js/version.js')).VERSION);
await page.click('#start');
await page.keyboard.down('KeyW');
await page.waitForTimeout(6000);
await page.keyboard.up('KeyW');
console.log('version', version, 'speed', await page.textContent('#speed'), 'problems', JSON.stringify(problems));
await page.screenshot({ path: path.join(OUT, 'live.jpg'), type: 'jpeg', quality: 85 });
await browser.close();
process.exit(problems.length ? 1 : 0);
