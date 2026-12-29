const FRAMES_PER_VERDICT = 75;
const SMOOTH = 17.8;
const SMALLEST = 0.5;
const RAISE = 1.12;
const FIRST_PATIENCE = 12;
const LONGEST_PATIENCE = 96;
const CONVINCED_AFTER = 2;
const SOFT = 0.75;
const SIMPLER_TREES = 0.5;

// Finds the largest picture the graphics card can draw smoothly. Trees get simpler before the picture gets soft. A slow moment costs sharpness only until the game has run smoothly for a while.
export class ResolutionGuide {
  constructor() {
    this.frames = 0;
    this.sum = 0;
    this.smoothVerdicts = 0;
    this.patience = FIRST_PATIENCE;
    this.uselessCuts = 0;
    this.treeDetail = 1;
  }

  // A 30 Hz cap or a busy CPU stays slow at any size.
  get isSettled() {
    return this.uselessCuts >= CONVINCED_AFTER;
  }

  scaleAfter(milliseconds, scale) {
    this.sum += milliseconds;
    this.frames += 1;
    if (this.frames < FRAMES_PER_VERDICT || this.isSettled) return scale;
    const mean = this.sum / this.frames;
    this.frames = 0;
    this.sum = 0;

    const { cut, raisedFrom } = this;
    this.cut = this.raisedFrom = null;
    if (cut && mean > cut.mean * 0.96) {
      this.uselessCuts += 1;
      return cut.scale;
    }
    if (cut) this.uselessCuts = 0;
    if (!cut && !raisedFrom && this.treeDetail < 1 && mean > this.meanWithFullTrees * 0.96) this.treeDetail = 1;
    if (mean < SMOOTH) return this.raise(scale);
    this.smoothVerdicts = 0;
    if (raisedFrom) {
      this.patience = Math.min(LONGEST_PATIENCE, this.patience * 2);
      return raisedFrom;
    }
    if (!this.meanWithFullTrees && (scale <= SOFT || this.uselessCuts)) {
      this.meanWithFullTrees = mean;
      this.treeDetail = SIMPLER_TREES;
      return scale;
    }
    if (scale <= SMALLEST) return scale;
    this.cut = { mean, scale };
    return Math.max(SMALLEST, scale * Math.max(0.8, Math.sqrt(16 / mean)));
  }

  raise(scale) {
    this.smoothVerdicts += 1;
    if (scale >= 1 || this.smoothVerdicts < this.patience) return scale;
    this.smoothVerdicts = 0;
    this.raisedFrom = scale;
    return Math.min(1, scale * RAISE);
  }
}
