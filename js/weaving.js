import { NOTHING, STEPS_PER_BAR } from './danceSteps.js';

// A woven belt, thread by thread: red and green edges, and the signs of a dance between them.
const MOTIF = 13;
const EDGE = 5;
const THREADS_ACROSS = MOTIF + 2 * EDGE;
const EDGES = ['#1d5a34', '#1d5a34', '#e9dfc4', '#a3201f', '#d9a02c'];
const LINEN = ['#ece3cc', '#e2d7bb'];
const SPARE = ['#f6dc93', '#edcf7e'];
const MIDDLE = (MOTIF - 1) / 2;
const MINE = '#2a4f9a';

const arrow = (x, y) => [0, 1, 2].includes(x - Math.abs(y - MIDDLE)) || [6, 7].includes(x - Math.abs(y - MIDDLE));
const lozenge = (x, y) => {
  const out = Math.abs(x - MIDDLE) + Math.abs(y - MIDDLE);
  return out < 2 || out === 4 || out === 5 || out === 6;
};
const MOTIFS = {
  '<': { isWoven: arrow, tint: '#b3201f' },
  '>': { isWoven: (x, y) => arrow(MOTIF - 1 - x, y), tint: '#1f6a3c' },
  o: { isWoven: lozenge, tint: '#b8540f' },
};
// A running wave, for whoever turns round.
const wave = (x, y) => Math.abs(y - MIDDLE - 4 * Math.sin((x / 14) * Math.PI * 2)) < 1.1;

export class Weaving {
  constructor(canvas, { thread, threadsPerStep }) {
    Object.assign(this, { canvas, thread, threadsPerStep, ctx: canvas.getContext('2d') });
  }

  // Threads for so many steps, and some before and after them.
  warpUp(steps, { before = 0, after = 0 } = {}) {
    this.before = before;
    this.open = [];
    this.long = before + steps * this.threadsPerStep + after;
    this.canvas.width = this.long * this.thread;
    this.canvas.height = THREADS_ACROSS * this.thread;
    for (let x = 0; x < this.long; x++) for (let y = 0; y < THREADS_ACROSS; y++) this.knot(x, y, this.groundAt(x, y));
  }

  knot(x, y, colour) {
    const { ctx, thread } = this;
    ctx.fillStyle = colour;
    ctx.fillRect(x * thread, y * thread, thread, thread);
  }

  groundAt(x, y) {
    const fromEdge = Math.min(y, THREADS_ACROSS - 1 - y);
    if (fromEdge >= EDGE) return (this.open.some(({ from, to }) => x >= from && x < to) ? SPARE : LINEN)[(x + y) % 2];
    return fromEdge === 2 && x % 4 < 2 ? EDGES[3] : EDGES[fromEdge];
  }

  // Left open for somebody to fill.
  leaveOpen(step, steps) {
    const from = this.before + step * this.threadsPerStep - Math.floor(this.threadsPerStep / 2);
    const to = from + steps * this.threadsPerStep;
    this.open.push({ from, to });
    this.lay(from, to);
  }

  wave(step, steps) {
    const from = this.before + step * this.threadsPerStep;
    for (let x = 0; x < steps * this.threadsPerStep; x++) for (let y = 0; y < MOTIF; y++) if (wave(x, y)) this.knot(from + x, y + EDGE, '#a3201f');
  }

  // strength: how firmly it has been pulled tight.
  sign(step, sign, { strength = 1, isMine = false } = {}) {
    const { isWoven, tint } = MOTIFS[sign];
    const from = this.before + Math.round(step * this.threadsPerStep) - Math.floor(MOTIF / 2);
    this.ctx.globalAlpha = strength;
    for (let x = 0; x < MOTIF; x++) for (let y = 0; y < MOTIF; y++) if (isWoven(x, y)) this.knot(from + x, y + EDGE, isMine ? MINE : tint);
    this.ctx.globalAlpha = 1;
  }

  unpick(step) {
    const from = this.before + step * this.threadsPerStep - Math.floor(MOTIF / 2);
    this.lay(from, from + MOTIF);
  }

  lay(from, to) {
    for (let x = from; x < to; x++) for (let y = EDGE; y < THREADS_ACROSS - EDGE; y++) this.knot(x, y, this.groundAt(x, y));
  }

  // One figure over and over, as on a real belt.
  repeat(figure, steps) {
    this.warpUp(steps, { before: Math.floor(this.threadsPerStep / 2) });
    for (let step = 0; step < steps; step++) {
      const sign = figure[step % figure.length];
      if (sign !== NOTHING) this.sign(step, sign);
    }
  }
}

export const stepsIn = (bars) => bars * STEPS_PER_BAR;
