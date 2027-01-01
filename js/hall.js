import { Dance } from './dance.js';
import { FrontDoor } from './frontDoor.js';
import { HallRoom } from './hallRoom.js';
import { houses } from './layout.js';
import { ALWAYS_THERE, WANTED, aboutQuiz, tonight } from './notices.js';
import { inTurn } from './inTurn.js';
import { Play } from './play.js';
import { Quiz } from './quiz.js';
import { Raffle } from './raffle.js';
import { Song } from './song.js';
import { CURTAIN_FALLS, DARK_AFTER } from './stage.js';
import { Venue } from './venue.js';
import { ASKS, FOR_THE_RAFFLE, GOODBYE, WELCOMES } from './hallWords.js';

const LOOKS_AROUND = 2.4;
const READS_FOR = 600;
// Every evening begins eleven metres from the gate.
const HEARS_WITHIN = 8;
const NAME = ['Rahvamaja', 'The village hall'];
const VIEW_OF = { milvi: 'milvi', rein: 'rein', tiiu: 'audience', evi: 'audience' };
const LIVES_AT = { rein: 'lounatalu', tiiu: 'oja', evi: 'mae' };
const INVITE = ['Rahvamajas põlevad tuled ja keegi plaksutab.', 'The lights are on in the village hall, and somebody is clapping.'];
const AT_DOOR = [['Astun sisse', 'Step inside'], ['Teine kord', 'Some other time']];

const hall = houses.find(({ type }) => type === 'hall');

// The village hall: who is there tonight, what is on, and what hangs on the notice board.
export class Hall extends Venue {
  constructor(village) {
    super(village, {
      house: hall, entrance: hall.doorstep, name: NAME, storedAs: 'hall', atDoor: AT_DOOR, viewOf: VIEW_OF, hearsWithin: HEARS_WITHIN,
      memory: { visits: 0, lot: 0, laid: null, yours: [], given: [], tickets: 0, unseen: null, owed: 0, grandWins: 0, wasTreated: false, plays: 0, endings: [], unseenEnding: null, wasPaid: false, dances: 0, figure: null, songs: 0, quizzes: 0, asked: [], corrected: [] },
    });
    this.raffle = new Raffle(this);
    this.play = new Play(this);
    this.dance = new Dance(this);
    this.song = new Song(this);
    this.quiz = new Quiz(this);
    this.reset();
  }

  // A phone has room for four answers, and Milvi has four: whatever else there is to do needs a way in of its own.
  get atMilvis() {
    return [this.raffle, this.play];
  }

  get programme() {
    return [...this.atMilvis, this.dance, this.song, this.quiz];
  }

  reset() {
    super.reset();
    for (const item of this.programme) item.reset();
  }

  save() {
    return Object.fromEntries(this.programme.map((item) => [item.name, item.save()]));
  }

  restore(saved) {
    for (const item of this.programme) item.restore(saved[item.name]);
  }

  update(dt) {
    super.update(dt);
    this.frontDoor?.update(dt);
  }

  get doorstep() {
    this.frontDoor ??= new FrontDoor(this.village, hall);
    return this.frontDoor;
  }

  standsAtDoor() {
    this.invite(INVITE);
  }

  openDoor(pause) {
    return HallRoom.build(this.village, pause);
  }

  // Not at the hall: whoever is out driving, or has been taken somewhere else tonight.
  isElsewhere(home) {
    const { stories, evenings, game } = this.village;
    return stories.traffic.out.includes(home) || stories.sausages.out.includes(home) || (evenings.carriesPeople && game.delivered.has(home));
  }

  arrive(room) {
    this.company = room.company;
    this.company.settleDown();
    for (const [id, home] of Object.entries(LIVES_AT)) this.company.setAbsent(id, this.isElsewhere(home));
    for (const item of this.programme) item.arrive(room);
    const { visits } = this.memory;
    this.keepInMind({ visits: visits + 1 });
    this.papers = this.papersTonight(visits);
    room.pinUp(this.papers);
    this.sound.creak();
    this.after(LOOKS_AROUND, () => {
      this.surprises.found.add('rahvamaja');
      this.tell(this.welcome(visits), () => this.atDesk());
    });
  }

