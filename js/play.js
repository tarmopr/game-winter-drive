import { firstThenOthers, inTurn } from './inTurn.js';
import { DARK_AFTER } from './stage.js';
import { ANOTHER_JAR, APPLAUSE, APPLAUSE_ALONE, BEFORE, CLOSE, CUT_SHORT, ENDINGS, ENOUGH, EVERY_ENDING, evidenceOf, HELP, HELP_AGAIN, MOPS, NEW_ENDING, PULL, SAY_NOTHING, SCENES, SOUR_CREAM, STUCK, SUSPECTS } from './playWords.js';

// How far the curtain comes with each pull. After the second one it sticks.
const PULLS = [0.10, 0.27, 1];
const STICKS_AFTER = 2;
const CURTAIN_FALLS = 1.4;
const DEEPEST_BOW = 0.9;
const STANDS_UP_AGAIN = 1.3;
const LOOKS_INTO_WINGS = 2;
const COMES_BACK_AFTER = 2.4;
const MACHINES = { tin: { seen: 'tin', sounds: 'tinThunder' }, snow: { seen: 'stage', sounds: 'paperSnow' }, wind: { seen: 'wind', sounds: 'windMachine' } };

// "Kadunud hapukoor", in which everybody acts and you do the rest: whisper, pull, and make the weather. Whatever you whisper is said, so whom they catch is up to you.
export class Play {
  constructor(hall) {
    this.hall = hall;
    this.name = 'play';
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
    return { text: this.isPlayedTonight ? HELP_AGAIN : HELP, does: () => this.begin() };
  }

  arrive(room) {
    Object.assign(this, { room, stage: room.stage, troupe: room.company.troupe });
    this.tidyUp();
    this.reveal();
  }

  leave() {
    this.tidyUp();
    this.reveal();
  }

  tidyUp() {
    this.troupe.goHome();
    this.stage.close();
    this.room.company.settleDown();
  }

  begin() {
    const { hall, stage, troupe, memory } = this;
    this.whispered = [];
    this.round = memory.plays;
    this.isNewEnding = false;
    hall.tell(firstThenOthers(BEFORE, this.round), () => {
      hall.show('stage');
      stage.dim();
      hall.after(DARK_AFTER, () => {
        troupe.takeStage();
        const { replaced } = troupe;
        this.say(replaced.map((id) => MOPS[id]), () => this.pull(0));
      });
    });
  }

  // While they act, the camera stays in the prompter's box.
  say(lines, onEnd) {
    this.hall.tell(lines.map((line) => this.staged(line)), onEnd);
  }

  staged({ cue, shows, ...line }) {
    return { ...line, shows: shows ?? `on ${line.by}`, does: () => cue && this.troupe.play(cue) };
  }

  pull(times) {
    const { hall, stage } = this;
    hall.show('stage');
    if (times === PULLS.length) {
      this.enact(0);
      return;
    }
    hall.ask([{ text: PULL, does: () => {
      stage.drawTo(PULLS[times]);
      hall.sound.curtainRings(PULLS[times] - (PULLS[times - 1] ?? 0));
      if (times + 1 === STICKS_AFTER) this.say([inTurn(STUCK, this.round)], () => this.pull(times + 1));
      else this.pull(times + 1);
    } }]);
  }

  enact(index) {
    const scene = SCENES[index];
    const goOn = () => this.enact(index + 1);
    if (scene.weather) this.offerWeather(scene, goOn);
    this.say(scene.lines, () => {
      if (scene.weather) this.waitForThunder(scene);
      else if (scene.whispers) this.whisper(scene, inTurn(scene.whispers, this.round), goOn);
      else this.solve(scene);
    });
  }

  // Somebody is stuck in the middle of a sentence.
  prompt({ by, says, cue }, answers) {
    this.troupe.hurryUp();
    this.hall.pose(by, says, answers.map(({ does, ...answer }) => ({ ...answer, does: () => {
      this.hall.sound.whisper();
      does();
    } })));
    this.hall.show(`close ${by}`);
    this.troupe.play(cue);
  }

  whisper({ prompt, answersFrom = `close ${prompt.by}` }, whispers, goOn) {
    this.prompt(prompt, [
      ...whispers.map((whisper) => ({ text: whisper.text, does: () => {
        this.whispered.push(whisper);
        if (whisper.clue) this.stage.clue.comesIn(whisper.clue);
        this.say(whisper.answer.map((line) => ({ ...line, shows: line.shows ?? answersFrom })), goOn);
      } })),
      { text: ENOUGH, does: () => this.cutShort() },
    ]);
  }

