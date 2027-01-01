import { Band } from './band.js';

const LOUD = 0.62;
const FADES_IN = 0.08;
const KEEPS_QUIET = 6;
// A frame that took too long counts for less than it lasted. So much may the dancers be behind the music before they catch up.
const BEHIND = 0.06;
const LATEST = 0.3;

// What is heard of the dance: an accordion, a foot that counts, and everybody's hands.
export class DanceMusic {
  constructor(sound) {
    this.sound = sound;
    this.startedAt = null;
  }

  // The sound of the game starts with the first tap, so there may be none yet.
  get band() {
    const { context, master } = this.sound;
    if (!context) return null;
    if (!this.playing) {
      this.volume = context.createGain();
      this.volume.connect(master);
      this.playing = new Band(this.sound, this.volume);
    }
    return this.playing;
  }

  // time: how far the round is at this moment.
  begin(time) {
    if (!this.band) return;
    this.startedAt = this.sound.context.currentTime - time;
    this.fadeTo(LOUD);
  }

  // Headphones without a wire are late, so everything sets off that much earlier.
  get lag() {
    return Math.min(this.sound.context?.outputLatency || 0, LATEST);
  }

  // Where the round is by the music, if that is further on.
  keepUp(time) {
    if (this.startedAt === null) return time;
    const played = this.sound.context.currentTime - this.startedAt;
    return played - time > BEHIND ? played : time;
  }

  // Whatever has been put on the music stand already falls silent too.
  stop() {
    this.startedAt = null;
    if (this.playing) this.fadeTo(0);
  }

  fadeTo(level) {
    this.volume.gain.setTargetAtTime(level, this.sound.context.currentTime, FADES_IN);
  }

  in(after) {
    return Math.max(0, after - this.lag);
  }

  countIn(after, beat) {
    for (const step of [0, 2]) this.sound.tapFoot(this.in(after + step * beat), this.volume);
  }

  play(bar, after, beat) {
    const { band, sound } = this;
    sound.hushMusic(KEEPS_QUIET);
    band?.accordion(bar, sound.context.currentTime + this.in(after), beat);
  }

  clap(after) {
    this.sound.clapHands(this.in(after), this.volume);
  }
}
