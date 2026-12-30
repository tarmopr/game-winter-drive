const FULL_TURN = Math.PI * 2;
// Seconds there and back.
const SPEEDS = [null, 1.75, 1.05];
const COVERED_AFTER = 90;
const MOST_SETTLED = 0.62;
const LIGHT_SNOWFALL = 0.34;

// Snow settles on the windscreen, and the wipers take it off again. They always finish the sweep that they have begun.
export class Wipers {
  constructor(village) {
    this.village = village;
    this.reset();
  }

  reset() {
    Object.assign(this, { speed: 0, seconds: SPEEDS[1], phase: 0, turned: 0, before: MOST_SETTLED, resting: 0 });
  }

  get areMoving() {
    return this.speed > 0 || this.phase > 0;
  }

  next() {
    if (!this.areMoving) this.setOff();
    this.speed = (this.speed + 1) % SPEEDS.length;
    this.seconds = SPEEDS[this.speed] ?? this.seconds;
  }

  setOff() {
    if (this.turned) this.before = Math.min(MOST_SETTLED, this.resting * this.fallingPerSecond);
    this.turned = this.resting = 0;
    this.village.passenger.perform('watchWipers');
  }

  get fallingPerSecond() {
    return (MOST_SETTLED / COVERED_AFTER) * (this.village.weather.now.flakes / LIGHT_SNOWFALL);
  }

  update(dt) {
    if (this.areMoving) this.sweep(dt);
    else this.resting += dt;
    this.show();
  }

  sweep(dt) {
    const { sound, passenger } = this.village;
    const before = this.phase;
    const turn = (FULL_TURN * dt) / this.seconds;
    this.phase += turn;
    this.turned += turn;
    const isBack = this.phase >= FULL_TURN;
    if (isBack) this.phase = this.speed ? this.phase - FULL_TURN : 0;
    if (this.areMoving && (before === 0 || isBack || (before < Math.PI && this.phase >= Math.PI))) sound.wiperStroke(this.seconds / 2);
    passenger.wiperSwing = -Math.cos(this.phase);
  }

  show() {
    const { windscreen } = this.village.car;
    const { uniforms } = windscreen;
    uniforms.uPhase.value = this.phase;
    uniforms.uTurned.value = this.turned;
    uniforms.uPerTurn.value = this.seconds / FULL_TURN;
    uniforms.uBefore.value = this.before;
    uniforms.uResting.value = this.resting;
    uniforms.uMost.value = MOST_SETTLED;
    uniforms.uFalling.value = this.fallingPerSecond;
    windscreen.pose(this.phase);
  }
}
