import { SYLLABLES } from './songs.js';

const THREAD = 3;
const COLUMN = 15;
const ACROSS = 19;
const MARGIN = 9;
// Room for a note that somebody holds.
const AFTER = 24;
const MIDDLE = (ACROSS - 1) / 2;
const LARGEST = 7;
const RING_EVERY = 3;
const LINEN = ['#ece3cc', '#e4dabf'];
const [EDGE, WRITTEN, SUNG, HELD] = ['#1d5a34', '#cfbb90', '#a3201f', '#c8891f'];

const $ = (id) => document.getElementById(id);
const sizeOf = (height) => 1 + Math.round(height * (LARGEST - 1));

// The song as it is embroidered: how loud each syllable is meant to be in pale thread, and how loud you had it sung in red. Also where the thumb goes.
export class SongScore {
  constructor() {
    [this.panel, this.pad, this.canvas, this.words, this.english] = ['song', 'song-pad', 'song-score', 'song-words', 'song-english'].map($);
    this.canvas.width = (2 * MARGIN + SYLLABLES * COLUMN + AFTER) * THREAD;
    this.canvas.height = ACROSS * THREAD;
    this.ctx = this.canvas.getContext('2d');
    this.syllables = Array.from({ length: SYLLABLES }, () => this.words.appendChild(document.createElement('span')));
  }

  show() {
    this.panel.classList.add('on');
  }

  hide() {
    this.panel.classList.remove('on', 'singing', 'inviting');
  }

  // Whoever has led once knows how.
  led() {
    this.panel.classList.add('led');
  }

  // Before the song there are no words, only a hand.
  onlyHand() {
    this.panel.classList.remove('singing');
  }

  // While somebody sings it to you the words are in green, and when it is your turn the stitches beckon.
  invite() {
    this.panel.classList.add('inviting');
  }

  write({ syllables, swell, english }) {
    this.panel.classList.add('singing', 'listening');
    for (const [i, span] of this.syllables.entries()) {
      span.textContent = syllables[i];
      span.className = syllables[i].endsWith('-') ? 'goes-on' : '';
    }
    this.english.textContent = english;
    this.rings = 0;
    this.stitched = { syllable: null, size: 0 };
    this.weaveLinen();
    swell.forEach((height, i) => this.motif(i, sizeOf(height), WRITTEN));
  }

  weaveLinen() {
    const long = this.canvas.width / THREAD;
    for (let x = 0; x < long; x++) for (let y = 0; y < ACROSS; y++) this.stitch(x, y, y === 0 || y === ACROSS - 1 ? EDGE : LINEN[(x + y) % 2]);
  }

  stitch(x, y, colour) {
    this.ctx.fillStyle = colour;
    this.ctx.fillRect(x * THREAD, y * THREAD, THREAD, THREAD);
  }

  middleOf(syllable) {
    return MARGIN + syllable * COLUMN + (COLUMN - 1) / 2;
  }

  // A lozenge with a hole for the light.
  motif(syllable, size, colour) {
    const centre = this.middleOf(syllable);
    for (let x = -size; x <= size; x++) for (let y = -size; y <= size; y++) {
      const out = Math.abs(x) + Math.abs(y);
      if (out <= size && (out !== 2 || size < 4)) this.stitch(centre + x, MIDDLE + y, colour);
    }
  }

  point(syllable) {
    for (const [i, span] of this.syllables.entries()) span.classList.toggle('now', i === syllable);
  }

  stitchIn(syllable, height) {
    this.panel.classList.remove('listening', 'inviting');
    const size = sizeOf(height);
    if (this.stitched.syllable === syllable && this.stitched.size === size) return;
    Object.assign(this.stitched, { syllable, size });
    this.motif(syllable, size, SUNG);
  }

  // One ring more round the last syllable for each second in which nobody breathes.
  hold(seconds) {
    while (this.rings < Math.floor(seconds)) this.ring(LARGEST + ++this.rings * RING_EVERY);
  }

  ring(size) {
    const centre = this.middleOf(SYLLABLES - 1);
    for (let y = 1 - MIDDLE; y < MIDDLE; y++) this.stitch(centre + size - Math.abs(y), MIDDLE + y, HELD);
  }
}
