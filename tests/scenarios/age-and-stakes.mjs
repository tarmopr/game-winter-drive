import { setup } from '../helpers.mjs';

// Urmo asks how old you are, once. The young get kvass, birch sap and cards, grown-ups also beer and small stakes.
export default async (page, shot) => {
  await setup(page, { hud: true });
  const say = (name, ok, extra = '') => console.log(`AGE ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await page.evaluate(async () => {
    const a = harmakyla;
    const { QUESTIONS } = await import('/js/ageCheck.js');
    globalThis.P = a.stories.pub;
    for (const k of ['pub', 'purse']) localStorage.removeItem('harmakyla-' + k);
    Object.assign(P.memory, { isOpen: true, visits: 0, told: 0, debt: 0, known: ['turakas'], age: undefined, hadFreeBeer: false });
    a.purse.cents = 100;
    const { x, z } = P.house.gate;
    a.physics.placeAt(x, z, 0);
    globalThis.until = (isTrue, most = 60) => {
      for (let i = 0; i < most * 10 && !isTrue(); i++) adv(0.1);
      return isTrue();
    };
    globalThis.asked = () => until(() => a.choice.isOpen);
    globalThis.offered = () => a.choice.answers.map(([, english]) => english);
    globalThis.pick = (text) => {
      asked();
      const at = offered().findIndex((english) => english.includes(text));
      if (at < 0) throw Error(`no ${text} in ${offered()}`);
      a.choice.pick(at);
    };
    globalThis.listed = () => [...document.querySelectorAll('#drinks section button small')].map(({ textContent }) => textContent);
    globalThis.said = () => document.querySelector('#say-en').textContent;
    globalThis.answerQuestion = (isRight) => {
      asked();
      const [right] = QUESTIONS.find(({ asks }) => said().includes(asks[1])).answers;
      a.choice.pick(a.choice.answers.findIndex(([, english]) => (english === right[1]) === isRight));
    };
    P.goIn();
  });
  await page.waitForFunction(() => harmakyla.indoors.room && !harmakyla.indoors.isMoving);

  say('asks at the first visit', await page.evaluate(() => asked() && /eighteen/.test(said()) && offered().length === 2));
  await page.evaluate(() => harmakyla.render());
  await shot('asks');
  await page.evaluate(() => { pick('I am'); asked(); harmakyla.render(); });
  await shot('question');
  say('a wrong answer means young', await page.evaluate(() => { answerQuestion(false); asked(); return P.memory.age === 'young'; }));
  say('the menu of the young has no beer', await page.evaluate(() => { pick('drink'); pick('menu'); return listed().join('|') === "Grandmother's Kvass|Bottled Spring|The Secret of the Bog"; }), await page.evaluate(() => listed().join('|')));
  await page.evaluate(() => harmakyla.render());
  await shot('young');
  say('kvass clinks as well', await page.evaluate(() => { document.querySelector('#drinks section button').click(); asked(); return harmakyla.surprises.found.has('beer') && P.drunk === 0; }));
  say('kvass to go', await page.evaluate(() => { pick('drink'); pick('menu'); document.querySelector('#drinks-tankard').click(); document.querySelector('#drinks section button').click(); asked(); return harmakyla.purse.tankard === 'kvass' && harmakyla.purse.cents === 40; }));
  say('no stakes for the young', await page.evaluate(() => { harmakyla.purse.cents = 500; pick('card table'); pick('the fool'); return P.cards.isOn && !harmakyla.choice.isOpen; }));
  await page.evaluate(() => { P.leaveCards(); asked(); });
  say('two right answers prove it', await page.evaluate(() => { pick('drink'); pick('grown-up'); answerQuestion(true); answerQuestion(true); asked(); return P.memory.age === 'grown' && JSON.parse(localStorage.getItem('harmakyla-pub')).age === 'grown'; }));
  say('grown-ups get the whole menu', await page.evaluate(() => { pick('drink'); const names = listed(); document.querySelector('#close-drinks').click(); return names.length === 19 && names[0] === 'The Glance' && asked(); }));
  say('grown-ups choose a stake', await page.evaluate(() => { pick('card table'); pick('the fool'); return offered().join('|') === 'Just for fun|For 0.10 €|For 0.50 €'; }));
  await page.evaluate(() => harmakyla.render());
  await shot('stakes');
  say('the turakas pays the others', await page.evaluate(() => {
    pick('0.50');
    until(() => P.cards.isOn);
    P.cards.stop();
    P.afterCards('turakas', { isYou: true, isDraw: false });
    const lost = harmakyla.purse.cents;
    P.afterCards('turakas', { isYou: false, isDraw: false, loser: 'kalju' });
    return lost === 350 && harmakyla.purse.cents === 400;
  }));
  say('whoever leaves the table pays as well', await page.evaluate(() => {
    P.talk.stop();
    harmakyla.choice.close();
    P.startCards();
    pick('0.10');
    until(() => P.cards.isOn);
    const before = harmakyla.purse.cents;
    P.leaveCards();
    P.leaveCards();
    return before - harmakyla.purse.cents === 30;
  }));
  say('an empty purse plays for fun', await page.evaluate(() => { harmakyla.talk?.stop(); P.talk.stop(); harmakyla.choice.close(); harmakyla.purse.cents = 20; P.startCards(); return P.cards.isOn && P.stake === 0; }));
  await page.evaluate(() => { P.cards.stop(); harmakyla.indoors.leave(); });
  await page.waitForFunction(() => !harmakyla.indoors.isAway && !harmakyla.indoors.isMoving);
  await page.evaluate(() => P.goIn());
  await page.waitForFunction(() => harmakyla.indoors.room && !harmakyla.indoors.isMoving);
  say('never asks again', await page.evaluate(() => asked() && offered().includes('Back to the road')));
};
