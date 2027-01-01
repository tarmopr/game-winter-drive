import { chosenCar } from './garage.js';
import { firstThenOthers } from './inTurn.js';
import { pencilledIn, questionsFor } from './quizQuestions.js';
import { ALL_RIGHT, BEFORE, DEBATE, IN_YOUR_HAND, LEAVE, LEAVES, LEFT_AS_IT_IS, LET_IT_BE, PLAY, PLAY_AGAIN, PRIZE, PRIZE_IS_GONE, PROTEST, RESULT, SECOND_PLACE, TEAMS, UPHELD, WHO_WON, WITHDRAWS, readsSlips } from './quizWords.js';
import { CURTAIN_OPENS, DARK_AFTER } from './stage.js';

// Until all three slips are up and can be read.
const SLIPS_ARE_UP = 1.0;
const CHALK = { arrives: 0.7, each: 0.42, stays: 0.9 };
const JURY = { sinks: 0.9, confers: 3.2, returns: 0.9 };
const PENCIL_STAYS = 1.5;
const TEAMS_PLAYING = 3;

// A quiz about the village, whose answers have been in a sealed envelope since 1987. Every answer is accepted, and the winner is everybody.
export class Quiz {
  constructor(hall) {
    this.hall = hall;
    this.name = 'quiz';
    this.reset();
  }

  reset() {
    this.isPlayedTonight = false;
  }

  save() {
    return { isPlayedTonight: this.isPlayedTonight };
  }

  restore({ isPlayedTonight = false } = {}) {
    this.isPlayedTonight = isPlayedTonight;
  }

  get memory() {
    return this.hall.memory;
  }

  get answer() {
    return { text: this.isPlayedTonight ? PLAY_AGAIN : PLAY, does: () => this.begin() };
  }

  // Somebody reads about it, so they may soon hold a slip in their hand.
  expect() {
    this.stand.expect();
  }

  arrive(room) {
    Object.assign(this, { stage: room.stage, stand: room.company.quizStand });
  }

  leave() {
    this.stand?.disperse();
  }

  begin() {
    const { hall, memory } = this;
    hall.tell(firstThenOthers(BEFORE, memory.quizzes), () => {
      hall.game.messageUntil = 0;
      this.stage.dim();
      hall.after(DARK_AFTER, () => this.openCurtain());
    });
  }

  openCurtain() {
    const { hall, stage, stand, memory } = this;
    const team = chosenCar().name;
    const missing = stand.gather(team, pencilledIn(memory.corrected));
    this.questions = questionsFor(memory, this.tonight(team, missing));
    this.asking = 0;
    this.isFaultless = true;
    if (!this.isPlayedTonight) stand.layEgg();
    hall.cutTo('stage');
    stage.drawTo(1);
    hall.sound.curtainRings(1);
    hall.show('quiz');
    hall.after(CURTAIN_OPENS, () => this.introduce(team));
  }

  introduce(team) {
    const [first, ...others] = (this.memory.quizzes ? TEAMS.again : TEAMS.first)(team);
    this.say([{ ...first, shows: 'quiz' }, ...others], () => this.ask());
  }

  tonight(car, missing) {
    const { evenings, game } = this.hall.village;
    return { car, missing, evening: evenings.evening.name, delivers: game.delivers, found: this.hall.surprises.found };
  }

  say(lines, onEnd) {
    this.hall.tell(lines.map((line) => ({ shows: `quiz ${line.by}`, ...line })), onEnd);
  }

  ask() {
    const { hall, questions, asking } = this;
    const { asks, answers } = questions[asking];
    hall.sound.barBell();
    hall.pose('milvi', asks, [
      ...answers.map((answer) => ({ text: answer.text, does: () => this.hear(answer) })),
      { text: LEAVE, does: () => this.say([LEAVES], () => this.goBack()) },
    ]);
    hall.show('quiz milvi');
  }

