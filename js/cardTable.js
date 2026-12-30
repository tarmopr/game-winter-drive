import * as THREE from 'three';
import { PlayingCards, HEIGHT, THICK } from './playingCards.js';
import { CARDS, PIG } from './deck.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = v3(0, 1, 0);
const PACK = { across: -0.345, along: 0.10, yaw: 0.06 };
const TRUMP = { across: -0.290, along: 0.10, yaw: -Math.PI / 2 };
const WON = { across: 0.385, along: -0.09 };
const FAN_HOLDS = { ahead: 0.335, up: 0.115, aside: -0.05 };
const FAN_LEANS = 0.42;
const REACHES = 0.60;
const COLUMNS = 3;
const GOLDEN_ANGLE = 2.39996;
const PAIRS_SPREAD = 0.052;
const MIDDLE = -0.10;
const OUT_OF_SIGHT = v3(0, -1, 0);

const DECK = [...CARDS, PIG];
const INDEX = new Map(DECK.map((card, index) => [card, index]));

const flat = (yaw, isFaceUp = true) => new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(isFaceUp ? -Math.PI / 2 : Math.PI / 2, 0, 0)));

// Where every card is on the round table of the pub: the pack, what lies in the middle, and what each guest holds.
export class CardTable {
  constructor(room, { x, z, top }, sheet) {
    Object.assign(this, { x, z, top, sheet });
    this.cards = new PlayingCards(sheet, DECK, 8);
    room.root.add(this.cards.mesh);
    this.gather(CARDS, { isAtOnce: true });
  }

  send(card, place, how) {
    this.cards.send(INDEX.get(card), place, how);
  }

  spot(across, along, layer = 0) {
    return v3(this.x + across, this.top + 0.0012 + layer * THICK * 1.08, this.z + along);
  }

  packPlace(layer) {
    return { position: this.spot(PACK.across, PACK.along, layer), quaternion: flat(PACK.yaw + Math.sin(layer * 5.1) * 0.02, false) };
  }

  // The pack, from the bottom up. What does not belong to the game is put away.
  gather(cards, { isAtOnce = false } = {}) {
    for (const card of DECK) if (!cards.includes(card)) this.cards.put(INDEX.get(card), { position: OUT_OF_SIGHT, quaternion: flat(0) });
    cards.forEach((card, layer) => {
      const place = this.packPlace(layer);
      if (isAtOnce) this.cards.put(INDEX.get(card), place);
      else this.send(card, place, { delay: Math.random() * 0.25 });
    });
  }

  showTrump(card) {
    this.send(card, { position: this.spot(TRUMP.across, TRUMP.along), quaternion: flat(TRUMP.yaw) }, { arc: 0.13, seconds: 0.6 });
  }

  // Two rows of three at most. A covering card lies askew on the one it beats.
  boutPlace(place, count, isCover) {
    const inRow = Math.min(COLUMNS, count);
    const across = ((place % COLUMNS) - (inRow - 1) / 2) * 0.158 + 0.012;
    const along = count > COLUMNS ? (place < COLUMNS ? -0.125 : 0.095) : -0.015;
    const wobble = Math.sin(place * 7.7 + 1) * 0.05;
    if (!isCover) return { position: this.spot(across, along, 1), quaternion: flat(wobble) };
    return { position: this.spot(across + 0.026, along + 0.042, 4), quaternion: flat(wobble - 0.20) };
  }

  // Makes room for as many pairs as there are going to be.
  arrange(bout, count) {
    bout.forEach(({ attack, cover }, place) => {
      this.send(attack, this.boutPlace(place, count, false), { arc: 0.004, seconds: 0.3 });
      if (cover) this.send(cover, this.boutPlace(place, count, true), { arc: 0.004, seconds: 0.3 });
    });
  }

  lay(card, place, count, isCover) {
    this.send(card, this.boutPlace(place, count, isCover), { arc: 0.07, seconds: 0.36 });
  }

  discard(cards, already) {
    cards.forEach((card, i) => {
      const layer = already + i;
      const position = this.spot(WON.across + Math.sin(layer * 3.7) * 0.012, WON.along + Math.cos(layer * 2.3) * 0.012, layer);
      this.send(card, { position, quaternion: flat(Math.sin(layer * 12.9) * 0.25, false) }, { delay: i * 0.03 });
    });
  }

  // Pairs are thrown open into the middle, each a little further round, so that the last ones can be seen.
  throwPair(cards, already) {
    const pair = already / 2;
    const [away, turn] = [PAIRS_SPREAD * Math.sqrt(pair), pair * GOLDEN_ANGLE];
    const yaw = Math.sin(pair * 7.3) * 0.5;
    cards.forEach((card, i) => {
      const aside = (i - 0.5) * 0.062;
      const position = this.spot(Math.sin(turn) * away + Math.cos(yaw) * aside, MIDDLE + Math.cos(turn) * away * 0.8 - Math.sin(yaw) * aside, already + i);
      this.send(card, { position, quaternion: flat(yaw + (0.5 - i) * 0.24) }, { delay: i * 0.05, arc: 0.07 });
    });
  }

