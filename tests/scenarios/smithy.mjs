import { setup } from '../helpers.mjs';

// The smithy: the lost shoe on the road, the door, the fire, the anvil, the hoof, what Kalju says before and after, and walking out halfway.
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`SMITHY ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await setup(page, { hud: true, travellers: true });
  await page.evaluate(async () => {
    const a = harmakyla;
    const { houses } = await import('/js/layout.js');
    const { smithy, kaljusRide: kalju, lostShoe } = a.stories;
    const { gate, x, z } = houses.find(({ id }) => id === 'sepikoda');
    Object.assign(globalThis, { a, smithy, kalju, lostShoe, found: a.surprises.found, iron: () => smithy.company.iron });
    a.wildlife.wait = 1e9;
    a.nightSky.shootStar(1e9);
    for (const other of a.stories.traffic.neighbours) other.stayAt(other.who.home, Infinity);
    globalThis.heard = [];
    const tell = a.game.say.bind(a.game);
    a.game.say = (estonian, english, ...rest) => { heard.push(english); tell(estonian, english, ...rest); };
    globalThis.hasHeard = (words) => heard.some((line) => line.includes(words));
    globalThis.until = (isDone, most = 90) => { for (let i = 0; i < most * 4 && !isDone(); i++) adv(0.25); return isDone(); };
    globalThis.settled = async () => { while (a.indoors.isMoving || (a.indoors.isAway && !a.indoors.room)) await new Promise((resolve) => setTimeout(resolve, 40)); };
    globalThis.goIn = async () => { heard.length = 0; smithy.goIn(); await settled(); return until(() => a.choice.isOpen); };
    globalThis.goOut = async () => { await a.indoors.leave(); await settled(); };
    globalThis.atGate = () => a.placeCar(gate.x, gate.z, Math.atan2(x - gate.x, z - gate.z));
    globalThis.answers = () => a.choice.answers.map(([, english]) => english);
    globalThis.pick = (english) => { until(() => a.choice.isOpen); a.choice.pick(answers().indexOf(english)); };
    globalThis.strikeAsTold = (rounds) => { for (let i = 0; i < rounds; i++) { until(() => a.choice.isOpen && answers().includes('One blow')); a.choice.pick(smithy.forge.taps - 1); } };
  });

  say('Hilja hears the gap in the trot, and has nothing to be handed', await page.evaluate(async () => {
    atGate();
    const isAsked = until(() => a.choice.isOpen, 20) && hasHeard('stands open');
    a.choice.pick(1);
    await goIn();
    return isAsked && found.has('sepikoda') && hasHeard('One shoe is gone') && answers().length === 3;
  }));
  say('a riddle has no wrong answer', await page.evaluate(() => { pick('Ask me a riddle'); pick('My car in a snowbank'); return until(() => answers().includes('Forge something')) && hasHeard('Right as well'); }));
  say('iron that is too cold goes back, and she says what she wants', await page.evaluate(() => {
    pick('Forge something');
    for (let i = 0; i < 2; i++) { until(() => answers().includes('To the anvil!')); pick('To the anvil!'); }
    return until(() => a.choice.isOpen) && hasHeard('Orange or yellow');
  }));
  say('white iron burns, hangs on the wall, and another one lies ready', await page.evaluate(() => {
    for (let i = 0; i < 5; i++) { until(() => answers().includes('Blow!')); pick('Blow!'); }
    return until(() => a.choice.isOpen) && found.has('white heat') && smithy.memory.made.includes('art') && iron().heat < 0.6 && hasHeard('Red. Santa');
  }));
  say('two more blows, three rounds on the anvil, and there is a hook', await page.evaluate(() => {
    pick('Blow!');
    pick('To the anvil!');
    until(() => answers().includes('One blow'));
    a.choice.pick(smithy.forge.taps % 3);
    strikeAsTold(2);
    return until(() => answers().includes('Forge something')) && hasHeard('A hook') && smithy.memory.made.join() === 'art,hook';
  }));
  await page.evaluate(() => goOut());

  say('Kalju knows that a shoe is missing, and says so once', await page.evaluate(() => {
    const news = [kalju.ofTheShoe(), kalju.ofTheShoe()];
    return /Clink and thud/.test(news[0][0]?.[1]) && news[1].length === 0;
  }));
  say('the shoe lies by the road until somebody stops for it', await page.evaluate(() => {
    const { x, z, yaw } = lostShoe.shoe.spot;
    a.placeCar(x + Math.sin(yaw) * 4, z + Math.cos(yaw) * 4, yaw);
    until(() => found.has('horseshoe'), 20);
    until(() => !lostShoe.shoe, 10);
    return found.has('horseshoe') && !lostShoe.shoe && /Take it to Hilja/.test(kalju.ofTheShoe()[0]?.[1]);
  }));

  say('three strokes bring Raudi into the stall', await page.evaluate(async () => {
    atGate();
    await goIn();
    const isFirst = answers()[0] === 'Raudi’s horseshoe';
    pick('Raudi’s horseshoe');
    until(() => a.choice.isOpen);
    return isFirst && hasHeard('Raudi’s shoe!') && hasHeard('turned in by himself') && smithy.room.horse.root.visible;
  }));
  say('whoever stops halfway keeps the shoe', await page.evaluate(() => {
    pick('Leave it for now');
    return until(() => a.choice.isOpen) && hasHeard('You keep the shoe') && !smithy.room.horse.root.visible && answers()[0] === 'Raudi’s horseshoe' && !found.has('raudi shod');
  }));
  say('walking out in the middle of the work leaves nothing behind', await page.evaluate(async () => {
    pick('Raudi’s horseshoe');
    until(() => a.choice.isOpen);
    pick('Blow!');
    adv(0.3);
    await goOut();
    adv(3);
    await goIn();
    return !smithy.room.horse.root.visible && !iron().root.visible && answers()[0] === 'Raudi’s horseshoe';
  }));
  say('blow, strike, and six nails: four of the same', await page.evaluate(() => {
    pick('Raudi’s horseshoe');
    for (let i = 0; i < 3; i++) { until(() => answers().includes('Blow!') && a.choice.isOpen); pick('Blow!'); }
    until(() => a.choice.isOpen);
    pick('To the anvil!');
    strikeAsTold(3);
    return until(() => found.has('raudi shod')) && until(() => hasHeard('Four of the same'));
  }));
  await shot('shod');
  const off = await page.evaluate(async () => {
    until(() => answers().includes('Forge something') && a.choice.isOpen);
    const isDone = answers().length === 3;
    await goOut();
    adv(0.5);
    const away = Math.hypot(kalju.spot.x - a.physics.x, kalju.spot.z - a.physics.z);
    const news = kalju.ofTheShoe()[0]?.[1];
    return { ok: isDone && kalju.isOut && away < 70 && /two horses/.test(news), detail: JSON.stringify({ isDone, isOut: kalju.isOut, away, news }) };
  });
  say('there is nothing more to hand over, and Kalju is off ahead on his round', off.ok, off.detail);
  say('what was made is still on the wall tomorrow', await page.evaluate(async () => {
    a.newRound();
    await goIn();
    return smithy.room.works.children.length === 2 && !hasHeard('One shoe is gone');
  }));

  await page.evaluate(() => { a.render(); a.album.afterDrawing(); a.saveRound(); });
  for (const evening of ['the same evening goes on', 'a new one begins']) {
    await page.reload();
    await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
    const after = await page.evaluate((isNew) => {
      const { stories, album, offers } = harmakyla;
      harmakyla.begin(isNew ? null : offers[0].round);
      const { lostShoe, kaljusRide, smithy } = stories;
      return { saved: Boolean(offers[0].round), album: album.found.has('raudi shod'), shoe: lostShoe.whereabouts, lies: Boolean(lostShoe.shoe), news: kaljusRide.ofTheShoe(), made: smithy.memory.made.length };
    }, evening === 'a new one begins');
    say(`after a reload, when ${evening}, Raudi is still shod and the shoe does not lie in the snow again`, after.album && after.shoe === 'shod' && !after.lies && after.news.length === 0 && after.made === 2, JSON.stringify(after));
  }
};
