import { firstThenOthers, inTurn } from './inTurn.js';
import { LeadingHand } from './leadingHand.js';
import { MAY_COME_IN, SongLeading, WONDERS_AFTER } from './songLeading.js';
import { SongScore } from './songScore.js';
import { SongVoices, vowelOf } from './songVoices.js';
import { AFTER_AGAIN, AINO_BEGINS, ALONE, BEFORE, ENOUGH, HOW_IT_WAS, LEAD, LEAD_AGAIN, MOPS, ONE_MORE, ONLY_LOOKING, ONE_MORE_QUESTION, SNEAKS_A_BREATH, SOMETHING_OUTSIDE, TIIU_IS_LAST, TWELVE, TWELVE_ARE_NEEDED, WAITING, WARM, WARM_UP } from './songWords.js';
import { SONGS, SYLLABLES, partsAt } from './songs.js';
import { DARK_AFTER } from './stage.js';
import { WarmUp } from './warmUp.js';

const PARTS = ['soprano', 'alto', 'tenor', 'bass'];
const LEADS_WITH = ['ArrowUp', 'KeyW', 'ArrowDown', 'KeyS', 'Space'];
const CURTAIN_OPENS = 1.6;
const CURTAIN_FALLS = 1.4;
const SAYS_FOR = 3;
const MUMBLES = 4;
// Where each part begins its way up, and how far it goes.
const SIREN = { soprano: 62, alto: 57, tenor: 52, bass: 43, climbs: 14 };
const GOES_ON_ALONE = { by: 'heino', for: 1.3, height: 0.75 };
// Somebody outside has been waiting for this note, and keeps it.
const TWELFTH = { note: 69, after: 1.1, lasts: 3.4, fadesFor: 2.2 };
// Whoever has led for so long knows how.
const KNOWS_HOW_AFTER = 1;
// Until Tiiu has heard the answer.
const TIIU_ASKS_FOR = 1.6;
const LEADER_SINGS = 0.55;

const average = (list) => list.reduce((sum, value) => sum + value) / list.length;
const FLAT = 0.16;
const AS_WRITTEN = 0.13;
const [QUIET, MIGHTY] = [0.30, 0.74];

// "Üksteist häält", for which you lend the choir a hand: it sings while your hand is up, and louder the higher it goes. All that can go wrong is that Heino sings on alone.
export class Song {
  constructor(hall) {
    this.hall = hall;
    this.name = 'song';
    this.voices = new SongVoices(hall.sound);
    this.score = new SongScore();
    this.hand = new LeadingHand(hall.village, this.score.pad);
    this.reset();
  }

  reset() {
    this.isSungTonight = false;
  }

  save() {
    return { isSungTonight: this.isSungTonight };
  }

  restore({ isSungTonight = false } = {}) {
    this.isSungTonight = isSungTonight;
  }

  get memory() {
    return this.hall.memory;
  }

  get answer() {
    return { text: this.isSungTonight ? LEAD_AGAIN : LEAD, does: () => this.begin() };
  }

  // Somebody reads about it, so they may soon want to hear it.
  expect() {
    this.stand.expect();
  }

  arrive(room) {
    Object.assign(this, { stage: room.stage, stand: room.company.songStand });
    this.stop();
  }

  leave() {
    this.stop();
    this.stand?.disperse();
  }

  stop() {
    this.warmUp = this.leading = null;
    this.goesOnAlone = this.twelfthIn = 0;
    this.hand.letGo();
    this.voices.close();
    this.score.hide();
  }

  begin() {
    const { hall, memory } = this;
    this.sungBefore = memory.songs;
    hall.tell(firstThenOthers(BEFORE, this.sungBefore), () => {
      hall.show('stage');
      this.stage.dim();
      hall.after(DARK_AFTER, () => this.openCurtain());
    });
  }

  openCurtain() {
    const { hall, stage, stand } = this;
    stand.gather((home) => hall.isElsewhere(home));
    stage.drawTo(1);
    hall.sound.curtainRings(1);
    hall.show('choir');
    hall.after(CURTAIN_OPENS, () => this.say([...this.news(), WARM_UP], () => this.warm()));
  }

  news() {
    const { stand, sungBefore } = this;
    const aboutMops = stand.isMissing(2) ? [MOPS.several] : stand.isMissing(1) ? [MOPS.one] : [];
    return sungBefore ? aboutMops : [this.sayable(TWELVE_ARE_NEEDED), ...aboutMops];
  }

  // The first of them that can be said, because whoever says it is there.
  sayable(lines) {
    return lines.find(({ by }) => this.hall.company.isHere(by));
  }

