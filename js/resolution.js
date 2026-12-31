const FRAMES_PER_VERDICT = 75;
const SLOWEST_SMOOTH = 1000 / 60;
const NEARLY_SMOOTH = 1.07;
const SMALLEST = 0.7;
const RAISE = 1.12;
const FIRST_PATIENCE = 12;
const LONGEST_PATIENCE = 96;
const CONVINCED_AFTER = 2;
const SIMPLER_TREES = 0.5;
const TREES_TRIED_AT_MOST = 2;
const BUSY_WITH_THINKING = 0.9;
const SLOW_AFTER = 2;
// One long pause among smooth frames is no reason for a softer picture.
const LONGEST_COUNTED = 4;

// Finds the largest picture the graphics card can draw smoothly. Trees get simpler before the picture gets soft. A slow moment costs sharpness only until the game has run smoothly for a while.
export class ResolutionGuide {
  constructor() {
    this.startCounting();
    this.smoothVerdicts = 0;
    this.slowVerdicts = 0;
    this.patience = FIRST_PATIENCE;
    this.uselessCuts = 0;
    this.restsFor = 0;
    this.nextRest = LONGEST_PATIENCE;
    this.treeDetail = 1;
    this.timesTreesTried = 0;
  }

  startCounting() {
    this.frames = 0;
    this.elapsed = 0;
    this.thinking = 0;
  }

  // Told how long a frame took, how much of that the processor was busy, and how long a frame takes when all goes well.
  scaleAfter({ elapsed, thinking, smoothGap }, scale) {
    const wanted = Math.max(smoothGap, SLOWEST_SMOOTH);
    this.elapsed += Math.min(elapsed, wanted * LONGEST_COUNTED);
    this.thinking += Math.min(thinking, wanted * LONGEST_COUNTED);
    this.frames += 1;
    if (this.frames < FRAMES_PER_VERDICT) return scale;
    const mean = this.elapsed / this.frames;
    const isThinking = this.thinking / this.frames > wanted * BUSY_WITH_THINKING;
    this.startCounting();
    if (this.restsFor > 0) {
      this.restsFor -= 1;
      return scale;
    }

    const { cut, raisedFrom, meanWithFullTrees } = this;
    this.cut = this.raisedFrom = this.meanWithFullTrees = null;
    if (cut && mean > cut.mean * 0.96) return this.takeBack(cut);
    if (cut) {
      this.uselessCuts = 0;
      this.nextRest = LONGEST_PATIENCE;
    }
    if (meanWithFullTrees && mean > meanWithFullTrees * 0.96) this.treeDetail = 1;
    if (mean < wanted * NEARLY_SMOOTH) return this.raise(scale);
    this.smoothVerdicts = 0;
    if (raisedFrom) {
      this.patience = Math.min(LONGEST_PATIENCE, this.patience * 2);
      return raisedFrom;
    }
    this.slowVerdicts += 1;
    if (this.slowVerdicts < SLOW_AFTER) return scale;
    if (this.treeDetail === 1 && this.timesTreesTried < TREES_TRIED_AT_MOST) {
      this.timesTreesTried += 1;
      this.meanWithFullTrees = mean;
      this.treeDetail = SIMPLER_TREES;
      return scale;
    }
    // A smaller picture is no help to a processor that cannot keep up.
    if (isThinking || scale <= SMALLEST) return scale;
    this.cut = { mean, scale };
    return Math.max(SMALLEST, scale * Math.max(0.8, Math.sqrt((wanted * 0.96) / mean)));
  }

  // A cap of 30 stays slow at any size, so the guide stops trying, each time for longer. Not for good: a phone that gets warm on the way may need it later.
  takeBack(cut) {
    this.uselessCuts += 1;
    if (this.uselessCuts >= CONVINCED_AFTER) {
      this.uselessCuts = CONVINCED_AFTER - 1;
      this.restsFor = this.nextRest;
      this.nextRest *= 2;
    }
    return cut.scale;
  }

  raise(scale) {
    this.smoothVerdicts += 1;
    this.slowVerdicts = 0;
    if (scale >= 1 && this.treeDetail < 1 && this.timesTreesTried < TREES_TRIED_AT_MOST && this.smoothVerdicts >= LONGEST_PATIENCE) {
      this.treeDetail = 1;
      this.smoothVerdicts = 0;
      return scale;
    }
    if (scale >= 1 || this.smoothVerdicts < this.patience) return scale;
    this.smoothVerdicts = 0;
    this.raisedFrom = scale;
    return Math.min(1, scale * RAISE);
  }
}
