import { recall, remember } from './storage.js';
import { KANNEL_WALTZ, MURI_POLKA, BARN_WALTZ, barsOf } from './tunes.js';
import { Band } from './band.js';

const VOLUME = 0.62;
const DUCKED = 0.22;
const LOOKS_AHEAD = 0.25;
const TITLE_STAYS = 4;
const CAPTION_STAYS = 2.6;
const KANNEL_AGAIN_AFTER = 6;
const ANNOUNCER = { pitch: 150, pace: 0.15 };
const FORECASTER = { pitch: 96, pace: 0.30 };
const NEWSREADER = { pitch: 205, pace: 0.125 };
const line = (estonian, english, pause = 1.2, effect = null) => ({ estonian, english, pause, effect });

const STATION = { voice: ANNOUNCER, lines: [line('Siin Härmaküla raadio. Saatja on laudas.', 'This is Radio Härmaküla. The transmitter is in the barn.')] };
const ADVERTISEMENT = { voice: ANNOUNCER, lines: [
  line('Reklaam! Poe-Vello auto toob kõik koju.', "Advertisement! Vello's shop van brings everything home."),
  line('Kohukesi ei ole.', 'There is no kohuke.', 1.6),
] };
const SLOW_WEATHER = { voice: FORECASTER, find: 'weather report', lines: [
  line('Tere … õhtust.', 'Good … evening.', 1.8),
  line('Siin … ilm.', 'This is … the weather.', 2.2),
  line('Täna … oli ilm.', 'Today … there was weather.', 2.4),
  line('Vabandust. Vale paber.', 'Sorry. Wrong page.', 2.2, 'paper'),
  line('Öösel … on pime.', 'At night … it will be dark.', 2.4),
  line('Temperatuur … on.', 'The temperature … is.', 2.4),
  line('Miinus …', 'Minus …', 3.6),
  line('… ma vaatan aknast.', '… let me look out of the window.', 3.2, 'window'),
  line('Külm.', 'Cold.', 2.2),
  line('Homme … sama.', 'Tomorrow … the same.', 2.2),
  line('Ilm … on lõppenud.', 'The weather … has ended.', 1.4),
] };
// "Valge" means both white and light.
const OUT_OF_THE_WINDOW = {
  clear: line('Taevas … on üleval.', 'The sky … is up.', 2.4),
  snow: line('Sajab … midagi valget.', 'Something white … is falling.', 2.4),
  fog: line('Nähtavus … ma ei näe.', 'Visibility … I cannot see it.', 2.4),
  dawn: line('Väljas on valge. Ei … see on lumi.', 'It is light outside. No … that is the snow.', 2.4),
};
const SLOWER_WEATHER = { voice: FORECASTER, find: 'weather report', lines: [
  line('Ilm … jätkub.', 'The weather … continues.', 2.4),
  line('Tuul … on põhjast.', 'The wind … is from the north.', 2.4),
  line('Või lõunast. Kaart on tagurpidi.', 'Or the south. The map is upside down.', 2.4, 'paper'),
  line('Libedust … esineb.', 'Ice … occurs.', 2.2),
  line('Esines … ka eile.', 'It also occurred … yesterday.', 2.6),
  line('Päike tõuseb …', 'The sun will rise …', 3.4),
  line('… kevadel.', '… in spring.', 2.2),
  line('Aitäh … kannatuse eest.', 'Thank you … for your patience.', 1.4),
] };
const NEWS_OPENS = line('Külauudised. Loeb Vana talu Õie.', 'The village news, read by Õie at Vana.');
const NEWS_CLOSES = line('Need olid uudised. Helistage, kui midagi juhtub.', 'That was the news. Do call if anything happens.');

const $ = (id) => document.getElementById(id);
const syllables = (text) => Math.max(1, (text.match(/[aeiouõäöüy]+/gi) ?? []).length);

