const READING = { least: 2.4, perLetter: 0.052, most: 8 };

// People speaking one line after another. A tap or Enter goes on to the next line at once.
export class Talk {
  constructor({ game, sound }) {
    Object.assign(this, { game, sound });
    this.lines = [];
    this.speaker = null;
  }

  get isGoing() {
    return this.speaker !== null;
  }

  // Each line is said by one speaker: { name, pitch, person }.
  tell(lines, onEnd = () => {}) {
    this.stop();
    this.lines = [...lines];
    this.onEnd = onEnd;
    this.next();
  }

  next() {
    this.quieten();
    const line = this.lines.shift();
    if (!line) {
      const { onEnd } = this;
      this.speaker = null;
      onEnd();
      return;
    }
    const { by, says: [estonian, english], does } = line;
    const seconds = Math.min(READING.most, READING.least + english.length * READING.perLetter);
    this.speaker = by;
    this.endsAt = this.game.clock + seconds;
    this.quietAt = this.game.clock + Math.min(seconds - 0.8, 0.5 + estonian.length * 0.045);
    if (by.person?.expression) by.person.expression.isTalking = true;
    this.sound.mumble(Math.min(16, 3 + Math.round(estonian.length / 7)), by.pitch);
    this.game.say(`${by.name}: „${estonian}“`, `“${english}”`, seconds);
    does?.();
  }

  quieten() {
    if (this.speaker?.person?.expression) this.speaker.person.expression.isTalking = false;
  }

  // Somebody cuts in.
  interject(line) {
    this.lines.unshift(line);
    this.next();
  }

  hurry() {
    if (this.isGoing) this.next();
  }

  stop() {
    this.quieten();
    this.speaker = null;
    this.lines = [];
  }

  update() {
    if (!this.isGoing) return;
    if (this.game.clock > this.quietAt) this.quieten();
    if (this.game.clock > this.endsAt) this.next();
  }
}
