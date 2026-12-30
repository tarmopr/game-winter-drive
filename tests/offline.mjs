import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { GAME, OUT, isReady, launch, serve } from './browser.mjs';
// A site of its own, made the way the deployment makes it. The second version arrives while the first one runs.
const site = path.join(OUT, 'site');
const { server: srv, url: origin } = serve(site, { headers: { 'cache-control': 'max-age=600' } });
const url = origin + 'game/';
const b = await launch();
const stamp = (v) => {
  fs.rmSync(site, { recursive: true, force: true });
  execFileSync('.github/make-site.sh', [site + '/game', v], { cwd: GAME });
};
stamp('one');
console.log(fs.readFileSync(site + '/game/site-files.js', 'utf8').slice(0, 300));
console.log(
  'js files listed',
  (fs.readFileSync(site + '/game/site-files.js', 'utf8').match(/js\//g) || []).length,
  'on disk',
  fs.readdirSync(GAME + '/js').length,
);
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
page.on('console', (m) => ['error', 'warning', 'info'].includes(m.type()) && console.log('[' + m.type() + ']', m.text().slice(0, 300)));
page.on('pageerror', (e) => console.log('PAGEERR', e.message));
const ready = () => page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 40000 });
await page.goto(url);
await ready();
const cdp = await ctx.newCDPSession(page);
await page.evaluate(() => navigator.serviceWorker.ready);
const c = () =>
  page.evaluate(async () => {
    const o = {};
    for (const n of await caches.keys()) o[n] = (await (await caches.open(n)).keys()).map((r) => r.url.replace(/^.*\/(?=[^/]+$)/, '')).length;
    return JSON.stringify(o);
  });
console.log('cached', await c());
console.log(
  'manifest errors',
  JSON.stringify((await cdp.send('Page.getAppManifest')).errors),
  'installability',
  JSON.stringify((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors),
);
console.log('install button hidden', await page.evaluate(() => document.getElementById('install').hidden));
// new version while the old one is running
await page.reload();
await ready();
console.log(
  'controlled',
  await page.evaluate(() => !!navigator.serviceWorker.controller),
  'update hidden',
  await page.evaluate(() => document.getElementById('update').hidden),
);
stamp('two');
await page.reload();
await ready();
await page.waitForFunction(() => !document.getElementById('update').hidden, null, { timeout: 15000 }).catch(() => console.log('NO UPDATE OFFER'));
console.log('update offered; caches', await c());
await Promise.all([page.waitForEvent('load'), page.click('#update')]);
await ready();
await page.waitForTimeout(500);
console.log('after update', await c(), 'update hidden', await page.evaluate(() => document.getElementById('update').hidden));
srv.closeAllConnections();
srv.close();
await ctx.setOffline(true);
await page.goto(url);
await ready();
console.log(
  'OFFLINE: ready',
  await page.evaluate(() => document.body.className),
  'font',
  await page.evaluate(() => document.fonts.check('800 48px Overpass') && [...document.fonts].filter((f) => f.status === 'loaded').length),
);
await page.click('#start');
await page.waitForTimeout(1500);
console.log('playing offline', await page.evaluate(() => harmakyla.game.state + ' ' + harmakyla.game.elapsed.toFixed(1) + 's'));
await b.close();