// An old car radio with one station, which plays from the barn of Härmaküla.
export class Radio {
  constructor(application) {
    const { sound, game, surprises, news } = application;
    Object.assign(this, { application, sound, game, surprises, news });
    this.programme = [
      () => this.talk(STATION),
      () => this.nextSong(),
      () => this.talk(this.forecast(SLOW_WEATHER)),
      () => this.nextSong(),
      () => this.talk({ voice: NEWSREADER, lines: [NEWS_OPENS, ...this.news.bulletin(3).map((words) => line(...words, 1.5)), NEWS_CLOSES] }),
      () => this.talk(ADVERTISEMENT),
      () => this.nextSong(),
      () => this.talk(this.forecast(SLOWER_WEATHER)),
    ];
    this.next = 0;
    this.songs = [KANNEL_WALTZ, MURI_POLKA, BARN_WALTZ];
    this.isGuest = false;
    this.clock = 0;
    this.captionUntil = 0;
    this.isOn = false;
    this.wasLeftOn = recall('radio') === true;
  }

  // The forecaster does look out of the window, just before saying goodbye.
  forecast({ lines, ...report }) {
    return { ...report, lines: [...lines.slice(0, -1), OUT_OF_THE_WINDOW[this.application.weather.name], lines.at(-1)] };
  }

  addSong(tune) {
    this.songs.push(tune);
  }

  *nextSong() {
    const tune = this.songs.shift();
    this.songs.push(tune);
    yield* this.play(tune);
  }

  // A cassette just found is played at once, even when the radio is off; then it is quiet again.
  playTape(tune) {
    this.isGuest ||= !this.isOn && !this.wasLeftOn;
    this.isOn = true;
    this.sound.beltClick();
    this.item = this.play(tune);
  }

  toggle() {
    this.isOn = !this.isOn;
    this.isGuest = false;
    this.wasLeftOn = false;
    remember('radio', this.isOn);
    this.sound.beltClick();
    this.item = null;
    this.clearCaption();
    if (this.speaker) this.setVolume(this.isOn ? VOLUME : 0, 0.03);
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
    const hissLevel = context.createGain();
    Object.assign(hiss, { buffer: noise, loop: true });
    hissLevel.gain.value = 0.012;
    hiss.connect(hissLevel).connect(this.speaker);
    hiss.start();
  }

  setVolume(level, seconds = 0.25) {
    this.volume.gain.setTargetAtTime(level, this.sound.context.currentTime, seconds);
  }

  update(dt) {
    if (this.wasLeftOn) this.toggle();
    if (this.clock > this.captionUntil) this.clearCaption();
    this.clock += dt;
    if (!this.isOn) return;
    if (!this.speaker && this.sound.context) this.wireUp();
    if (this.speaker) this.setVolume(this.game.isTalking ? DUCKED : VOLUME);
    this.sound.hushMusic(KANNEL_AGAIN_AFTER);
    this.item ??= this.programme[this.next++ % this.programme.length]();
    if (!this.item.next().done) return;
    this.item = null;
    if (this.isGuest) this.ejectTape();
  }

  ejectTape() {
    this.isOn = this.isGuest = false;
    this.sound.beltClick();
    if (this.speaker) this.setVolume(0, 0.03);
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

  speak(text, { pitch, pace }) {
    const phrases = text.split('…').filter((phrase) => phrase.trim());
    let at = 0;
    for (const phrase of phrases) {
      const count = syllables(phrase);
      for (let i = 0; i < count; i++) {
        const note = pitch * (1.12 - 0.24 * (i / count) + (Math.random() - 0.5) * 0.16);
        this.sound.voice([[0, note * 0.94, 0.3], [pace * 0.3, note * 1.06, 1], [pace * 0.75, note, 0.7], [pace * 0.96, note * 0.9, 0.0001]], { filter: ['bandpass', 480 + Math.random() * 1000, 1.5], gain: 0.95, delay: at, into: this.speaker });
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
