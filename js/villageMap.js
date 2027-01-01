import { LAKE, THRESHING_BARN, houses, iceRoad, lakeDistance, roadEdge, roads } from './layout.js';
import { PICTURES } from './albumPages.js';
import { TODO_TASKS } from './todoPages.js';
import { placesIn } from './villagePlaces.js';
import { makeRandom } from './util.js';

const PAPER = { left: -264, top: -196, width: 504, height: 452 };
const TREES = 340;
const TREE_KEEPS = { road: 9, lake: 9, house: 24 };
const PAW = 'M16 17c-3.6 0-5.2 1.7-4.6 3.9s2.3 3.5 4.6 3.5 4-1.3 4.6-3.5-1-3.9-4.6-3.9zM9.6 11.5a1.7 2.2 0 1 0 .1 0M13.6 8a1.7 2.3 0 1 0 .1 0M18.4 8a1.7 2.3 0 1 0 .1 0M22.4 11.5a1.7 2.2 0 1 0 .1 0';

// Drawn in a box of 32 by 32: what gets the colour of the place, what lights up, and what stays ink.
const GLYPHS = {
  farm: { walls: 'M3 28V17L10 9h12l7 8v11z', lights: 'M7 19h4v4H7zM21 19h4v4h-4z', ink: 'M2 18 10 9h12l8 9M14 28v-8h4v8M21 9V4h3v5' },
  cottage: { walls: 'M7 28V17l9-9 9 9v11z', lights: 'M10 19h4v4h-4z', ink: 'M5 19 16 8l11 11M18 28v-8h4v8M20 11V6h3v8' },
  barn: { walls: 'M3 28V16l13-7 13 7v12z', lights: 'M14 13h4v3h-4z', ink: 'M2 17 16 9l14 8M10 28v-9h12v9M10 19l12 9M22 19l-12 9' },
  shop: { walls: 'M4 28V13h24v15z', lights: 'M7 18h8v6H7z', ink: 'M3 13h26M5 13V9h22v4M19 28v-9h5v9' },
  flats: { walls: 'M4 28V7h24v21z', lights: 'M7 10h4v4H7zM14 10h4v4h-4zM21 10h4v4h-4zM7 17h4v4H7zM21 17h4v4h-4z', ink: 'M3 7h26M14 28v-7h4v7' },
  church: { walls: 'M13 28V17h16v11zM5 28V13l5-10 5 10v15z', lights: 'M8 16h4v5H8zM20 20h4v4h-4z', ink: 'M13 17h16l-3-5H14M5 13h10M10 3V-1M8.2.6h3.6' },
  sauna: { walls: 'M6 28V18l10-7 10 7v10z', lights: 'M9 20h4v4H9z', ink: 'M4 19l12-8 12 8M18 28v-8h4v8M22 14V8M21 6c-2-2 2-3 0-6M25 7c-2-2 2-3 0-6' },
  pub: { walls: 'M2 28V17l6-7h16l6 7v11z', lights: 'M5 19h5v4H5zM22 19h5v4h-5z', ink: 'M1 18 8 10h16l7 8M13 28v-8h6v8M13 14h6v4h-5zM19 15h2v2h-2' },
  hall: { walls: 'M2 28V16h28v12z', lights: 'M5 19h4v5H5zM23 19h4v5h-4z', ink: 'M1 16 7 9h18l6 7zM11 28V17l5-4 5 4v11M14 28v-6h4v6M28 9V1l-5 2 5 2' },
  smithy: { walls: 'M3 28V17l8-8h11l7 8v11z', lights: 'M11 18h10v10H11z', ink: 'M1 18 10 8h13l8 10M11 28V18h10v10M22 8V2h4v9M13 24h6M14.5 24l-.5 4h4l-.5-4' },
  threshing: { walls: 'M1 20 7 6h18l6 14h-3v8H4v-8z', lights: 'M12 20h8v8h-8z', ink: 'M0 20 7 6h18l7 14M4 20v8M28 20v8M12 28v-8h8v8M10 9l-2 6M15 9l-1 6M20 9l1 6' },
  stop: { walls: 'M5 28V11h17v17z', lights: 'M8 14h11v6H8z', ink: 'M3 11h21M7 24h13M27 28V8M24 4h6v5h-6z' },
  lake: { walls: 'M4 17c6-8 16-8 22 0-6 8-16 8-22 0zM26 17l5-5v10z', lights: 'M8 14h3v3H8z', ink: 'M16 12c2 3 2 7 0 10' },
  well: { walls: 'M7 28V18h18v10z', lights: 'M10 18h12v3H10z', ink: 'M7 22h18M9 18V9M23 18V9M5 10l11-6 11 6M16 6v7M14 13h4v3h-4z' },
  bench: { walls: 'M4 20h24v4H4z', lights: 'M20 13h5v5h-5z', ink: 'M7 24v5M25 24v5M5 13h12v4H5zM22 12c-1.5-2 1.5-3 0-5' },
  grove: { walls: 'M4 14c0-8 6-11 12-10 7-1 12 3 12 10 0 5-6 7-12 6-6 1-12-1-12-6z', lights: 'M14.4 22h3.2v4h-3.2z', ink: 'M12 29c1-4 1-6 0-9M20 29c-1-4-1-6 0-9M8 20v5M10.5 20.5v3M23.5 20v4' },
  bog: { walls: 'M2 24c5-3 9-1 14-1s9-2 14 0v5H2z', lights: 'M6 26h9M19 26h8', ink: 'M17 23c1-6-3-8-1-14 1-3 0-5-1-7M16 12c4 0 5-2 9-2M15 16c-4 0-5-1-8-3M22 9h6M4 12h6M12 2h7' },
  den: { walls: 'M2 27c4-1 6-14 14-14s10 13 14 14z', lights: 'M12.5 27c0-9 7-9 7 0z', ink: 'M9 15c-3-2-4-5-4-8M14 12c-1-3-1-5 0-8M20 12c2-3 2-5 1-8M25 16c2-2 4-4 4-7' },
  stone: { walls: 'M5 28c-2-7 1-16 8-19 6-2 12 1 14 8 1 4 1 8 0 11z', lights: 'M20 20h9v5h-9z', ink: 'M10 15c2-2 4-2 6-1M24.500 25v4M8 21c1-2 3-2 4 0' },
  memory: { walls: 'M9 28V14h14v14z', lights: 'M12 17h8v8h-8z', ink: 'M7 14h18l-4-5H11zM16 9V5M16 5a2 2 0 1 0-.1 0' },
};
const BADGES = { unseen: '', open: '?', finished: `<svg viewBox="5 5 22 21"><path d="${PAW}"/></svg>` };
const BUS = 'M2 24V9h24l4 7v8zM5 12h5v5H5zM12 12h5v5h-5zM19 12h5l2 5h-7z';