  // One of them, or none when nobody is there who could have said it.
  whatSomebodySays(lines) {
    const sayable = lines.filter(({ by }) => this.hall.company.isHere(by));
    return sayable.length ? [inTurn(sayable, this.sungBefore)] : [];
  }

  say(lines, onEnd) {
    this.hall.tell(lines.map((line) => ({ shows: `sings ${line.by}`, ...line })), onEnd);
  }

  // Nobody stops singing for a remark.
  remark({ by, says: [estonian, english] }) {
    const { hall } = this;
    if (!hall.company.isHere(by)) return;
    const { name, pitch } = hall.voiceOf(by);
    hall.sound.mumble(MUMBLES, pitch);
    hall.game.say(`${name}: „${estonian}“`, `“${english}”`, SAYS_FOR);
  }

  lead() {
    this.hall.show('choir');
    this.hand.letGo();
    this.voices.open();
    this.score.show();
  }

  warm() {
    this.lead();
    this.score.onlyHand();
    this.warmUp = new WarmUp();
  }

  slide(dt) {
    const { warmUp, hand, stand, voices } = this;
    const hadReachedTop = warmUp.hasReachedTop;
    const waitedBefore = warmUp.waited;
    warmUp.update(dt, hand);
    if (hand.hasRisen) this.goesOn();
    if (warmUp.held > KNOWS_HOW_AFTER) this.score.led();
    const { height, isUp } = hand;
    if (isUp) stand.shape(height > 0.66 ? 'i' : height > 0.33 ? 'ö' : 'u');
    else stand.beQuiet();
    for (const part of PARTS) {
      if (isUp) voices.slide(part, SIREN[part] + SIREN.climbs * height, height);
      voices.rise(part, isUp ? height * 0.8 * stand.strengthOf(part) + 0.1 : null);
    }
    if (!hadReachedTop && warmUp.hasReachedTop) {
      voices.howl(TWELFTH.note, 1.2, 0.5);
      this.remark(this.sayable(SOMETHING_OUTSIDE));
    }
    if (waitedBefore < WONDERS_AFTER && warmUp.waited >= WONDERS_AFTER) this.wonders();
    if (warmUp.isOver) this.beginSong();
  }

  beginSong() {
    const { hall, stand, voices, score, sungBefore } = this;
    this.warmUp = null;
    for (const part of PARTS) voices.hush(part);
    stand.beQuiet();
    score.hide();
    hall.choice.close();
    const begins = sungBefore ? [] : [{ ...AINO_BEGINS, by: stand.leader }];
    this.say([...this.whatSomebodySays(WARM), ...begins], () => {
      this.lead();
      this.leading = new SongLeading(inTurn(SONGS, sungBefore), this);
    });
  }

  leaderSings(line, syllable) {
    const { score, stand, voices } = this;
    const sung = line.syllables[syllable];
    if (syllable === 0) score.write(line);
    score.point(syllable);
    voices.sing('leader', line.notes[syllable], sung);
    voices.rise('leader', LEADER_SINGS);
    voices.hiss(sung, LEADER_SINGS);
    stand.shape(vowelOf(sung), stand.leader);
    if (syllable < MAY_COME_IN) return;
    stand.turnToYou();
    score.invite();
  }

  // The choir, from here on all of it.
  sings(line, syllable) {
    const { score, stand, voices, hand } = this;
    this.goesOn();
    voices.hush('leader');
    const sung = line.syllables[syllable];
    const notes = partsAt(line, syllable);
    for (const part of PARTS) voices.sing(part, notes[part], sung);
    voices.hiss(sung, hand.height);
    score.point(syllable);
    score.stitchIn(syllable, hand.height);
    stand.shape(vowelOf(sung));
  }

  // Your hand is up again, so whatever was going on without it is over.
  goesOn() {
    this.hall.choice.close();
    this.goesOnAlone = 0;
    this.voices.hush('alone');
  }

  holds() {
    if (this.leading?.isLastLine) this.twelfthIn = TWELFTH.after;
  }

  falls() {
    const { stand, voices } = this;
    for (const part of PARTS) voices.hush(part);
    voices.hush('leader');
    stand.calmDown();
    stand.beQuiet();
  }

  comesToRest() {
    const { hall, leading, stand } = this;
    const { soleSinger } = stand;
    this.falls();
    if (soleSinger !== 'tiiu' || !hall.company.isHere(soleSinger)) return;
    leading.restLonger(TIIU_ASKS_FOR);
    stand.lookAt(soleSinger);
    this.remark(TIIU_IS_LAST);
  }