  hear(answer) {
    const { hall, stand, questions, asking } = this;
    const question = questions[asking];
    const isLast = asking === questions.length - 1;
    if (!answer.isRight && !isLast) this.isFaultless = false;
    this.keepAsked(question.id);
    stand.raiseSlips({ ...question.slips, you: answer.text });
    hall.show('quiz slips');
    hall.sound.riffle();
    hall.after(SLIPS_ARE_UP, () => this.say([{ ...readsSlips(question.slips), shows: 'quiz slips' }], () => {
      stand.lowerYours();
      this.say(answer.replies, () => this.checkEnvelope(question, answer));
    }));
  }

  keepAsked(id) {
    const { hall, memory } = this;
    hall.keepInMind({ asked: [...memory.asked.filter((other) => other !== id), id] });
  }

  // Only somebody who knows better has a reason to open it.
  checkEnvelope(question, { isRight }) {
    const { hall, memory } = this;
    if (!question.envelope || !isRight) return this.chalkUp();
    if (memory.corrected.includes(question.id)) return this.say([{ ...IN_YOUR_HAND, shows: 'quiz envelope' }], () => this.chalkUp());
    hall.pose('rein', question.envelope.says, [
      { text: PROTEST, does: () => this.protest(question) },
      { text: LET_IT_BE, does: () => this.say([LEFT_AS_IT_IS], () => this.chalkUp()) },
    ]);
    hall.show('quiz rein');
  }

  protest(question) {
    const { hall, stand } = this;
    this.say([WITHDRAWS], () => {
      stand.withdrawJury();
      hall.after(JURY.sinks, () => this.debate(question));
    });
  }

  debate(question) {
    const { hall, stand } = this;
    hall.sound.whisper();
    hall.game.say(...DEBATE, JURY.confers);
    hall.show('quiz table');
    hall.after(JURY.confers, () => {
      stand.returnJury();
      hall.show('quiz rein');
      hall.sound.barBell();
      hall.after(JURY.returns, () => this.say([UPHELD], () => this.correct(question)));
    });
  }

  correct(question) {
    const { hall, stand, memory } = this;
    hall.keepInMind({ corrected: [...memory.corrected, question.id] });
    stand.writeOnEnvelope(pencilledIn(memory.corrected));
    hall.sound.scratch();
    hall.surprises.found.add('protest');
    hall.show('quiz envelope');
    hall.after(PENCIL_STAYS, () => this.say([question.upheld], () => this.chalkUp()));
  }

  // A kringel for everybody, one after another.
  chalkUp() {
    const { hall, stand } = this;
    hall.show('quiz board');
    stand.lowerSlips();
    stand.turnToBoard(this.asking);
    const draw = (team) => {
      stand.chalk(this.asking, team);
      hall.sound.scratch();
      hall.after(team + 1 < TEAMS_PLAYING ? CHALK.each : CHALK.stays, () => (team + 1 < TEAMS_PLAYING ? draw(team + 1) : this.goOn()));
    };
    hall.after(CHALK.arrives, () => draw(0));
  }

  goOn() {
    this.stand.turnFromBoard();
    this.asking++;
    if (this.asking < this.questions.length) this.ask();
    else this.end();
  }

  end() {
    const { hall, memory, stand, isPlayedTonight } = this;
    const isFirstEver = !memory.quizzes;
    this.isPlayedTonight = true;
    hall.keepInMind({ quizzes: memory.quizzes + 1 });
    hall.surprises.found.add('quiz');
    if (this.isFaultless) hall.surprises.found.add('know-all');
    if (!isPlayedTonight) hall.purse.add('egg');
    this.say([
      { ...RESULT, shows: 'quiz board' },
      ...(isFirstEver ? [] : [{ ...SECOND_PLACE, does: () => hall.sound.stampThud() }]),
      { ...WHO_WON, does: () => hall.sound.applause() },
      ...(this.isFaultless ? ALL_RIGHT : []),
      isPlayedTonight ? PRIZE_IS_GONE : { ...PRIZE, does: () => stand.giveEgg() },
    ], () => {
      stand.takeEgg();
      this.goBack();
    });
  }

  goBack() {
    this.hall.leaveStage(this.stage, this.stand);
  }

  update(dt) {
    this.stand?.update(dt);
  }
}
