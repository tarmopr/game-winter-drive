const $ = (id) => document.getElementById(id);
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

export async function keepOfflineCopy() {
  if (!navigator.serviceWorker || isEmbedded) return;
  try {
    const registration = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    const offerNewVersion = () => {
      if (registration.waiting && navigator.serviceWorker.controller) $('update').hidden = false;
    };
    offerNewVersion();
    registration.addEventListener('updatefound', () => registration.installing.addEventListener('statechange', offerNewVersion));
    $('update').addEventListener('click', () => {
      // Another tab may already have switched to the new version.
      if (!registration.waiting) {
        location.reload();
        return;
      }
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
      registration.waiting.postMessage('use-new-version');
    });
  } catch (error) {
    console.info('No offline copy:', error.message);
  }
}
