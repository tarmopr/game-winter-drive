const LASTS = 6;
const LONG_ENOUGH = 3;
const AT_THE_TOP = 0.93;
const TOP_LASTS = 0.5;

// Up and down without a word, for as long as it is fun or until everybody is warm.
export class WarmUp {
  constructor() {
    Object.assign(this, { held: 0, atTop: 0, waited: 0, isOver: false, hasReachedTop: false });
  }

  update(dt, { isUp, height }) {
    if (!isUp) {
      this.waited += dt;
      this.isOver = this.held > LONG_ENOUGH;
      return;
    }
    this.waited = 0;
    this.held += dt;
    this.atTop = height > AT_THE_TOP ? this.atTop + dt : 0;
    this.hasReachedTop ||= this.atTop > TOP_LASTS;
    this.isOver = this.held > LASTS;
  }
}
