import { setup } from '../helpers.mjs';
export default async (page) => {
  const say = (name, ok, extra = '') => console.log(`GROVE ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await setup(page, { hud: true, drive: true, traffic: false });
  await page.evaluate(() => {
    const { stories, game, deeds, choice, surprises, purse, weather, grove } = harmakyla;
    const story = stories.grove;
    const roads = { village: 1, grove: roadOf('track') };
    const COAST = { steer: 0, throttle: 0, brake: 0 };
    const hush = () => { game.messageUntil = 0; };
    const text = () => document.getElementById('say').innerText;
    const wait = (isTrue, atMost = 60) => { for (let i = 0; i < atMost * 4 && !isTrue(); i++) adv(0.25); return isTrue(); };
    const arrive = () => { at(roads.village, 40, 0, 1); adv(1); hush(); at(roads.grove, 27, 0, 1); wait(() => story.hasKnocked); hush(); wait(() => story.deed); };
    const leaveButton = () => { story.deed.does(); choice.pick(choice.answers.length - 1); };
    const hearHimOut = () => wait(() => { story.talk.hurry(); return story.isAsking; });
    globalThis.G = { story, game, deeds, choice, surprises, purse, weather, grove, COAST, hush, text, wait, arrive, leaveButton, hearHimOut };
    adv(9);
  });
  const ev = (f, x) => page.evaluate(f, x);
  const isFound = (find) => ev((find) => G.surprises.found.has(find), find);

  await ev(() => G.arrive());
  say('the oak bangs when a car comes near', await isFound('grove'));
  say('something can be left on the stone', await ev(() => G.story.deed?.says[1] === 'Leave something on the stone'));
  await ev(() => { G.purse.add('cone'); G.story.deed.does(); });
  say('what is in the boot can be left, and always a button', await ev(() => G.choice.answers.map(([, english]) => english).join() === 'A pine cone,A button from my pocket'));
  await ev(() => { G.choice.pick(0); G.wait(() => G.surprises.found.has('hiievana')); });
  say('the gift lies on the stone and is gone from the boot', await ev(() => G.story.gift === 'cone' && !!G.story.lying && !G.purse.count('cone')));
  say('the old man comes to the stone', await isFound('hiievana'));

  const snowOnLimbs = await ev(() => G.grove.snowOnLimbs.value);
  await ev(() => { G.story.talk.stop(); G.hush(); G.story.hearHorn(); adv(1); });
  say('a honk brings down the snow', (await isFound('grove snow')) && (await ev(() => G.grove.falling.items.length > 50)));
  say('and leaves the branches bare', await ev((before) => { adv(2); return G.grove.snowOnLimbs.value < before / 2; }, snowOnLimbs));
  say('and does not make him forget what he wanted to ask', await ev(() => { G.hush(); return G.wait(() => G.story.isAsking, 20); }));

  const before = await ev(() => G.story.ribbons);
  await ev(() => { G.choice.pick(0); G.wait(() => G.story.state === 'hidden'); });
  say('a wish ties a ribbon that stays', (await isFound('ribbon')) && (await ev(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((key) => key.endsWith('ribbons')))))) === before + 1);
  say('the wish for snow brings snow', await ev(() => { adv(20); return G.weather.now.overcast > 0.8; }));
  say('he wants his peace afterwards', await ev(() => !G.story.deed));

  await ev(() => { G.arrive(); G.leaveButton(); G.hearHimOut(); });
  say('he is there again after a drive', await ev(() => G.story.isAsking && G.story.visits === 2));
  say('and so is the snow on the branches', await ev((before) => G.grove.snowOnLimbs.value === before, snowOnLimbs));
  await ev(() => adv(5, { ...G.COAST, throttle: 1 }));
  say('driving off takes the question back', await ev(() => !G.choice.isOpen && ['goes', 'hidden'].includes(G.story.state)));

  await ev(() => { at(1, 40, 0, 1); adv(1); G.hush(); at(roadOf('track'), 14, 0, 1); adv(2.2, { ...G.COAST, throttle: 1 }); adv(3, { ...G.COAST, handbrake: true }); G.wait(() => G.surprises.found.has('hobbled'), 20); });
  say('whoever slides past with the handbrake on is praised', (await isFound('hobbled')) && (await ev(() => G.text().startsWith('Tamme tagant'))));
};
