import { recall, remember } from './storage.js';
import { TAPES, barsOf } from './tunes.js';
import { STATIONS } from './stations.js';
import { Band } from './band.js';

const VOLUME = 0.62;
const DUCKED = 0.22;
const LOOKS_AHEAD = 0.25;
const TITLE_STAYS = 4;
const CAPTION_STAYS = 2.6;
const KANNEL_AGAIN_AFTER = 6;
const FINDS_ITS_PLACE_IN = 1.8;
const FADE = { every: 23, deepest: 0.35 };

const $ = (id) => document.getElementById(id);
const syllables = (text) => Math.max(1, (text.match(/[aeiouõäöüy]+/gi) ?? []).length);

const OFF = { id: null, name: 'Radio off' };
const HOME_STATION = 'harmakyla';

const channelOf = (station) => ({ ...station, songs: [...station.songs], next: 0 });

// A tape plays round and round, with a clunk whenever it turns over.
const tapeIn = ({ find, tune, label }) => ({
  id: find, name: tune.title[0], about: tune.title[1], label, hiss: 0.004, songs: [tune], next: 0,
  programme: (radio) => [() => radio.nextSong(), () => radio.turnTapeOver()],
});

// An old car stereo: a few stations, and whatever cassettes have been found.
export class Radio {
  constructor(application) {
    const { sound, game, surprises, news } = application;
    Object.assign(this, { application, sound, game, surprises, news });
    this.stations = STATIONS.map(channelOf);
    this.tapes = [];
    this.channel = OFF;
    this.guest = null;
    this.clock = 0;
    this.captionUntil = 0;
    const stored = recall('radio');
    this.leftOn = stored === true ? HOME_STATION : stored || null;
  }

  get isOn() {
    return this.channel !== OFF;
  }

  // What the set is on, or will be on once the car is moving.
  get chosen() {
    return this.leftOn ?? this.channel.id;
  }

  get channels() {
    return [...this.stations, ...this.tapes];
  }

  addTape(find) {
    const tape = TAPES.find((other) => other.find === find);
    this.tapes.push(tapeIn(tape));
    this.stations.find(({ id }) => id === HOME_STATION).songs.push(tape.tune);
  }

  *nextSong() {
    const { songs } = this.channel;
    const tune = songs.shift();
    songs.push(tune);
    yield* this.play(tune);
  }

  *turnTapeOver() {
    this.sound.clack();
    yield* this.wait(1.6);
  }

  // A cassette just found is played at once, even when the radio is off; then the set goes back to what it was on.
  playTape(find) {
    this.playOnce(this.tapes.find(({ id }) => id === find));
  }

  playTune(tune) {
    this.playOnce(tapeIn({ tune }));
  }

  playOnce(channel, item = this.nextSong()) {
    const before = this.guest ? this.guest.before : this.chosen;
    this.tuneIn(channel);
    this.guest = { before };
    this.item = item;
  }

  sendGuestHome() {
    if (this.guest) this.tuneIn(this.channels.find(({ id }) => id === this.guest.before) ?? OFF);
  }

  tuneIn(channel) {
    const wasOnStation = Boolean(this.channel.frequency);
    this.channel = channel;
    this.leftOn = this.item = this.guest = null;
    this.clearCaption();
    this.sound.beltClick();
    if (!this.speaker) return;
    this.setVolume(this.isOn ? VOLUME : 0, 0.03);
    if (!this.isOn) return;
    this.hiss.gain.value = channel.hiss;
    if (wasOnStation && channel.frequency) this.whistle();
  }

  choose(id) {
    this.tuneIn(this.channels.find((channel) => channel.id === id) ?? OFF);
    remember('radio', this.channel.id ?? false);
    if (!this.isOn) {
      this.show('Raadio kinni', OFF.name, 1.6);
      return;
    }
    const { frequency, name, about } = this.channel;
    this.show(frequency ? `${frequency.toLocaleString('et')} ${name}` : name, about, TITLE_STAYS);
    this.item = this.wait(FINDS_ITS_PLACE_IN);
  }

  // Off, then every station, then every cassette, then off again.
  chooseNext() {
    const ids = [null, ...this.channels.map(({ id }) => id)];
    this.choose(ids[(ids.indexOf(this.chosen) + 1) % ids.length]);
  }

  // The squeal of a dial on its way past other people's stations.
  whistle() {
    this.sound.voice([[0, 2100, 0.6], [0.12, 700, 1], [0.24, 1500, 0.6], [0.34, 420, 0.0001]], { type: 'sine', filter: ['bandpass', 1200, 0.5], gain: 0.12, into: this.speaker });
    this.sound.burst({ filter: 'bandpass', from: 900, to: 2600, seconds: 0.45, attack: 0.03, gain: 0.35, into: this.speaker });
  }

