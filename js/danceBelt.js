import { STEPS_PER_BAR } from './danceSteps.js';
import { Weaving, stepsIn } from './weaving.js';

const THREADS_PER_STEP = 14;
const PIXELS_PER_THREAD = 2;
const LEAD = 420;
const FLASHES_FOR = 160;

const $ = (id) => document.getElementById(id);

// The belt that runs through its buckle in time with the music and says which hands are next, and the three hands to press.
export class DanceBelt {
  constructor(onClap) {
    this.panel = $('dance');
    this.strip = $('dance-belt');
    this.buckle = $('dance-buckle');
    this.weaving = new Weaving(this.strip, { thread: PIXELS_PER_THREAD, threadsPerStep: THREADS_PER_STEP });
    // Not a click: that comes only when the finger is lifted again.
    $('dance-hands').addEventListener('pointerdown', (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      event.preventDefault();
      onClap(button.dataset.sign);
    });
    $('dance-hands').addEventListener('click', (event) => event.detail === 0 && event.target.closest('button') && onClap(event.target.closest('button').dataset.sign));
  }

  // From the moment the chairs are pushed back: whoever speaks is near, so the words move out of their faces.
  rollOut() {
    document.body.classList.add('dancing');
  }

  rollUp() {
    this.hide();
    document.body.classList.remove('dancing');
  }

  show() {
    this.panel.classList.add('on');
  }

  hide() {
    this.panel.classList.remove('on');
  }

  warpUp(bars) {
    this.weaving.warpUp(stepsIn(bars.length), { before: LEAD, after: LEAD });
    bars.forEach(({ kind, signs }, i) => {
      const from = i * STEPS_PER_BAR;
      if (kind === 'yours') this.weaving.leaveOpen(from, STEPS_PER_BAR);
      if (kind === 'whirl') this.weaving.wave(from, STEPS_PER_BAR);
      if (kind === 'together') signs.forEach((sign, step) => sign !== '.' && this.weaving.sign(from + step, sign));
    });
  }

  runTo(step) {
    const threads = LEAD + step * THREADS_PER_STEP;
    this.strip.style.transform = `translate3d(calc(${-threads} * var(--thread)), 0, 0)`;
  }

  // Whatever was woven there before comes out first.
  weave(step, sign, how) {
    this.weaving.unpick(step);
    this.weaving.sign(step, sign, { isMine: how === 'own' });
    if (how !== 'due') this.flash(how);
  }

  // A thread that nobody pulled tight.
  leaveOut({ step, sign }) {
    this.weaving.unpick(step);
    this.weaving.sign(step, sign, { strength: 0.3 });
  }

  flash(how) {
    this.buckle.className = how;
    clearTimeout(this.fades);
    this.fades = setTimeout(() => { this.buckle.className = ''; }, FLASHES_FOR);
  }
}
