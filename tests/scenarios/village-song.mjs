import { setup } from '../helpers.mjs';

// Choir practice at the village hall: the warm-up, whole songs led well, badly and not at all, a note that is held too long, and every way out.
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`SONG ${ok === true ? 'ok' : 'BAD'} ${name} ${ok === true ? '' : JSON.stringify(ok)} ${extra}`);
  await setup(page, { hud: true });
  await page.evaluate(async () => {
    const a = harmakyla;
    const { hall } = a.stories;
    const { song } = hall;
    Object.assign(globalThis, { a, hall, song, found: a.surprises.found, heard: [], panel: document.getElementById('song') });
    a.wildlife.wait = 1e9;
    a.nightSky.shootStar(1e9);
    const tell = a.game.say.bind(a.game);
    a.game.say = (estonian, english, ...rest) => { heard.push(english); tell(estonian, english, ...rest); };
    globalThis.hasHeard = (words) => heard.some((line) => line.includes(words));
    globalThis.until = (isDone, most = 90) => { for (let i = 0; i < most * 10 && !isDone(); i++) adv(0.1); return Boolean(isDone()); };
    globalThis.settled = async () => { while (a.indoors.isMoving || (a.indoors.isAway && !a.indoors.room)) await new Promise((resolve) => setTimeout(resolve, 40)); };
    globalThis.goOut = async () => { await a.indoors.leave(); await settled(); };
    globalThis.offers = (words) => a.choice.isOpen && a.choice.answers.some(([, english]) => english === words);
    globalThis.pick = (words) => { until(() => offers(words)); a.choice.pick(a.choice.answers.findIndex(([, english]) => english === words)); };
    globalThis.goIn = async () => { hall.goIn(); await settled(); until(() => offers('Read the notice board')); };
    globalThis.raise = (height, seconds) => { a.keys.add('hand'); for (let t = 0; t < seconds; t += 1 / 60) { song.hand.height = height; adv(1 / 60); } };
    globalThis.drop = () => { a.keys.delete('hand'); adv(1 / 60); };
    globalThis.begin = () => { heard.length = 0; pick('Read the notice board'); pick(song.answer.text[1]); return until(() => song.warmUp); };
    globalThis.warmUp = () => { raise(0.5, 3.2); drop(); return until(() => song.leading); };
    globalThis.stand = () => hall.company.songStand;
    // height: of your hand on each syllable of the choir.
    globalThis.leadLine = (height = (swell) => swell, holds = 1.2) => {
      const { leading } = song;
      const { index } = leading;
      until(() => leading.phase === 'waits' || leading.phase === 'leader' && leading.step > 7.5);
      while (leading.index === index && !(leading.isHolding && leading.held > holds) && leading.phase !== 'rests') raise(height(leading.line.swell[leading.syllable], leading.syllable), 1 / 30);
      drop();
      until(() => leading.index > index || leading.isOver, 5);
    };
    globalThis.leadSong = (...how) => { for (let line = 0; line < 4; line++) leadLine(...how); };
  });

  say('the programme invites to choir practice, and the curtain opens on eleven', await page.evaluate(async () => {
    await goIn();
    const isReady = begin();
    const { members, isOpen } = stand();
    return (isReady && isOpen && members.length === 11 && members.every(({ isHere }) => isHere) && hasHeard('There are eleven of us') && hasHeard('wants twelve voices') && panel.classList.contains('on')) || { isReady, heard };
  }));
  await shot('ready');

  say('the choir waits for a hand, and the keys are for leading', await page.evaluate(() => { adv(7.5); return offers('I was only looking') && !panel.classList.contains('led') && song.warmUp.held === 0 && song.press('Space') && song.press('ArrowUp') && !song.press('Escape'); }));
  await page.keyboard.down('ArrowUp');
  say('the arrow lifts it, and everybody follows', await page.evaluate(() => { const before = song.hand.height; adv(0.3); return song.hand.isUp && song.hand.height > before && stand().opensTo > 0; }));
  await page.keyboard.up('ArrowUp');
  say('at the very top somebody outside joins in', await page.evaluate(() => { drop(); raise(1, 0.9); return hasHeard('only the wind'); }));
  say('whoever lets go is warm enough', await page.evaluate(() => { raise(0.4, 2.5); drop(); return until(() => song.leading) && song.leading.phase === 'leader' && hasHeard('I sing the line first'); }));

  say('Aino sings by herself, and then all of them look at you', await page.evaluate(() => {
    const { guests: { evi, aino } } = hall.company;
    adv(0.5);
    const lookAtHer = stand().soloist === aino && evi.watching() !== hall.company.you;
    until(() => song.leading.step > 6.5);
    return lookAtHer && evi.watching() === hall.company.you;
  }));
  say('a thumb on the sheet brings in the choir, and is the middle wherever it lands', await page.evaluate(() => {
    const point = (type, clientY) => document.getElementById('song-pad').dispatchEvent(Object.assign(new PointerEvent(type, { bubbles: true, cancelable: true, clientY, clientX: 300, pointerId: 7 })));
    song.score.pad.setPointerCapture = () => {};
    point('pointerdown', 420);
    adv(0.5);
    const began = song.leading.phase === 'sings' && song.hand.height === 0.5;
    point('pointermove', 300);
    adv(0.1);
    const isLouder = song.hand.height > 0.7;
    point('pointercancel', 300);
    adv(0.1);
    return (began && isLouder && song.leading.phase === 'pauses') || { began, isLouder, phase: song.leading.phase };
  }));
  say('when the hand falls too soon Heino is checking the echo', await page.evaluate(() => { adv(1.6); return hasHeard('checking the echo') && stand().opensTo === 0; }));
  say('and it goes on where it stopped', await page.evaluate(() => { const at = song.leading.syllable; raise(0.5, 0.1); return song.leading.phase === 'sings' && song.leading.syllable === at; }));

  say('on a long note Jaan sneaks a breath, and the faces redden', await page.evaluate(() => {
    until(() => song.leading.isHolding);
    raise(0.8, 7);
    return (hasHeard('That was a sigh') && stand().flush.amount.value > 0.3 && !found.has('held note')) || { heard, red: stand().flush.amount.value };
  }));
  await shot('red');
  say('nobody has that much air but Tiiu', await page.evaluate(() => {
    raise(0.8, 5.6);
    const isAlone = stand().soleSinger === 'tiiu';
    drop();
    adv(0.5);
    return isAlone && found.has('held note') && hasHeard('Is it over?');
  }));

  say('without a hand nothing is lost, and there is a way out', await page.evaluate(() => {
    until(() => song.leading.phase === 'waits');
    adv(8);
    const { left, top, width, height } = document.querySelector('#choice button').getBoundingClientRect();
    const isInReach = Boolean(document.elementFromPoint(left + width / 2, top + height / 2).closest('#choice'));
    const mayLeave = offers('That will do for tonight') && isInReach;
    raise(0.5, 0.1);
    const goesOn = !a.choice.isOpen && song.leading.phase === 'sings';
    drop();
    return mayLeave && goesOn;
  }));
  say('the twelfth voice sits outside, and is entered', await page.evaluate(() => {
    for (let line = song.leading.index; line < 4; line++) leadLine();
    const isOver = until(() => offers('One more song'));
    return (isOver && found.has('twelfth voice') && hall.memory.songs === 1 && hasHeard('Name: Muri. Voice: alto') && hasHeard('Cross-stitch never lies')) || { heard };
  }));

  say('the next song has other words, and comes at once', await page.evaluate(() => {
    heard.length = 0;
    pick('One more song');
    until(() => song.leading);
    const { lines: [{ syllables }] } = song.leading;
    leadSong(() => 0.5);
    until(() => offers('One more song'));
    return (syllables[0] === 'Pann' && hasHeard('like a snow plough') && hasHeard('exactly at the end again') && hall.memory.songs === 2) || { syllables, heard };
  }));
  for (const [height, words] of [[0.95, 'in the next parish'], [0.1, 'I could hear myself']]) say(`at ${height} somebody says: ${words}`, await page.evaluate(({ height, words }) => {
    heard.length = 0;
    pick('One more song');
    until(() => song.leading);
    leadSong(() => height);
    until(() => offers('One more song'));
    return hasHeard(words) || { heard };
  }, { height, words }));

  say('whoever never lets go gets to the end as well, and hears that it rose and sank', await page.evaluate(() => {
    heard.length = 0;
    pick('One more song');
    until(() => song.leading);
    a.keys.add('hand');
    for (let t = 0; !song.leading?.isOver && t < 120; t += 1 / 30) { song.hand.height = 0.5 + 0.5 * Math.sin(t); adv(1 / 30); }
    drop();
    until(() => offers('One more song'));
    return hasHeard('like yeast dough') || { heard };
  }));
  say('back to Milvi, and everybody sits where they sat', await page.evaluate(() => {
    pick('That will do for tonight');
    until(() => offers('Read the notice board'));
    const { company, room } = hall;
    const isSeated = [...company.usually].every(([guest, { place }]) => guest.root.position.distanceTo(place) < 0.01 && !guest.person.expression.sung);
    const isPale = ['milvi', 'evi'].every((id) => { let pale = true; company.guests[id].person.head.traverse((part) => { pale &&= part.material !== stand().flush.red; }); return pale; });
    return (isSeated && isPale && Object.keys(company.guests).length === 4 && !stand().isOpen && !stand().hand.root.visible && room.stage.wantedOpen === 0 && !panel.classList.contains('on')) || { isSeated, isPale };
  }));

  say('who walks out in the middle of a note leaves nothing behind', await page.evaluate(async () => {
    a.sound.start();
    begin();
    warmUp();
    until(() => song.leading.phase === 'waits');
    raise(0.7, 1);
    const sounded = song.voices.parts !== null;
    await goOut();
    a.keys.clear();
    return sounded && song.voices.parts === null && !song.leading && !stand().isOpen && !panel.classList.contains('on') && !a.choice.isOpen;
  }));
  say('mops sing for whoever is away, and somebody else for Aino', await page.evaluate(async () => {
    const isElsewhere = hall.isElsewhere.bind(hall);
    hall.isElsewhere = (home) => ['kase', 'lounatalu', 'tamme', 'lepa', 'poldu'].includes(home) || isElsewhere(home);
    await goIn();
    begin();
    const mops = stand().members.filter(({ isHere }) => !isHere);
    const isQuieter = stand().strengthOf('bass') < 0.5 && stand().strengthOf('soprano') === 1;
    warmUp();
    const { leader } = stand();
    until(() => song.leading.phase === 'waits');
    raise(0.5, 0.6);
    drop();
    adv(2);
    leadSong(() => 0.5);
    until(() => offers('One more song'));
    const isCleanedUp = () => mops.every(({ body }) => !body.root.visible);
    pick('That will do for tonight');
    until(() => offers('Read the notice board'));
    hall.isElsewhere = isElsewhere;
    await goOut();
    return (mops.length === 5 && mops.every(({ body }) => body.wobbles) && isQuieter && leader === 'helgi' && hasHeard('The mops are standing in') && !hasHeard('checking the echo') && isCleanedUp()) || { mops: mops.map(({ id }) => id), leader, isQuieter, heard };
  }));
  say('a notice asks for the twelfth until it has been found, but not while the choir is at church', await page.evaluate(() => {
    const papersOn = (evening, isFound) => {
      const { album, evenings } = a;
      const [{ found: kept }, before] = [album, evenings.evening];
      const among = [];
      Object.defineProperty(evenings, 'evening', { configurable: true, value: { ...before, name: evening } });
      album.found = new Set([...kept].filter((name) => name !== 'twelfth voice').concat(isFound ? ['twelfth voice'] : []));
      for (let visit = 0; visit < 40; visit++) among.push(...hall.papersTonight(visit));
      album.found = kept;
      delete evenings.evening;
      return { asks: among.some(({ title }) => title === 'Segakoor'), invites: among.some(({ invitesTo }) => invitesTo?.includes('song')) };
    };
    const [first, later, atChurch] = [papersOn('post', false), papersOn('post', true), papersOn('singers', false)];
    return (first.asks && !later.asks && later.invites && !atChurch.asks && !atChurch.invites) || { first, later, atChurch };
  }));
};
