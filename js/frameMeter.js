import { recall, remember } from './storage.js';

const TELLS_EVERY = 1000;

// For whoever wants to know whether the phone keeps up on a long drive.
export class FrameMeter {
  constructor(label) {
    this.label = label;
    this.isShown = recall('frame-rate') === 'shown';
    this.startCounting();
  }

  get isShown() {
    return !this.label.hidden;
  }

  set isShown(isShown) {
    this.label.hidden = !isShown;
  }

  choose(choice) {
    remember('frame-rate', choice);
    this.isShown = choice === 'shown';
  }

  startCounting() {
    this.frames = 0;
    this.elapsed = 0;
    this.thinking = 0;
  }

  count({ elapsed, thinking }, sharpness) {
    this.frames += 1;
    this.elapsed += elapsed;
    this.thinking += thinking;
    if (this.elapsed < TELLS_EVERY) return;
    if (this.isShown) this.label.textContent = `${Math.round((1000 * this.frames) / this.elapsed)} a second, ${(this.thinking / this.frames).toFixed(0)} ms, ${Math.round(100 * sharpness)} %`;
    this.startCounting();
  }
}
