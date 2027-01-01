import { setup } from '../helpers.mjs';

// The quiz at the village hall: a whole evening, an envelope that is put right, mops, later evenings, and every way out.
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`QUIZ ${ok === true ? 'ok' : 'BAD'} ${name} ${ok === true ? '' : JSON.stringify(ok)} ${extra}`);
  await setup(page, { hud: true });
  await page.evaluate(async () => {
    const a = harmakyla;
    const { hall } = a.stories;
    const { quiz } = hall;
    Object.assign(globalThis, { a, hall, quiz, found: a.surprises.found, heard: [], words: await import('/js/quizQuestions.js') });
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
    globalThis.stand = () => hall.company.quizStand;
    globalThis.isAsking = (number) => until(() => quiz.asking === number && a.choice.isOpen);
    globalThis.begin = () => {
      heard.length = 0;
      pick('Read the notice board');
      pick('The next notice');
      pick('The next notice');
      pick(quiz.answer.text[1]);
      until(() => stand().isOpen);
      return isAsking(0);
    };
    // isRight: whether to know it. Everything up to the next question, or back to the desk.
    globalThis.answer = (isRight, toEnvelope = 'I protest') => {
      const { asking, questions } = quiz;
      const wanted = questions[asking].answers.find((each) => each.isRight === isRight) ?? questions[asking].answers[0];
      pick(wanted.text[1]);
      until(() => offers('I protest') || offers('Read the notice board') || (quiz.asking > asking && a.choice.isOpen));
      if (!offers('I protest')) return;
      pick(toEnvelope);
      until(() => quiz.asking > asking && a.choice.isOpen);
    };
    globalThis.play = (isRight) => { begin(); for (let i = 0; i < 4; i++) { isAsking(i); answer(isRight); } return until(() => offers('Read the notice board')); };
  });

  say('the third notice looks for teams, and behind the curtain are three', await page.evaluate(async () => {
    await goIn();
    const isReady = begin();
    return (isReady && stand().isOpen && quiz.questions.length === 4 && hasHeard('A dog counts as half') && hasHeard('The Hens, What? and Siguli') && a.choice.answers.length === 4) || { isReady, heard };
  }));
  await shot('asks');
  say('everybody holds up what they wrote, and Milvi reads it out', await page.evaluate(() => {
    pick('Exit');
    adv(2.5);
    const { slips, ownSlip } = stand();
    return (Object.values(slips).every(({ root }) => root.visible) && ownSlip.root.visible && hasHeard('The Hens: an egg. What?: a cage.')) || { heard };
  }));
  say('a wrong answer is accepted as well, and all three get the same', await page.evaluate(() => {
    const before = quiz.asking;
    const isOn = isAsking(1);
    return (before === 0 && isOn && hasHeard('out of sympathy') && Object.values(stand().slips).every(({ root }) => !root.visible)) || { heard };
  }));

  say('the envelope knows less than the village, and may be left in peace', await page.evaluate(() => {
    const isOutdated = Boolean(quiz.questions[1].envelope);
    pick('Sour cream');
    until(() => offers('Let it be'));
    const isRead = hasHeard('it says everything but sour cream');
    pick('Let it be');
    isAsking(2);
    return (isOutdated && isRead && hasHeard('sensitive envelope') && !found.has('protest') && !hall.memory.corrected.length) || { heard };
  }));
  say('the last question has had its answer all evening, and there is an egg', await page.evaluate(() => {
    const eggs = a.purse.count('egg');
    answer(true);
    pick('A washing machine');
    until(() => quiz.isPlayedTonight);
    const isSafe = a.purse.count('egg') === eggs + 1;
    until(() => hasHeard('Here is your egg'));
    adv(1);
    const isGiven = hall.company.guests.evi.holding?.glass === stand().egg && stand().egg.root.visible;
    until(() => offers('Read the notice board'));
    return (isSafe && isGiven && a.purse.count('egg') === eggs + 1 && found.has('quiz') && !found.has('know-all') && hall.memory.quizzes === 1 && hasHeard('First place: everybody') && hasHeard('Who are we?') && !stand().isOpen) || { isSafe, isGiven, heard, memory: hall.memory };
  }));

  say('whoever protests is upheld, writes on the envelope, and it stays written', await page.evaluate(() => {
    begin();
    while (!quiz.questions[quiz.asking].envelope) answer(true);
    const { id } = quiz.questions[quiz.asking];
    const { rein } = hall.company.guests;
    pick(quiz.questions[quiz.asking].answers.find(({ isRight }) => isRight).text[1]);
    until(() => offers('I protest'));
    const sat = rein.root.position.y;
    pick('I protest');
    until(() => hasHeard('a debate under the table'));
    const wentUnder = sat - rein.root.position.y;
    until(() => hall.memory.corrected.length);
    const isBack = Math.abs(rein.root.position.y - sat) < 0.01;
    return (wentUnder > 1 && isBack && hall.memory.corrected[0] === id && found.has('protest') && hasHeard('Correct it yourself')) || { wentUnder, isBack, heard };
  }));
  say('a second round on the same evening has no second egg, but the whole truth counts', await page.evaluate(() => {
    const eggs = a.purse.count('egg');
    isAsking(quiz.asking + 1);
    while (stand().isOpen && quiz.asking < 4) answer(true);
    until(() => offers('Read the notice board'));
    return (a.purse.count('egg') === eggs && found.has('know-all') && hasHeard('The hen needs a rest') && hasHeard('Who tells you these things')) || { heard };
  }));

  say('nothing comes twice before everything has been asked, and the envelope is put right one by one', await page.evaluate(() => {
    const { ORDINARY, OUTDATED, questionsFor } = words;
    const memory = { quizzes: 0, asked: [], corrected: [] };
    const everything = new Set(['hive choir', 'three sigulis']);
    const evenings = [];
    for (let i = 0; i < 14; i++) {
      const tonight = { car: 'Siguli', missing: i % 2 ? ['evi'] : [], evening: 'post', delivers: true, found: everything };
      const questions = questionsFor(memory, tonight);
      evenings.push(questions);
      for (const { id, envelope } of questions) {
        memory.asked = [...memory.asked.filter((other) => other !== id), id];
        if (envelope && !memory.corrected.includes(id)) memory.corrected.push(id);
      }
      memory.quizzes++;
    }
    const isWhole = evenings.every((questions) => questions.length === 4 && new Set(questions.map(({ id }) => id)).size === 4 && questions.slice(0, 3).every(({ answers }) => answers.length === 3 && answers.filter(({ isRight }) => isRight).length === 1));
    const firstFour = evenings.slice(0, 4).map((questions) => questions.findIndex(({ envelope }) => envelope));
    const ordinary = evenings.slice(0, 4).flat().filter(({ id }) => ORDINARY.some((each) => each.id === id)).map(({ id }) => id);
    const isVaried = new Set(ordinary).size === ordinary.length && new Set(firstFour).size === 3;
    return (isWhole && isVaried && memory.corrected.length === OUTDATED.length && ORDINARY.every(({ id }) => memory.asked.includes(id))) || { isWhole, isVaried, firstFour, asked: memory.asked };
  }));
  say('whoever lets the envelope be is not asked the same thing again at once', await page.evaluate(() => {
    const { OUTDATED, questionsFor } = words;
    const corrected = OUTDATED.slice(1).map(({ id }) => id);
    const tonight = { car: 'Siguli', missing: [], evening: 'post', delivers: true, found: new Set(['three sigulis']) };
    let asked = [];
    const comes = [];
    for (let quizzes = 0; quizzes < 6; quizzes++) {
      const ids = questionsFor({ quizzes, asked, corrected }, tonight).map(({ id }) => id);
      comes.push(ids.includes(OUTDATED[0].id));
      asked = [...asked.filter((id) => !ids.includes(id)), ...ids];
    }
    return comes.join() === 'true,false,false,true,false,false' || { comes };
  }));
  say('nothing is given away before it has been found, and nothing untrue is asked', await page.evaluate(() => {
    const { questionsFor } = words;
    const everAsked = (found) => {
      let asked = [];
      for (let quizzes = 0; quizzes < 20; quizzes++) {
        const ids = questionsFor({ quizzes, asked, corrected: [] }, { car: 'Siguli', missing: [], evening: 'post', delivers: true, found: new Set(found) }).map(({ id }) => id);
        asked = [...asked.filter((id) => !ids.includes(id)), ...ids];
      }
      return ["Aino's hives", "Ants's cars", 'out of stock'].map((id) => asked.includes(id)).join();
    };
    const answers = [everAsked([]), everAsked(['hive choir', 'three sigulis', 'sour cream'])];
    return answers.join(' ') === 'false,false,true true,true,false' || { answers };
  }));
  say('what has been put right is in your handwriting from then on', await page.evaluate(() => {
    const [known] = words.OUTDATED;
    found.add('three sigulis');
    hall.keepInMind({ corrected: words.OUTDATED.map(({ id }) => id), asked: words.ORDINARY.map(({ id }) => id) });
    begin();
    while (!quiz.questions[quiz.asking].envelope) answer(true);
    answer(true);
    return (quiz.questions.some(({ id }) => id === known.id) && hasHeard('In your handwriting') && !hasHeard('The jury will withdraw')) || { heard };
  }));

  say('the engine is running: one may go at any time, and it does not count', await page.evaluate(() => {
    const before = hall.memory.quizzes;
    pick('I left the engine running');
    const isBack = until(() => offers('Read the notice board'));
    const isSeated = [...hall.company.usually].every(([guest, { place }]) => guest.root.position.distanceTo(place) < 0.01);
    return (isBack && isSeated && hall.memory.quizzes === before && !stand().isOpen && !stand().ownSlip.root.visible && hasHeard('They have so far')) || { heard };
  }));
  say('who walks out with a slip in the hand leaves nothing behind', await page.evaluate(async () => {
    begin();
    a.choice.pick(0);
    adv(1);
    await goOut();
    return !stand().isOpen && !stand().ownSlip.root.visible && !a.choice.isOpen && Object.values(hall.company.guests).every((guest) => guest.take);
  }));
  say('mops play for whoever is away, and withdraw as well', await page.evaluate(async () => {
    const { isElsewhere } = hall;
    hall.isElsewhere = (home) => ['lounatalu', 'mae', 'oja'].includes(home);
    hall.keepInMind({ corrected: [] });
    await goIn();
    begin();
    const { rein, evi, tiiu } = hall.company.guests;
    const areMops = [rein, evi, tiiu].every((guest) => guest.wobbles && guest.root.visible);
    while (quiz.asking < 4 && stand().isOpen) { isAsking(quiz.asking); answer(true); }
    until(() => offers('Read the notice board'));
    const areGone = [rein, evi, tiiu].every(({ root }) => !root.visible) && ['rein', 'evi', 'tiiu'].every((id) => !hall.company.isHere(id));
    hall.isElsewhere = isElsewhere;
    await goOut();
    return (areMops && areGone && hasHeard('a debate under the table') && hasHeard('Who are we?')) || { areMops, areGone, heard };
  }));
  say('the notice has become its own result', await page.evaluate(() => hall.papersTonight(3).at(-1).reads[1].includes('First place: everybody')));
};
