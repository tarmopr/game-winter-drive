import { clamp, makeRandom } from './util.js';
import { engineOf } from './gearbox.js';

const KANNEL_SCALE = [146.83, 174.61, 196.0, 220.0, 261.63, 293.66, 349.23, 392.0, 440.0, 523.25];
const PHRASES = [
  [[0, 5], [1, 6], [2, 7], [3, 6], [4, 5], [6, 3]],
  [[0, 5], [1, 7], [2, 8], [4, 7], [5, 6], [6, 5]],
  [[0, 3], [1, 5], [2, 6], [3, 7], [4, 6], [5, 5], [6, 4]],
  [[0, 7], [2, 6], [3, 5], [4, 3], [6, 2]],
  [[0, 5], [1, 4], [2, 3], [4, 5]],
  [[0, 8], [1, 7], [2, 6], [3, 5], [5, 6], [6, 5]],
];
const BASS = [0, 3, 1, 0, 2, 0];
const BEAT = 0.46;

const BUS_ENGINE = { cutoff: 210, rattlesAt: 190 };
const NEIGHBOUR_ENGINE = { cutoff: 300, rattlesAt: 720 };
const SOUNDS_OF_METAL = ['sign', 'goal', 'kicksled'];
const STONES_ROLL = 6;

export class SoundScape {
  constructor() {
    this.muted = false;
    this.gale = 0;
    this.ignition = 1;
    this.random = makeRandom(77);
    this.carVoice = { pitch: 1, brightness: 1, loudness: 1, horn: [392, 494] };
  }

  start(context = new (window.AudioContext || window.webkitAudioContext)()) {
    if (this.context) {
      this.context.resume?.();
      return;
    }
    this.context = context;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 5;
    this.master = context.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    this.master.connect(limiter).connect(context.destination);
    this.noise = this.makeNoise(3);
    this.buildEngine();
    this.snow = this.noiseVoice('bandpass', 900, 0.7);
    this.crunch = this.noiseVoice('highpass', 2600, 0.5);
    this.slide = this.noiseVoice('bandpass', 420, 1.1);
    this.wind = this.noiseVoice('lowpass', 320, 0.6);
    this.rush = this.noiseVoice('bandpass', 620, 0.5);
    this.buildReverb();
    this.nextPhraseAt = context.currentTime + 2.5;
    this.phrase = 0;
  }

  // Heard from outside: the firing of the cylinders through a muffler, and a rattle round it.
  buildRoadEngine({ cutoff, rattlesAt }) {
    const { context } = this;
    const firing = context.createOscillator();
    firing.type = 'sawtooth';
    const muffler = context.createBiquadFilter();
    muffler.type = 'lowpass';
    muffler.frequency.value = cutoff;
    muffler.Q.value = 1.6;
    const gain = context.createGain();
    gain.gain.value = 0;
    firing.connect(muffler).connect(gain).connect(this.master);
    firing.start();
    return { firing, muffler, gain, rattle: this.noiseVoice('bandpass', rattlesAt, 1.4) };
  }

  // nearness from 0 to 1.
  hearBus(nearness, speed) {
    if (!this.context || (!this.busEngine && !nearness)) return;
    this.busEngine ??= this.buildRoadEngine(BUS_ENGINE);
    const { firing, gain, rattle } = this.busEngine;
    const now = this.context.currentTime;
    firing.frequency.setTargetAtTime(29 + ((speed * 5) % 26) + speed, now, 0.15);
    gain.gain.setTargetAtTime(0.34 * nearness ** 2, now, 0.12);
    rattle.gain.gain.setTargetAtTime(0.30 * nearness ** 2, now, 0.12);
  }

  // The engine of whoever drives by, in the voice of their own car.
  hearNeighbour(nearness, speed, voice) {
    if (!this.context || (!this.neighbourEngine && !nearness)) return;
    this.neighbourEngine ??= this.buildRoadEngine(NEIGHBOUR_ENGINE);
    const { firing, muffler, gain, rattle } = this.neighbourEngine;
    const now = this.context.currentTime;
    gain.gain.setTargetAtTime(0.16 * nearness ** 2, now, 0.12);
    rattle.gain.gain.setTargetAtTime(0.05 * nearness ** 2 * Math.min(1, speed / 6), now, 0.12);
    if (!voice) return;
    firing.frequency.setTargetAtTime((34 + ((speed * 6) % 24) + speed * 1.6) * voice.pitch, now, 0.12);
    muffler.frequency.setTargetAtTime((190 + 260 * nearness) * voice.brightness, now, 0.1);
  }

  busCoughs() {
    for (let i = 0; i < 5; i++) this.voice([[0, 44, 0.5], [0.07, 74, 1], [0.17, 38, 0.0001]], { filter: ['lowpass', 380, 1.6], gain: 0.55, delay: i * 0.21 });
    this.burst({ filter: 'lowpass', from: 700, to: 120, seconds: 0.35, gain: 0.5, delay: 1.12 });
  }

  // One cylinder, once.
  oneStroke(strength) {
    this.voice([[0, 58, 1], [0.05, 41, 0.7], [0.15, 30, 0.0001]], { filter: ['lowpass', 300, 1.8], gain: 0.85 * strength });
    this.burst({ filter: 'bandpass', from: 520, to: 170, q: 1.4, seconds: 0.09, gain: 0.42 * strength, delay: 0.012 });
  }

  busHorn({ delay = 0, strength = 1 } = {}) {
    for (const pitch of [233, 294]) this.voice([[0, pitch, 1], [0.5, pitch, 1], [0.58, pitch * 0.97, 0.0001]], { type: 'square', filter: ['lowpass', 900, 1.2], gain: 0.13 * strength, wet: true, delay });
  }

  airDoor() {
    this.burst({ filter: 'highpass', from: 4200, to: 1800, seconds: 0.55, attack: 0.02, gain: 0.16 });
    this.burst({ filter: 'lowpass', from: 420, to: 120, seconds: 0.18, gain: 0.35, delay: 0.42 });
  }

  makeNoise(seconds) {
    const { context } = this;
    const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = this.random() * 2 - 1;
    return buffer;
  }

