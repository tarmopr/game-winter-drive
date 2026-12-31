import * as THREE from 'three';

// Working out a shape takes long, and keeping it takes memory. So whatever nobody can see yet is only ordered. It is sewn a few stitches in every frame, or all at once when somebody already stands before it.

// In metres from the eye. A car needs about a quarter of a minute for the first, which is long enough for everything there is.
const IS_NEARBY = 200;
export const CANNOT_WAIT = 20;
// In milliseconds of each frame.
const FOR_WHAT_IS_NEARBY = 3;
const FOR_WHAT_COMES_LATER = 1.5;

// Drawn instead of a shape that is not there yet: a single point. It has everything a shape may have, so that the shaders are ready when the real one comes.
const SIZES = { position: 3, normal: 3, color: 3, uv: 2, pile: 1, lie: 3 };
const BLANK = Object.entries(SIZES).map(([name, size]) => [name, new THREE.BufferAttribute(new Float32Array(3 * size), size)]);
const BLANK_CORNERS = new THREE.BufferAttribute(new Uint16Array(3), 1);
const BLANK_LEVELS = [0, 1, 2].map(() => ({ start: 0, count: 3 }));
// Larger than any car, so that it is noticed before it comes into the picture.
const ROOM_FOR_ANYTHING = 8;

function wearBlank(geometry) {
  for (const [name, attribute] of BLANK) geometry.setAttribute(name, attribute);
  geometry.setIndex(BLANK_CORNERS);
  geometry.setDrawRange(0, BLANK_CORNERS.count);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), ROOM_FOR_ANYTHING);
  geometry.userData.levels = BLANK_LEVELS;
}

function changeInto(geometry, { attributes, index, drawRange, boundingSphere, userData: { levels } }) {
  for (const [name] of BLANK) geometry.deleteAttribute(name);
  for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute);
  Object.assign(geometry, { index, drawRange, boundingSphere, userData: { levels } });
}

export const stitch = ({ stitches }) => stitches.shift()();

// Everything that belongs to one person, animal or car. All of it comes into the world in the same moment.
class Order {
  constructor({ place } = {}) {
    this.place = place;
    this.pieces = [];
    this.afterwards = [];
    this.next = 0;
    this.seenFrom = Infinity;
  }

  get isSewn() {
    return this.next === this.pieces.length;
  }

  stitch() {
    const { pattern } = this.pieces[this.next];
    if (pattern.stitches.length) stitch(pattern);
    if (!pattern.stitches.length) this.next++;
  }

  distanceTo({ x, z }) {
    return this.place ? Math.min(this.seenFrom, Math.hypot(this.place.x - x, this.place.z - z)) : this.seenFrom;
  }

  deliver() {
    for (const { geometry, ready } of this.pieces) changeInto(geometry, ready);
    for (const then of this.afterwards) then();
    this.pieces = [];
    this.afterwards = [];
    this.next = 0;
  }
}

let open = null;
const waiting = [];

function within(order, make) {
  const before = open;
  open = order;
  try {
    return make();
  } finally {
    open = before;
  }
}

function ordered(order, make) {
  const made = within(order, make);
  if (!order.isSewn) waiting.push(order);
  return made;
}

// For whoever may turn up anywhere: it is sewn while the evening goes on.
export const soon = (make) => ordered(new Order(), make);

// For what only ever is in one place: it is sewn when somebody comes that way.
export const nearby = (place, make) => ordered(new Order({ place }), make);

// For whoever goes on working on a shape as soon as it is there.
export const atOnce = (make) => within(null, make);

// A pattern has stitches, which work it out, and fillings, which put into a geometry what came out of them.
export function sew(pattern) {
  const ready = new THREE.BufferGeometry();
  pattern.stitches.push(...pattern.fillings(ready));
  if (!open) {
    while (pattern.stitches.length) stitch(pattern);
    return ready;
  }
  const geometry = new THREE.BufferGeometry();
  wearBlank(geometry);
  geometry.userData.order = open;
  open.pieces.push({ pattern, geometry, ready });
  return geometry;
}

// For a shape that takes something over from another one: from the blank for now, and again from the real one.
export function keepUpWith({ userData: { order } }, takeOver) {
  takeOver();
  order?.afterwards.push(takeOver);
}

function finish(order) {
  while (!order.isSewn) order.stitch();
  order.deliver();
  const index = waiting.indexOf(order);
  if (index >= 0) waiting.splice(index, 1);
}

// Everything under a root, now.
export function sewn(root) {
  root.traverse(({ geometry }) => { if (geometry?.userData.order) finish(geometry.userData.order); });
  return root;
}

let isOpen = false;

// While the shaders are tried out everything is drawn once. That is no reason to sew it.
export function openTailor() {
  isOpen = true;
}

export function askFor({ order }, distance) {
  if (isOpen) order.seenFrom = Math.min(order.seenFrom, distance);
}

// Whoever is in the picture without a shape, and closer than that, gets one now. Returns whether the picture has to be drawn again.
export function sewSeenWithin(distance) {
  let isAnySewn = false;
  for (let i = waiting.length - 1; i >= 0; i--) {
    if (waiting[i].seenFrom >= distance) continue;
    finish(waiting[i]);
    isAnySewn = true;
  }
  return isAnySewn;
}

function nearestTo(eye) {
  let nearest = null;
  let least = IS_NEARBY;
  for (const order of waiting) {
    const distance = order.distanceTo(eye);
    if (distance >= least) continue;
    nearest = order;
    least = distance;
  }
  return nearest;
}

// A little in every frame.
export function sewOn(eye) {
  if (!isOpen || !waiting.length) return;
  const near = nearestTo(eye);
  const order = near ?? waiting.find(({ place }) => !place);
  if (order) {
    const until = performance.now() + (near ? FOR_WHAT_IS_NEARBY : FOR_WHAT_COMES_LATER);
    while (!order.isSewn && performance.now() < until) order.stitch();
    if (order.isSewn) finish(order);
  }
  for (const each of waiting) each.seenFrom = Infinity;
}
