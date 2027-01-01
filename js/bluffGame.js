import { AT_MOST, Bluff } from './bluff.js';
import { CARDS } from './deck.js';
import { CardGame, PLAYERS, YOU } from './cardGame.js';
import { wait } from './takingTime.js';
import { drawRank } from './cardFaces.js';
import { capital, countOf, rankNamed, someOf } from './cardNames.js';
import { TELLS } from './cardTells.js';

const TELLS_WHEN = { lying: 0.65, honest: 0.15 };
const TEMPERS = { kalju: { doubts: 0.34, lies: 0.30 }, pastor: { doubts: 0.06, lies: 0.12 }, leida: { doubts: 0.16, lies: 0.25 } };
const DOUBT = ['Ei usu!', 'I doubt it'];

// Usun, ei usu at the round table: lay cards on their faces, say what they are, and be believed.
export class BluffGame extends CardGame {
  shownBy = { laid: 'laysDown', doubted: 'opensUp', taken: 'picksUp', four: 'putsAside' };
  deck = CARDS;

  newRules() {
    return new Bluff();
  }

  layTable() {
    this.pile = [];
    this.aside = [];
  }

  get handLooks() {
    return { order: ({ suit, rank }) => rank * 10 + suit };
  }

  get isYourPart() {
    return true;
  }

  *deal() {
    const { rules } = this;
    yield* this.dealOut(rules.dealt, { first: rules.next, each: 0.05 });
    yield* this.show(rules.asideAtOnce);
  }

  *turn() {
    const { rules } = this;
    if (!rules.claim) this.announceStart();
    const move = rules.next === YOU ? yield* this.yourMove() : yield* this.theirMove();
    if (!move) return rules.doubt();
    return move.cards.length ? rules.lay(move.cards, move.claim) : rules.believe();
  }

  announceStart() {
    const { next } = this.rules;
    this.hand.showChip(null);
    const [name, nameInEnglish] = this.nameOf(next);
    this.hand.say(next === YOU ? ['Sina alustad: pane kaardid lauale ja ütle, mis need on', 'You start: lay cards down and say what they are'] : [`${name} alustab`, `${nameInEnglish} starts`]);
  }

  *yourMove() {
    const { hand, rules } = this;
    const { isLastWord } = rules;
    let picked = [];
    const suggest = () => {
      hand.raise(picked);
      hand.suggest(...(isLastWord ? this.lastWord(rules.last.player) : this.sayings(picked)));
    };
    hand.ask({
      playable: isLastWord ? [] : hand.cards,
      onPick: (card) => {
        picked = picked.includes(card) ? picked.filter((other) => other !== card) : [...picked, card].slice(-AT_MOST);
        suggest();
      },
      onEnter: () => (picked.length || isLastWord ? hand.answer(0) : hand.pick(hand.chosen)),
      pass: rules.last && DOUBT,
      onPass: () => this.answerWith(null),
    });
    suggest();
    return yield* this.answered();
  }

  lastWord(player) {
    const [name, nameInEnglish] = this.nameOf(player);
    return [[{ says: ['Usun', 'I believe it'], does: () => this.answerWith({ cards: [] }) }], [`${name} viimased kaardid. Usud?`, `${nameInEnglish}'s last cards. Do you believe it?`]];
  }

  // What can be said about the picked cards. The first to lay may call them anything that is among them.
  sayings(picked) {
    const { claim } = this.rules;
    if (!picked.length) return [[], this.hintFor(claim)];
    const count = (rank) => picked.filter((card) => card.rank === rank).length;
    const ranks = claim ? [claim] : [...new Set(picked.map(({ rank }) => rank))].sort((a, b) => count(b) - count(a));
    return [ranks.map((rank) => {
      const [estonian, english] = countOf(picked.length, rank);
      const isTrue = count(rank) === picked.length;
      return { says: isTrue ? [capital(estonian), english] : [`${capital(estonian)} (vale)`, `${english}, a fib`], does: () => this.answerWith({ cards: picked, claim: rank }) };
    })];
  }

  hintFor(claim) {
    if (!claim) return ['Vali üks kuni neli kaarti', 'Pick one to four cards'];
    const [estonian, english] = someOf(claim);
    return [`Pane juurde ${estonian}. Või midagi muud`, `Add some ${english}. Or something else`];
  }

  *theirMove() {
    yield* wait(0.9 + Math.random() * 0.9);
    return this.rules.advise(TEMPERS[PLAYERS[this.rules.next]]);
  }

