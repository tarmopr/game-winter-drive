export const isTouchScreen = matchMedia('(pointer: coarse)').matches;
export const uprightScreen = matchMedia('(orientation: portrait)');

// iPhones allow neither call; there only the installed game fills the screen.
// An installed game elsewhere counts as full screen from the start, but its system bars stay until it asks.
export async function fillScreen({ sideways }) {
  if (!isTouchScreen || document.fullscreenElement) return;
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
