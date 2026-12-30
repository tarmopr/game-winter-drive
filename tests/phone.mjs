import path from 'node:path';
import { devices } from 'playwright-core';
import { GAME, OUT, isReady, launch, serve, needNoNetwork } from './browser.mjs';
const out = path.join(OUT, 'phone-');
const { url } = serve(GAME);
const b = await launch();
const iPhone = { userAgent: devices['iPhone 14'].userAgent };
const which = process.argv[2];
const open = async (w, h, opt = {}, init) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, ...opt });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('PAGEERR', e.message));
  p.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && console.log(m.text().slice(0, 300)));
  if (init) await p.addInitScript(init);
  await needNoNetwork(p);
  await p.goto(url);
  await isReady(p);
  await p.waitForTimeout(1200);
  return p;
};
const shot = (p, n) => p.screenshot({ path: out + n + '.jpg', type: 'jpeg', quality: 88 });
const st = (p) =>
  p.evaluate(() =>
    JSON.stringify({
      state: harmakyla.game.state,
      halted: harmakyla.halted,
      cls: document.body.className,
      full: !!document.fullscreenElement,
      audio: harmakyla.sound.context?.state,
      wh: innerWidth + 'x' + innerHeight,
    }),
  );
if (which === 'ios') {
  // no full screen, no lock: an iPhone in the browser
  const p = await open(390, 844, iPhone, () => {
    delete Element.prototype.requestFullscreen;
  });
  await p.tap('#install');
  await p.waitForTimeout(300);
  await shot(p, 'ios_title');
  await p.tap('#start');
  await p.waitForTimeout(700);
  console.log('start upright', await st(p));
  await shot(p, 'ios_turn');
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(1500);
  console.log('turned', await st(p));
  await shot(p, 'ios_side');
  await p.tap('#pause');
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  console.log('paused then upright', await st(p));
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(400);
  console.log('sideways again, still paused', await st(p));
  await p.tap('#resume');
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  await p.tap('#stay-upright');
  await p.waitForTimeout(800);
  console.log('play upright', await st(p));
  const covered = await p.evaluate(() => {
    const map = document.querySelector('#chart').getBoundingClientRect();
    return [...document.querySelectorAll('#tools button')].map((button) => button.getBoundingClientRect()).filter(({ width, bottom, right }) => width > 0 && bottom > map.top && right > map.left).length;
  });
  if (covered === 0) console.log('the small map is free of buttons');
  await p.tap('#t-horn');
  await p.waitForTimeout(900);
  await shot(p, 'ios_play');
}
if (which === 'android') {
  // full screen and orientation lock work
  const p = await open(844, 390, {}, () => {
    globalThis.calls = [];
    ScreenOrientation.prototype.lock = async (o) => {
      calls.push('lock ' + o);
    };
    navigator.vibrate = (v) => {
      calls.push('buzz ' + v);
    };
    const q = navigator.wakeLock.request.bind(navigator.wakeLock);
    navigator.wakeLock.request = async (t) => {
      calls.push('awake');
      const l = await q(t).catch(() => ({ release() {} }));
      return {
        release() {
          calls.push('sleep');
          return l.release();
        },
      };
    };
  });
  await p.evaluate(() => {
    const e = new Event('beforeinstallprompt');
    e.prompt = () => calls.push('prompt');
    dispatchEvent(e);
  });
  await p.waitForTimeout(200);
  await shot(p, 'and_title');
  await p.tap('#install');
  await p.tap('#start');
  await p.waitForTimeout(900);
  console.log('start', await st(p), await p.evaluate(() => calls.join(', ')));
  const cdp = await p.context().newCDPSession(p);
  const mid = (id) =>
    p.evaluate((i) => {
      const r = document.getElementById(i).getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }, id);
  const T = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const t = async () => {
    await p.waitForTimeout(80);
    return p.evaluate(() => JSON.stringify(harmakyla.touch) + ' held ' + [...document.querySelectorAll('.held')].map((e) => e.id));
  };
  const L = await mid('t-left'),
    R = await mid('t-right'),
    Go = await mid('t-go'),
    Br = await mid('t-stop');
  await T('touchStart', { ...L, id: 1 });
  console.log('left   ', await t());
  await T('touchStart', { ...L, id: 1 }, { ...Go, id: 2 });
  await T('touchMove', { ...R, id: 1 }, { ...Go, id: 2 });
  console.log('slid to right, go held', await t());
  await T('touchMove', { ...R, id: 1 }, { ...Br, id: 2 });
  console.log('slid to brake', await t());
  await T('touchEnd');
  console.log('released', await t());
  await p.tap('#t-horn');
  await p.waitForTimeout(700);
  console.log('horn tap:', await p.evaluate(() => document.getElementById('say-et').textContent));
  await shot(p, 'and_horn');
  await T('touchStart', { ...L, id: 1 });
  await T('touchStart', { ...L, id: 1 }, { ...R, id: 2 });
  await T('touchEnd', { ...R, id: 2 });
  console.log('left lifted, right still held', await t());
  await T('touchEnd');
  await p.evaluate(async () => {
    const L = await import('/js/layout.js');
    harmakyla.game.deliver(L.deliveries[0]);
  });
  await p.waitForTimeout(300);
  await p.tap('#pause');
  await p.waitForTimeout(300);
  await shot(p, 'and_pause');
  console.log('pause', await p.evaluate(() => calls.join(', ')));
  await p.evaluate(() => document.exitFullscreen?.().catch(() => {}));
  await p.tap('#resume');
  await p.waitForTimeout(500);
  console.log('resume', await st(p));
}
if (which === 'end') {
  const p = await open(740, 360);
  await p.tap('#start');
  await p.waitForTimeout(500);
  await p.evaluate(async () => {
    const L = await import('/js/layout.js');
    for (const h of L.deliveries) harmakyla.game.deliver(h);
  });
  await p.waitForTimeout(8500);
  await shot(p, 'end_side');
  const r = await p.evaluate(() => {
    const r = document.getElementById('end').getBoundingClientRect();
    return [r.top | 0, r.bottom | 0, innerHeight];
  });
  console.log('end card top,bottom,screen', r);
  await p.tap('#end-close');
  await p.waitForTimeout(700);
  await shot(p, 'end_free');
}
if (which === 'tablet') {
  const p = await open(1180, 820, iPhone);
  await p.tap('#start');
  await p.waitForTimeout(1500);
  await shot(p, 'tab');
  const q = await open(568, 320, iPhone);
  await q.tap('#install');
  await q.waitForTimeout(300);
  await shot(q, 'small_title');
  await q.tap('#start');
  await q.waitForTimeout(2500);
  await shot(q, 'small_side');
  console.log('tablet and small phone started');
}
await b.close();
process.exit(0);
