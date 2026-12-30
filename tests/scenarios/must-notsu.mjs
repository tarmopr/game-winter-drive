import { setup } from '../helpers.mjs';
import { sitDownAtCards } from '../cardTable.mjs';

export default async (page) => {
  const say = (name, ok, extra = '') => console.log(`PIG ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  const ev = (f, x) => page.evaluate(f, x);
  await setup(page, { hud: true });
  await sitDownAtCards(page);

  say('it can be taught', await ev(() => {
    harmakyla.choice.pick(2);
    harmakyla.choice.pick(1);
    harmakyla.choice.pick(1);
    const heard = new Set();
    for (let i = 0; i < 400 && !P.cards.isOn; i++) {
      heard.add(document.querySelector('#say-en').textContent);
      adv(0.2);
    }
    return P.cards.isOn && [...heard].some((line) => /soot under the nose/.test(line));
  }));
  await ev(async () => {
    const { BlackPig } = await import('/js/blackPig.js');
    const { PIG } = await import('/js/deck.js');
    Object.assign(globalThis, { PIG, BlackPig });
    globalThis.onTheTable = () => new Set([...P.cards.hands.flat(), ...P.cards.pairs]);
    // Dealt again until you are the first to take, and Leida holds the pig among other cards.
    globalThis.deal = (fits) => {
      let rules;
      do rules = new BlackPig(); while (!fits(rules));
      P.cards.stop();
      P.cards.start(rules);
      until(() => P.cards.hand.asked, 30);
    };
    deal(({ next, hands }) => next.player === 0 && hands[3].includes(PIG) && hands[3].length > 3 && hands[0].length > 2);
  });
  say('pairs are gone before it begins', await ev(() => {
    const ranks = P.cards.hand.cards.map(({ rank }) => rank);
    return new Set(ranks).size === ranks.length && P.cards.pairs.length % 2 === 0 && onTheTable().size === 37;
  }));
  say('you see the backs of your neighbour', await ev(() => document.querySelectorAll('#cards-offer button').length === P.cards.rules.hands[3].length));
  say('a touch does not take it yet', await ev(() => {
    const { hand, rules } = P.cards;
    hand.pick(0);
    adv(0.3);
    return hand.asked !== null && rules.next.player === 0 && document.querySelectorAll('#cards-answers button').length === 1;
  }));
  say('the face does not change for the same card', await ev(() => {
    const { hand } = P.cards;
    const read = () => document.querySelector('#cards-en').textContent;
    const seen = new Map();
    for (let round = 0; round < 6; round++) for (const card of [0, 1]) {
      harmakyla.indoors.press(card ? 'ArrowRight' : 'ArrowLeft');
      const at = hand.chosen;
      if (seen.has(at) && seen.get(at) !== read()) return false;
      seen.set(at, read());
    }
    return seen.size === 2;
  }));
  say('she keeps looking at you when somebody else has spoken', await ev(() => {
    P.cards.remark('slow', 'urmo', { isSure: true });
    until(() => !P.talk.isGoing, 20);
    return P.company.speaker === P.company.guests.leida;
  }));
  say('the pig comes over, and Leida is glad', await ev(() => {
    const { hand } = P.cards;
    const pig = hand.offered.cards.indexOf(PIG);
    document.querySelectorAll('#cards-offer button')[pig].click();
    document.querySelectorAll('#cards-offer button')[pig].click();
    const isGlad = until(() => /take that one, dear/.test(document.querySelector('#say-en').textContent), 6);
    return isGlad && P.cards.hands[0].includes(PIG) && hand.cards.at(-1) === PIG && !document.querySelectorAll('#cards-offer button').length;
  }));
  say('a card can be pushed up at Kalju', await ev(() => {
    const { hand } = P.cards;
    until(() => hand.asked && P.cards.rules.next.player === 1, 10);
    const held = P.cards.hands[0].length;
    hand.pick(held - 1);
    const isUp = hand.own.buttons.at(-1).classList.contains('raised');
    hand.pick(held - 1);
    const isDown = !document.querySelector('#cards-hand .raised');
    harmakyla.indoors.press('Digit1');
    until(() => P.cards.hands[0].length < held, 10);
    return isUp && isDown && P.cards.hands[0].length === held - 1;
  }), await ev(() => JSON.stringify({ held: P.cards.hands[0].length, says: document.querySelector('#cards').innerText })));

  const played = await ev(() => {
    const out = { you: 0, others: 0, bad: [], seconds: [] };
    P.cards.stop();
    P.talk.stop();
    P.startCards();
    for (let n = 0; n < 8; n++) {
      const game = P.cards;
      let t = 0;
      for (; game.isOn && t < 600; t += 0.1) {
        if (game.hand.offered.cards.length && game.hand.asked) {
          game.hand.pick(n % game.hand.offered.cards.length);
          game.hand.answer(0);
        }
        if (game.hand.asked && onTheTable().size !== 37) out.bad.push('cards');
        adv(0.1);
      }
      if (game.isOn) return { ...out, bad: ['endless'] };
      out.seconds.push(Math.round(t));
      game.rules.loser === 0 ? out.you++ : out.others++;
      const { soot } = P.company;
      if (game.rules.loser > 0 && !soot.size) out.bad.push('no soot');
      for (let i = 0; i < 900 && !harmakyla.choice.isOpen; i++) {
        harmakyla.indoors.press('Enter');
        adv(0.05);
      }
      if (n < 7) harmakyla.choice.pick(0);
    }
    return out;
  });
  say('eight games', played.you + played.others === 8 && !played.bad.length, JSON.stringify(played));
  say('and it is in the album', await ev(() => harmakyla.surprises.found.has('must notsu') && P.memory.known.includes('must notsu')));

  await ev(() => {
    P.smearSoot({ isYou: true });
    harmakyla.choice.pick(2);
    adv(1);
    harmakyla.choice.pick(3);
    adv(7);
  });
  await page.waitForFunction(() => !harmakyla.indoors.isAway && !harmakyla.indoors.isMoving, null, { timeout: 9000 });
  say('Muri licks it off outside', await ev(() => until(() => /licked it off/.test(document.querySelector('#say-en').textContent), 20)));
  await ev(() => P.goIn());
  await page.waitForFunction(() => harmakyla.indoors.room && !harmakyla.indoors.isMoving, null, { timeout: 9000 });
  say('the next evening everybody is clean', await ev(() => P.company.soot.size === 0));
};
