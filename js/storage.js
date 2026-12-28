const PREFIX = 'harmakyla-';

// Players still have settings that were stored as plain words.
function parsed(stored) {
  try {
    return JSON.parse(stored);
  } catch {
    return stored;
  }
}

// Browsers that block storage throw on every call; the game then simply forgets.
export function recall(name) {
  try {
    return parsed(localStorage.getItem(PREFIX + name));
  } catch {
    return null;
  }
}

export function remember(name, value) {
  try {
    localStorage.setItem(PREFIX + name, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function forget(name) {
  try {
    localStorage.removeItem(PREFIX + name);
  } catch {
    return;
  }
}
