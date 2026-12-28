export const isTouchScreen = matchMedia('(pointer: coarse)').matches;
export const uprightScreen = matchMedia('(orientation: portrait)');

const runsFullScreen = () => document.fullscreenElement || matchMedia('(display-mode: fullscreen)').matches;

// iPhones allow neither call in the browser; there only the installed game fills the screen.
export async function fillScreen({ sideways }) {
  if (!isTouchScreen || runsFullScreen()) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    if (sideways) await screen.orientation.lock('landscape');
  } catch {
    return;
  }
}

let wakeLock;
export async function keepScreenAwake(awake) {
  const previous = wakeLock;
  wakeLock = awake ? navigator.wakeLock?.request('screen').catch(() => null) : null;
  (await previous)?.release();
}

export const buzz = (pattern) => isTouchScreen && navigator.vibrate?.(pattern);