  // The machines are at hand all the time, also when it is too early for them.
  offerWeather(scene, goOn) {
    const { hall } = this;
    this.isThunderDue = false;
    const offer = () => hall.ask(Object.entries(scene.weather).map(([kind, { text, early, answer }]) => ({ text, does: () => {
      this.make(kind);
      if (this.isThunderDue) {
        hall.after(COMES_BACK_AFTER, () => {
          hall.cutTo('stage');
          this.say(answer, goOn);
        });
        return;
      }
      hall.after(LOOKS_INTO_WINGS, () => this.complain(early));
      offer();
    } })));
    offer();
  }

  complain({ by, says, cue }) {
    const { hall } = this;
    if (this.isThunderDue) return;
    hall.talk.interject({ by: hall.company.guests[by], says, does: () => {
      hall.lookAt(by, () => this.troupe.play(cue));
      hall.cutTo(`on ${by}`);
    } });
  }

  waitForThunder({ waits }) {
    const { hall } = this;
    this.isThunderDue = true;
    this.troupe.hurryUp();
    hall.remark(waits.by, waits.says);
    hall.show(`close ${waits.by}`);
    this.troupe.play(waits.cue);
  }

  make(kind) {
    const { hall, stage } = this;
    stage.make(kind);
    const { seen, sounds } = MACHINES[kind];
    hall.sound[sounds]();
    hall.cutTo(seen);
    if (this.isThunderDue) hall.game.messageUntil = 0;
  }

  // Whom they catch: somebody your whispers have thrown suspicion on, or whoever Rein calls for when nobody helps him.
  solve({ prompt }) {
    const suspects = [...new Set(this.whispered.map(({ points }) => points))];
    this.say([evidenceOf(this.whispered)], () => this.prompt(prompt, [
      ...suspects.map((id) => ({ text: SUSPECTS[id], does: () => this.end(id) })),
      { text: SAY_NOTHING, does: () => this.end('prompter') },
    ]));
  }

  end(ending) {
    const { hall, memory } = this;
    this.isNewEnding = !memory.endings.includes(ending);
    this.isPlayedTonight = true;
    hall.keepInMind({ plays: memory.plays + 1, unseenEnding: ending, endings: [...new Set([...memory.endings, ending])] });
    this.say(ENDINGS[ending], () => {
      this.revealCulprit();
      this.troupe.hurryUp();
      this.troupe.play('everybody bows');
      hall.show('stage');
      hall.after(DEEPEST_BOW, () => {
        this.reveal();
        hall.after(STANDS_UP_AGAIN, () => hall.ask([{ text: CLOSE, does: () => this.closeCurtain(() => this.applaud()) }]));
      });
    });
  }

  cutShort() {
    this.say([CUT_SHORT], () => this.closeCurtain(() => this.hall.atDesk()));
  }

  closeCurtain(then) {
    const { hall, stage, troupe, room } = this;
    hall.show('stage');
    stage.drawTo(0);
    hall.sound.curtainRings(1);
    hall.after(CURTAIN_FALLS, () => {
      stage.brighten();
      hall.after(DARK_AFTER, () => {
        stage.clearUp();
        troupe.goHome();
        room.company.settleDown();
        then();
      });
    });
  }

  // There is no audience, because everybody is in the play. So they run round.
  applaud() {
    const { hall, room: { company } } = this;
    const line = [0, 1, 2].map((later) => inTurn(APPLAUSE, this.round + later)).find(({ by }) => company.isHere(by)) ?? APPLAUSE_ALONE;
    hall.tell([{ by: line.by, says: line.says, does: () => company.applaud() }, ...this.afterwards()], () => hall.atDesk());
  }

  afterwards() {
    const { hall, memory, isNewEnding } = this;
    const lines = [];
    if (isNewEnding && memory.plays > 1) lines.push(...(memory.endings.length === Object.keys(ENDINGS).length ? EVERY_ENDING : [NEW_ENDING]));
    if (!memory.wasPaid) lines.push(...SOUR_CREAM);
    else if (!hall.purse.count('sourCream')) lines.push(ANOTHER_JAR);
    return lines.map((line) => this.inTheHall(line));
  }

  inTheHall({ cue, ...line }) {
    return { ...line, does: () => {
      if (cue === 'stamp') this.room.company.stampIt();
      if (cue === 'pays') this.pay();
    } };
  }

  pay() {
    const { hall } = this;
    hall.keepInMind({ wasPaid: true });
    hall.purse.add('sourCream');
  }

  // While they still point at you.
  revealCulprit() {
    if (this.memory.unseenEnding === 'prompter') this.hall.surprises.found.add('prompter did it');
  }

  // Muri takes the picture when they bow, or as you leave.
  reveal() {
    const { memory: { endings, unseenEnding }, hall, hall: { surprises: { found } } } = this;
    if (!unseenEnding) return;
    this.revealCulprit();
    hall.keepInMind({ unseenEnding: null });
    found.add('play');
    if (endings.length === Object.keys(ENDINGS).length) found.add('every ending');
  }
}