  // A heap of cards on their faces, as untidy as people are.
  heap(cards, already) {
    cards.forEach((card, i) => {
      const layer = already + i;
      const position = this.spot(Math.sin(layer * 3.7) * 0.030, MIDDLE + Math.cos(layer * 2.3) * 0.026, layer);
      this.send(card, { position, quaternion: flat(Math.sin(layer * 12.9) * 0.5, false) }, { delay: i * 0.05, arc: 0.07, seconds: 0.36 });
    });
  }

  // Side by side and face up, on top of whatever lies there.
  reveal(cards, above) {
    cards.forEach((card, i) => {
      const position = this.spot((i - (cards.length - 1) / 2) * 0.128, 0.055, above + 6 + i);
      this.send(card, { position, quaternion: flat(Math.sin(i * 5) * 0.04) }, { delay: i * 0.10, arc: 0.11, seconds: 0.45 });
    });
  }

  // Four of a kind are out of the game: open, at the edge of the table.
  setAside(cards, already) {
    const row = already / cards.length;
    cards.forEach((card, i) => {
      const position = this.spot(PACK.across - 0.02 + i * 0.024, PACK.along - 0.10 + row * 0.034, already + i);
      this.send(card, { position, quaternion: flat(0.12 - i * 0.05) }, { delay: i * 0.04, arc: 0.09 });
    });
  }

  // Your own cards go out of the picture, to the hand at the bottom of the screen.
  toYou(cards, eachAfter = 0) {
    cards.forEach((card, i) => this.send(card, { position: v3(this.x + (i % 6) * 0.03 - 0.08, this.top + 0.30, this.z + 2.35), quaternion: flat(0) }, { delay: i * eachAfter, arc: 0.12 }));
  }

  fanFrame({ root, heading }) {
    const ahead = v3(Math.sin(heading), 0, Math.cos(heading));
    const aside = v3(Math.cos(heading), 0, -Math.sin(heading));
    const holds = v3(root.position.x, this.top + FAN_HOLDS.up, root.position.z).addScaledVector(ahead, FAN_HOLDS.ahead).addScaledVector(aside, FAN_HOLDS.aside);
    return { ahead, aside, holds };
  }

  // Held up in front of the guest, backs to everybody else. One of the cards can stand out from the others.
  fan(guest, cards, { eachAfter = 0, from = cards.length, raised = null } = {}) {
    const { ahead, holds } = this.fanFrame(guest);
    const upright = UP.clone().multiplyScalar(Math.cos(FAN_LEANS)).addScaledVector(ahead, Math.sin(FAN_LEANS));
    const towards = ahead.clone().multiplyScalar(-Math.cos(FAN_LEANS)).addScaledVector(UP, Math.sin(FAN_LEANS));
    const held = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(upright.clone().cross(towards), upright, towards));
    const spread = Math.min(0.17, 1.35 / Math.max(1, cards.length));
    cards.forEach((card, i) => {
      const quaternion = held.clone().multiply(new THREE.Quaternion().setFromAxisAngle(v3(0, 0, 1), -(i - (cards.length - 1) / 2) * spread));
      const position = v3(0, HEIGHT * (card === raised ? 0.95 : 0.62), i * THICK * 1.3).applyQuaternion(quaternion).add(holds);
      const isNew = i >= from;
      this.send(card, { position, quaternion }, isNew ? { delay: (i - from) * eachAfter, arc: 0.10 } : { arc: 0, seconds: 0.25 });
    });
  }

  holdCards(guest) {
    guest.put(1, this.fanFrame(guest).holds.add(v3(0, -0.012, 0)));
  }

  letGo(guest) {
    guest.put(1, null);
  }

  // Where a neighbour's hand goes to take one of the cards somebody holds.
  fanTop(guest) {
    return this.fanFrame(guest).holds.add(v3(0, HEIGHT * 0.75, 0));
  }

  towards({ root: { position } }, to, up) {
    const way = to.clone().sub(position).setY(0);
    return v3(position.x, this.top + up, position.z).addScaledVector(way.normalize(), Math.min(REACHES, way.length() || REACHES));
  }

  // The free hand picks a card from the fan and puts it down as far as the arm goes.
  *reach(guest, to) {
    guest.put(0, this.fanTop(guest));
    yield* guest.wait(0.20);
    guest.pose = { ...guest.pose, lean: 0.24 };
    guest.put(0, this.towards(guest, to, 0.06));
    yield* guest.wait(0.42);
    guest.pose = { ...guest.pose, lean: 0.10 };
    guest.put(0, null);
  }

  // The free hand goes over to where somebody else holds their cards, and comes back with one.
  *reachOver(guest, to) {
    guest.pose = { ...guest.pose, lean: 0.24 };
    guest.put(0, this.towards(guest, to, 0.20));
    yield* guest.wait(0.55);
    guest.pose = { ...guest.pose, lean: 0.10 };
    guest.put(0, this.fanTop(guest));
    yield* guest.wait(0.40);
    guest.put(0, null);
  }

  update(dt) {
    this.cards.update(dt);
  }
}
