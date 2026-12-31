import path from 'node:path';
import { devices } from 'playwright-core';
import { GAME, OUT, isReady, launch, serve, needNoNetwork } from './browser.mjs';
import { choose } from './helpers.mjs';
const out = path.join(OUT, 'touch-');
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

const cdpOf = (p) => p.context().newCDPSession(p);
if (which === 'slide') {
  const p = await open(844, 390);
  await choose(p, 'Steering', 'Slide bar');
  await choose(p, 'Pedals', 'Left thumb');
  await shot(p, 'opt_title');
  await p.tap('#start');
  await p.waitForTimeout(1200);
  const c = await cdpOf(p);
  const T = (type, ...pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const r = await p.evaluate(() => {
    const r = document.getElementById('t-slide').getBoundingClientRect();
    return [r.x, r.y, r.width, r.height];
  });
  const y = r[1] + r[3] / 2,
    x = (f) => r[0] + r[2] * f;
  const v = () =>
    p
      .waitForTimeout(90)
      .then(() =>
        p.evaluate(
          () =>
            'steer ' +
            harmakyla.touch.steer.toFixed(2) +
            ' go ' +
            harmakyla.touch.throttle +
            ' knob ' +
            document.getElementById('t-slide').style.getPropertyValue('--knob') +
            ' input ' +
            harmakyla.readInput().steer.toFixed(2),
        ),
      );
  const go = await p.evaluate(() => {
    const r = document.getElementById('t-go').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  for (const f of [0.5, 0.3, 0.1, 0.55, 0.7, 0.95]) {
    await T('touchStart', { x: x(f), y, id: 1 });
    console.log('at', f, await v());
    await T('touchEnd');
  }
  await T('touchStart', { x: x(0.5), y, id: 1 });
  await T('touchStart', { x: x(0.5), y, id: 1 }, { ...go, id: 2 });
  await T('touchMove', { x: x(0.1), y: y - 90, id: 1 }, { ...go, id: 2 });
  console.log('dragged off the bar, with pedal', await v());
  await shot(p, 'slide_play');
  await T('touchEnd');
  console.log('let go', await v());
  await p.tap('#pause');
  await p.waitForTimeout(400);
  await shot(p, 'slide_pause');
  await choose(p, 'Steering', 'Buttons');
  await choose(p, 'Pedals', 'Right thumb');
  await p.tap('#resume');
  await p.waitForTimeout(500);
  console.log(await p.evaluate(() => document.body.className + ' ' + localStorage.getItem('harmakyla-steering')));
  await p.reload();
  await p.waitForFunction(() => document.body.classList.contains('ready'));
  console.log('after reload', await p.evaluate(() => [...document.querySelectorAll('#settings [aria-pressed=true] b')].map((value) => value.textContent) + ''));
}
if (which === 'tilt') {
  const p = await open(844, 390);
  const c = await cdpOf(p);
  const turn = (a, b, g) => c.send('DeviceOrientation.setDeviceOrientationOverride', { alpha: a, beta: b, gamma: g });
  await p.evaluate(async () => {
    const { wheelAngle } = await import('/js/controls.js');
    globalThis.w = (b, g, a) => wheelAngle({ beta: b, gamma: g }, a).toFixed(1);
  });
  console.log(
    'angles: landscape-primary upright',
    await p.evaluate(() => w(0, -90, 90)),
    'turned left 20',
    await p.evaluate(() => w(-20, -90, 90)),
    '(sign check) leaning back 45',
    await p.evaluate(() => w(0, -45, 90)),
    'portrait upright',
    await p.evaluate(() => w(90, 0, 0)),
    'portrait rolled, gamma 20 at beta 45',
    await p.evaluate(() => w(45, 20, 0)),
  );
  await choose(p, 'Steering', 'Tilt the phone');
  await p.waitForTimeout(1900);
  console.log('no sensor ->', await p.evaluate(() => document.querySelector('#settings [aria-pressed=true] b').textContent + ' | ' + document.getElementById('say-en').textContent));
  await turn(0, 0, -60);
  await choose(p, 'Steering', 'Tilt the phone');
  await p.waitForTimeout(1900);
  console.log('with sensor ->', await p.evaluate(() => document.querySelector('#settings [aria-pressed=true] b').textContent));
  await p.evaluate(() => {
    Object.defineProperty(screen.orientation, 'angle', { get: () => 90, configurable: true });
  });
  await p.tap('#start');
  await p.waitForTimeout(900);
  for (const b of [0, 1, -6, -14, -30, 12]) {
    await turn(0, b, -60);
    await p.waitForTimeout(150);
    console.log('beta', b, 'steer', await p.evaluate(() => harmakyla.touch.steer.toFixed(2)));
  }
  await shot(p, 'tilt_play');
}
if (which === 'iostilt') {
  const rule = (answer) =>
    `globalThis.asked=[];DeviceOrientationEvent.requestPermission=()=>{const from=window.event?.type;asked.push(from);return from==='click'?Promise.resolve('${answer}'):Promise.reject(new DOMException('needs a tap','NotAllowedError'))}`;
  const look = (p) =>
    p.evaluate(() => document.querySelector('#settings [aria-pressed=true] b').textContent + ' asked ' + asked.join(',') + ' says ' + document.getElementById('say-en').textContent.slice(0, 32));
  const p = await open(844, 390, iPhone, rule('granted'));
  const c = await cdpOf(p);
  await c.send('DeviceOrientation.setDeviceOrientationOverride', { alpha: 0, beta: 0, gamma: -60 });
  await p.evaluate(() => Object.defineProperty(screen.orientation, 'angle', { get: () => 90, configurable: true }));
  await choose(p, 'Steering', 'Tilt the phone');
  await p.waitForTimeout(1900);
  console.log('ios title picked:', await look(p));
  await p.tap('#start');
  await p.waitForTimeout(1900);
  console.log('ios started:', await look(p));
  await c.send('DeviceOrientation.setDeviceOrientationOverride', { alpha: 0, beta: -14, gamma: -60 });
  await p.waitForTimeout(200);
  console.log('ios steers', await p.evaluate(() => harmakyla.touch.steer.toFixed(2)));
  await p.tap('#pause');
  await p.waitForTimeout(300);
  await choose(p, 'Steering', 'Buttons');
  await choose(p, 'Steering', 'Tilt the phone');
  await p.waitForTimeout(300);
  await p.tap('#resume');
  for (let i = 0; i < 12; i++) {
    await c.send('DeviceOrientation.setDeviceOrientationOverride', { alpha: 0, beta: -14 - (i % 2), gamma: -60 });
    await p.waitForTimeout(160);
  }
  console.log('ios paused, picked, drove on:', await look(p));
  const q = await open(844, 390, iPhone, rule('denied'));
  await choose(q, 'Steering', 'Tilt the phone');
  await q.tap('#start');
  await q.waitForTimeout(700);
  console.log('ios refused:', await look(q));
}
if (which === 'save') {
  const p = await open(844, 390);
  await p.tap('#start');
  await p.waitForTimeout(500);
  await p.evaluate(async () => {
    const L = await import('/js/layout.js');
    const a = harmakyla;
    a.game.elapsed = 100;
    a.physics.placeAt(149, 50, 1);
    a.surprises.found.add('fox');
    for (const h of L.deliveries.slice(0, 3)) a.game.deliver(h);
  });
  await p.waitForTimeout(700);
  console.log('stored', await p.evaluate(() => localStorage.getItem('harmakyla-round')));
  await p.reload();
  await p.waitForFunction(() => document.body.classList.contains('ready'));
  await p.waitForTimeout(900);
  await shot(p, 'save_title');
  console.log(await p.evaluate(() => [...document.querySelectorAll('.actions button:not([hidden])')].map((b) => b.textContent) + ''));
  await p.tap('#start');
  await p.waitForTimeout(350);
  await shot(p, 'save_dissolve');
  await p.waitForTimeout(1500);
  await shot(p, 'save_go');
  console.log(
    'continued',
    await p.evaluate(() =>
      JSON.stringify([
        harmakyla.game.save(),
        harmakyla.physics.x | 0,
        harmakyla.physics.z | 0,
        [...harmakyla.surprises.found],
        document.getElementById('say-en').textContent,
        document.getElementById('count').textContent,
      ]),
    ),
  );
  await p.evaluate(async () => {
    const L = await import('/js/layout.js');
    for (const h of L.deliveries) if (!harmakyla.game.delivered.has(h.id)) harmakyla.game.deliver(h);
  });
  await p.waitForTimeout(400);
  console.log(
    'finished, stored:',
    await p.evaluate(() => localStorage.getItem('harmakyla-round') + ' best ' + localStorage.getItem('harmakyla-best')),
  );
  await p.evaluate(() =>
    localStorage.setItem('harmakyla-round', '{"x":149,"z":50,"yaw":1,"found":[],"game":{"state":"driving","delivered":["kase"],"elapsed":50}}'),
  );
  await p.reload();
  await p.waitForFunction(() => document.body.classList.contains('ready'));
  await p.tap('#fresh');
  await p.waitForTimeout(600);
  console.log('fresh', await p.evaluate(() => JSON.stringify([harmakyla.game.save(), harmakyla.physics.x | 0])));
  for (const junk of ['nonsense', '5', '{}']) {
    await p.evaluate((j) => {
      harmakyla.game.state = 'title';
      localStorage.setItem('harmakyla-round', j);
    }, junk);
    await p.reload();
    await p.waitForFunction(() => document.body.classList.contains('ready'));
    console.log('junk', junk, await p.evaluate(() => document.getElementById('start').textContent));
  }
}
await b.close();
process.exit(0);
