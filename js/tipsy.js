import { damp, smoothstep } from './util.js';

const PER_CENT_INDOORS = 0.064;
const STRONGEST = 0.9;
const FADES_OVER = 24;
const COMES_ON = 1.4;

const prefersStillness = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (id) => document.getElementById(id);

// What a beer does to the view, and how long until it has worn off.
export class Tipsy {
  constructor({ post, chauffeur, indoors }) {
    Object.assign(this, { post, chauffeur, indoors });
    this.amount = 0;
    this.phase = 0;
    this.shown = null;
  }

  get wanted() {
    if (this.indoors.isAway) return Math.min(STRONGEST, (this.indoors.host?.drunk ?? 0) * PER_CENT_INDOORS);
    return STRONGEST * smoothstep(0, FADES_OVER, this.chauffeur.secondsToSober);
  }

  update(dt) {
    this.amount = damp(this.amount, this.wanted, COMES_ON, dt);
    if (this.amount < 0.002) this.amount = 0;
    if (!prefersStillness.matches) this.phase += dt;
    this.post.blurSight(this.amount, this.phase);
    this.count();
  }

  clearUp() {
    this.amount = 0;
    this.post.blurSight(0, this.phase);
    this.count();
  }

  count() {
    const left = this.indoors.isAway ? 0 : Math.ceil(this.chauffeur.secondsToSober);
    if (left === this.shown) return;
    this.shown = left;
    document.body.classList.toggle('tipsy', left > 0);
    if (!left) return;
    $('tipsy-et').textContent = `Kaine ${left} s pärast`;
    $('tipsy-en').textContent = `Sober in ${left} s. Muri drives.`;
    $('tipsy').style.setProperty('--left', left / this.chauffeur.soberingUpTakes);
  }
}
