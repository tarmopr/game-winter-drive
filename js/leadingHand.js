import { clamp } from './util.js';

const AT_FIRST = 0.5;
const KEYS_MOVE = 1.1;
// How far a thumb travels from the softest to the loudest, as a share of the screen.
const REACH = { share: 0.42, least: 130 };
const PAD = { button: 0, stick: 1, moves: 1.4, still: 0.12 };

// The hand that leads: up as long as somebody presses, and as high as they move it. A thumb begins in the middle wherever it lands.
export class LeadingHand {
  constructor(village, pad) {
    Object.assign(this, { village, pointer: null, isUp: false, hasRisen: false, height: AT_FIRST });
    pad.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      pad.setPointerCapture(event.pointerId);
      this.pointer = { id: event.pointerId, from: event.clientY };
      this.height = AT_FIRST;
    });
    pad.addEventListener('pointermove', ({ pointerId, clientY }) => {
      if (this.pointer?.id !== pointerId) return;
      this.height = clamp(AT_FIRST + (this.pointer.from - clientY) / Math.max(REACH.least, REACH.share * innerHeight), 0, 1);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(type, ({ pointerId }) => this.pointer?.id === pointerId && this.letGo());
  }

  letGo() {
    this.pointer = null;
  }

  update(dt) {
    const { keys, pad } = this.village;
    const goesUp = keys.has('up');
    const goesDown = keys.has('down');
    const wasUp = this.isUp;
    this.isUp = this.pointer !== null || keys.has('hand') || goesUp || goesDown || Boolean(pad?.buttons[PAD.button].pressed);
    this.hasRisen = this.isUp && !wasUp;
    if (this.hasRisen && !this.pointer) this.height = AT_FIRST;
    const tilt = pad ? -pad.axes[PAD.stick] : 0;
    const moves = (goesUp - goesDown) * KEYS_MOVE + (Math.abs(tilt) > PAD.still ? tilt * PAD.moves : 0);
    this.height = clamp(this.height + moves * dt, 0, 1);
  }
}
