// The browser says that an installed game fills the screen already, long before the system bars are gone.
const asInstalledAndroid = () => {
  const { matchMedia } = globalThis;
  globalThis.matchMedia = (query) => (query.includes('display-mode: fullscreen') ? { matches: true, addEventListener() {} } : matchMedia.call(globalThis, query));
  globalThis.calls = [];
  const { requestFullscreen } = Element.prototype;
  Element.prototype.requestFullscreen = function (options) {
    calls.push('fill');
    return requestFullscreen.call(this, options);
  };
  screen.orientation.lock = async (way) => calls.push(document.fullscreenElement ? way : `${way} too early`);
};
const asInstalledPhoneWithoutFullScreen = () => {
  globalThis.calls = [];
  delete Element.prototype.requestFullscreen;
  Object.defineProperty(navigator, 'standalone', { value: true });
  screen.orientation.lock = async (way) => calls.push(way);
};

export default async (page) => {
  const say = (name, ok, extra = '') => console.log(`INSTALLED ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  const errors = [];
  const open = async (install) => {
    const context = await page.context().browser().newContext({ viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true });
    const phone = await context.newPage();
    phone.on('pageerror', (error) => errors.push(error.message));
    await phone.addInitScript(install);
    await phone.goto(page.url());
    await phone.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 40000 });
    await phone.tap('#start');
    await phone.waitForTimeout(700);
    return phone;
  };
  const look = (phone) => phone.evaluate(() => ({ isFull: Boolean(document.fullscreenElement), calls: calls.join(), state: harmakyla.game.state }));
  const pauseAndGoOn = async (phone) => {
    await phone.tap('#pause');
    await phone.waitForTimeout(300);
    await phone.tap('#resume');
    await phone.waitForTimeout(500);
  };

  const android = await open(asInstalledAndroid);
  const started = await look(android);
  say('the start button fills the whole screen, then locks it sideways', started.isFull && started.calls === 'fill,landscape', JSON.stringify(started));
  await pauseAndGoOn(android);
  const wentOn = await look(android);
  say('a full screen is not asked for twice', wentOn.isFull && wentOn.calls === 'fill,landscape', JSON.stringify(wentOn));
  await android.evaluate(() => document.exitFullscreen());
  await pauseAndGoOn(android);
  const cameBack = await look(android);
  say('after the back gesture, going on fills it again', cameBack.isFull && cameBack.calls === 'fill,landscape,fill,landscape', JSON.stringify(cameBack));
  await android.context().close();

  const other = await open(asInstalledPhoneWithoutFullScreen);
  await pauseAndGoOn(other);
  const unaffected = await look(other);
  say('a phone that cannot be asked plays as before', unaffected.state === 'driving' && unaffected.calls === '' && !errors.length, JSON.stringify({ ...unaffected, errors }));
  await other.context().close();
};
