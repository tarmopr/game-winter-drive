import * as THREE from 'three';
import { PlayingCards, HEIGHT, THICK } from './playingCards.js';
import { RANKS, SUITS } from './turakas.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = v3(0, 1, 0);
const PACK = { across: -0.345, along: 0.10, yaw: 0.06 };
const TRUMP = { across: -0.290, along: 0.10, yaw: -Math.PI / 2 };
const WON = { across: 0.385, along: -0.09 };
const FAN_HOLDS = { ahead: 0.335, up: 0.115, aside: -0.05 };
const FAN_LEANS = 0.42;
const REACHES = 0.60;
const COLUMNS = 3;

const indexOf = ({ suit, rank }) => suit * RANKS.length + rank - RANKS[0];
const DECK = SUITS.flatMap((_, suit) => RANKS.map((rank) => ({ suit, rank })));

const flat = (yaw, isFaceUp = true) => new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(isFaceUp ? -Math.PI / 2 : Math.PI / 2, 0, 0)));

// Where every card is on the round table of the pub: the pack, the trump, the bout in the middle, and what each guest holds.
export class CardTable {
  constructor(room, { x, z, top }, sheet) {
    Object.assign(this, { x, z, top, sheet });
    this.cards = new PlayingCards(sheet, DECK, 8);
    room.root.add(this.cards.mesh);
    this.gather(DECK, { isAtOnce: true });
  }

  spot(across, along, layer = 0) {
    return v3(this.x + across, this.top + 0.0012 + layer * THICK * 1.08, this.z + along);
  }

  packPlace(layer) {
    return { position: this.spot(PACK.across, PACK.along, layer), quaternion: flat(PACK.yaw + Math.sin(layer * 5.1) * 0.02, false) };
  }

  gather(cards, { isAtOnce = false } = {}) {
    cards.forEach((card, layer) => {
      const place = this.packPlace(layer);
      if (isAtOnce) this.cards.put(indexOf(card), place);
      else this.cards.send(indexOf(card), place, { delay: Math.random() * 0.25 });
    });
  }

  showTrump(card) {
    this.cards.send(indexOf(card), { position: this.spot(TRUMP.across, TRUMP.along), quaternion: flat(TRUMP.yaw) }, { arc: 0.13, seconds: 0.6 });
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
      this.cards.send(indexOf(attack), this.boutPlace(place, count, false), { arc: 0.004, seconds: 0.3 });
      if (cover) this.cards.send(indexOf(cover), this.boutPlace(place, count, true), { arc: 0.004, seconds: 0.3 });
    });
  }

  lay(card, place, count, isCover) {
    this.cards.send(indexOf(card), this.boutPlace(place, count, isCover), { arc: 0.07, seconds: 0.36 });
  }

  discard(cards, already) {
    cards.forEach((card, i) => {
      const layer = already + i;
      const position = this.spot(WON.across + Math.sin(layer * 3.7) * 0.012, WON.along + Math.cos(layer * 2.3) * 0.012, layer);
      this.cards.send(indexOf(card), { position, quaternion: flat(Math.sin(layer * 12.9) * 0.25, false) }, { delay: i * 0.03 });
    });
  }

  // Your own cards go out of the picture, to the hand at the bottom of the screen.
  toYou(cards, eachAfter = 0) {
    cards.forEach((card, i) => this.cards.send(indexOf(card), { position: v3(this.x + (i % 6) * 0.03 - 0.08, this.top + 0.34, this.z + 1.12), quaternion: flat(0) }, { delay: i * eachAfter, arc: 0.12 }));
  }

  fanFrame({ root, heading }) {
    const ahead = v3(Math.sin(heading), 0, Math.cos(heading));
    const aside = v3(Math.cos(heading), 0, -Math.sin(heading));
    const holds = v3(root.position.x, this.top + FAN_HOLDS.up, root.position.z).addScaledVector(ahead, FAN_HOLDS.ahead).addScaledVector(aside, FAN_HOLDS.aside);
    return { ahead, aside, holds };
  }

  // Held up in front of the guest, backs to everybody else.
  fan(guest, cards, { eachAfter = 0, from = cards.length } = {}) {
    const { ahead, holds } = this.fanFrame(guest);
    const upright = UP.clone().multiplyScalar(Math.cos(FAN_LEANS)).addScaledVector(ahead, Math.sin(FAN_LEANS));
    const towards = ahead.clone().multiplyScalar(-Math.cos(FAN_LEANS)).addScaledVector(UP, Math.sin(FAN_LEANS));
    const held = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(upright.clone().cross(towards), upright, towards));
    const spread = Math.min(0.17, 1.35 / Math.max(1, cards.length));
    cards.forEach((card, i) => {
      const quaternion = held.clone().multiply(new THREE.Quaternion().setFromAxisAngle(v3(0, 0, 1), -(i - (cards.length - 1) / 2) * spread));
      const position = v3(0, HEIGHT * 0.62, i * THICK * 1.3).applyQuaternion(quaternion).add(holds);
      const isNew = i >= from;
      this.cards.send(indexOf(card), { position, quaternion }, isNew ? { delay: (i - from) * eachAfter, arc: 0.10 } : { arc: 0, seconds: 0.25 });
    });
  }

  holdCards(guest) {
    guest.put(1, this.fanFrame(guest).holds.add(v3(0, -0.012, 0)));
  }

  letGo(guest) {
    guest.put(1, null);
  }

  // The free hand picks a card from the fan and puts it down as far as the arm goes.
  *reach(guest, to) {
    const { holds } = this.fanFrame(guest);
    guest.put(0, holds.clone().add(v3(0, HEIGHT * 0.75, 0)));
    yield* guest.wait(0.20);
    guest.pose = { ...guest.pose, lean: 0.24 };
    const { position } = guest.root;
    const way = to.clone().sub(position).setY(0);
    guest.put(0, v3(position.x, this.top + 0.06, position.z).addScaledVector(way.normalize(), Math.min(REACHES, way.length() || REACHES)));
    yield* guest.wait(0.42);
    guest.pose = { ...guest.pose, lean: 0.10 };
    guest.put(0, null);
  }

  update(dt) {
    this.cards.update(dt);
  }
}