  *laysDown({ player, cards, claim }) {
    const { table, hand } = this;
    const guest = this.guests[player];
    if (guest && !guest.isBusy) {
      guest.do(table.reach(guest, table.spot(0, 0)));
      yield* wait(0.24);
    }
    this.takeFromHand(player, cards);
    table.heap(cards, this.pile.length);
    this.pile.push(...cards);
    cards.forEach((_, i) => this.sound.card(0.24 + i * 0.05));
    if (guest) table.fan(guest, this.hands[player]);
    const [estonian, english] = countOf(cards.length, claim);
    const [named, namedInEnglish] = rankNamed(claim);
    hand.showChip({ says: [`väide: ${named}`, `claim: ${namedInEnglish}`], draw: (c, size) => drawRank(c, claim, size) });
    if (!guest) {
      hand.say([`Sina: „${capital(estonian)}.“`, `You: “${capital(english)}.”`]);
      yield* wait(0.7);
      return;
    }
    yield* wait(0.45);
    this.speak(guest);
    const [tells, tellsInEnglish] = this.tellOf(player);
    const [name, nameInEnglish] = this.nameOf(player);
    hand.say([`${name}: „${capital(estonian)}.“${tells}`, `${nameInEnglish}: “${capital(english)}.”${tellsInEnglish}`]);
    yield* wait(0.6);
  }

  tellOf(player) {
    const guest = this.guests[player];
    const isDrinking = Boolean(guest.holding);
    if (isDrinking || Math.random() > (this.rules.last.isLie ? TELLS_WHEN.lying : TELLS_WHEN.honest)) return ['', ''];
    const { says: [estonian, english], act } = TELLS[PLAYERS[player]];
    guest.doNext(act(guest, this.sound));
    return [` Ja ${estonian}.`, ` And ${english}.`];
  }

  *opensUp({ player, against, cards, isLie }) {
    const { hand, table } = this;
    const guest = this.guests[player];
    if (guest) this.speak(guest);
    const [name, nameInEnglish] = this.nameOf(player);
    hand.say([`${name}: „${DOUBT[0]}“`, `${nameInEnglish}: “${DOUBT[1]}!”`]);
    yield* wait(0.8);
    table.reveal(cards, this.pile.length);
    cards.forEach((_, i) => this.sound.card(i * 0.10));
    yield* wait(1.0);
    const taker = isLie ? against : player;
    const [takes, takesInEnglish] = this.nameOf(taker);
    const many = this.pile.length;
    const [verdict, verdictInEnglish] = isLie ? ['Vale!', 'A fib!'] : ['Õige!', 'It was true!'];
    hand.say([`${verdict} ${takes} ${taker === YOU ? 'korjad' : 'korjab'} üles ${many} ${many === 1 ? 'kaardi' : 'kaarti'}`, `${verdictInEnglish} ${takesInEnglish} ${taker === YOU ? 'pick' : 'picks'} up ${many} ${many === 1 ? 'card' : 'cards'}`]);
    yield* wait(1.5);
    if (!isLie && against !== YOU) this.remark('honest', PLAYERS[against]);
    else if (isLie && against !== YOU) this.remark('caught', PLAYERS[against]);
    else if (isLie) this.remark('youAreCaught', PLAYERS[player], { isSure: true });
  }

  *picksUp({ player, cards }) {
    this.pile = [];
    this.hand.showChip(null);
    yield* this.receive(player, cards, 0.03);
    yield* wait(0.3);
  }

  *putsAside({ player, cards }) {
    this.takeFromHand(player, cards);
    this.table.setAside(cards, this.aside.length);
    this.aside.push(...cards);
    if (this.guests[player]) this.table.fan(this.guests[player], this.hands[player]);
    this.sound.slideCards();
    const [estonian, english] = countOf(cards.length, cards[0].rank);
    this.hand.say([`${capital(estonian)}: need lähevad kõrvale`, `${capital(english)}: those are out of the game`]);
    yield* wait(1.2);
  }

  *finish() {
    const { loser, hands } = this.rules;
    const most = Math.max(...hands.map(({ length }) => length));
    const [name, nameInEnglish] = loser === null ? [] : this.nameOf(loser);
    this.hand.showChip(null);
    if (loser === null) this.hand.say([`Viik! Mitmel on ühepalju: ${most} kaarti`, `A draw! Several of you have the most: ${most} cards each`]);
    else if (loser === YOU) this.hand.say([`Kõige rohkem kaarte on sinul: ${most}`, `You have the most cards: ${most}`]);
    else this.hand.say([`Kõige rohkem kaarte: ${name}, ${most}`, `Most cards: ${nameInEnglish}, ${most}`]);
    yield* wait(2.4);
  }

  speak({ person, pitch }) {
    if (!this.talk.isGoing) this.sound.mumble(4, pitch);
    this.tasks.push(this.movesLips(person.expression));
  }

  *movesLips(expression) {
    expression.isTalking = true;
    yield* wait(0.6);
    expression.isTalking = false;
  }
}
