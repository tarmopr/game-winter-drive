import { clamp, makeRandom } from './util.js';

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

export class SoundScape {
  constructor() {
    this.muted = false;
    this.musicOn = true;
    this.random = makeRandom(77);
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
    if (!this.musicOn || context.currentTime + 1.2 < this.nextPhraseAt) return;
    const at = Math.max(this.nextPhraseAt, context.currentTime + 0.05);
    const index = this.phrase % PHRASES.length;
    for (const [beat, note] of PHRASES[index]) this.pluck(KANNEL_SCALE[note] * 1.0, at + beat * BEAT + this.random() * 0.016, 0.55 + this.random() * 0.3);
    this.pluck(KANNEL_SCALE[BASS[index]] / 2, at, 0.62, 3.6);
    this.pluck((KANNEL_SCALE[BASS[index]] / 2) * 1.5, at + BEAT * 4, 0.34, 3.2);
    this.phrase++;
    this.nextPhraseAt = at + BEAT * 8 + (this.phrase % PHRASES.length === 0 ? 7 + this.random() * 6 : 0);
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

  thump(strength) {
    if (!this.context) return;
    const { context } = this;
    const t = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(90, t + 0.22);
    const g = context.createGain();
    g.gain.setValueAtTime(clamp(strength * 0.22, 0.05, 0.9), t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.3);
    source.connect(filter).connect(g).connect(this.master);
    source.start(t, this.random() * 2, 0.35);
  }

  update(car) {
    if (!this.context) return;
    const now = this.context.currentTime;
    const speed = Math.hypot(car.speed, car.lateral);
    const wheel = Math.abs(car.wheelSpeed ?? car.speed);
    const gears = [0, 4.6, 8.6, 13.2, 30];
    let gear = 0;
    while (gear < 3 && wheel > gears[gear + 1]) gear++;
    const within = clamp((wheel - gears[gear] * 0.55) / (gears[gear + 1] - gears[gear] * 0.55), 0, 1);
    const target = 860 + within * 2900 + car.throttle * 500;
    this.engine.rpm += (target - this.engine.rpm) * 0.09;
    const firing = (this.engine.rpm / 60) * 2;
    this.engine.oscillators.forEach(({ osc, detune }) => osc.frequency.setTargetAtTime(firing * 0.5 * detune, now, 0.03));
    this.engine.flutter.frequency.setTargetAtTime(firing * 0.25, now, 0.05);
    this.engine.muffler.frequency.setTargetAtTime(260 + this.engine.rpm * 0.11 + car.throttle * 520, now, 0.06);
    this.engine.gain.gain.setTargetAtTime(0.085 + car.throttle * 0.10 + within * 0.03, now, 0.08);
    this.engine.breath.filter.frequency.setTargetAtTime(220 + this.engine.rpm * 0.16, now, 0.06);
    this.engine.breath.gain.gain.setTargetAtTime(0.012 + car.throttle * 0.03, now, 0.08);
    const rolling = clamp(speed / 14, 0, 1);
    this.snow.gain.gain.setTargetAtTime(rolling * (0.10 + car.offroad * 0.22), now, 0.07);
    this.snow.filter.frequency.setTargetAtTime(480 + speed * 55, now, 0.1);
    this.crunch.gain.gain.setTargetAtTime(clamp(speed / 3, 0, 1) * (1 - rolling * 0.6) * 0.030, now, 0.07);
    this.slide.gain.gain.setTargetAtTime(clamp(car.slip + (car.handbrake ? 0.3 : 0) + car.wheelSpin * 0.5, 0, 1) * clamp(speed / 5, 0.2, 1) * 0.30, now, 0.05);
    this.wind.gain.gain.setTargetAtTime(0.055 + 0.02 * Math.sin(now * 0.31) + 0.014 * Math.sin(now * 0.83), now, 0.3);
    this.rush.gain.gain.setTargetAtTime(rolling * rolling * 0.05, now, 0.12);
    this.scheduleMusic();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.8, this.context.currentTime, 0.04);
    return this.muted;
  }
}