  welcome(visits) {
    const lines = [...(visits ? inTurn(WELCOMES.again, visits - 1) : WELCOMES.first)];
    if (this.village.stories.calendar.visitors.has('pouring-luck')) lines.push(WELCOMES.poursTin);
    if (this.raffle.prizes.hasPresentOfYours) lines.push(WELCOMES.yours);
    return lines;
  }

  // Tonight's programme, by turns something that somebody still wants and something that will hang there for ever, and the quiz.
  papersTonight(visits) {
    const { found } = this.village.album;
    const evening = this.village.evenings.evening.name;
    const wanted = WANTED.filter(({ until, notOn }) => !found.has(until) && notOn !== evening);
    const lists = [wanted, ALWAYS_THERE].filter(({ length }) => length);
    const { dances, quizzes } = this.memory;
    return [tonight(evening, dances ? 4 : 3), inTurn(lists[visits % lists.length], Math.floor(visits / lists.length)), aboutQuiz(quizzes)];
  }

  // Lines of whoever is not here tonight are left out.
  tell(lines, onEnd) {
    super.tell(lines.filter(({ by }) => this.company.isHere(by)).map(({ shows, does, ...line }) => ({ ...line, does: () => {
      if (shows) this.show(shows);
      does?.();
    } })), onEnd);
  }

  show(view) {
    this.village.indoors.lookAt(view);
  }

  // Without the walk in between.
  cutTo(view) {
    this.village.indoors.showView(view);
  }

  // The curtain falls, and when it is light again everybody sits where they always do.
  leaveStage(stage, stand) {
    this.game.messageUntil = 0;
    this.show('stage');
    stage.drawTo(0);
    this.sound.curtainRings(1);
    this.after(CURTAIN_FALLS, () => {
      stage.brighten();
      this.after(DARK_AFTER, () => {
        stand.disperse();
        this.company.settleDown();
        this.cutTo('milvi');
        this.atDesk();
      });
    });
  }

  // Everything ends up here again.
  atDesk() {
    this.pose('milvi', ASKS, [
      ...this.atMilvis.map((item) => item.answer),
      { text: ['Loen teadetetahvlit', 'Read the notice board'], does: () => this.read(0) },
      { text: ['Lähen edasi', 'Back to the road'], does: () => this.sayGoodbye() },
    ]);
  }

  read(index) {
    this.show(`paper ${index}`);
    this.sound.card();
    this.game.say(...this.papers[index].reads, READS_FOR);
    const next = { text: ['Järgmine teade', 'The next notice'], does: () => this.read(index + 1) };
    const back = { text: ['Tagasi Milvi juurde', 'Back to Milvi'], does: () => this.atDesk() };
    const invitations = (this.papers[index].invitesTo ?? []).map((name) => this[name]);
    for (const item of invitations) item.expect?.();
    this.ask([...invitations.map((item) => item.answer), ...(this.papers[index + 1] ? [next] : []), back]);
  }

  press(code) {
    return this.programme.some((item) => item.press?.(code));
  }

  updateIndoors(dt) {
    super.updateIndoors(dt);
    for (const item of this.programme) item.update?.(dt);
  }

  sayGoodbye() {
    const line = inTurn(GOODBYE, this.memory.visits);
    this.tell([line], () => this.village.indoors.leave());
  }

  leave() {
    for (const item of this.programme) item.leave();
    this.company.settleDown();
    super.leave();
  }

  // The raffle takes whatever comes out of a boot, at the gate.
  get taker() {
    if (!this.stoodFor) return null;
    const { to, thanks, loves } = FOR_THE_RAFFLE;
    return { to, thanks, loves, id: hall.id, pitch: 192, voice: ([estonian, english]) => [`Milvi: „${estonian}“`, `“${english}”`], receives: (id) => this.raffle.prizes.accept(id) };
  }
}
