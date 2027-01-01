import { setup } from '../helpers.mjs';

// The village hall: its door, a ticket from the first to the last, the empty purse, the notice board, and who is missing tonight.
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`HALL ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await setup(page, { hud: true });
  await page.evaluate(async () => {
    const a = harmakyla;
    const { houses } = await import('/js/layout.js');
    const { hall } = a.stories;
    const { gate, x, z } = houses.find(({ id }) => id === 'rahvamaja');
    Object.assign(globalThis, { a, hall, prizes: hall.raffle.prizes, found: a.surprises.found, purse: a.purse });
    a.wildlife.wait = 1e9;
    a.nightSky.shootStar(1e9);
    globalThis.heard = [];
    const tell = a.game.say.bind(a.game);
    a.game.say = (estonian, english, ...rest) => { heard.push(english); tell(estonian, english, ...rest); };
    globalThis.hasHeard = (words) => heard.some((line) => line.includes(words));
    globalThis.until = (isDone, most = 90) => { for (let i = 0; i < most * 4 && !isDone(); i++) adv(0.25); return isDone(); };
    globalThis.settled = async () => { while (a.indoors.isMoving || (a.indoors.isAway && !a.indoors.room)) await new Promise((resolve) => setTimeout(resolve, 40)); };
    globalThis.goIn = async () => { hall.goIn(); await settled(); return until(() => a.choice.isOpen); };
    globalThis.goOut = async () => { await a.indoors.leave(); await settled(); };
    globalThis.atGate = () => a.placeCar(gate.x, gate.z, Math.atan2(x - gate.x, z - gate.z));
    globalThis.pick = (index) => { until(() => a.choice.isOpen); a.choice.pick(index); };
    globalThis.pickSaying = (words) => { until(() => a.choice.isOpen); a.choice.pick(a.choice.answers.findIndex(([estonian]) => estonian === words)); };
    globalThis.pullTicket = () => { pick(0); pick(1); until(() => a.choice.isOpen); };
    globalThis.aboard = () => purse.aboard.length;
  });

  say('the evening begins near the gate, and nobody calls out to whoever has not left yet', await page.evaluate(() => { a.toStart(); adv(6); return !a.choice.isOpen && !hasHeard('somebody is clapping'); }));
  say('somebody who stops at the gate is asked in', await page.evaluate(() => { atGate(); return until(() => a.choice.isOpen, 20) && hasHeard('somebody is clapping'); }));
  await page.keyboard.press('Digit1');
  await page.evaluate(async () => { until(() => a.indoors.isAway, 30); await settled(); });
  say('the first key opens the door', await page.evaluate(() => until(() => a.choice.isOpen) && found.has('rahvamaja') && hasHeard('Every ticket wins')));

  say('the first ticket is free, and wins', await page.evaluate(() => {
    const [before, cents] = [aboard(), purse.cents];
    pullTicket();
    return aboard() === before + 1 && purse.cents === cents && found.has('raffle') && prizes.laid.filter(Boolean).length === 4;
  }));
  await shot('desk');
  say('the next two cost half a euro each', await page.evaluate(() => {
    purse.cents = 170;
    pullTicket();
    pullTicket();
    return purse.cents === 70 && prizes.laid.filter(Boolean).length === 2;
  }));
  say('there is no fourth, and it costs nothing to ask', await page.evaluate(() => {
    const before = aboard();
    pick(0);
    until(() => a.choice.isOpen);
    return aboard() === before && purse.cents === 70 && hasHeard('Three tickets a person');
  }));

  say('three notices hang on the board, and the last one leads back', await page.evaluate(() => {
    heard.length = 0;
    pick(2);
    pickSaying('Järgmine teade');
    pickSaying('Järgmine teade');
    const read = heard.length;
    pickSaying('Tagasi Milvi juurde');
    return read === 3 && hall.papers.length === 3 && a.choice.isOpen && hasHeard('What shall it be?');
  }));

  say('whoever has no money is treated once', await page.evaluate(async () => {
    await goOut();
    hall.reset();
    purse.cents = 0;
    await goIn();
    const before = aboard();
    pullTicket();
    return aboard() === before + 1 && purse.cents === 0 && hasHeard('I shall pay');
  }));
  say('and after that asked for something out of the boot', await page.evaluate(() => {
    const before = aboard();
    pick(0);
    until(() => a.choice.isOpen);
    return aboard() === before && hasHeard('Bring something for the raffle');
  }));
  say('which is taken at the gate, for a ticket', await page.evaluate(async () => {
    await goOut();
    atGate();
    until(() => hall.taker, 20);
    a.choice.close();
    const { taker } = hall;
    taker?.receives('jug');
    return taker?.to[1] === 'For the raffle' && prizes.price === 0 && hall.memory.given.includes('jug');
  }));

  say('an empty table leaves the grand prize, the knob comes along, and the next table is laid with your present', await page.evaluate(async () => {
    hall.keepInMind({ laid: [null, null, null, null, null] });
    await goIn();
    pullTicket();
    return found.has('grand prize') && purse.count('knob') === 1 && prizes.laid.includes('jug') && prizes.hasPresentOfYours && hasHeard('no drum in it');
  }));
  say('who leaves in the middle has won all the same', await page.evaluate(async () => {
    purse.earn(100, '');
    hall.keepInMind({ laid: ['jug'], yours: ['jug'] });
    pick(0);
    pick(0);
    adv(0.3);
    const before = found.has('own present');
    await goOut();
    return !before && found.has('own present') && purse.count('jug') === 1;
  }));

  say('who closed the game in the middle hears of it next time', await page.evaluate(async () => {
    found.delete('grand prize');
    hall.keepInMind({ unseen: { isGrand: true, number: 10 } });
    await goIn();
    const isFound = found.has('grand prize');
    await goOut();
    return isFound && !hall.memory.unseen;
  }));

  say('nobody sits here who has been fetched, and nobody misses their line', await page.evaluate(async () => {
    hall.isElsewhere = (home) => home !== 'oja';
    hall.reset();
    heard.length = 0;
    await goIn();
    const missing = ['rein', 'evi'].every((id) => !hall.company.isHere(id));
    pullTicket();
    const ok = missing && hall.company.isHere('tiiu') && !hasHeard('minutes') && !hasHeard('Stamped');
    delete hall.isElsewhere;
    await goOut();
    return ok;
  }));

  say('an alarm clock for Evi takes its notice off the board', await page.evaluate(async () => {
    const { WANTED } = await import('/js/notices.js');
    const isWanted = () => Array.from({ length: WANTED.length * 2 }, (_, visits) => hall.papersTonight(visits)).some((papers) => papers.some(({ until }) => until === 'rooster'));
    const before = isWanted();
    found.add('rooster');
    return before && !isWanted();
  }));
  say('every evening has its own notice', await page.evaluate(async () => {
    const [{ TONIGHT }, { EVENINGS }] = await Promise.all([import('/js/notices.js'), import('/js/evenings.js')]);
    const missing = Object.values(EVENINGS).map(({ name }) => name).filter((name) => !TONIGHT[name]);
    return missing.length ? missing.join() : true;
  }) === true);
  say('whatever lies on a table is a thing with words of its own', await page.evaluate(async () => {
    const [{ THINGS }, { PRIZES }] = await Promise.all([import('/js/things.js'), import('/js/hallWords.js')]);
    const seen = new Set();
    for (let table = 0; table < 4; table++) { prizes.layTable(); prizes.laid.forEach((id) => seen.add(id)); }
    return seen.size > 12 && [...seen].every((id) => THINGS[id] && PRIZES[id]);
  }));

  const laid = await page.evaluate(() => prizes.laid.join());
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => globalThis.harmakyla?.stories?.hall, null, { timeout: 30000 });
  say('the table is as it was after coming back to the game', (await page.evaluate(() => harmakyla.stories.hall.raffle.prizes.laid.join())) === laid);
};