  noiseVoice(type, frequency, q) {
    const { context } = this;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    source.loopStart = 0;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.master);
    source.start(0, this.random() * 2);
    return { source, filter, gain };
  }

  buildEngine() {
    const { context } = this;
    const real = new Float32Array([0, 0.9, 1, 0.55, 0.72, 0.30, 0.36, 0.2, 0.22, 0.12, 0.12, 0.08, 0.06]);
    const wave = context.createPeriodicWave(real, real.map((v, i) => v * Math.sin(i * 1.9)));
    const oscillators = [1, 1.007].map((detune) => {
      const osc = context.createOscillator();
      osc.setPeriodicWave(wave);
      osc.start();
      return { osc, detune };
    });
    const flutter = context.createOscillator();
    const flutterDepth = context.createGain();
    flutterDepth.gain.value = 0.16;
    flutter.start();
    const amplitude = context.createGain();
    amplitude.gain.value = 0.7;
    flutter.connect(flutterDepth).connect(amplitude.gain);
    const muffler = context.createBiquadFilter();
    muffler.type = 'lowpass';
    muffler.Q.value = 0.9;
    const body = context.createBiquadFilter();
    body.type = 'peaking';
    body.frequency.value = 155;
    body.gain.value = 7;
    const gain = context.createGain();
    gain.gain.value = 0;
    oscillators.forEach(({ osc }) => osc.connect(amplitude));
    amplitude.connect(muffler).connect(body).connect(gain).connect(this.master);
    const breath = this.noiseVoice('bandpass', 300, 1.6);
    this.engine = { oscillators, flutter, muffler, gain, breath, rpm: 900 };
  }

  buildReverb() {
    const { context } = this;
    const seconds = 2.6;
    const impulse = context.createBuffer(2, context.sampleRate * seconds, context.sampleRate);
    for (let c = 0; c < 2; c++) {
      const data = impulse.getChannelData(c);
      for (let i = 0; i < data.length; i++) data[i] = (this.random() * 2 - 1) * (1 - i / data.length) ** 3.2;
    }
    const reverb = context.createConvolver();
    reverb.buffer = impulse;
    const wet = context.createGain();
    wet.gain.value = 0.35;
    this.music = context.createGain();
    this.music.gain.value = 0.34;
    this.music.connect(this.master);
    this.music.connect(reverb);
    reverb.connect(wet).connect(this.master);
  }

  pluck(frequency, when, velocity = 1, decay = 2.4) {
    const { context } = this;
    const out = context.createGain();
    out.gain.setValueAtTime(0.0001, when);
    out.gain.exponentialRampToValueAtTime(0.30 * velocity, when + 0.006);
    out.gain.exponentialRampToValueAtTime(0.0001, when + decay);
    out.connect(this.music);
    [[1, 1, 1], [2.003, 0.46, 0.7], [3.008, 0.22, 0.45], [4.02, 0.10, 0.3], [5.04, 0.05, 0.2]].forEach(([ratio, level, life]) => {
      const osc = context.createOscillator();
      osc.frequency.value = frequency * ratio;
      const g = context.createGain();
      g.gain.setValueAtTime(level, when);
      g.gain.exponentialRampToValueAtTime(0.0004, when + decay * life);
      osc.connect(g).connect(out);
      osc.start(when);
      osc.stop(when + decay);
    });
  }

  scheduleMusic() {
    const { context } = this;
    if (context.currentTime + 1.2 < this.nextPhraseAt) return;
    const at = Math.max(this.nextPhraseAt, context.currentTime + 0.05);
    const index = this.phrase % PHRASES.length;
    for (const [beat, note] of PHRASES[index]) this.pluck(KANNEL_SCALE[note] * 1.0, at + beat * BEAT + this.random() * 0.016, 0.55 + this.random() * 0.3);
    this.pluck(KANNEL_SCALE[BASS[index]] / 2, at, 0.62, 3.6);
    this.pluck((KANNEL_SCALE[BASS[index]] / 2) * 1.5, at + BEAT * 4, 0.34, 3.2);
    this.phrase++;
    this.nextPhraseAt = at + BEAT * 8 + (this.phrase % PHRASES.length === 0 ? 7 + this.random() * 6 : 0);
  }

  // Keeps the night's own kannel quiet while the radio plays.
  hushMusic(seconds) {
    if (this.context) this.nextPhraseAt = Math.max(this.nextPhraseAt, this.context.currentTime + seconds);
  }

  chime() {
    if (!this.context) return;
    const t = this.context.currentTime + 0.03;
    [5, 6, 7, 9].forEach((n, i) => this.pluck(KANNEL_SCALE[n] * 2, t + i * 0.11, 0.85, 2.8));
    this.nextPhraseAt = Math.max(this.nextPhraseAt, t + 3);
  }

  bell(delay = 0, strength = 1) {
    if (!this.context) return;
    const t = this.context.currentTime + delay;
    [[0.5, 0.5, 6], [1, 0.9, 5], [1.19, 0.5, 3.6], [1.5, 0.35, 2.8], [2, 0.5, 2.4], [2.74, 0.22, 1.4], [3.76, 0.14, 0.9]].forEach(([ratio, level, decay]) => {
      const osc = this.context.createOscillator();
      const g = this.context.createGain();
      osc.frequency.value = 233 * ratio;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.11 * level * strength, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      osc.connect(g).connect(this.music);
      osc.start(t);
      osc.stop(t + decay);
    });
  }

  voice(notes, { type = 'sawtooth', filter = ['lowpass', 1200, 0.8], gain = 0.2, vibrato = 0, wet = false, delay = 0, into = wet ? this.music : this.master }) {
    if (!this.context) return;
    const { context } = this;
    const start = context.currentTime + 0.02 + delay;
    const osc = context.createOscillator();
    const tone = context.createBiquadFilter();
    const envelope = context.createGain();
    osc.type = type;
    [tone.type, tone.frequency.value, tone.Q.value] = filter;
    envelope.gain.setValueAtTime(0.0001, start);
    for (const [at, frequency, level] of notes) {
      osc.frequency[at === 0 ? 'setValueAtTime' : 'exponentialRampToValueAtTime'](frequency, start + at);
      envelope.gain.exponentialRampToValueAtTime(Math.max(0.0001, level * gain), start + at + 0.012);
    }
    const end = start + notes.at(-1)[0] + 0.05;
    if (vibrato) {
      const wobble = context.createOscillator();
      const depth = context.createGain();
      wobble.frequency.value = 5.4;
      depth.gain.value = vibrato;
      wobble.connect(depth).connect(osc.frequency);
      wobble.start(start);
      wobble.stop(end);
    }
    osc.connect(tone).connect(envelope).connect(into);
    osc.start(start);
    osc.stop(end);
  }

  bark() {
    const pitch = 0.92 + this.random() * 0.2;
    this.voice([[0, 300 * pitch, 0.6], [0.035, 560 * pitch, 1], [0.10, 400 * pitch, 0.7], [0.17, 210 * pitch, 0.0001]], { filter: ['bandpass', 950, 1.1], gain: 0.55 });
    this.voice([[0, 150 * pitch, 0.8], [0.05, 250 * pitch, 1], [0.15, 120 * pitch, 0.0001]], { type: 'triangle', gain: 0.35 });
  }

  farDog() {
    for (const delay of [0, 0.42, 1.5]) this.voice([[0, 310, 0.6], [0.04, 520, 1], [0.12, 380, 0.7], [0.19, 220, 0.0001]], { filter: ['bandpass', 620, 1.4], gain: 0.13, wet: true, delay });
  }

  farBell() {
    for (const delay of [0, 2.6, 5.2]) this.bell(delay, 0.22);
  }

  pourTea() {
    this.burst({ filter: 'bandpass', from: 520, to: 1500, q: 3.2, seconds: 1.7, attack: 0.12, gain: 0.16 });
    for (let i = 0; i < 9; i++) this.voice([[0, 420 + i * 45, 0.5], [0.05, 640 + i * 60, 1], [0.09, 700 + i * 60, 0.0001]], { type: 'sine', gain: 0.05, delay: 0.1 + i * 0.16 + this.random() * 0.06 });
  }

  stopEngine() {
    this.ignition = 0;
    this.burst({ filter: 'lowpass', from: 300, to: 60, seconds: 0.35, gain: 0.3 });
  }

  startEngine() {
    this.ignition = 1;
    for (let i = 0; i < 4; i++) this.voice([[0, 70, 0.5], [0.06, 118, 1], [0.13, 66, 0.0001]], { filter: ['lowpass', 520, 1.4], gain: 0.34, delay: i * 0.13 });
  }

  yelp() {
    this.voice([[0, 620, 0.6], [0.05, 1150, 1], [0.20, 640, 0.0001]], { type: 'triangle', filter: ['lowpass', 2600, 0.7], gain: 0.22 });
  }

  howl() {
    this.voice([[0, 330, 0.1], [0.45, 560, 0.8], [1.3, 610, 1], [2.0, 520, 0.7], [2.5, 400, 0.0001]], { filter: ['bandpass', 760, 1.6], gain: 0.42, vibrato: 7, wet: true });
  }

  // Long, low and a good way off.
  farHowl(delay = 0, pitch = 1) {
    this.voice([[0, 190 * pitch, 0.08], [0.7, 330 * pitch, 0.6], [1.5, 392 * pitch, 1], [3.4, 380 * pitch, 0.9], [4.4, 300 * pitch, 0.4], [5.2, 235 * pitch, 0.0001]], { filter: ['bandpass', 520 * pitch, 1.3], gain: 0.30, vibrato: 4, wet: true, delay });
  }

  // Somebody very big, who has not quite woken up.
  bigGrumble() {
    this.voice([[0, 48, 0.3], [0.35, 66, 1], [0.9, 58, 0.8], [1.5, 74, 0.9], [2.1, 44, 0.0001]], { filter: ['lowpass', 300, 1.6], gain: 0.85, vibrato: 14 });
    this.burst({ from: 260, to: 420, q: 1.2, seconds: 1.6, attack: 0.4, gain: 0.12 });
  }

  bigSnore(strength) {
    this.voice([[0, 40, 0.2], [0.7, 52, 1], [1.3, 45, 0.8], [1.6, 38, 0.0001]], { filter: ['bandpass', 210, 1.2], gain: 0.7 * strength, vibrato: 12 });
    this.burst({ from: 700, to: 380, q: 1.6, seconds: 1.3, attack: 0.3, gain: 0.05 * strength, delay: 1.9 });
  }

  horn({ delay = 0, strength = 1, far = false, lower = 1, voice = this.carVoice } = {}) {
    for (const pitch of voice.horn.map((note) => note / lower)) this.voice([[0, pitch, 1], [0.26, pitch, 1], [0.31, pitch * 0.98, 0.0001]], { type: 'square', filter: ['lowpass', far ? 700 : 1700, 1.2], gain: 0.10 * strength, wet: far, delay });
  }

  gruffBark(delay = 0) {
    this.voice([[0, 260, 0.5], [0.05, 390, 1], [0.16, 210, 0.8], [0.27, 120, 0.0001]], { filter: ['bandpass', 620, 0.9], gain: 0.7, vibrato: 24, wet: true, delay });
  }

  yip(delay = 0) {
    this.voice([[0, 700, 0.5], [0.05, 1350, 1], [0.13, 980, 0.7], [0.19, 600, 0.0001]], { filter: ['bandpass', 1500, 1.4], gain: 0.4, delay });
  }

  squeak() {
    this.voice([[0, 900, 0.4], [0.10, 2100, 1], [0.24, 1500, 0.0001]], { type: 'triangle', gain: 0.16 });
  }

  moo(delay = 0) {
    this.voice([[0, 118, 0.2], [0.35, 172, 0.9], [1.1, 160, 1], [1.7, 108, 0.0001]], { filter: ['lowpass', 620, 2.2], gain: 0.5, wet: true, delay });
  }

  moose(delay = 0) {
    this.voice([[0, 92, 0.3], [0.12, 138, 1], [0.42, 118, 0.8], [0.62, 84, 0.0001]], { filter: ['bandpass', 430, 1.8], gain: 0.75, vibrato: 14, wet: true, delay });
  }

  oink() {
    for (const delay of [0, 0.34]) this.voice([[0, 150, 0.2], [0.05, 235, 1], [0.13, 175, 0.9], [0.22, 105, 0.0001]], { filter: ['bandpass', 640, 1.5], gain: 0.65, vibrato: 34, delay });
  }

  crow() {
    this.voice([[0, 520, 0.5], [0.14, 760, 0.9], [0.24, 640, 0.3], [0.32, 900, 1], [0.62, 1040, 1], [0.95, 760, 0.8], [1.5, 480, 0.0001]], { filter: ['bandpass', 1500, 1.2], gain: 0.40, vibrato: 12, wet: true });
  }

  hoot() {
    this.voice([[0, 330, 0.8], [0.22, 345, 1], [0.34, 330, 0.001], [0.75, 350, 0.9], [1.25, 335, 1], [1.6, 310, 0.0001]], { type: 'sine', gain: 0.35, wet: true });
  }

  knock() {
    for (let i = 0; i < 3; i++) setTimeout(() => this.voice([[0, 190, 1], [0.05, 90, 0.0001]], { type: 'triangle', filter: ['lowpass', 900, 1], gain: 0.5 }), i * 170);
  }

  relay(delay = 0) {
    this.voice([[0, 95, 1], [0.03, 60, 0.0001]], { type: 'square', filter: ['lowpass', 700, 1], gain: 0.45, wet: true, delay });
  }

  thump(strength) {
    this.burst({ filter: 'lowpass', from: 900, to: 90, seconds: 0.3, gain: clamp(strength * 0.22, 0.05, 0.9) });
  }

  // Something far too heavy has been put down. Felt more than heard.
  groundShakes(strength) {
    this.burst({ filter: 'lowpass', from: 190, to: 38, seconds: 0.55, gain: clamp(1.3 * strength, 0.10, 1.4) });
    this.voice([[0, 58, 1], [0.12, 41, 0.9], [0.55, 30, 0.0001]], { type: 'sine', filter: ['lowpass', 160, 0.7], gain: clamp(0.9 * strength, 0.06, 0.95) });
    this.burst({ filter: 'bandpass', from: 2600, to: 900, q: 0.5, seconds: 0.5, attack: 0.08, gain: 0.05 * strength, delay: 0.10 });
  }

  // Two strings of an apron, one after the other.
  stringsSnap() {
    for (const [delay, from] of [[0, 1900], [0.11, 1500]]) {
      this.burst({ from, to: from * 0.4, q: 2.2, seconds: 0.07, gain: 0.5, delay });
      this.voice([[0, from / 7, 1], [0.05, from / 11, 0.5], [0.22, from / 15, 0.0001]], { type: 'triangle', filter: ['lowpass', 900, 2], gain: 0.25, delay });
    }
  }

  // The wooden bed of a lorry after a jump: all its boards at once, and the chains a moment later.
  bedLands(strength) {
    this.burst({ filter: 'lowpass', from: 620, to: 130, seconds: 0.14, gain: 0.55 * strength });
    for (const [delay, from] of [[0, 1250], [0.022, 1680], [0.05, 980]]) this.burst({ from: from * (0.9 + 0.2 * this.random()), q: 3, seconds: 0.045, gain: 0.34 * strength, delay });
    this.voice([[0, 2300 + 500 * this.random(), 1], [0.09, 2100, 0.0001]], { type: 'triangle', filter: ['bandpass', 2300, 3], gain: 0.05 * strength, delay: 0.06 });
  }

  wiperStroke(seconds) {
    this.burst({ filter: 'bandpass', from: 700, to: 1500, q: 1.1, seconds: seconds * 0.9, attack: seconds * 0.3, gain: 0.05 });
    this.burst({ filter: 'lowpass', from: 260, to: 120, seconds: 0.07, gain: 0.16, delay: seconds * 0.95 });
  }

  splinter(strength, kind) {
    if (kind === 'stoneWall') {
      this.tumble(strength);
      return;
    }
    const isMetal = SOUNDS_OF_METAL.includes(kind);
    if (kind === 'pole') this.crack(strength);
    this.burst({ filter: 'bandpass', from: isMetal ? 2400 : 1500, to: isMetal ? 700 : 260, q: isMetal ? 6 : 1.2, seconds: isMetal ? 0.5 : 0.16, gain: 0.5 * strength });
    for (let i = 0; i < 5; i++) this.burst({ filter: 'bandpass', from: this.random.range(700, 2600), to: this.random.range(300, 700), q: 3, seconds: 0.05, gain: 0.26 * strength * this.random(), delay: 0.03 + i * this.random.range(0.03, 0.09) });
  }

  // Heavy stones knock against each other and land one after the other.
  tumble(strength) {
    for (let i = 0; i < STONES_ROLL; i++) {
      const delay = i * this.random.range(0.05, 0.13);
      this.burst({ filter: 'bandpass', from: this.random.range(900, 1500), to: 380, q: 5, seconds: 0.05, gain: 0.5 * strength * this.random(), delay });
      this.burst({ filter: 'lowpass', from: this.random.range(150, 230), to: 60, seconds: 0.2, gain: 0.55 * strength, delay: delay + 0.12 });
    }
  }

  // A thick piece of wood gives way: one hard crack and a groan on the way down.
  crack(strength) {
    this.burst({ filter: 'bandpass', from: 900, to: 160, q: 0.8, seconds: 0.22, gain: 0.9 * strength });
    this.voice([[0, 74, 1], [0.5, 58, 0.6], [1.3, 44, 0.0001]], { type: 'sawtooth', filter: ['lowpass', 320, 3], gain: 0.16 * strength, delay: 0.12 });
  }

  burst({ filter = 'bandpass', from, to = from, q = 0.7, seconds, attack = 0.002, gain, delay = 0, into = this.master }) {
    if (!this.context) return;
    const { context } = this;
    const t = context.currentTime + delay;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const tone = context.createBiquadFilter();
    tone.type = filter;
    tone.Q.value = q;
    tone.frequency.setValueAtTime(from, t);
    tone.frequency.exponentialRampToValueAtTime(to, t + seconds * 0.75);
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.0001, t);
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), t + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0005, t + seconds);
    source.connect(tone).connect(envelope).connect(into);
    source.start(t, this.random() * 2);
    source.stop(t + seconds + 0.05);
  }

  waterOnStones(delay = 0) {
    this.burst({ from: 900, to: 420, q: 1.4, seconds: 0.28, gain: 0.25, delay });
    this.burst({ filter: 'highpass', from: 5200, to: 2100, seconds: 2.8, attack: 0.10, gain: 0.26, delay: delay + 0.16 });
    for (let i = 0; i < 9; i++) this.burst({ from: 2400 + this.random() * 2600, q: 6, seconds: 0.05, gain: 0.35, delay: delay + 0.25 + this.random() * 1.6 });
  }

  whisk(delay = 0) {
    this.burst({ filter: 'highpass', from: 2600, to: 1100, seconds: 0.16, gain: 0.30, delay });
    this.burst({ filter: 'lowpass', from: 480, to: 140, seconds: 0.12, gain: 0.5, delay: delay + 0.015 });
  }

  // The same, through planks and two metres of earth.
  whiskBelow(nearness) {
    this.burst({ filter: 'bandpass', from: 1500, to: 600, q: 0.8, seconds: 0.15, gain: 0.05 + 0.22 * nearness });
    this.burst({ filter: 'lowpass', from: 360, to: 110, seconds: 0.13, gain: 0.10 + 0.40 * nearness, delay: 0.015 });
  }

  // A whole meadow goes down one hole. The last of it is the loudest.
  drainsAway() {
    this.burst({ from: 420, to: 260, q: 1.2, seconds: 9, attack: 2, gain: 0.16 });
    for (let i = 0; i < 9; i++) this.voice([[0, 150 + 16 * i, 0.3], [0.10, 250 + 30 * i, 1], [0.26, 120 + 10 * i, 0.0001]], { type: 'sine', filter: ['lowpass', 1100, 3], gain: 0.20 + 0.03 * i, vibrato: 18, delay: 9.5 + 0.34 * i });
  }

  ladle(delay = 0) {
    for (const [ratio, level] of [[1, 1], [2.41, 0.6], [3.87, 0.35]]) {
      for (const [bounce, strength] of [[0, 1], [0.23, 0.55], [0.37, 0.3]]) this.voice([[0, 690 * ratio, level * strength], [0.22, 684 * ratio, 0.0001]], { type: 'sine', filter: ['lowpass', 6000, 0.5], gain: 0.16, delay: delay + bounce });
    }
  }

  sigh(delay = 0) {
    this.voice([[0, 210, 0.2], [0.2, 235, 0.9], [0.8, 170, 0.8], [1.4, 118, 0.0001]], { filter: ['bandpass', 640, 1.1], gain: 0.4, vibrato: 4, delay });
  }

  yell(delay = 0) {
    this.voice([[0, 240, 0.4], [0.10, 420, 1], [0.34, 330, 0.8], [0.44, 470, 1], [0.72, 360, 0.8], [0.84, 520, 1], [1.5, 300, 0.0001]], { filter: ['bandpass', 980, 0.9], gain: 0.5, vibrato: 16, delay });
  }

  retch(pitch) {
    this.voice([[0, pitch * 1.1, 0.2], [0.14, pitch * 1.6, 1], [0.38, pitch * 1.05, 0.8], [0.62, pitch * 0.62, 0.0001]], { filter: ['bandpass', 620, 1.5], gain: 0.40, vibrato: 24 });
    this.burst({ from: 1100, to: 340, q: 0.9, seconds: 0.5, attack: 0.05, gain: 0.16, delay: 0.26 });
  }

  gasp(delay = 0) {
    this.burst({ from: 900, to: 2600, q: 1.2, seconds: 0.55, attack: 0.40, gain: 0.35, delay });
    for (const [i, pitch] of [260, 285, 310].entries()) this.voice([[0, pitch, 0.9], [0.06, pitch * 1.25, 1], [0.2, pitch * 0.8, 0.0001]], { filter: ['bandpass', 900, 1], gain: 0.45, vibrato: 20, delay: delay + 0.6 + i * 0.3 });
  }

  humTune(delay = 0) {
    let at = delay;
    for (const [note, beats] of [[3, 1], [3, 1], [5, 1], [6, 1.5], [5, 0.5], [3, 1], [2, 1], [0, 2]]) {
      const flat = KANNEL_SCALE[note] * (0.955 + this.random() * 0.05);
      const seconds = beats * 0.42;
      this.voice([[0, flat * 0.94, 0.3], [0.08, flat, 1], [seconds, flat * 0.985, 0.0001]], { filter: ['bandpass', 520, 0.9], gain: 0.5, vibrato: 6, delay: at });
      at += seconds;
    }
  }

  // Something small falls a long way into deep water.
  dropDeep(delay = 0) {
    this.voice([[0, 520, 0.8], [0.05, 300, 1], [0.20, 880, 0.0001]], { type: 'sine', gain: 0.30, wet: true, delay });
    this.voice([[0, 760, 0.5], [0.10, 1250, 0.0001]], { type: 'sine', gain: 0.12, wet: true, delay: delay + 0.17 });
  }

  // The bigger the bubble, the deeper the note.
  bubbleBursts(size) {
    const pitch = 46 / Math.sqrt(size);
    this.voice([[0, pitch * 0.8, 0.6], [0.05, pitch * 2.1, 1], [0.10 + size * 0.3, pitch * 1.1, 0.0001]], { type: 'sine', filter: ['lowpass', 900, 1], gain: 0.35 + size * 0.6 });
    this.burst({ filter: 'lowpass', from: 1300, to: 260, seconds: 0.12 + size * 0.5, gain: 0.12 + size * 0.5 });
  }

  // Moss and gas from eleven thousand years.
  bogBurps() {
    this.voice([[0, 58, 0.5], [0.10, 82, 1], [0.28, 66, 0.9], [0.52, 88, 0.7], [0.95, 41, 0.0001]], { filter: ['bandpass', 240, 2.2], gain: 1.1, vibrato: 13 });
    this.voice([[0, 116, 0.4], [0.12, 170, 1], [0.36, 128, 0.7], [0.8, 74, 0.0001]], { type: 'square', filter: ['bandpass', 420, 3], gain: 0.16, vibrato: 22, delay: 0.03 });
  }

  // A floating meadow passes the weight on from one tussock to the next.
  bogSways(strength) {
    this.voice([[0, 38, 0.1], [0.5, 47, 1], [1.2, 36, 0.0001]], { type: 'triangle', filter: ['lowpass', 170, 2], gain: 0.5 * strength });
    this.burst({ filter: 'lowpass', from: 320, to: 130, seconds: 0.9, attack: 0.25, gain: 0.16 * strength });
  }

  plunge() {
    this.burst({ filter: 'lowpass', from: 1900, to: 160, seconds: 0.9, gain: 0.85 });
    this.burst({ from: 3200, to: 1500, seconds: 1.5, attack: 0.05, gain: 0.22, delay: 0.06 });
    this.voice([[0, 130, 1], [0.35, 44, 0.0001]], { type: 'sine', gain: 0.8 });
    for (let i = 0; i < 6; i++) this.voice([[0, 300 + this.random() * 200, 0.7], [0.09, 700 + this.random() * 500, 0.0001]], { type: 'sine', gain: 0.10, delay: 0.5 + i * 0.13 + this.random() * 0.08 });
  }

  creak(delay = 0) {
    this.voice([[0, 92, 0.4], [0.18, 138, 1], [0.34, 118, 0.6], [0.5, 170, 0.0001]], { filter: ['bandpass', 1250, 5], gain: 0.5, vibrato: 9, delay });
  }

  // Wood on straw on clay, and the air before it.
  flailStrikes(strength, pitch = 1) {
    this.burst({ filter: 'lowpass', from: 420 * pitch, to: 90, seconds: 0.13, gain: 1.1 * strength });
    this.burst({ from: 1500 * pitch, to: 700, q: 1.4, seconds: 0.05, gain: 0.5 * strength });
    this.burst({ filter: 'highpass', from: 2600, to: 4200, seconds: 0.16, attack: 0.02, gain: 0.10 * strength, delay: 0.02 });
  }

  sniff() {
    for (const delay of [0, 0.17, 0.34]) this.burst({ from: 900, to: 2300, q: 1.3, seconds: 0.10, attack: 0.04, gain: 0.20, delay });
  }

  chaffFlies() {
    this.thump(1.1);
    this.burst({ filter: 'highpass', from: 3800, to: 1800, seconds: 0.9, attack: 0.03, gain: 0.16 });
  }

  // Small and heavy, one on top of the other, and then far below.
  goldFalls() {
    for (let at = 0; at < 0.2; at += 0.05) {
      const pitch = this.random.range(2900, 5200);
      this.voice([[0, pitch, 1], [0.04, pitch, 0.3], [0.16, pitch, 0.0001]], { type: 'sine', filter: ['highpass', 1500, 0.5], gain: 0.016 + 0.014 * this.random(), delay: at });
    }
    this.burst({ filter: 'lowpass', from: 300, to: 120, seconds: 0.12, gain: 0.07, delay: 0.5 + this.random() * 0.1 });
  }

  // Somebody has moved an accordion that was asleep.
  accordionSighs() {
    for (const [pitch, delay] of [[233, 0], [277, 0.03], [330, 0.05]]) this.voice([[0, pitch * 0.97, 0.2], [0.18, pitch, 1], [0.7, pitch * 0.95, 0.5], [1.15, pitch * 0.82, 0.0001]], { filter: ['bandpass', 1100, 0.8], gain: 0.11, vibrato: 5, delay });
  }

  slam() {
    this.thump(2.6);
    this.voice([[0, 120, 1], [0.12, 55, 0.0001]], { type: 'triangle', gain: 0.6 });
  }

  carDoor(strength = 1) {
    this.burst({ from: 2100, to: 900, q: 3, seconds: 0.05, gain: 0.35 * strength });
    this.voice([[0, 210, 0.3], [0.25, 165, 0.6], [0.5, 190, 0.0001]], { filter: ['bandpass', 1500, 6], gain: 0.16 * strength, vibrato: 7, delay: 0.08 });
  }

  shutCarDoor(strength = 1) {
    this.burst({ filter: 'lowpass', from: 700, to: 80, seconds: 0.22, gain: 0.55 * strength });
    this.burst({ from: 1700, to: 700, q: 2.5, seconds: 0.06, gain: 0.30 * strength, delay: 0.02 });
  }

  bareFoot(onPlanks) {
    this.burst(onPlanks ? { from: 520, to: 260, q: 1.6, seconds: 0.09, gain: 0.35 } : { from: 1500, to: 900, seconds: 0.10, gain: 0.10 });
  }

  beltClick() {
    for (const [delay, from] of [[0, 3600], [0.07, 2400]]) this.burst({ from, q: 4, seconds: 0.03, gain: 0.5, delay });
    this.burst({ filter: 'highpass', from: 3000, to: 5200, seconds: 0.35, attack: 0.05, gain: 0.06, delay: 0.16 });
  }

  // High notes travel through ice faster than low ones, so every crack arrives as a falling chirp.
  iceGroan() {
    const pitch = 0.8 + this.random() * 0.5;
    this.voice([[0, 2600 * pitch, 1], [0.05, 900 * pitch, 0.9], [0.16, 340 * pitch, 0.6], [0.6, 120 * pitch, 0.0001]], { type: 'sine', filter: ['lowpass', 5200, 0.5], gain: 0.30, wet: true });
    this.voice([[0, 58, 0.1], [0.5, 74, 1], [1.1, 49, 0.8], [1.7, 40, 0.0001]], { filter: ['lowpass', 260, 5], gain: 0.55, vibrato: 5, delay: 0.1 });
  }

  iceCrack() {
    for (let i = 0; i < 5; i++) this.burst({ from: 2600 + this.random() * 2600, to: 900, q: 1.6, seconds: 0.05, gain: 0.55 - i * 0.07, delay: i * 0.035 + this.random() * 0.03 });
    this.voice([[0, 3400, 1], [0.03, 1100, 0.8], [0.28, 170, 0.0001]], { type: 'sine', filter: ['lowpass', 6000, 0.5], gain: 0.30, wet: true });
  }

  pikeSurfaces() {
    this.iceCrack();
    this.burst({ filter: 'lowpass', from: 1700, to: 220, seconds: 0.6, gain: 0.6, delay: 0.05 });
    for (let i = 0; i < 4; i++) this.voice([[0, 210 + i * 30, 0.8], [0.10, 430 + i * 60, 0.0001]], { type: 'sine', gain: 0.22, delay: 0.25 + i * 0.12 });
    for (const [i, pitch] of [150, 128, 142, 116].entries()) this.voice([[0, pitch, 0.6], [0.07, pitch * 1.35, 1], [0.2, pitch * 0.8, 0.0001]], { filter: ['bandpass', 420, 2.2], gain: 0.55, delay: 0.75 + i * 0.24 });
  }

  pencil() {
    for (const delay of [0, 0.16]) this.burst({ filter: 'highpass', from: 2400, to: 4200, seconds: 0.13, attack: 0.03, gain: 0.16, delay });
  }

  clank() {
    const pitch = 0.9 + this.random() * 0.25;
    for (const [note, gain] of [[410, 0.16], [1130, 0.12], [1790, 0.07]]) this.voice([[0, note * pitch, 1], [0.45, note * pitch * 0.995, 0.0001]], { type: 'triangle', filter: ['bandpass', note, 2], gain });
    this.burst({ filter: 'highpass', from: 2600, to: 1800, seconds: 0.05, gain: 0.35 });
  }

  // An anvil sings long and high, and not quite in tune with itself.
  anvilRings(strength = 1) {
    const pitch = 0.985 + this.random() * 0.03;
    for (const [note, gain, seconds] of [[1480, 0.17, 1.5], [2590, 0.12, 1.1], [4120, 0.08, 0.7], [5980, 0.05, 0.4]]) this.voice([[0, note * pitch, 1], [0.05, note * pitch, 0.45], [seconds, note * pitch, 0.0001]], { type: 'sine', filter: ['lowpass', 9000, 0.5], gain: gain * strength, wet: seconds > 1 });
    this.burst({ filter: 'highpass', from: 5200, to: 3200, seconds: 0.03, gain: 0.30 * strength });
  }

  // The big hammer on hot iron: more of a thud, and the ringing underneath.
  anvilStruck() {
    this.burst({ filter: 'lowpass', from: 320, to: 90, seconds: 0.16, gain: 0.85 });
    this.burst({ from: 1900, to: 900, q: 1.2, seconds: 0.06, gain: 0.35 });
    this.anvilRings(0.55);
  }

  bellowsBreathe() {
    this.burst({ from: 260, to: 420, q: 0.9, seconds: 0.55, attack: 0.22, gain: 0.22 });
    this.burst({ from: 520, to: 210, q: 0.8, seconds: 0.95, attack: 0.16, gain: 0.55, delay: 0.52 });
    this.voice([[0, 190, 0.5], [0.16, 260, 1], [0.34, 170, 0.0001]], { filter: ['bandpass', 700, 6], gain: 0.05, delay: 0.06 });
    for (let i = 0; i < 8; i++) this.burst({ from: this.random.range(1400, 4200), q: 5, seconds: 0.05, gain: 0.06 + this.random() * 0.10, delay: 0.6 + this.random() * 0.7 });
  }

  ironHisses(seconds) {
    this.burst({ filter: 'highpass', from: 2400, to: 4800, seconds, attack: 0.02, gain: 0.26 });
    this.burst({ from: 900, to: 2600, q: 0.7, seconds: seconds * 0.7, attack: 0.01, gain: 0.18 });
  }

  // White iron burns.
  ironBurns() {
    this.ironHisses(1.1);
    for (let i = 0; i < 26; i++) this.burst({ filter: 'highpass', from: this.random.range(3000, 7000), seconds: 0.02 + this.random() * 0.04, gain: 0.08 + this.random() * 0.16, delay: this.random() * 1.1 });
  }

  nailGoesIn() {
    this.voice([[0, 1900, 1], [0.09, 2050, 0.0001]], { type: 'triangle', filter: ['bandpass', 2000, 3], gain: 0.20 });
    this.burst({ filter: 'lowpass', from: 700, to: 260, seconds: 0.06, gain: 0.40 });
  }

  // A hoof with iron under it, on a road as hard as this one.
  hoofRings(strength = 1) {
    const pitch = 0.97 + this.random() * 0.06;
    for (const [note, gain] of [[1320, 0.11], [2210, 0.08], [3480, 0.04]]) this.voice([[0, note * pitch, 1], [0.13, note * pitch * 0.985, 0.0001]], { type: 'triangle', filter: ['bandpass', note, 2.5], gain: gain * strength });
  }

  drip() {
    this.voice([[0, 520, 0.8], [0.05, 1250, 1], [0.16, 1500, 0.0001]], { type: 'sine', filter: ['lowpass', 3000, 0.7], gain: 0.3, wet: true });
  }

  rattle() {
    for (let i = 0; i < 7; i++) {
      const note = 260 * (0.8 + this.random() * 0.7);
      this.voice([[0, note, 0.5], [0.04, note * 1.3, 1], [0.11, note * 0.85, 0.0001]], { type: 'square', filter: ['bandpass', 1100 + this.random() * 900, 5], gain: 0.34, delay: i * 0.13 });
    }
  }

  landsInSnow() {
    this.burst({ filter: 'lowpass', from: this.random.range(420, 760), to: 120, seconds: 0.11, gain: 0.16 });
  }

  // A small fire that has to hurry.
  fireFlutters(nearness) {
    this.burst({ filter: 'lowpass', from: this.random.range(260, 520), to: 140, q: 0.9, seconds: 0.22, attack: 0.07, gain: 0.34 * nearness });
  }

  buttonComesOff() {
    this.burst({ from: 2600, to: 1500, q: 5, seconds: 0.03, gain: 0.5 });
    this.burst({ from: 3900, q: 9, seconds: 0.04, gain: 0.22, delay: 0.24 });
  }

  whoosh() {
    this.burst({ from: 300, to: 1600, q: 0.8, seconds: 0.7, attack: 0.25, gain: 0.5 });
  }

  cluck(delay = 0) {
    const pitch = 0.9 + this.random() * 0.25;
    for (const [i, [note, seconds]] of [[430, 0.07], [450, 0.07], [470, 0.08], [720, 0.26]].entries()) {
      this.voice([[0, note * pitch, 0.7], [seconds * 0.4, note * 1.18 * pitch, 1], [seconds, note * 0.8 * pitch, 0.0001]], { filter: ['bandpass', 1250, 1.6], gain: 0.34, delay: delay + i * 0.13 });
    }
  }

  squawk(delay = 0) {
    this.voice([[0, 520, 0.6], [0.06, 1050, 1], [0.22, 880, 0.9], [0.30, 1180, 1], [0.55, 500, 0.0001]], { filter: ['bandpass', 1500, 1.1], gain: 0.42, vibrato: 40, delay });
    for (let i = 0; i < 7; i++) this.burst({ filter: 'lowpass', from: 900, to: 300, seconds: 0.07, gain: 0.35, delay: delay + 0.05 + i * 0.08 });
  }

  snore() {
    this.voice([[0, 62, 0.2], [0.5, 84, 1], [0.95, 70, 0.8], [1.15, 58, 0.0001]], { filter: ['bandpass', 340, 1.4], gain: 0.75, vibrato: 20 });
    this.burst({ from: 420, to: 760, q: 1.4, seconds: 1.0, attack: 0.5, gain: 0.10 });
    this.burst({ from: 1500, to: 700, q: 2.5, seconds: 0.9, attack: 0.2, gain: 0.05, delay: 1.5 });
  }

  // A whole hive, heard through a wall of straw.
  beeHum(pitch, seconds, strength = 1) {
    for (const detuned of [0.994, 1, 1.007]) {
      this.voice([[0, pitch * detuned, 0.1], [seconds * 0.22, pitch * detuned, 1], [seconds * 0.7, pitch * detuned, 0.8], [seconds, pitch * detuned, 0.0001]], { filter: ['lowpass', 260 + pitch * 1.6, 0.9], gain: 0.07 * strength, vibrato: pitch * 0.012, wet: true });
    }
  }

  mumble(syllables = 7, pitch = 130) {
    for (let i = 0; i < syllables; i++) {
      const note = pitch * (0.85 + this.random() * 0.4);
      this.voice([[0, note, 0.4], [0.05, note * 1.12, 1], [0.13, note * 0.9, 0.0001]], { filter: ['bandpass', 420 + this.random() * 500, 1.8], gain: 0.42, delay: i * 0.17 + this.random() * 0.04 });
    }
  }

  // Three notes with the lips closed.
  hum(pitch) {
    this.voice([[0, pitch, 0.5], [0.08, pitch, 1], [0.34, pitch, 0.8], [0.42, pitch * 1.26, 1], [0.74, pitch * 1.26, 0.8], [0.82, pitch * 1.12, 1], [1.45, pitch * 1.12, 0.0001]], { type: 'triangle', filter: ['lowpass', 620, 0.7], gain: 0.2, vibrato: 5 });
  }

  // Speech from a computer that was built in 1983: every syllable just as long and just as calm.
  synthVoice(syllables, pitch) {
    for (let i = 0; i < syllables; i++) {
      const note = pitch * [1, 1.12, 1, 0.94][Math.floor(this.random() * 4)];
      this.voice([[0, note, 0.6], [0.02, note, 1], [0.13, note, 0.8], [0.155, note, 0.0001]], { type: 'square', filter: ['bandpass', 500 + this.random() * 900, 3.2], gain: 0.26, delay: i * 0.18 });
    }
  }

  broomSweeps(nearness) {
    this.burst({ filter: 'highpass', from: 1900, to: 3300, seconds: 0.26, attack: 0.08, gain: 0.05 * nearness });
  }

  bootOpens() {
    this.burst({ from: 1700, to: 700, q: 2, seconds: 0.05, gain: 0.3 });
    this.creak(0.12);
  }

  bootShuts() {
    this.burst({ filter: 'lowpass', from: 420, to: 70, seconds: 0.24, gain: 0.75, delay: 0.42 });
    this.burst({ from: 1900, to: 800, q: 2, seconds: 0.05, gain: 0.3, delay: 0.43 });
  }

  lightSwitch() {
    this.burst({ filter: 'highpass', from: 2600, to: 1400, seconds: 0.03, gain: 0.35 });
    this.burst({ from: 380, to: 220, q: 2, seconds: 0.05, gain: 0.3, delay: 0.015 });
  }

  sweetLands() {
    this.burst({ filter: 'lowpass', from: 1400, to: 500, seconds: 0.08, gain: 0.3 });
    for (const [i, note] of [1568, 2093, 2637].entries()) this.voice([[0, note, 1], [0.35, note, 0.0001]], { type: 'sine', gain: 0.07, wet: true, delay: 0.06 + i * 0.09 });
  }

  giggle(delay = 0) {
    for (let i = 0; i < 6; i++) {
      const note = 1250 - i * 85 + this.random() * 120;
      this.voice([[0, note, 0.3], [0.04, note * 1.28, 1], [0.11, note * 0.9, 0.0001]], { type: 'triangle', filter: ['bandpass', 1900, 0.8], gain: 0.20, wet: true, delay: delay + i * 0.13 });
    }
  }

  // Two long breaths in, and all of it out at once.
  sneeze(strength = 1) {
    this.voice([[0, 205, 0.7], [0.03, 260, 1], [0.13, 170, 0.0001]], { filter: ['bandpass', 1100, 1.2], gain: 0.30 * strength, wet: true });
    this.burst({ filter: 'highpass', from: 3800, to: 1400, seconds: 0.34, attack: 0.012, gain: 0.32 * strength, delay: 0.05 });
    this.burst({ filter: 'bandpass', from: 1500, to: 500, q: 0.9, seconds: 0.22, attack: 0.01, gain: 0.22 * strength, delay: 0.06 });
  }

  // Lips that were shut for too long, and what was behind them.
  burstOutLaughing() {
    this.burst({ filter: 'bandpass', from: 900, to: 2400, q: 0.8, seconds: 0.24, attack: 0.02, gain: 0.26 });
    for (let i = 0; i < 6; i++) {
      const [note, loud] = [226 - i * 11 + this.random() * 14, 0.34 - i * 0.04];
      this.voice([[0, note * 0.9, 0.5], [0.03, note * 1.16, 1], [0.12, note * 0.84, 0.0001]], { filter: ['bandpass', 780, 1.3], gain: loud, delay: 0.22 + i * 0.165 });
      this.burst({ filter: 'bandpass', from: 1700, to: 900, q: 0.7, seconds: 0.07, attack: 0.02, gain: loud * 0.22, delay: 0.18 + i * 0.165 });
    }
  }

  // A thumb on the lever: two quick turns of the little wheels under the dome.
  bicycleBell(strength = 1, delay = 0) {
    for (const start of [0, 0.34]) {
      for (let i = 0; i < 7; i++) {
        for (const [pitch, share] of [[2210, 1], [2965, 0.6], [5230, 0.25]]) this.voice([[0, pitch, 1], [0.05, pitch, 0.45], [0.34, pitch, 0.0001]], { type: 'sine', filter: ['highpass', 900, 0.5], gain: 0.05 * share * strength, wet: true, delay: delay + start + i * 0.034 });
      }
    }
  }

  // Two bells and a hammer in a hurry. It comes to an end like somebody has sat on it.
  alarmClock() {
    for (let i = 0; i < 34; i++) for (const [pitch, share] of [[i % 2 ? 2480 : 2690, 1], [i % 2 ? 4110 : 4390, 0.4]]) {
      this.voice([[0, pitch, 1], [0.03, pitch, 0.4], [0.16, pitch, 0.0001]], { type: 'sine', filter: ['highpass', 900, 0.5], gain: 0.045 * share, delay: i * 0.041 });
    }
    this.burst({ filter: 'lowpass', from: 500, to: 160, seconds: 0.09, gain: 0.3, delay: 1.42 });
  }

  // The bell under the shaft bow: a small one, cast rather than turned.
  bowBell(strength = 1) {
    const pitch = 1180 * (0.985 + this.random() * 0.03);
    for (const [ratio, share, seconds] of [[1, 1, 0.70], [2.02, 0.55, 0.42], [2.94, 0.34, 0.26], [4.3, 0.16, 0.12]]) this.voice([[0, pitch * ratio, 1], [0.03, pitch * ratio, 0.6], [seconds, pitch * ratio, 0.0001]], { type: 'sine', filter: ['highpass', 500, 0.5], gain: 0.085 * share * strength, wet: true });
  }

  hoofInSnow(strength = 1) {
    this.burst({ filter: 'lowpass', from: 420, to: 130, seconds: 0.075, gain: 0.34 * strength });
    this.burst({ filter: 'bandpass', from: 2600, to: 1700, q: 0.8, seconds: 0.06, gain: 0.07 * strength });
  }

  // Air through loose lips: a flutter of some twenty beats in a second.
  snort(strength = 1) {
    for (let i = 0; i < 9; i++) this.burst({ filter: 'bandpass', from: 700 - i * 25, to: 420, q: 0.9, seconds: 0.05, gain: 0.30 * strength * (1 - i / 11), delay: 0.05 + i * 0.048 });
    this.burst({ filter: 'lowpass', from: 1500, to: 500, seconds: 0.5, attack: 0.03, gain: 0.15 * strength });
  }

  // High at once, then down in a shake that gets slower.
  neigh(strength = 1) {
    const steps = [[0, 620, 0.2], [0.10, 1050, 1]];
    for (let i = 0; i < 16; i++) steps.push([0.18 + i * 0.062 + i * i * 0.0012, (i % 2 ? 1 : 0.86) * (1040 - i * 36), 1 - i * 0.045]);
    steps.push([1.65, 330, 0.0001]);
    for (const [shift, gain, type] of [[1, 0.20, 'sawtooth'], [0.5, 0.10, 'square']]) this.voice(steps.map(([at, note, level]) => [at, note * shift, level]), { type, filter: ['bandpass', 1350, 1.1], gain: gain * strength, wet: true });
    this.snort(0.5 * strength);
  }

  whisper(delay = 0) {
    for (let i = 0; i < 4; i++) this.burst({ from: 2300 - i * 260, to: 1500, q: 2.2, seconds: 0.26, attack: 0.08, gain: 0.10, delay: delay + i * 0.24 });
  }

  santaLaughs(delay = 0) {
    for (let i = 0; i < 3; i++) this.voice([[0, 96 - i * 7, 0.3], [0.07, 122 - i * 9, 1], [0.24, 92 - i * 8, 0.0001]], { filter: ['bandpass', 520, 1.1], gain: 0.85, delay: delay + i * 0.30 });
  }

  sleighBells(strength = 1) {
    for (let i = 0; i < 5; i++) {
      const note = 2350 + this.random() * 1500;
      this.voice([[0, note, 1], [0.05, note, 0.35], [0.22, note, 0.0001]], { type: 'sine', filter: ['highpass', 1200, 0.5], gain: (0.035 + this.random() * 0.03) * strength, wet: true, delay: this.random() * 0.13 });
    }
  }

  choir(voices) {
    for (const voice of voices) this.regilaul(voice, 0.03 * this.random(), [0.997, 1.003]);
  }

  regilaul(pitch = 1, delay = 0, singers = [0.994, 1, 1.009, 0.5]) {
    const tune = [294, 294, 330, 349, 330, 294, 262, 294, 349, 349, 330, 294, 330, 262, 294, 294];
    tune.forEach((note, i) => {
      for (const singer of singers) this.voice([[0, note * pitch * singer, 0.3], [0.05, note * pitch * singer, 1], [0.20, note * pitch * singer, 0.7], [0.27, note * pitch * singer, 0.0001]], { filter: ['bandpass', 720 * pitch, 1.1], gain: 0.10, vibrato: 3, delay: delay + i * 0.27 + this.random() * 0.02 });
    });
  }

  bleat(delay = 0) {
    this.voice([[0, 300, 0.3], [0.08, 410, 1], [0.55, 385, 0.9], [0.75, 300, 0.0001]], { filter: ['bandpass', 1050, 1.3], gain: 0.5, vibrato: 38, delay });
  }

  clack() {
    this.burst({ from: 1500, to: 850, q: 3.5, seconds: 0.045, gain: 0.35 });
  }

  crackle() {
    this.burst({ from: this.random.range(1400, 4200), q: 5, seconds: 0.03 + this.random() * 0.05, gain: 0.05 + this.random() * 0.10 });
  }

  bite() {
    for (let i = 0; i < 4; i++) for (const lag of [0, 0.025, 0.06]) this.burst({ from: this.random.range(900, 2600), q: 2.4, seconds: 0.05, gain: 0.16 - i * 0.025, delay: i * 0.27 + lag });
  }

  sparkle(gain) {
    this.burst({ filter: 'highpass', from: this.random.range(3200, 7000), seconds: 0.02 + this.random() * 0.03, gain: gain * (0.3 + this.random() * 0.7) });
  }

  // A small one of brass, over a bar.
  barBell(delay = 0) {
    for (const [ratio, level, decay] of [[1, 1, 1.5], [2.4, 0.55, 0.9], [3.9, 0.3, 0.5], [5.4, 0.16, 0.25]]) this.voice([[0, 1180 * ratio, level], [decay, 1180 * ratio, 0.0001]], { type: 'sine', filter: ['highpass', 500, 0.5], gain: 0.10, wet: true, delay });
  }

  scratch() {
    this.burst({ filter: 'bandpass', from: 3400, to: 5200, q: 3, seconds: 0.26, attack: 0.03, gain: 0.10 });
  }

  glass(delay = 0) {
    for (const [ratio, level] of [[1, 1], [2.32, 0.5], [4.25, 0.25]]) this.voice([[0, 2150 * ratio, level], [0.28 / ratio, 2150 * ratio, 0.0001]], { type: 'sine', filter: ['highpass', 1200, 0.5], gain: 0.07, wet: true, delay: delay + this.random() * 0.02 });
  }

  // Fired clay without a crack in it. With one it would only say "tock".
  bowlRings(strength = 1) {
    const pitch = 0.97 + this.random() * 0.06;
    for (const [note, level, seconds] of [[930, 1, 0.34], [2380, 0.42, 0.16], [4050, 0.20, 0.08]]) this.voice([[0, note * pitch, level], [seconds, note * pitch, 0.0001]], { type: 'sine', filter: ['lowpass', 6000, 0.5], gain: 0.14 * strength, wet: true });
    this.burst({ from: 1700, to: 1100, q: 1.4, seconds: 0.025, gain: 0.16 * strength });
  }

  card(delay = 0) {
    this.burst({ filter: 'highpass', from: 2400, to: 900, q: 0.6, seconds: 0.045, gain: 0.13, delay });
    this.burst({ from: 420, to: 240, q: 1.2, seconds: 0.05, gain: 0.12, delay: delay + 0.012 });
  }

  slideCards() {
    this.burst({ filter: 'highpass', from: 1500, to: 3400, q: 0.6, seconds: 0.22, attack: 0.05, gain: 0.07 });
  }

  riffle() {
    for (let i = 0; i < 26; i++) this.burst({ filter: 'highpass', from: 2000 + this.random() * 1200, q: 0.8, seconds: 0.02, gain: 0.07, delay: i * 0.021 + (i > 12 ? 0.22 : 0) });
  }

  // Tickets tumbling round in the drum of a washing machine.
  raffleDrum(seconds) {
    for (let delay = 0.15; delay < seconds; delay += this.random.range(0.035, 0.075)) this.burst({ filter: 'highpass', from: this.random.range(1800, 3600), q: 0.8, seconds: 0.035, gain: this.random.range(0.02, 0.07), delay });
    for (let turn = 0; turn < seconds / 1.37; turn++) {
      this.burst({ from: 240, to: 170, q: 2.5, seconds: 0.4, attack: 0.12, gain: 0.10, delay: turn * 1.37 });
      this.voice([[0, 610, 0.3], [0.09, 760, 1], [0.2, 640, 0.0001]], { filter: ['bandpass', 1500, 7], gain: 0.10, delay: 0.3 + turn * 1.37 });
    }
  }

  // Old rings on an iron rod. share: how much of the way.
  curtainRings(share) {
    const seconds = 0.35 + share * 1.1;
    this.burst({ from: 620, to: 420, q: 0.9, seconds, attack: 0.08, gain: 0.13 });
    for (let delay = 0.05; delay < seconds; delay += this.random.range(0.03, 0.08)) this.voice([[0, this.random.range(2100, 3300), 1], [0.03, 2300, 0.4], [0.07, 2100, 0.0001]], { type: 'triangle', filter: ['bandpass', 2700, 3], gain: 0.05, delay });
  }

  // Warms up, then roars, and never quite sounds like the real thing.
  tinThunder() {
    for (let i = 0; i < 9; i++) this.voice([[0, 88 + this.random() * 40, 0.4], [0.10, 128 + this.random() * 60, 1], [0.42, 70, 0.0001]], { filter: ['bandpass', 420 + this.random() * 500, 2.2], gain: 0.34 * (1 - i * 0.07), vibrato: 14, delay: i * 0.13 });
    this.burst({ from: 340, to: 120, q: 0.6, seconds: 2.4, attack: 0.18, gain: 0.55 });
    this.burst({ from: 1900, to: 700, q: 3.5, seconds: 1.5, attack: 0.10, gain: 0.12 });
  }

  // Slats against sailcloth: the faster, the higher.
  windMachine() {
    for (const [delay, from, to] of [[0, 380, 900], [0.9, 860, 520], [1.7, 560, 980], [2.5, 900, 300]]) this.burst({ from, to, q: 4.5, seconds: 1.4, attack: 0.45, gain: 0.30, delay });
    for (let i = 0; i < 34; i++) this.burst({ from: 1500, to: 900, q: 1.5, seconds: 0.03, gain: 0.03, delay: 0.1 + i * 0.09 });
  }

  // A sack of paper, emptied over somebody.
  paperSnow() {
    this.burst({ filter: 'highpass', from: 2600, to: 1700, seconds: 0.9, attack: 0.12, gain: 0.10 });
    for (let i = 0; i < 20; i++) this.burst({ filter: 'highpass', from: 3000 + this.random() * 1500, q: 0.8, seconds: 0.03, gain: 0.03, delay: 0.3 + i * 0.09 });
  }

  stampThud() {
    this.burst({ filter: 'lowpass', from: 420, to: 90, seconds: 0.13, gain: 0.55 });
    this.burst({ from: 1500, to: 700, q: 1.2, seconds: 0.03, gain: 0.14 });
  }

  // Two pairs of hands, not quite together.
  applause() {
    for (let i = 0; i < 7; i++) for (const [from, gain, beat] of [[1300, 0.16, 0.36], [620, 0.13, 0.38]]) this.burst({ from, to: from * 0.8, q: 1.4, seconds: 0.05, gain: gain * (1 - i * 0.08), delay: 0.25 + i * beat + this.random() * 0.04 });
  }

  // Two bare hands.
  clapHands(delay, into) {
    this.burst({ from: 1500, to: 1100, q: 1.5, seconds: 0.045, gain: 0.32, delay, into });
    this.burst({ from: 640, to: 480, q: 1.3, seconds: 0.05, gain: 0.24, delay, into });
  }

  // Two in mittens only ever go "poff".
  clapMittens() {
    this.burst({ filter: 'lowpass', from: 820, to: 240, seconds: 0.09, gain: 0.55 });
  }

  // A heel on a wooden floor.
  tapFoot(delay, into) {
    this.burst({ filter: 'lowpass', from: 420, to: 90, seconds: 0.10, gain: 0.89, delay, into });
    this.burst({ from: 1100, to: 700, q: 2, seconds: 0.025, gain: 0.11, delay, into });
  }

  slideGlass() {
    this.burst({ filter: 'bandpass', from: 1500, to: 700, q: 1.8, seconds: 0.5, attack: 0.03, gain: 0.10 });
  }

  swallow() {
    for (let i = 0; i < 3; i++) this.voice([[0, 190, 0.3], [0.05, 120, 1], [0.12, 210, 0.0001]], { type: 'sine', filter: ['lowpass', 700, 1], gain: 0.22, delay: 0.1 + i * 0.34 });
  }

  // Indoors the night is only a draught at the door.
  stayIndoors() {
    if (!this.context) return;
    const now = this.context.currentTime;
    this.hearBus(0, 0);
    for (const { gain } of [this.engine, this.engine.breath, this.snow, this.crunch, this.slide, this.rush]) gain.gain.setTargetAtTime(0, now, 0.12);
    this.wind.gain.gain.setTargetAtTime(0.010, now, 0.3);
    this.scheduleMusic();
  }

  coins(cents) {
    const pieces = Math.min(5, 1 + Math.ceil(cents / 25));
    for (let i = 0; i < pieces; i++) {
      const pitch = 3900 + ((i * 1370) % 1500);
      const delay = i * 0.075 + (i % 2) * 0.03;
      this.voice([[0, pitch, 1], [0.05, pitch, 0.35], [0.22, pitch, 0.0001]], { type: 'sine', filter: ['highpass', 1500, 0.5], gain: 0.05, delay });
      this.voice([[0, pitch * 1.52, 1], [0.10, pitch * 1.52, 0.0001]], { type: 'sine', filter: ['highpass', 1500, 0.5], gain: 0.03, delay });
    }
  }

  wrapper(delay = 0) {
    for (let i = 0; i < 4; i++) this.burst({ filter: 'highpass', from: 3200 + i * 500, to: 5200, seconds: 0.05 + i * 0.012, gain: 0.10, delay: delay + i * 0.085 });
  }

  slosh() {
    this.burst({ from: 700, to: 300, q: 1.6, seconds: 0.28, attack: 0.05, gain: 0.35 });
    this.burst({ from: 1500, to: 900, q: 2.5, seconds: 0.12, gain: 0.16, delay: 0.14 });
  }

  update(car) {
    if (!this.context) return;
    const now = this.context.currentTime;
    const speed = Math.hypot(car.speed, car.lateral);
    const { within, revs } = engineOf(car);
    this.engine.rpm += (revs - this.engine.rpm) * 0.09;
    const firing = (this.engine.rpm / 60) * 2;
    this.engine.oscillators.forEach(({ osc, detune }) => osc.frequency.setTargetAtTime(firing * 0.5 * detune * this.carVoice.pitch, now, 0.03));
    this.engine.flutter.frequency.setTargetAtTime(firing * 0.25, now, 0.05);
    this.engine.muffler.frequency.setTargetAtTime((260 + this.engine.rpm * 0.11 + car.throttle * 520) * this.carVoice.brightness, now, 0.06);
    this.engine.gain.gain.setTargetAtTime(this.ignition * this.carVoice.loudness * (0.085 + car.throttle * 0.10 + within * 0.03), now, 0.08);
    this.engine.breath.filter.frequency.setTargetAtTime(220 + this.engine.rpm * 0.16, now, 0.06);
    this.engine.breath.gain.gain.setTargetAtTime(this.ignition * (0.012 + car.throttle * 0.03), now, 0.08);
    const rolling = clamp(speed / 14, 0, 1);
    this.snow.gain.gain.setTargetAtTime(rolling * (0.10 + car.offroad * 0.22), now, 0.07);
    this.snow.filter.frequency.setTargetAtTime(480 + speed * 55, now, 0.1);
    this.crunch.gain.gain.setTargetAtTime(clamp(speed / 3, 0, 1) * (1 - rolling * 0.6) * 0.030, now, 0.07);
    this.slide.gain.gain.setTargetAtTime(clamp(car.slip + (car.handbrake ? 0.3 : 0) + car.wheelSpin * 0.5, 0, 1) * clamp(speed / 5, 0.2, 1) * 0.30, now, 0.05);
    this.wind.gain.gain.setTargetAtTime((0.055 + 0.02 * Math.sin(now * 0.31) + 0.014 * Math.sin(now * 0.83)) * (1 + 0.8 * this.gale), now, 0.3);
    this.rush.gain.gain.setTargetAtTime(rolling * rolling * 0.05, now, 0.12);
    this.scheduleMusic();
  }

  suspend() {
    this.context?.suspend();
  }

  resume() {
    this.context?.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.8, this.context.currentTime, 0.04);
    return this.muted;
  }
}