  breaksOff() {
    const { hall, leading, stand, voices } = this;
    this.falls();
    if (!hall.company.isHere(GOES_ON_ALONE.by)) return;
    leading.restLonger(GOES_ON_ALONE.for);
    this.goesOnAlone = GOES_ON_ALONE.for;
    const { bass } = partsAt(leading.line, leading.syllable);
    const syllable = leading.line.syllables[leading.syllable];
    voices.sing('alone', bass + 12, syllable);
    voices.rise('alone', GOES_ON_ALONE.height);
    stand.shape(vowelOf(syllable), GOES_ON_ALONE.by);
  }

  wonders() {
    const { hall } = this;
    this.whatSomebodySays(WAITING).forEach((line) => this.remark(line));
    hall.ask([{ text: this.warmUp?.held === 0 ? ONLY_LOOKING : ENOUGH, does: () => this.goBack() }]);
  }

  // Waits for the one outside to finish.
  ends() {
    this.score.hide();
    if (this.twelfthIn > 0) this.twelfthComesIn();
    this.hall.after(TWELFTH.fadesFor, () => this.count());
  }

  twelfthComesIn() {
    this.twelfthIn = 0;
    this.voices.howl(TWELFTH.note, TWELFTH.lasts, 1);
  }

  count() {
    const { hall, memory, sungBefore } = this;
    const how = this.sayable(HOW_IT_WAS[this.howItWas()]);
    this.leading = null;
    this.voices.close();
    this.isSungTonight = true;
    hall.surprises.found.add('twelfth voice');
    hall.keepInMind({ songs: memory.songs + 1 });
    const isReinHere = hall.company.isHere('rein');
    const counted = sungBefore ? inTurn(AFTER_AGAIN, sungBefore - 1) : isReinHere ? TWELVE.withRein : TWELVE.withoutRein;
    this.say([how, ...counted], () => this.offerMore());
  }

  howItWas() {
    const { heights: led, lines } = this.leading;
    const heights = led.flat();
    const mean = average(heights);
    if (average(led.flatMap((line, i) => line.map((height, syllable) => Math.abs(height - lines[i].swell[syllable])))) < AS_WRITTEN) return 'written';
    if (mean > MIGHTY) return 'loud';
    if (mean < QUIET) return 'soft';
    return average(heights.map((height) => Math.abs(height - mean))) < FLAT / 2 ? 'level' : 'moving';
  }

  offerMore() {
    const { hall } = this;
    hall.pose('milvi', ONE_MORE_QUESTION, [
      { text: ONE_MORE, does: () => {
        this.sungBefore = this.memory.songs;
        this.beginSong();
      } },
      { text: ENOUGH, does: () => this.goBack() },
    ]);
    hall.show('sings milvi');
  }

  goBack() {
    const { hall, stage, stand } = this;
    this.stop();
    hall.game.messageUntil = 0;
    hall.show('stage');
    stage.drawTo(0);
    hall.sound.curtainRings(1);
    hall.after(CURTAIN_FALLS, () => {
      stage.brighten();
      hall.after(DARK_AFTER, () => {
        stand.disperse();
        hall.company.settleDown();
        hall.cutTo('milvi');
        hall.atDesk();
      });
    });
  }

  get isLeading() {
    return this.warmUp !== null || (this.leading !== null && !this.leading.isOver);
  }

  press(code) {
    return this.isLeading && LEADS_WITH.includes(code);
  }

  update(dt) {
    const { stand, hand, warmUp, leading } = this;
    if (!stand?.isOpen) return;
    if (this.isLeading) hand.update(dt);
    if (warmUp) this.slide(dt);
    else if (leading) this.sing(dt);
    stand.update(dt, this.isLeading && hand.isUp ? hand.height : null, leading ? leading.step : 0);
    if (this.isLeading) stand.hand.update(dt, hand.isUp ? hand.height : null);
    else stand.hand.lower();
  }

  sing(dt) {
    const { hall, leading, hand, stand, voices, score } = this;
    leading.update(dt, hand);
    if (leading.isSinging) for (const part of PARTS) voices.rise(part, Math.max(0.04, hand.height) * stand.strengthOf(part));
    if (leading.isHolding) {
      score.hold(leading.held);
      score.stitchIn(SYLLABLES - 1, hand.height);
      if (stand.strain(leading.held)) this.remark(inTurn(SNEAKS_A_BREATH, this.sungBefore));
      if (stand.soleSinger === 'tiiu' && hall.company.isHere('tiiu')) hall.surprises.found.add('held note');
    }
    if (this.twelfthIn > 0 && leading.isHolding && (this.twelfthIn -= dt) <= 0) this.twelfthComesIn();
    if (this.goesOnAlone > 0 && (this.goesOnAlone -= dt) <= 0) this.noticesIt();
  }

  noticesIt() {
    this.voices.hush('alone');
    this.stand.beQuiet();
    this.remark(inTurn(ALONE, this.sungBefore + this.leading.index));
  }
}
