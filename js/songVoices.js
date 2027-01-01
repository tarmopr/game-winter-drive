// What a throat makes of each vowel: three ranges that ring, in hertz.
const VOWELS = {
  a: [700, 1150, 2500], o: [480, 850, 2450], u: [330, 700, 2400], e: [440, 1900, 2550], i: [300, 2200, 2900],
  ä: [720, 1600, 2500], ö: [450, 1450, 2350], ü: [300, 1850, 2400], õ: [430, 1250, 2400],
};
const RANGES = [{ share: 1, narrow: 5 }, { share: 0.55, narrow: 11 }, { share: 0.22, narrow: 14 }];
// singers: how far each of them is off, in hundredths of a semitone. throat: how much smaller it is than that of a man.
const PARTS = {
  leader: { singers: [0], throat: 1.17, level: 0.50 },
  soprano: { singers: [-9, 2, 11], throat: 1.17, level: 0.50 },
  alto: { singers: [-7, 1, 8, 13], throat: 1.13, level: 0.42 },
  tenor: { singers: [-4], throat: 1.05, level: 0.34 },
  bass: { singers: [-8, 0, 9], throat: 1, level: 0.62 },
  alone: { singers: [-16], throat: 1, level: 0.50 },
};
const LOUD = 2.5;
const HISSES = { s: 5200, k: 1900, t: 3600, p: 900, h: 1600 };
const GLIDES = 0.035;
const KEEPS_QUIET = 6;
const FADES = 0.12;
const BARELY = 0.008;
const SILENT = -1;

export const vowelOf = (syllable) => syllable.toLowerCase().match(/[aeiouõäöü]/)[0];
const frequencyOf = (note) => 440 * 2 ** ((note - 69) / 12);

// A choir out of reeds and throats. It goes on sounding for as long as somebody leads it, so its parts stay and only change their note, their vowel and how loud they are.
export class SongVoices {
  constructor(sound) {
    this.sound = sound;
    this.parts = null;
  }

  // The sound of the game starts with the first tap, so there may be none yet.
  open() {
    const { context, music } = this.sound;
    if (!context || this.parts) return;
    this.out = context.createGain();
    this.out.gain.value = LOUD;
    this.out.connect(music);
    this.parts = Object.fromEntries(Object.entries(PARTS).map(([name, part]) => [name, this.gather(part)]));
  }

  gather({ singers, throat, level }) {
    const { context } = this.sound;
    const [loudness, lips, chest] = [0, 1, 1 / Math.sqrt(singers.length)].map((value) => {
      const gain = context.createGain();
      gain.gain.value = value;
      return gain;
    });
    const ranges = RANGES.map(({ share, narrow }) => {
      const range = context.createBiquadFilter();
      const ring = context.createGain();
      range.type = 'bandpass';
      range.Q.value = narrow;
      ring.gain.value = share;
      chest.connect(range).connect(ring).connect(lips);
      return { range, ring, share };
    });
    lips.connect(loudness).connect(this.out);
    return { reeds: singers.map((off, i) => this.reed(off, i, chest)), ranges, lips, loudness, throat, level, height: SILENT, slidAt: null };
  }

  // Everybody trembles at a pace of their own, and that is what makes many out of one.
  reed(off, i, chest) {
    const { context } = this.sound;
    const reed = context.createOscillator();
    const tremble = context.createOscillator();
    const width = context.createGain();
    reed.type = 'sawtooth';
    reed.detune.value = off;
    tremble.frequency.value = 4.7 + 0.37 * i;
    width.gain.value = 13;
    tremble.connect(width).connect(reed.detune);
    reed.connect(chest);
    reed.start();
    tremble.start();
    return { reed, tremble };
  }

  sing(name, note, syllable) {
    if (!this.parts) return;
    this.shape(name, frequencyOf(note), vowelOf(syllable), GLIDES);
    this.speak(name, syllable);
    this.sound.hushMusic(KEEPS_QUIET);
  }

  shape(name, frequency, vowel, glides) {
    const now = this.sound.context.currentTime;
    const { reeds, ranges, throat } = this.parts[name];
    for (const { reed } of reeds) reed.frequency.setTargetAtTime(frequency, now, glides);
    for (let i = 0; i < ranges.length; i++) ranges[i].range.frequency.setTargetAtTime(Math.max(VOWELS[vowel][i] * throat, i ? 0 : frequency), now, GLIDES);
  }

  // The lips close for a moment wherever a syllable begins with something else than a vowel.
  speak(name, syllable) {
    const { context } = this.sound;
    const first = syllable[0].toLowerCase();
    if (first in VOWELS) return;
    const { gain } = this.parts[name].lips;
    gain.setTargetAtTime(0.18, context.currentTime, 0.008);
    gain.setTargetAtTime(1, context.currentTime + 0.045, 0.025);
  }

  hiss(syllable, height) {
    const from = HISSES[syllable[0].toLowerCase()];
    if (from) this.sound.burst({ from, q: 1.2, seconds: 0.05, gain: 0.03 + 0.05 * height });
  }

  // Up and down without a word, each in their own range.
  slide(name, note, height) {
    if (!this.parts || this.parts[name].slidAt === height) return;
    this.parts[name].slidAt = height;
    this.shape(name, frequencyOf(note), height > 0.66 ? 'i' : height > 0.33 ? 'ö' : 'u', 0.05);
  }

  // height: of your hand, from 0 to 1. Whoever sings louder also sounds brighter.
  rise(name, height, glides = 0.06) {
    if (!this.parts) return;
    const part = this.parts[name];
    const wanted = height ?? SILENT;
    if (Math.abs(wanted - part.height) < BARELY) return;
    part.height = wanted;
    const now = this.sound.context.currentTime;
    const { loudness, ranges, level } = part;
    loudness.gain.setTargetAtTime(height === null ? 0 : level * (0.16 + 0.84 * height ** 1.5), now, glides);
    for (let i = 1; i < ranges.length; i++) ranges[i].ring.gain.setTargetAtTime(ranges[i].share * (0.35 + 1.1 * (height ?? 0)), now, glides);
  }

  hush(name) {
    this.rise(name, null, 0.045);
  }

  // Somebody who sits outside, has four legs, and hits the note from below.
  howl(note, seconds, strength) {
    const at = frequencyOf(note);
    this.sound.voice([[0, at * 0.62, 0.1], [0.5, at * 0.99, 0.9], [0.7, at, 1], [seconds, at, 0.9], [seconds + 0.5, at * 0.88, 0.3], [seconds + 0.9, at * 0.7, 0.0001]], { filter: ['bandpass', at * 1.5, 1.3], gain: 0.6 * strength, vibrato: 6, wet: true });
  }

  close() {
    if (!this.parts) return;
    const { context } = this.sound;
    this.out.gain.setTargetAtTime(0, context.currentTime, FADES);
    const ends = context.currentTime + FADES * 6;
    for (const { reeds } of Object.values(this.parts)) for (const { reed, tremble } of reeds) for (const source of [reed, tremble]) source.stop(ends);
    this.parts = null;
  }
}
