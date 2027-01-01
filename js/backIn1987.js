import { MARKED_AT } from './cockpitEilne.js';
import { BARN_WALTZ, playedBackwards } from './tunes.js';

const HELD_FOR = 0.12;
const READY_AGAIN_BELOW = 60;
const STROKES = { count: 13, after: 1.2, every: 1.15, strength: 0.5 };
const FINDS_THE_YEAR_IN = 1.4;
const YOUNG_ANNOUNCER = { pitch: 252, pace: 0.108 };
const CHANNEL = { id: '1987', name: 'Raadio Härmaküla 1987', about: 'Radio Härmaküla in 1987', hiss: 0.045, songs: [playedBackwards(BARN_WALTZ, ['Eilne valss', "Yesterday's waltz"])], next: 0 };

const line = (estonian, english, pause = 1.1) => ({ estonian, english, pause });
const TIME_CHECK = line('Täpne kellaaeg: kolmteist null null.', "The exact time: thirteen o'clock.");
const PROGRAMMES = [
  [
    line('Tere õhtust! Täna on eile.', 'Good evening! Today is yesterday.'),
    TIME_CHECK,
    line('Teadaanne. Banaanid on otsas. Neid ei olnudki.', 'An announcement. We are out of bananas. There never were any.'),
    line('Mees, kes jättis auto meie õuele: tuled jäid põlema.', 'Would the man who left his car in our yard please note: the lights are on.'),
    line('Nüüd muusika. Lint läks tagurpidi sisse.', 'And now some music. The tape went in backwards.'),
  ],
  [
    line('Järjejutt! Eelmine osa on homme.', 'Our serial! The previous episode is tomorrow.'),
    TIME_CHECK,
    line('Postkontor teatab: iga kiri jõuab kohale. Millal, seda ta ei teata.', 'The post office announces: every letter arrives. It does not announce when.'),
    line('Kuulaja küsib, kas tulevikus on ka lund. Küsime järele.', 'A listener asks if there will be snow in the future. We will find out.'),
    line('Nüüd valss. Tantsige selg ees.', 'And now a waltz. Please dance backwards.'),
  ],
  [
    line('Siin Härmaküla raadio. Meil on uus telefon.', 'This is Radio Härmaküla. We have a new telephone.'),
    TIME_CHECK,
    line('Juhe on kaks meetrit pikk. Kaugemale ei ole vaja helistada.', 'The cord is two metres long. Nobody needs to call from any further away.'),
    line('Homne ilm oli ilus.', "Tomorrow's weather was lovely."),
    line('Õie soovib valssi ühele, kes tuleb varsti tagasi.', 'Õie asks for a waltz for somebody who will be back soon.'),
  ],
];

// At one certain speed the radio of one certain car picks up a programme that was sent in 1987, and the clocks believe it.
export class BackIn1987 {
  constructor(village) {
    Object.assign(this, { village, physics: village.physics, sound: village.sound });
    this.sent = 0;
    this.reset();
  }

  get isPlaying() {
    return this.village.radio.channel === CHANNEL;
  }

  reset() {
    if (this.isPlaying) this.village.radio.sendGuestHome();
    Object.assign(this, { held: 0, isReady: true, isAway: false });
  }

  save() {
    return {};
  }

  restore() {}

  update(dt) {
    if (this.isAway) this.stayAway(dt);
    const { car, radio } = this.village;
    if (car.car.id !== 'eilne' || radio.guest) return;
    const speed = Math.hypot(this.physics.speed, this.physics.lateral) * 3.6;
    if (speed < READY_AGAIN_BELOW) this.isReady = true;
    this.held = Math.round(speed) === MARKED_AT ? this.held + dt : 0;
    if (this.isReady && this.held > HELD_FOR) this.leave();
  }

  leave() {
    Object.assign(this, { isReady: false, isAway: true, awayFor: 0, struck: 0 });
    this.village.stories.villageTime.goWrong();
    this.village.radio.playOnce(CHANNEL, this.programme(PROGRAMMES[this.sent++ % PROGRAMMES.length]));
  }

  // One stroke at a time, so that the bell falls silent when the clock is right again.
  stayAway(dt) {
    if (!this.isPlaying) {
      this.comeHome();
      return;
    }
    this.awayFor += dt;
    if (this.struck >= STROKES.count || this.awayFor < STROKES.after + this.struck * STROKES.every) return;
    this.struck++;
    this.sound.bell(0, STROKES.strength);
  }

  *programme(lines) {
    const { radio } = this.village;
    radio.whistle();
    yield* radio.wait(FINDS_THE_YEAR_IN);
    yield* radio.talk({ voice: YOUNG_ANNOUNCER, lines });
    yield* radio.nextSong();
  }

  comeHome() {
    this.isAway = false;
    this.village.stories.villageTime.comeRight();
  }
}
