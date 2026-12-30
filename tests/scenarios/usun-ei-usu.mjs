import { setup } from '../helpers.mjs';
import { sitDownAtCards } from '../cardTable.mjs';

export default async (page) => {
  const say = (name, ok, extra = '') => console.log(`BLUFF ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  const ev = (f, x) => page.evaluate(f, x);
  await setup(page, { hud: true });
  await sitDownAtCards(page);

  say('whoever knows it starts at once', await ev(() => {
    harmakyla.choice.pick(2);
    harmakyla.choice.pick(2);
    harmakyla.choice.pick(0);
    return P.cards.isOn && P.cards === P.games['usun ei usu'];
  }));
  await ev(async () => {
    const { Bluff } = await import('/js/bluff.js');
    globalThis.deal = (fits) => {
      let rules;
      do rules = new Bluff(); while (!fits(rules));
      P.cards.stop();
      P.cards.start(rules);
      until(() => P.cards.hand.asked, 40);
    };
    globalThis.onTheTable = () => new Set([...P.cards.hands.flat(), ...P.cards.pile, ...P.cards.aside]);
    globalThis.claims = () => [...document.querySelectorAll('#cards-answers small')].map(({ textContent }) => textContent);
    globalThis.said = () => document.querySelector('#cards-en').textContent;
    const count = (hand, rank) => hand.filter((card) => card.rank === rank).length;
    deal(({ next, hands, asideAtOnce }) => next === 0 && !asideAtOnce.length && count(hands[0], 9) === 2 && count(hands[0], 13) === 1);
  });
  say('nine cards each, low to high', await ev(() => {
    const ranks = P.cards.hand.cards.map(({ rank }) => rank);
    return ranks.length === 9 && ranks.every((rank, i) => !i || rank >= ranks[i - 1]) && onTheTable().size === 36;
  }));
  say('the truth is called the truth', await ev(() => {
    const { hand } = P.cards;
    globalThis.tap = (rank) => hand.cards.forEach((card, i) => card.rank === rank && hand.pick(i));
    tap(9);
    return claims().join('|') === 'two nines';
  }), await ev(() => claims().join('|')));
  say('mixed cards can be called two things, both fibs', await ev(() => {
    tap(13);
    return claims().join('|') === 'three nines, a fib|three kings, a fib';
  }), await ev(() => claims().join('|')));
  say('enter picks a card, and a number says which claim', await ev(() => {
    const { hand } = P.cards;
    for (const button of document.querySelectorAll('#cards-hand .raised')) button.click();
    for (const code of ['ArrowRight', 'Enter', 'ArrowRight', 'ArrowUp']) harmakyla.indoors.press(code);
    const isPicked = document.querySelectorAll('#cards-hand .raised').length === 2 && document.activeElement.tagName !== 'BUTTON';
    const { does } = hand.answers.at(-1);
    let isSaid = false;
    hand.answers.at(-1).does = () => { isSaid = true; };
    harmakyla.indoors.press(`Digit${hand.answers.length}`);
    hand.answers.at(-1).does = does;
    return isPicked && isSaid;
  }), await ev(() => claims().join('|')));
  say('never more than four', await ev(() => {
    const { hand } = P.cards;
    hand.cards.forEach((card, i) => !hand.own.buttons[i].classList.contains('raised') && hand.pick(i));
    return document.querySelectorAll('#cards-hand .raised').length === 4;
  }));
  say('a tap puts a card back', await ev(() => {
    const { hand } = P.cards;
    while (document.querySelector('#cards-hand .raised')) hand.pick(hand.own.buttons.findIndex((button) => button.classList.contains('raised')));
    return claims().join('|') === 'Pick one to four cards';
  }));
  say('Kalju does not believe a fib', await ev(() => {
    const { rules, hand } = P.cards;
    rules.random = () => 0;
    hand.pick(0);
    hand.pick(8);
    hand.answer(0);
    const isDoubted = until(() => /A fib! You pick up 2/.test(said()), 12);
    until(() => P.cards.hands[0].length === 9, 6);
    return isDoubted && P.cards.hands[0].length === 9;
  }), await ev(() => said()));

  await ev(() => deal(({ next, asideAtOnce }) => next === 3 && !asideAtOnce.length));
  say('Leida has said something, and it can be doubted', await ev(() => /^Leida: “/.test(said()) && document.querySelector('#cards-pass').classList.contains('on') && document.querySelector('#cards-chip').classList.contains('on')), await ev(() => said()));
  say('whoever says something moves their lips', await ev(() => {
    let isMoving = false;
    P.cards.speak(P.cards.guests[3]);
    for (let i = 0; i < 5; i++) { adv(0.05); isMoving ||= P.cards.guests[3].person.expression.isTalking; }
    adv(1);
    return isMoving && !P.cards.guests[3].person.expression.isTalking;
  }));
  say('doubting opens the cards', await ev(() => {
    const { isLie } = P.cards.rules.last;
    harmakyla.indoors.press('ArrowDown');
    return until(() => (isLie ? /A fib! Leida picks up/ : /It was true! You pick up/).test(said()), 8);
  }), await ev(() => said()));

  const played = await ev(() => {
    const out = { you: 0, others: 0, draws: 0, bad: [], seconds: [] };
    P.cards.stop();
    P.talk.stop();
    P.startCards();
    for (let n = 0; n < 8; n++) {
      const game = P.cards;
      let t = 0;
      for (; game.isOn && t < 900; t += 0.1) {
        const { hand, rules } = game;
        if (hand.asked) {
          if (hand.cards.length !== rules.hands[0].length) out.bad.push('hand');
          const move = rules.advise({ doubts: 0.2, lies: 0.2 });
          if (!move) hand.pass();
          else {
            for (const card of move.cards) hand.pick(hand.cards.indexOf(card));
            harmakyla.indoors.press('Enter');
          }
        }
        if (game.guests.some((guest) => guest?.holding && !guest.busy)) out.bad.push('glass');
        if (hand.asked && onTheTable().size !== 36) out.bad.push('cards');
        adv(0.1);
      }
      if (game.isOn) return { ...out, bad: ['endless'] };
      out.seconds.push(Math.round(t));
      const { loser } = game.rules;
      if (loser === null) out.draws++;
      else if (loser === 0) out.you++;
      else out.others++;
      for (let i = 0; i < 900 && !harmakyla.choice.isOpen; i++) {
        harmakyla.indoors.press('Enter');
        adv(0.05);
      }
      if (n < 7) harmakyla.choice.pick(0);
    }
    return out;
  });
  say('eight games', played.you + played.others + played.draws === 8 && !played.bad.length, JSON.stringify(played));
  say('and it is in the album', await ev(() => harmakyla.surprises.found.has('usun ei usu')));
  say('another game can be chosen without getting up', await ev(() => {
    harmakyla.choice.pick(1);
    const names = harmakyla.choice.answers.map(([, english]) => english).join('|');
    harmakyla.choice.pick(3);
    adv(0.5);
    return /The Black Pig/.test(names) && harmakyla.choice.answers.length === 4;
  }));
  say('leaving is allowed, even while the cards are dealt', await ev(() => {
    harmakyla.choice.pick(2);
    harmakyla.choice.pick(2);
    adv(2);
    document.querySelector('#cards-leave').click();
    return !P.cards.isOn && !document.body.classList.contains('at-cards') && until(() => harmakyla.choice.isOpen, 20);
  }));
};
