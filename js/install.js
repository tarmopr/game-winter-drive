const LOOKS_EVERY = 60 * 1000;

const $ = (id) => document.getElementById(id);
const updateButtons = document.querySelectorAll('.update');
const isInstalled = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
const isEmbedded = window.top !== window;
const isAppleTouchDevice = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export function offerInstall() {
  if (isInstalled || isEmbedded) return;
  const button = $('install');
  let prompt;
  addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    prompt = event;
    button.hidden = false;
  });
  addEventListener('appinstalled', () => { button.hidden = true; });
  button.addEventListener('click', () => {
    if (!prompt) {
      $('install-how').hidden = !$('install-how').hidden;
      return;
    }
    prompt.prompt();
    prompt = null;
    button.hidden = true;
  });
  // Safari never offers to install, so there the button explains how to do it by hand.
  if (isAppleTouchDevice) button.hidden = false;
}

// Keeps a copy for playing offline, and offers the next version once that has been fetched.
export class OfflineCopy {
  async keep() {
    if (!navigator.serviceWorker || isEmbedded) return;
    try {
      this.registration = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
      this.lookAgainAt = Date.now() + LOOKS_EVERY;
      this.offerNewVersion();
      document.addEventListener('visibilitychange', () => document.hidden || this.lookForNewVersion());
      this.registration.addEventListener('updatefound', () => this.registration.installing.addEventListener('statechange', () => this.offerNewVersion()));
      for (const button of updateButtons) button.addEventListener('click', () => this.switchOver());
    } catch (error) {
      console.info('No offline copy:', error.message);
    }
  }

  offerNewVersion() {
    if (!this.registration.waiting || !navigator.serviceWorker.controller) return;
    for (const button of updateButtons) button.hidden = false;
  }

  // The browser itself only looks when the page is loaded, and an installed game may stay open for days.
  lookForNewVersion() {
    if (!this.registration || Date.now() < this.lookAgainAt) return;
    this.lookAgainAt = Date.now() + LOOKS_EVERY;
    this.registration.update().catch((error) => console.info('No news about versions:', error.message));
  }

  switchOver() {
    const { waiting } = this.registration;
    // Another tab may already have switched to the new version.
    if (!waiting) {
      location.reload();
      return;
    }
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    waiting.postMessage('use-new-version');
  }
}
