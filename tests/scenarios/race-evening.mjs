import { setup } from '../helpers.mjs';

// Races from the first minute: who shall it be, one lap, and who is next.
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`NEXT ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  const check = async (name, isTrue) => {
    const result = await page.evaluate(isTrue);
    say(name, result === true, result === true ? '' : JSON.stringify(result));
  };
  const curtain = () => page.waitForFunction(() => !harmakyla.indoors.isMoving, null, { timeout: 20000 });
  await setup(page, { hud: true, drive: false, traffic: true });
  await page.evaluate(() => {
    const a = harmakyla;
    a.wildlife.wait = 1e9;
    globalThis.STOP = { steer: 0, throttle: 0, brake: 0, handbrake: true, look: 0 };
    globalThis.runFor = (seconds, isDone, input = STOP) => { for (let passed = 0; passed < seconds; passed += 0.1) { if (isDone()) return true; adv(0.1, input); } return isDone(); };
    globalThis.answers = () => a.choice.answers.map(([name]) => name);
    a.mode.choose('races');
    a.begin();
  });
  await check('asks at once whom to race', () => runFor(4, () => harmakyla.choice.isOpen) && answers().length === 4 && /start line/.test(document.querySelector('#say-en').textContent));
  await page.evaluate(() => harmakyla.render());
  await shot('asked');
  await check('and asks once more when somebody has talked in between', () => { harmakyla.game.say('Vahele', 'In between', 1); adv(1.5, STOP); return /start line/.test(document.querySelector('#say-en').textContent) && harmakyla.choice.isOpen; });
  await check('somebody else means other names', () => { const before = answers(); harmakyla.choice.pick(3); return answers().length === 4 && answers().slice(0, 3).every((name) => !before.slice(0, 3).includes(name)); });
  const chosen = await page.evaluate(() => { const [name] = answers(); harmakyla.choice.pick(0); return name; });
  await curtain();
  await check('and both stand on the line', () => harmakyla.stories.races.isLiningUp && harmakyla.stories.traffic.neighbours.filter(({ isDriving }) => isDriving).length === 1);
  say('against the one who was picked', await page.evaluate(() => harmakyla.stories.races.race.neighbour.who.name) === chosen, chosen);
  await page.evaluate(() => { adv(1); harmakyla.render(); });
  await shot('line');
  await check('the other one drives off after the bark', () => { const { race } = harmakyla.stories.races; runFor(12, () => race.hasBarked); adv(5, STOP); return race.theirs.metres > 5 || race.theirs.metres; });
  await check('after the race the question comes again', () => runFor(60, () => !harmakyla.stories.races.isOn) && runFor(20, () => harmakyla.choice.isOpen) && answers().length === 4);
  await check('driving off closes it', () => { adv(4, { ...STOP, throttle: 1, handbrake: false }); return !harmakyla.choice.isOpen; });
  await check('and it does not nag', () => { autopilot(25, 0, 10); return !harmakyla.choice.isOpen; });
  await check('whoever stops can look for somebody', () => { runFor(6, () => harmakyla.physics.speed < 0.3); adv(0.5, STOP); return /race/.test(document.querySelector('#deed small').textContent) && document.getElementById('deed').classList.contains('on'); });
  await check('and is asked again', () => { harmakyla.deeds.do(); return harmakyla.choice.isOpen; });
  for (let i = 0; i < 3; i++) {
    await page.evaluate((i) => harmakyla.choice.pick(i % 3), i);
    await curtain();
    await page.evaluate(() => { runFor(12, () => harmakyla.stories.races.race.hasBarked); harmakyla.stories.races.finish(true); runFor(20, () => harmakyla.choice.isOpen); });
  }
  await check('one race after the other', () => harmakyla.choice.isOpen && !harmakyla.stories.races.isOn);
  await check('nobody races against the car they have lent out', () => { const { neighbours } = harmakyla.stories.traffic; const lent = neighbours.filter(({ isLentOut }) => isLentOut); return harmakyla.stories.raceEvening.rivals.length === neighbours.length - lent.length; });
  await check('another kind of evening takes the question away', () => { harmakyla.mode.choose('quiet'); adv(0.2, STOP); return !harmakyla.choice.isOpen && !harmakyla.stories.raceEvening.deed; });
};
