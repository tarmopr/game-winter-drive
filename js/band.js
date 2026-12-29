const TRILL = 0.032;

// The instruments of Radio Härmaküla. Each plays one bar at a given time.
export class Band {
  constructor(sound, speaker) {
    Object.assign(this, { sound, speaker, context: sound.context });
  }

  kannel({ notes, chord, beats }, at, beat) {
    for (const { start, length, frequency } of notes) this.string(frequency, at + start * beat, 0.9, 1.3 + length * 0.5);
    for (let i = 0; i < beats; i++) this.string(chord[i % chord.length], at + i * beat, i ? 0.34 : 0.7, i ? 1.2 : 2.6);
  }

  string(frequency, at, level, seconds) {
    const { context } = this;
    const out = context.createGain();
    out.gain.setValueAtTime(0.0001, at);
    out.gain.exponentialRampToValueAtTime(0.17 * level, at + 0.005);
    out.gain.exponentialRampToValueAtTime(0.0002, at + seconds);
    out.connect(this.speaker);
    for (const [ratio, share] of [[1, 1], [2.002, 0.5], [3.006, 0.26], [4.015, 0.13], [5.03, 0.07]]) this.oscillator('sine', frequency * ratio, at, seconds, share, out);
  }

  accordion({ notes, chord, beats }, at, beat) {
    for (const { start, length, frequency } of notes) this.reed(frequency, at + start * beat, length * beat * 0.94, 0.25);
    const [bass, ...upper] = chord;
    const strides = beats === 4 ? 2 : 1;
    for (let i = 0; i < beats; i += strides) {
      if (beats === 4 || !i) this.reed(bass * 2, at + i * beat, beat * 0.8, 0.17);
      const offbeat = beats === 4 ? i + 1 : i;
      if (beats === 4 || i) for (const note of upper) this.reed(note, at + offbeat * beat, beat * 0.5, 0.085);
    }
  }

  // The tune is squeezed out slowly over short, stern chords.
  tango({ notes, chord, beats }, at, beat) {
    for (const { start, length, frequency } of notes) this.reed(frequency, at + start * beat, length * beat * 0.97, 0.21);
    const [bass, ...upper] = chord;
    for (let i = 0; i < beats; i += 2) {
      this.reed(bass * 2, at + i * beat, beat * 0.7, i % 4 ? 0.12 : 0.18);
      for (const note of upper) this.string(note * 2, at + i * beat, 0.32, 0.22);
    }
    for (const note of upper) this.string(note * 2, at + (beats - 1) * beat, 0.24, 0.18);
  }

  reed(frequency, at, seconds, level) {
    const { context } = this;
    const out = context.createGain();
    out.gain.setValueAtTime(0.0001, at);
    out.gain.linearRampToValueAtTime(level, at + 0.03);
    out.gain.linearRampToValueAtTime(level * 0.82, at + seconds * 0.7);
    out.gain.linearRampToValueAtTime(0.0001, at + seconds);
    out.connect(this.speaker);
    this.oscillator('sawtooth', frequency * 0.9965, at, seconds, 0.55, out);
    this.oscillator('sawtooth', frequency * 1.0035, at, seconds, 0.55, out);
    this.oscillator('square', frequency * 2, at, seconds, 0.10, out);
  }

  oscillator(type, frequency, at, seconds, share, into) {
    const { context } = this;
    const source = context.createOscillator();
    const level = context.createGain();
    source.type = type;
    source.frequency.value = frequency;
    level.gain.value = share;
    source.connect(level).connect(into);
    source.start(at);
    source.stop(at + seconds + 0.02);
  }

  envelope(at, points) {
    const out = this.context.createGain();
    out.gain.setValueAtTime(0.0001, at);
    for (const [after, level] of points) out.gain.linearRampToValueAtTime(level, at + after);
    out.connect(this.speaker);
    return out;
  }

  shaped(type, frequency, q, into) {
    const stage = this.context.createBiquadFilter();
    stage.type = type;
    stage.frequency.value = frequency;
    stage.Q.value = q;
    stage.connect(into);
    return stage;
  }

  // Slides up into the note, and trembles once it is held.
  singing(type, frequency, at, seconds, share, into, { rate, depth, from = 0.985 }) {
    const { context } = this;
    const source = context.createOscillator();
    const tremble = context.createOscillator();
    const width = context.createGain();
    const level = context.createGain();
    source.type = type;
    source.frequency.setValueAtTime(frequency * from, at);
    source.frequency.linearRampToValueAtTime(frequency, at + 0.05);
    tremble.frequency.value = rate;
    width.gain.setValueAtTime(0, at + 0.10);
    width.gain.linearRampToValueAtTime(frequency * depth, at + 0.35);
    tremble.connect(width).connect(source.frequency);
    level.gain.value = share;
    source.connect(level).connect(into);
    for (const part of [source, tremble]) {
      part.start(at);
      part.stop(at + seconds + 0.05);
    }
  }

  fiddle({ notes, chord, beats }, at, beat) {
    for (const { start, length, frequency } of notes) {
      const seconds = length * beat;
      const bow = this.envelope(at + start * beat, [[0.035, 0.20], [seconds * 0.5, 0.17], [seconds * 0.93, 0.13], [seconds, 0.0001]]);
      const body = this.shaped('peaking', 1150, 1.2, this.shaped('lowpass', 3000, 0.6, bow));
      body.gain.value = 5;
      this.singing('sawtooth', frequency, at + start * beat, seconds, 0.8, body, { rate: 5.6, depth: 0.007 });
      if (!start) this.singing('sawtooth', chord[1], at, seconds, 0.30, body, { rate: 5, depth: 0.003 });
    }
    for (let i = 0; i < beats; i += 2) this.string(chord[(i / 2) % chord.length], at + i * beat, i ? 0.42 : 0.7, 0.55);
  }

