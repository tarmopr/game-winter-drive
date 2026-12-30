import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  page.setDefaultTimeout(9000);
  await setup(page, { hud: true });
  const ev = (f, x) => page.evaluate(f, x);
  const say = (name, ok, extra = '') => console.log(`DEED ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  const offered = () => ev(() => { adv(0.1); const b = document.getElementById('deed'); return b.classList.contains('on') ? b.querySelector('small').textContent : ''; });
  await ev(async () => {
    document.querySelector('#title').style.display = 'none';
    globalThis.S = await import('/tests/shortcuts.js');
    globalThis.V = harmakyla;
    globalThis.beside = ({ x, z }, off = 5) => V.placeCar(x + off, z, 0);
    at(0, 300);
    adv(1);
  });
  say('nothing is offered on an empty road', (await offered()) === '');
  await page.keyboard.press('Enter');
  say('then it is for the dog, without a sound', await ev(() => V.passenger.act !== null && V.horn.honks.length === 0));

  await ev(async () => { const { busStop } = await import('/js/props.js'); V.stories.bus.memory.isRunning = false; V.placeCar(busStop.queue.x + 6, busStop.queue.z + 2, 0); adv(1); });
  const hello = await offered();
  await ev(() => harmakyla.render());
  await shot('hello');
  await page.keyboard.press('Enter');
  say('Arvo answers a hello', hello === 'Say hello' && (await ev(() => V.surprises.found.has('hello') && V.horn.honks.length === 0)), hello);
  say('and once is enough', (await offered()) !== 'Say hello');

  await ev(() => { at(0, 300); V.stories.errands.load('parcel', 'oja', { level: 1, knocks: 0, awake: false, where: 'aboard' }); adv(0.2); });
  const knock = await offered();
  await page.click('#deed');
  say('a knock wakes the parcel', knock === 'Knock on the parcel' && (await ev(() => V.stories.errands.current.state.awake)), knock);

  await ev(() => {
    const E = V.stories.errands;
    E.drop();
    at(0, 300);
    E.load('hen', 'oja', { level: 1, knocks: 0, awake: false, where: 'aboard' });
    E.escape(E.current.state);
    adv(1.6);
  });
  const hen = await offered();
  await page.keyboard.press('Enter');
  const isBack = await ev(() => { for (let i = 0; i < 40 && V.stories.errands.current.state.where !== 'aboard'; i++) adv(0.25); return V.stories.errands.current.state.where; });
  say('the hen comes when she is called', hen === 'Call the hen' && isBack === 'aboard', `${hen} ${isBack}`);

  await ev(async () => {
    V.stories.errands.drop();
    V.game.messageUntil = 0;
    V.stories.pub.keepInMind({ isOpen: true });
    const { x, z } = V.stories.pub.entrance;
    V.placeCar(x + 5, z + 3, 0);
    for (let i = 0; i < 40 && !V.choice.isOpen; i++) adv(0.25);
    V.choice.pick(1);
    adv(0.5);
  });
  const door = await offered();
  await page.keyboard.press('Enter');
  say('the pub asks again after a no', door === 'Step inside' && (await ev(() => V.choice.isOpen)), door);
  say('and makes way for the answers', (await offered()) === '');
};
