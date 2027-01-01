// For scenes that are told as generators: each frame is handed in with yield.
export function* wait(seconds) {
  for (let left = seconds; left > 0;) left -= yield;
}

// Goes on with something for so long, and is told each time how much of it is done.
export function* during(seconds, go) {
  for (let t = 0; t < seconds;) {
    t += yield;
    go(Math.min(1, t / seconds));
  }
}