  // One steel tongue on one note; the mouth picks the tune out of its overtones.
  jawHarp({ notes, chord, beats }, at, beat) {
    const drone = chord[0] / 2;
    const twang = (when, seconds, overtone, level) => {
      const out = this.envelope(when, [[0.004, level], [seconds * 0.35, level * 0.45], [seconds, 0.0001]]);
      const mouth = this.shaped('bandpass', overtone * 0.72, 9, out);
      mouth.frequency.setValueAtTime(overtone * 0.72, when);
      mouth.frequency.exponentialRampToValueAtTime(overtone, when + 0.055);
      this.oscillator('sawtooth', drone, when, seconds, 3.4, mouth);
      this.oscillator('square', drone * 2, when, seconds, 0.10, out);
    };
    for (const { start, length, frequency } of notes) twang(at + start * beat, Math.min(0.7, length * beat * 1.5), frequency, 0.80);
    for (let i = 1; i < beats; i += 2) twang(at + i * beat, beat * 0.9, drone * 6, 0.16);
  }

  humming({ notes, chord, beats }, at, beat) {
    const sing = (frequency, when, seconds, level, rate) => {
      const breath = this.envelope(when, [[0.13, level], [seconds * 0.75, level * 0.85], [seconds * 1.02, 0.0001]]);
      const nose = this.shaped('lowpass', 950, 0.8, breath);
      this.singing('triangle', frequency * 0.997, when, seconds, 0.8, nose, { rate, depth: 0.006, from: 0.97 });
      this.singing('sawtooth', frequency * 1.004, when, seconds, 0.22, nose, { rate: rate * 1.13, depth: 0.007, from: 0.965 });
    };
    for (const { start, length, frequency } of notes) sing(frequency, at + start * beat, length * beat, 0.24, 4.9);
    chord.forEach((frequency, i) => sing(i ? frequency : frequency * 2, at + 0.015 * i, beats * beat, i ? 0.12 : 0.17, 4.2 + i * 0.4));
  }

  synthesizer({ notes, chord, beats }, at, beat) {
    for (const { start, length, frequency } of notes) {
      const seconds = length * beat;
      for (const [echo, level] of [[0, 0.17], [beat * 1.5, 0.055], [beat * 3, 0.022]]) {
        const out = this.envelope(at + start * beat + echo, [[0.006, level], [0.10, level * 0.6], [seconds, 0.0001]]);
        const sweep = this.shaped('lowpass', 2600, 5, out);
        sweep.frequency.setValueAtTime(3300, at + start * beat + echo);
        sweep.frequency.exponentialRampToValueAtTime(900, at + start * beat + echo + seconds);
        this.oscillator('sawtooth', frequency * 0.994, at + start * beat + echo, seconds, 0.6, sweep);
        this.oscillator('sawtooth', frequency * 1.006, at + start * beat + echo, seconds, 0.6, sweep);
      }
    }
    const from = at - this.context.currentTime;
    for (let i = 0; i < beats; i++) {
      const when = at + i * beat;
      const bass = this.envelope(when, [[0.005, 0.24], [beat * 0.8, 0.0001]]);
      this.oscillator('square', chord[0] * (i % 2 ? 4 : 2), when, beat * 0.85, 0.55, bass);
      if (i % 2) {
        this.sound.burst({ filter: 'highpass', from: 7000, seconds: 0.05, gain: 0.07, delay: from + i * beat, into: this.speaker });
        for (const note of chord.slice(1)) this.oscillator('sawtooth', note, when, beat * 0.45, 0.05, this.envelope(when, [[0.004, 0.8], [beat * 0.5, 0.0001]]));
      } else {
        const drum = this.envelope(when, [[0.002, 0.45], [0.13, 0.0001]]);
        const skin = this.context.createOscillator();
        skin.frequency.setValueAtTime(420, when);
        skin.frequency.exponentialRampToValueAtTime(110, when + 0.09);
        skin.connect(drum);
        skin.start(when);
        skin.stop(when + 0.15);
      }
      if (i % 4 === 2) this.sound.burst({ from: 1900, to: 1500, q: 0.8, seconds: 0.13, gain: 0.34, delay: from + i * beat, into: this.speaker });
    }
  }

  // A seal's stomach full of air never pauses for breath, so notes are told apart by a flick upwards.
  bagpipe({ notes, chord, beats }, at, beat) {
    const pipe = (frequency, when, seconds, level) => {
      const out = this.envelope(when, [[0.008, level], [seconds, level], [seconds + 0.012, 0.0001]]);
      const horn = this.shaped('peaking', 1500, 1.6, out);
      horn.gain.value = 9;
      this.oscillator('square', frequency, when, seconds + 0.012, 0.32, horn);
      this.oscillator('sawtooth', frequency * 1.002, when, seconds + 0.012, 0.36, horn);
    };
    for (const { start, length, frequency } of notes) {
      const when = at + start * beat;
      pipe(frequency * 1.498, when, TRILL, 0.10);
      pipe(frequency, when + TRILL, length * beat - TRILL, 0.17);
    }
    for (const frequency of [chord[0] * 2, chord[0] * 3]) pipe(frequency * 1.003, at, beats * beat, 0.055);
  }
}
