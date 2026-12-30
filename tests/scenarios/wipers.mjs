import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`WIPERS ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await setup(page, { hud: true });
  const { keyboard: k } = page;
  const ev = (f, x) => page.evaluate(f, x);
  const speed = () => ev(() => harmakyla.wipers.speed);
  await ev(() => {
    harmakyla.begin();
    at(0, 30);
    adv(1);
    harmakyla.nextCamera();
    while (!harmakyla.chase.isInside) harmakyla.nextCamera();
    adv(0.5);
    harmakyla.render();
  });
  await shot('resting');
  await k.press('v');
  const angles = await ev(() => Array.from({ length: 12 }, () => {
    adv(0.15);
    return harmakyla.wipers.phase;
  }));
  say('V sets them going', (await speed()) === 1 && new Set(angles.map((angle) => angle.toFixed(2))).size > 8);
  await ev(() => harmakyla.render());
  await shot('sweeping');
  const slow = await ev(() => harmakyla.wipers.seconds);
  await k.press('v');
  const fast = await ev(() => harmakyla.wipers.seconds);
  say('again is faster', (await speed()) === 2 && fast < slow, `${slow} ${fast}`);
  await ev(() => adv(0.4));
  await k.press('v');
  const parked = await ev(() => {
    const wasMoving = harmakyla.wipers.areMoving;
    adv(2.5);
    return wasMoving && !harmakyla.wipers.areMoving && harmakyla.wipers.phase === 0;
  });
  say('and off, after the sweep is finished', (await speed()) === 0 && parked);
};