  // The sound starts with the first tap, so the set cannot be wired up before it.
  wireUp() {
    const { context, master, noise } = this.sound;
    const filter = (type, frequency, gain = 0) => {
      const stage = context.createBiquadFilter();
      stage.type = type;
      stage.frequency.value = frequency;
      stage.gain.value = gain;
      return stage;
    };
    this.speaker = filter('highpass', 300);
    this.band = new Band(this.sound, this.speaker);
    this.volume = context.createGain();
    this.volume.gain.value = 0;
    this.speaker.connect(filter('peaking', 1300, 6)).connect(filter('lowpass', 3400)).connect(this.volume).connect(master);
    const hiss = context.createBufferSource();
    this.hiss = context.createGain();
    Object.assign(hiss, { buffer: noise, loop: true });
    this.hiss.gain.value = this.channel.hiss;
    hiss.connect(this.hiss).connect(this.speaker);
    hiss.start();
  }

  setVolume(level, seconds = 0.25) {
    this.volume.gain.setTargetAtTime(level, this.sound.context.currentTime, seconds);
  }

  // Out of the car nobody hears it.
  hush() {
    this.clearCaption();
    if (this.speaker) this.setVolume(0);
  }

  update(dt) {
    if (this.leftOn) this.tuneIn(this.channels.find(({ id }) => id === this.leftOn) ?? OFF);
    if (this.clock > this.captionUntil) this.clearCaption();
    this.clock += dt;
    if (!this.isOn) return;
    if (!this.speaker && this.sound.context) this.wireUp();
    if (this.speaker) this.setVolume((this.game.isTalking ? DUCKED : VOLUME) * this.reception);
    this.sound.hushMusic(KANNEL_AGAIN_AFTER);
    this.item ??= this.nextItem();
    if (!this.item.next().done) return;
    this.item = null;
    this.sendGuestHome();
  }

  nextItem() {
    const programme = this.channel.programme(this);
    return programme[this.channel.next++ % programme.length]();
  }

  // A far station swells and sinks, and the hiss comes up while it is gone.
  get reception() {
    if (!this.channel.fades) return 1;
    const share = 0.5 + 0.5 * Math.sin((this.clock / FADE.every) * Math.PI * 2 + 1.2);
    return FADE.deepest + (1 - FADE.deepest) * Math.sqrt(share);
  }

  *wait(seconds) {
    const until = this.clock + seconds;
    while (this.clock < until) yield;
  }

  *play(tune) {
    const bars = barsOf(tune);
    this.show(`♪ ${tune.title[0]}`, tune.title[1], TITLE_STAYS);
    let barAt = this.clock + 0.3;
    for (let i = 0; i < bars.length * tune.repeats; i++) {
      while (barAt - this.clock > LOOKS_AHEAD) yield;
      const bar = bars[i % bars.length];
      if (this.band) this.band[tune.instrument](bar, this.sound.context.currentTime + Math.max(0, barAt - this.clock), tune.beat);
      barAt += bar.beats * tune.beat;
    }
    yield* this.wait(barAt - this.clock + 1.4);
  }

  *talk({ voice, lines, find }) {
    for (const { estonian, english, pause, effect } of lines) {
      while (this.game.isTalking) yield;
      const seconds = this.speak(estonian, voice);
      if (effect && this.speaker) this[effect](seconds);
      this.show(estonian, english, seconds + Math.max(CAPTION_STAYS, pause * 0.8));
      yield* this.wait(seconds + Math.max(pause, CAPTION_STAYS * 0.6));
    }
    if (find) this.surprises.found.add(find);
    yield* this.wait(1);
  }

  speak(text, { pitch, pace, level = 1 }) {
    const phrases = text.split('…').filter((phrase) => phrase.trim());
    let at = 0;
    for (const phrase of phrases) {
      const count = syllables(phrase);
      for (let i = 0; i < count; i++) {
        const note = pitch * (1.12 - 0.24 * (i / count) + (Math.random() - 0.5) * 0.16);
        this.sound.voice([[0, note * 0.94, 0.3], [pace * 0.3, note * 1.06, 1], [pace * 0.75, note, 0.7], [pace * 0.96, note * 0.9, 0.0001]], { filter: ['bandpass', 480 + Math.random() * 1000, 1.5], gain: 0.95 * level, delay: at, into: this.speaker });
        at += pace;
      }
      at += pace * 2.4;
    }
    return at;
  }

  paper() {
    for (let i = 0; i < 5; i++) this.sound.burst({ filter: 'highpass', from: 2600, to: 4200, seconds: 0.13, attack: 0.03, gain: 0.10, delay: i * 0.12 + Math.random() * 0.05, into: this.speaker });
  }

  window(after) {
    for (let i = 0; i < 4; i++) this.sound.burst({ filter: 'lowpass', from: 420, to: 180, seconds: 0.11, gain: 0.7, delay: after + i * 0.42, into: this.speaker });
    this.sound.voice([[0, 330, 0.4], [0.3, 520, 1], [0.55, 610, 0.0001]], { filter: ['bandpass', 1500, 4], gain: 0.6, vibrato: 11, delay: after + 1.8, into: this.speaker });
    this.sound.burst({ from: 700, to: 1100, seconds: 1.2, attack: 0.4, gain: 0.5, delay: after + 2.1, into: this.speaker });
  }

  show(estonian, english, seconds) {
    $('radio-et').textContent = estonian;
    $('radio-en').textContent = english;
    $('radio-caption').classList.add('on');
    this.captionUntil = this.clock + seconds;
  }

  clearCaption() {
    $('radio-caption').classList.remove('on');
  }
}
