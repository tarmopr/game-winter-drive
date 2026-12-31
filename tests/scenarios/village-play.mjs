import { setup } from '../helpers.mjs';

// "Kadunud hapukoor" at the village hall: the rope, the whispers, the weather, all five endings, whoever is not there, and leaving in the middle.
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`PLAY ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await setup(page, { hud: true });
  await page.evaluate(async () => {
    const a = harmakyla;
    const { hall } = a.stories;
    const { SCENES, SUSPECTS, SAY_NOTHING, ENOUGH, PULL } = await import('/js/playWords.js');
    Object.assign(globalThis, { a, hall, play: hall.play, found: a.surprises.found, purse: a.purse, SCENES, SUSPECTS, SAY_NOTHING, ENOUGH, PULL });
    a.wildlife.wait = 1e9;
    globalThis.heard = [];
    const tell = a.game.say.bind(a.game);
    a.game.say = (estonian, english, ...rest) => { heard.push(english); tell(estonian, english, ...rest); };
    globalThis.hasHeard = (words) => heard.some((line) => line.includes(words));
    globalThis.until = (isDone, most = 90) => { for (let i = 0; i < most * 4 && !isDone(); i++) adv(0.25); return isDone(); };
    globalThis.settled = async () => { while (a.indoors.isMoving || (a.indoors.isAway && !a.indoors.room)) await new Promise((resolve) => setTimeout(resolve, 40)); };
    globalThis.isAsked = () => a.choice.isOpen && !hall.talk.isGoing;
    globalThis.goIn = async (memory = {}) => { hall.reset(); hall.keepInMind({ visits: 3, ...memory }); hall.goIn(); await settled(); return until(isAsked); };
    globalThis.goOut = async () => { await a.indoors.leave(); await settled(); };
    globalThis.texts = () => a.choice.answers.map(([, english]) => english);
    globalThis.pick = (index) => { until(isAsked); a.choice.pick(index); };
    globalThis.pickText = ([, english]) => { until(isAsked); const index = texts().indexOf(english); if (index < 0) throw new Error(`${english} is not among ${texts()}`); a.choice.pick(index); };
    globalThis.toFirstWhisper = () => { pick(1); for (let i = 0; i < 3; i++) pickText(PULL); return until(isAsked); };
    globalThis.whispersFor = (suspect) => SCENES.filter(({ whispers }) => whispers).map(({ whispers }) => Math.max(0, whispers[play.round % whispers.length].findIndex(({ points }) => points === suspect)));
    globalThis.toVerdict = (suspect) => {
      toFirstWhisper();
      const [first, second, third] = whispersFor(suspect);
      pick(first);
      pick(second);
      pick(0);
      pick(third);
      return until(isAsked);
    };
    globalThis.guests = () => Object.values(hall.company.guests).map(({ root: { position: { x, y, z } } }) => [x, y, z].map((n) => n.toFixed(2)).join()).join(' ');
    globalThis.lamps = () => play.stage.lights.map(({ light }) => `${light.position.toArray().map((n) => n.toFixed(2))} ${light.intensity.toFixed(2)}`).join(' ');
  });

  say('Milvi has a play to offer, and says what a prompter does', await page.evaluate(async () => {
    await goIn();
    const isOffered = texts()[1] === 'Help with the play';
    globalThis.before = [guests(), lamps()];
    pick(1);
    until(isAsked);
    return isOffered && hasHeard('Whatever you whisper, they will say') && texts().join() === 'Pull the rope';
  }));
  say('the curtain sticks at the second pull, and opens at the third', await page.evaluate(() => {
    pick(0);
    pick(0);
    until(isAsked);
    const isStuck = play.stage.opened < 0.4 && hasHeard('My apron is undone');
    pick(0);
    adv(3);
    return isStuck && play.stage.opened > 0.95;
  }));
  say('whoever is stuck looks at you, with three words to choose from and a way out', await page.evaluate(() => {
    until(isAsked);
    const { evi, rein } = hall.company.guests;
    const isWatched = () => evi.watching() === hall.company.you;
    until(isWatched, 3);
    return texts().length === 4 && texts()[3] === 'Let us stop here' && isWatched() && rein.watching() !== hall.company.you;
  }));
  await shot('whisper');
  say('everybody on the stage stands where they went, however many things they had to do one after another', await page.evaluate(() => {
    const { rein } = hall.company.guests;
    const before = rein.root.position.clone();
    rein.do(rein.walkTo(before.x + 0.4, before.z));
    adv(0.1);
    rein.doNext(rein.walkTo(before.x, before.z));
    adv(0.1);
    const isOnTheWay = rein.root.position.x > before.x + 0.1;
    adv(2);
    return isOnTheWay && rein.root.position.distanceTo(before) < 0.05;
  }));
  say('what you whisper is said, or something like it', await page.evaluate(() => {
    pick(0);
    adv(4);
    const isCluePushedIn = play.stage.clue.root.visible && play.stage.clue.away < 0.2;
    pick(1);
    adv(0.5);
    return isCluePushedIn && hasHeard('A paw print! A white one!') && hasHeard('the constable searched all right');
  }));
  say('weather that comes too early is complained about, and the machines stay at hand', await page.evaluate(() => {
    until(() => a.choice.isOpen);
    a.choice.pick(0);
    until(() => hasHeard('Too early!'), 5);
    return hasHeard('Too early!') && a.choice.isOpen;
  }));
  say('any weather will do for the thunder', await page.evaluate(() => {
    until(isAsked);
    a.choice.pick(1);
    until(() => hasHeard('softly'), 10);
    return hasHeard('softly');
  }));
  say('the cat has one word', await page.evaluate(() => { pick(0); until(isAsked); return hasHeard('Miaow!') && hasHeard('A paw print. A search. Miaow.') && texts().join() === 'The cat!,The constable!,Say nothing'; }));
  say('the album waits until they bow', await page.evaluate(() => {
    pickText(SUSPECTS.cat);
    const isKept = hall.memory.endings.join() === 'cat';
    const isEarly = found.has('play');
    until(isAsked);
    return isKept && !isEarly && found.has('play') && texts().join() === 'Close the curtain';
  }));
  await shot('bow');
  say('afterwards there is applause, a jar of sour cream, and everything stands where it stood', await page.evaluate(() => {
    const jars = purse.count('sourCream');
    pick(0);
    until(isAsked);
    adv(4);
    const isSwept = !play.stage.snow.mesh.visible && !play.stage.pages.mesh.visible && !play.stage.clue.root.visible;
    return isSwept && hasHeard('somebody has to do the clapping') && purse.count('sourCream') === jars + 1 && guests() === before[0] && lamps() === before[1] && !play.stage.set.visible;
  }));

  const ends = await page.evaluate(() => ['constable', 'granny', 'nobody', 'prompter'].map((ending) => {
    toVerdict(ending);
    pickText(ending === 'prompter' ? SAY_NOTHING : SUSPECTS[ending]);
    pick(0);
    until(isAsked);
    return hall.memory.endings.at(-1) === ending;
  }));
  say('every suspect can be caught, and whoever says nothing is caught too', ends.every(Boolean), ends.join());
  say('all five are worth pictures, and one jar at a time is enough', await page.evaluate(() => found.has('prompter did it') && found.has('every ending') && hasHeard('I only wrote one') && purse.count('sourCream') === 1));
  say('whoever has eaten it gets another one', await page.evaluate(() => {
    purse.take('sourCream');
    toVerdict('cat');
    pick(0);
    pick(0);
    until(isAsked);
    return purse.count('sourCream') === 1 && hasHeard('left over again');
  }));

  say('the curtain may fall at any whisper, and that is no ending', await page.evaluate(() => {
    const { plays } = hall.memory;
    toFirstWhisper();
    pickText(ENOUGH);
    until(isAsked);
    return hall.memory.plays === plays && texts().length === 4 && guests() === before[0];
  }));
  say('who leaves in the middle finds everybody in their places, and the ending counts, but is news only once', await page.evaluate(async () => {
    found.delete('prompter did it');
    hall.keepInMind({ endings: [] });
    toVerdict('cat');
    pickText(SAY_NOTHING);
    adv(0.5);
    await goOut();
    const isKept = found.has('prompter did it') && hall.memory.endings.join() === 'prompter';
    found.clear();
    await goIn();
    return isKept && !found.has('play') && guests() === before[0] && lamps() === before[1];
  }));
  say('whoever only reads fast gets through as well', await page.evaluate(() => {
    const isDone = () => hall.memory.plays > plays && isAsked() && texts().length === 4;
    const { plays } = hall.memory;
    a.choice.pick(1);
    for (let i = 0; i < 900 && !isDone(); i++) {
      a.indoors.press('Enter');
      if (isAsked() && texts().length < 5 && hall.memory.plays === plays) a.choice.pick(0);
      else if (isAsked() && texts().length === 1) a.choice.pick(0);
      adv(0.1);
    }
    return isDone() && guests() === before[0];
  }));
  say('a mop stands in for whoever is away, and only on the stage', await page.evaluate(async () => {
    await goOut();
    hall.isElsewhere = (home) => home === 'oja';
    heard.length = 0;
    await goIn();
    toFirstWhisper();
    const { tiiu, evi } = hall.company.guests;
    const isMop = tiiu.name === 'Tiiu (mopp)' && tiiu.root.visible && evi.name === 'Evi' && hasHeard('played by a mop');
    pick(0);
    pick(0);
    adv(1);
    const before = tiiu.root.rotation.y;
    adv(0.3);
    const speaks = heard.some((line) => line.includes('sour cream here')) && tiiu.root.rotation.y !== before;
    delete hall.isElsewhere;
    await goOut();
    await goIn();
    const isBack = hall.company.guests.tiiu.name === 'Tiiu' && !Object.values(play.troupe.mops).some(({ root }) => root.visible);
    await goOut();
    return isMop && speaks && isBack;
  }));

  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => globalThis.harmakyla?.stories?.hall, null, { timeout: 30000 });
  say('the endings outlive the evening', await page.evaluate(() => harmakyla.stories.hall.memory.endings.includes('prompter') && harmakyla.stories.hall.memory.wasPaid));
};
