import { clamp } from './util.js';

// The speed of the wheels at which it changes up, in metres a second.
const CHANGES_UP_AT = [0, 4.6, 8.6, 13.2, 30];
const IDLE = 860;
const TOP_OF_THE_GEAR = 2900;
const UNDER_LOAD = 500;

// Which gear the car is in, how far through it, and how fast the engine turns.
export function engineOf({ speed, wheelSpeed = speed, throttle }) {
  const wheel = Math.abs(wheelSpeed);
  let gear = 0;
  while (gear < 3 && wheel > CHANGES_UP_AT[gear + 1]) gear++;
  const from = CHANGES_UP_AT[gear] * 0.55;
  const within = clamp((wheel - from) / (CHANGES_UP_AT[gear + 1] - from), 0, 1);
  return { gear, within, revs: IDLE + within * TOP_OF_THE_GEAR + throttle * UNDER_LOAD };
}