// Turns up on the way to another find, which is the one Muri's list knows.
const ON_THE_WAY_TO = { kirik: 'pastor', 'koera karv': 'beer', round: 'beer', 'must notsu': 'turakas', 'usun ei usu': 'turakas', tractor: 'garage', 'own present': 'raffle', rooster: 'raffle', 'prompter did it': 'play', 'every ending': 'play', 'solo clap': 'folk dance', encore: 'folk dance', 'held note': 'twelfth voice', protest: 'quiz', 'know-all': 'quiz', sepikoda: 'raudi shod', 'white heat': 'raudi shod', 'both legs': 'hat of gold' };

const FINGER = 26;
const LOOK_IN = 'Nobody has looked in here yet.';
const STATES = { unseen: 'Not visited yet', open: 'Visited, something left', finished: 'All found' };

const $ = (id) => document.getElementById(id);
const across = (x) => `${(((x - PAPER.left) / PAPER.width) * 100).toFixed(2)}%`;
const down = (z) => `${(((z - PAPER.top) / PAPER.height) * 100).toFixed(2)}%`;
const line = (points) => points.map(({ x, z }, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${z.toFixed(1)}`).join('');
const label = (tag, text, attributes = {}) => Object.assign(document.createElement(tag), { textContent: text, ...attributes });

function shore() {
  const points = [];
  for (let i = 0; i < 72; i++) {
    const angle = (i / 72) * Math.PI * 2;
    let reach = 80;
    while (lakeDistance(LAKE.x + Math.cos(angle) * reach, LAKE.z + Math.sin(angle) * reach) > 0) reach -= 1;
    points.push({ x: LAKE.x + Math.cos(angle) * reach, z: LAKE.z + Math.sin(angle) * reach });
  }
  return `${line(points)}Z`;
}

function forest() {
  const random = makeRandom(24);
  let trees = '';
  for (let i = 0; i < TREES; i++) {
    const x = PAPER.left + 8 + random() * (PAPER.width - 16);
    const z = PAPER.top + 12 + random() * (PAPER.height - 18);
    const stands = roadEdge(x, z) > TREE_KEEPS.road && lakeDistance(x, z) > TREE_KEEPS.lake && [...houses, THRESHING_BARN].every((house) => Math.hypot(house.x - x, house.z - z) > TREE_KEEPS.house);
    if (stands) trees += `M${x.toFixed(1)} ${z.toFixed(1)}v-1.6m-3 0h6l-2.2-3h1.4L${x.toFixed(1)} ${(z - 8.5).toFixed(1)}l-2.2 3.9h1.4z`;
  }
  return trees;
}

function drawing() {
  const ways = roads.filter(({ kind }) => kind !== 'ice').reverse().map(({ kind, samples, closed }) => ({ kind, path: line(samples.filter((_, i) => i % 3 === 0 || i === samples.length - 1)) + (closed ? 'Z' : '') }));
  const strokes = (part) => ways.map(({ kind, path }) => `<path class="${kind} ${part}" d="${path}"/>`).join('');
  return `<svg viewBox="${PAPER.left} ${PAPER.top} ${PAPER.width} ${PAPER.height}" preserveAspectRatio="none" aria-hidden="true">
    <path class="lake" d="${shore()}"/><path class="trees" d="${forest()}"/>
    ${strokes('edge')}${strokes('way')}<path class="ice" d="${line(iceRoad.samples)}"/>
  </svg>`;
}

function glyph(kind) {
  const { walls, lights, ink } = GLYPHS[kind];
  return `<svg viewBox="0 -2 32 32" aria-hidden="true"><path class="walls" d="${walls}"/><path class="lights" d="${lights}"/><path class="ink" d="${ink}"/></svg>`;
}

// Muri's own map of the village, spread out over the whole screen: who has been visited, and where something is left to find.
export class VillageMap {
  constructor(village) {
    this.village = village;
    this.sheet = $('map-sheet');
    this.marks = new Map();
    $('close-map').addEventListener('click', () => this.close());
    this.sheet.addEventListener('focusin', ({ target }) => this.choose(target.closest('button')?.dataset.place));
    this.sheet.addEventListener('click', (event) => {
      const id = (event.detail ? this.nearestTo(event) : event.target.closest('button'))?.dataset.place;
      if (id) this.pointTo(id);
    });
    $('point-arrow').addEventListener('click', () => this.pointTo(this.goalId === this.chosen ? null : this.chosen));
    $('map-key').append(...Object.entries(STATES).map(([state, meaning]) => {
      const entry = label('li', '', { className: state });
      entry.innerHTML = `${glyph('cottage')}<i>${BADGES[state]}</i><span>${meaning}</span>`;
      return entry;
    }), label('li', 'A delivery is waiting', { className: 'waiting' }));
  }

  get isOpen() {
    return document.body.classList.contains('mapping');
  }

  get goalId() {
    return this.village.game.wayfinder.goal?.id ?? null;
  }

  // The arrow on the road goes on pointing there until the car arrives.
  pointTo(id) {
    this.village.game.wayfinder.setGoal(id);
    this.choose(id ?? this.chosen);
  }

  // Houses stand close together on a small sheet, so a finger gets the one whose middle it is nearest to.
  nearestTo({ clientX, clientY }) {
    const reaches = [...this.marks.values()].map((mark) => {
      const { left, top, width, height } = mark.getBoundingClientRect();
      return { mark, distance: Math.hypot(left + width / 2 - clientX, top + height / 2 - clientY) };
    });
    const nearest = reaches.reduce((a, b) => (b.distance < a.distance ? b : a));
    return nearest.distance < FINGER ? nearest.mark : null;
  }

  has(find) {
    return this.village.album.found.has(find);
  }

  stateOf({ finds }) {
    const found = finds.filter((find) => this.has(find)).length;
    if (!found) return 'unseen';
    return found < finds.length ? 'open' : 'finished';
  }

  get places() {
    return placesIn(this.village);
  }

  open(whenClosed) {
    this.whenClosed = whenClosed;
    if (!this.sheet.firstChild) this.sheet.innerHTML = `${drawing()}<div id="map-marks"></div><i id="map-car"></i>`;
    this.fill();
    document.body.classList.add('mapping');
    const { x, z } = this.village.physics;
    const nearest = this.places.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a));
    const first = this.goalId ?? nearest.id;
    this.marks.get(first).focus();
    this.choose(first);
  }

  close() {
    document.body.classList.remove('mapping');
    this.whenClosed();
  }

  press(code) {
    if (code !== 'KeyN') return false;
    this.close();
    return true;
  }

  fill() {
    const { game, physics } = this.village;
    const { places } = this;
    const waiting = new Set(game.waitingAt.map(({ id }) => id));
    this.marks = new Map(places.map((place) => [place.id, this.mark(place, waiting.has(place.id))]));
    const landmarks = game.landmarks.filter(({ isShown }) => isShown).map(({ x, z }) => {
      const bus = label('i', '', { className: 'bus' });
      bus.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${BUS}"/></svg>`;
      bus.style.cssText = `left:${across(x)};top:${down(z)}`;
      return bus;
    });
    $('map-marks').replaceChildren(...this.marks.values(), ...landmarks);
    $('map-car').style.cssText = `left:${across(physics.x)};top:${down(physics.z)};rotate:${Math.PI - physics.yaw}rad`;
    const homes = places.filter(({ id }) => houses.some((house) => house.id === id));
    $('map-count').textContent = `${homes.filter((place) => this.stateOf(place) !== 'unseen').length} of ${homes.length} houses visited`;
    const addressed = new Set(places.flatMap(({ finds }) => finds));
    const wandering = [...PICTURES.keys()].filter((find) => !addressed.has(find) && !this.has(find)).length;
    $('map-wandering').textContent = wandering ? `${wandering} more ${wandering === 1 ? 'secret has' : 'secrets have'} no fixed address.` : '';
  }

  mark(place, isWaiting) {
    const state = this.stateOf(place);
    const button = label('button', '', { type: 'button', className: `${state} ${place.kind}`, ariaLabel: `${place.name[0]}. ${STATES[state]}` });
    button.dataset.place = place.id;
    button.classList.toggle('waiting', isWaiting);
    button.style.cssText = `left:${across(place.drawnAt.x)};top:${down(place.drawnAt.z)}`;
    if (place.tint !== undefined) button.style.setProperty('--tint', `#${place.tint.toString(16).padStart(6, '0')}`);
    button.innerHTML = `${glyph(place.kind)}<i aria-hidden="true">${BADGES[state]}</i>`;
    button.append(label('span', place.name[0].replace(/ talu$/, '')));
    return button;
  }

  choose(id) {
    const place = this.places.find((other) => other.id === id);
    if (!place) return;
    this.chosen = id;
    for (const [other, mark] of this.marks) {
      mark.classList.toggle('chosen', other === id);
      mark.classList.toggle('goal', other === this.goalId);
    }
    const isGoal = id === this.goalId;
    $('point-arrow').setAttribute('aria-pressed', isGoal);
    $('point-arrow').textContent = isGoal ? 'The arrow points here' : 'Point the arrow here';
    const [estonian, english] = place.name;
    $('map-name').replaceChildren(label('b', estonian, { lang: 'et' }), label('small', english));
    const found = place.finds.filter((find) => this.has(find)).map((find) => {
      const [caption, meaning] = PICTURES.get(find).caption;
      const entry = label('li', '', { className: 'found' });
      entry.append(label('b', caption, { lang: 'et' }), ` ${meaning}`);
      return entry;
    });
    const clues = new Set(place.finds.filter((find) => !this.has(find)).map((find) => this.clueTo(find)));
    $('map-finds').replaceChildren(...found, ...[...clues].map((clue) => label('li', clue)));
  }

  clueTo(find) {
    const wanted = ON_THE_WAY_TO[find] ?? find;
    const { id, clue } = TODO_TASKS.find(({ id: task, finds = [] }) => task === wanted || finds.includes(wanted));
    return id === 'neighbours' ? LOOK_IN : clue;
  }
}
