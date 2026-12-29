import { recall, remember } from './storage.js';
import { VERSION } from './version.js';

const SOURCE = 'RELEASELOG.md';
const ONLINE = 'https://github.com/tarmopr/game-winter-drive/blob/main/RELEASELOG.md';
const LAST_READ = 'read-version';
const HAS_PLAYED = ['round', 'rounds', 'album'];

const $ = (id) => document.getElementById(id);
const labels = document.querySelectorAll('.version');
const element = (tag, properties, ...children) => {
  const made = Object.assign(document.createElement(tag), properties);
  made.append(...children);
  return made;
};
const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

// Reads "## 1.2.3 (2026-12-29)" headings with "- " lines under them.
export function parseReleases(text) {
  return text.split(/^## /m).slice(1).map((entry) => {
    const [heading, ...lines] = entry.split('\n');
    const [, version, day] = heading.match(/^(\S+) \((.+)\)/);
    return { version, day, changes: lines.filter((line) => line.startsWith('- ')).map((line) => line.slice(2)) };
  });
}

const withBold = (text) => text.split('**').map((part, i) => (i % 2 ? element('b', { textContent: part }) : part));

// What every version brought, opened from the version number on the start screen and in the pause menu.
export class Changelog {
  constructor() {
    const isNews = recall(LAST_READ) !== VERSION && HAS_PLAYED.some((name) => recall(name));
    document.body.classList.toggle('new-version', isNews);
    if (!isNews) remember(LAST_READ, VERSION);
    for (const label of labels) {
      label.textContent = `Version ${VERSION}`;
      label.addEventListener('click', () => this.open(label));
    }
    $('close-changelog').addEventListener('click', () => this.close());
  }

  get isOpen() {
    return document.body.classList.contains('reading');
  }

  async open(label) {
    this.label = label;
    document.body.classList.add('reading');
    document.body.classList.remove('new-version');
    remember(LAST_READ, VERSION);
    $('changelog-pages').focus();
    if (this.isFilled) return;
    try {
      const response = await fetch(SOURCE);
      if (!response.ok) throw new Error(`${SOURCE} answered ${response.status}`);
      $('changelog-pages').replaceChildren(...parseReleases(await response.text()).map((release) => this.page(release)));
      this.isFilled = true;
    } catch (error) {
      console.info('No release log:', error.message);
      $('changelog-pages').replaceChildren(element('p', {}, 'The list did not arrive this time. It is also ', element('a', { href: ONLINE, target: '_blank', rel: 'noopener', textContent: 'on GitHub' }), '.'));
    }
  }

  close() {
    document.body.classList.remove('reading');
    this.label.focus();
  }

  page({ version, day, changes }) {
    const isPlayed = version === VERSION;
    const heading = element('h3', {}, `Version ${version} `, element('small', { textContent: date.format(new Date(day)) }));
    if (isPlayed) heading.append(element('em', { textContent: 'You are playing this one' }));
    return element('section', { className: isPlayed ? 'played' : '' }, heading, element('ul', {}, ...changes.map((change) => element('li', {}, ...withBold(change)))));
  }
}
