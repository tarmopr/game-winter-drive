import { setup } from '../helpers.mjs';

// The folk dance at the village hall: three rounds and an encore, with and without a clap, and every way out of it.
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`DANCE ${ok === true ? 'ok' : 'BAD'} ${name} ${ok === true ? '' : JSON.stringify(ok)} ${extra}`);
  await setup(page, { hud: true });
  await page.evaluate(async () => {
    const a = harmakyla;
    const { hall } = a.stories;
    Object.assign(globalThis, { a, hall, dance: hall.dance, found: a.surprises.found, heard: [] });
    a.wildlife.wait = 1e9;
    a.nightSky.shootStar(1e9);
    const tell = a.game.say.bind(a.game);
    a.game.say = (estonian, english, ...rest) => { heard.push(english); tell(estonian, english, ...rest); };
    globalThis.hasHeard = (words) => heard.some((line) => line.includes(words));
    globalThis.until = (isDone, most = 90) => { for (let i = 0; i < most * 4 && !isDone(); i++) adv(0.25); return Boolean(isDone()); };
    globalThis.settled = async () => { while (a.indoors.isMoving || (a.indoors.isAway && !a.indoors.room)) await new Promise((resolve) => setTimeout(resolve, 40)); };
    globalThis.goOut = async () => { await a.indoors.leave(); await settled(); };
    globalThis.offers = (words) => a.choice.isOpen && a.choice.answers.some(([, english]) => english === words);
    globalThis.pick = (words) => { until(() => offers(words)); a.choice.pick(a.choice.answers.findIndex(([, english]) => english === words)); };
    globalThis.isQuiet = () => !dance.round && !document.getElementById('dance').classList.contains('on');
    globalThis.goIn = async () => { hall.goIn(); await settled(); until(() => offers('Read the notice board')); };
    globalThis.join = () => { heard.length = 0; pick('Read the notice board'); pick(dance.answer.text[1]); return until(() => dance.round); };

    // claps: what you clap in this frame, if anything.
    globalThis.danceRound = (claps = () => null, lasts = Infinity) => {
      until(() => dance.round);
      const { round } = dance;
      if (dance.isWaiting) dance.clap('o');
      while (dance.round === round && round.time < lasts) {
        const sign = claps(round);
        if (sign) dance.clap(sign);
        adv(1 / 60);
      }
      return round;
    };
    const next = ({ claps, time }, isMine) => claps.find((clap) => !clap.isMet && isMine(clap) && Math.abs(clap.at - time) < 0.01)?.sign;
    globalThis.byTheBelt = (round) => next(round, ({ kind }) => kind !== 'over');
    globalThis.withTiiu = (round) => next(round, () => true);
    globalThis.inThePause = (round) => byTheBelt(round) ?? (round.bar?.kind === 'silence' && !round.tally.solos ? '<' : null);
    // Left, and right two beats later, in every pair of bars that is yours.
    globalThis.ofMyOwn = (round) => {
      if (round.time < 0 || round.barAt(round.step)?.kind !== 'yours') return null;
      const step = Math.round(round.step) % 8;
      if (round.claimed === step || ![0, 4].includes(step)) return null;
      round.claimed = step;
      return step ? '>' : '<';
    };
    globalThis.nextRound = () => pick('The next round');
  });

  say('tonight\'s notice asks for a fourth, and the floor is made ready', await page.evaluate(async () => {
    await goIn();
    pick('Read the notice board');
    const asks = hasHeard('two couples, three people') && offers('Join the dance') && offers('The next notice');
    a.choice.pick(0);
    until(() => dance.round);
    const { floor } = hall.company;
    return asks && floor.isOpen && floor.dancers.every(({ isThere }) => isThere) && floor.partner.id === 'evi' && floor.accordion.root.visible && dance.isWaiting && dance.round.time < 0;
  }));
  await shot('ready');

  say('nothing begins before the first clap', await page.evaluate(() => { const { time } = dance.round; adv(5); return dance.isWaiting && dance.round.time === time; }));
  for (const [key, sign] of [['ArrowLeft', '<'], ['KeyD', '>'], ['Space', 'o']]) {
    await page.keyboard.press(key);
    say(`${key} claps`, await page.evaluate((expected) => dance.floor.struck === expected && !dance.isWaiting, sign));
  }
  say('so does a finger on one of the three plates', await page.evaluate(() => {
    document.querySelector('#dance-hands [data-sign="<"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
    return dance.floor.struck === '<';
  }));
  say('who claps what the belt says meets every hand', await page.evaluate(() => {
    const { tally: { met, own }, due } = danceRound(byTheBelt);
    until(() => a.choice.isOpen);
    return (met === due && own === 0 && hasHeard('Not one mistake')) || { met, own, due };
  }));
  say('the whirl ends where it began', await page.evaluate(() => { adv(2); const { floor } = dance; return !floor.isWhirling && Math.abs(floor.partner.guest.root.position.x - 0.20) < 0.02; }));

  say('everybody moves up, and a clap in Rein\'s pause is a solo', await page.evaluate(() => {
    nextRound();
    until(() => dance.round);
    const isReins = dance.floor.partner.id === 'rein';
    const { tally } = danceRound(inThePause);
    until(() => a.choice.isOpen);
    return (isReins && tally.solos === 1 && found.has('solo clap') && hasHeard('That was a solo') && hasHeard('one solo, one clap')) || { isReins, tally };
  }));

  say('what you make up comes back two bars later, and is kept', await page.evaluate(() => {
    nextRound();
    const round = danceRound((now) => ofMyOwn(now) ?? byTheBelt(now));
    const echoes = round.claps.filter(({ kind }) => kind === 'echo');
    return (round.figure.join('') === '<...>...' && echoes.length === 6 && echoes.every(({ isMet }) => isMet) && hall.memory.figure === '<...>...' && found.has('folk dance')) || { figure: round.figure, echoes };
  }));
  say('when Tiiu is left to clap alone there is no encore', await page.evaluate(() => {
    until(() => a.choice.isOpen);
    return !found.has('encore') && hasHeard('I started late') && offers('One more dance') && hall.memory.dances === 1;
  }));

  say('who keeps her company gets one', await page.evaluate(() => {
    pick('One more dance');
    for (const claps of [() => null, () => null, withTiiu]) { danceRound(claps); if (claps !== withTiiu) nextRound(); }
    const began = until(() => dance.round) && dance.round.beat < 0.25;
    danceRound(byTheBelt);
    until(() => a.choice.isOpen);
    return (began && found.has('encore') && hasHeard('Faster!') && hasHeard('You stood very nicely') && hall.memory.dances === 2) || { began, heard };
  }));
  say('who made up nothing keeps the old belt', await page.evaluate(() => hall.memory.figure === '<...>...'));

  say('back to Milvi, and everybody sits where they sat', await page.evaluate(() => {
    pick('Back to Milvi');
    until(() => offers('Read the notice board'));
    const { company } = hall;
    const isSeated = [...company.usually].every(([guest, { place }]) => guest.root.position.distanceTo(place) < 0.01);
    const isPutAway = !company.floor.accordion.root.visible && [...company.floor.wardrobe.values()].every(({ visible }) => !visible);
    return (isQuiet() && !document.body.classList.contains('dancing') && !company.floor.isOpen && isSeated && isPutAway) || { isSeated, isPutAway };
  }));

  say('who walks out in the middle of a round leaves nothing behind', await page.evaluate(async () => {
    a.sound.start();
    join();
    danceRound(byTheBelt, 4);
    await goOut();
    adv(3);
    return isQuiet() && !document.body.classList.contains('dancing') && hall.memory.dances === 2 && !a.choice.isOpen;
  }));
  say('and no sound of it either', await page.evaluate(async () => {
    const { music } = dance;
    await new Promise((resolve) => setTimeout(resolve, 700));
    const { value } = music.volume.gain;
    return (music.startedAt === null && value < 0.01) || { value, startedAt: music.startedAt };
  }));
  say('whoever taps through the talk waits until everybody stands in their place', await page.evaluate(async () => {
    await goIn();
    pick('Read the notice board');
    pick(dance.answer.text[1]);
    for (let i = 0; i < 2400 && !dance.round; i++) { hall.hurry(); adv(1 / 60); }
    const { dancers } = hall.company.floor;
    return Boolean(dance.round) && dancers.every(({ isThere }) => isThere);
  }));
  say('making something up without clapping the echo is not standing still', await page.evaluate(() => {
    for (let round = 0; round < 2; round++) { danceRound(); nextRound(); }
    heard.length = 0;
    const { tally } = danceRound(ofMyOwn);
    until(() => a.choice.isOpen);
    return (tally.made > 0 && !heard.some((line) => line.includes('stand it by heart')) && !hasHeard('Not one mistake')) || { tally, heard };
  }));
  say('with Tiiu away Rein writes down a solo only once', await page.evaluate(async () => {
    await goOut();
    hall.isElsewhere = (home) => home === 'oja';
    await goIn();
    join();
    danceRound(byTheBelt);
    nextRound();
    danceRound(inThePause);
    until(() => a.choice.isOpen);
    const times = heard.filter((line) => line.includes('one solo, one clap')).length;
    delete hall.isElsewhere;
    await goOut();
    return times === 1 || { times, heard };
  }));
  say('the belt with your own figure hangs under the notice board', await page.evaluate(async () => { await goIn(); return a.indoors.room.belt?.visible === true; }));
  await shot('belt');

  say('whoever is away is danced by a mop in a skirt', await page.evaluate(async () => {
    await goOut();
    hall.isElsewhere = () => true;
    await goIn();
    join();
    const { floor } = dance;
    const areMops = floor.dancers.every(({ guest, costume }) => !guest.person.arms && costume.visible);
    const { time } = dance.round;
    for (let round = 0; round < 3; round++) { danceRound(byTheBelt); if (round < 2) nextRound(); }
    until(() => a.choice.isOpen);
    const isOver = hall.memory.dances === 4 && offers('One more dance');
    pick('Back to Milvi');
    delete hall.isElsewhere;
    return (areMops && isOver && time < 0 && hasHeard('It leads well') && !hasHeard('Evi:')) || { areMops, isOver, heard };
  }));
  await page.evaluate(() => goOut());

  say('what the village knows of it is still known after coming back to the game', await (async () => {
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => globalThis.harmakyla?.stories?.hall, null, { timeout: 30000 });
    return page.evaluate(() => { const { dances, figure } = harmakyla.stories.hall.memory; return (dances === 4 && figure === '<...>...') || { dances, figure }; });
  })());
};
