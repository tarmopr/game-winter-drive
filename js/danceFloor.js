import * as THREE from 'three';
import { Accordion } from './accordion.js';
import { inOrder } from './guest.js';
import { OwnMittens } from './ownMittens.js';
import { SKIRT_CLOTH, feltHat, flare, folkSkirt } from './costumes.js';
import { NOTHING } from './danceSteps.js';
import { RESTING } from './troupe.js';
import { clamp, damp, smoothstep, wrapAngle } from './util.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TURN = Math.PI * 2;
const prefersStillness = matchMedia('(prefers-reduced-motion: reduce)');

// Two couples. In each of them one stands on side 1 and the other on side -1, and in the first one the other is you.
const COUPLES = {
  yours: { x: 0.20, z: 0.75, apart: 0.62, faces: 0, meets: 0.14 },
  others: { x: 1.22, z: -0.55, apart: 0.46, faces: Math.PI / 2, meets: 0 },
};
const PLACES = [{ couple: 'yours', side: 1 }, { couple: 'others', side: -1 }, { couple: 'others', side: 1 }];
const PLAYS_AT = { x: -0.62, z: -0.86 };
const PLAYER_LOOKS = 0.28;
// Where somebody has got to by the time the camera turns to them.
const COMES_FROM = { evi: { x: -1.95, z: 0.34 }, tiiu: { x: -1.25, z: 0.60 }, rein: { x: 2.40, z: -1.00 } };
const GETS_UP_AFTER = 2.6;
const skirtOf = (id) => ['root', (materials) => folkSkirt(materials, SKIRT_CLOTH[id])];
const WEARS = { evi: skirtOf('evi'), tiiu: skirtOf('tiiu'), rein: ['head', feltHat] };
// A hat sinks into a mop further than onto a head.
const SINKS_IN = 0.045;

const EYES = 1.60;
// A phone held sideways has the plates to press over the lower half, and the captions over the faces. So one looks down to clap and up to talk.
const YOUR_VIEWS = { usual: { fov: 56, looks: 1.24, talks: 1.38 }, upright: { fov: 74, looks: 1.22, talks: 1.22 }, wide: { fov: 60, looks: 1.16, talks: 1.42 } };
const ASIDE = 0.17;
const READY = { ahead: 0.27, up: 1.17 };
const MEETS_AT = 1.31;
const OWN = { ahead: 0.38, up: 1.26, apart: 0.020 };
const HOLDS = { aside: 0.25, up: 1.10 };
const YOURS = { ready: { ahead: 0.50, aside: 0.215, up: 1.335 }, met: { ahead: 0.72, up: 1.33 }, own: { ahead: 0.50, aside: 0.034, up: 1.37 }, holds: { ahead: 0.56, aside: 0.25, up: 1.215 }, elbow: { ahead: 0.14, aside: 0.27, up: 1.00 }, wrist: 0.085 };
// From the palm to the fingertips, so that two hands meet and do not go through each other.
const FINGERS = 0.07;
// In seconds: how long a hand takes to get there and back.
const GOES = 0.24;
const COMES_BACK = 0.22;
const STRIKES = 0.05;
// A partner who sees your hand coming holds out their own.
const ANSWERS = 0.08;
const BOUNCE = 0.026;
const LIFTS = { foot: 0.055, aside: 0.095, ahead: 0.02 };
const LOOKS_AT_YOU_FOR = 1.8;
const TURNS_TO_YOU = 0.45;
const BELLOWS_TURN_EVERY = 8;
// The camera comes a little after everybody else, and gets the last beat to catch up.
const ROUND_BY = 0.84;
const CAUGHT_UP = 0.02;

// A point in the room, so far ahead of somebody and so far to their left.
const beside = (into, { x, z }, turn, far, left, up) => into.set(x - Math.cos(turn) * left + Math.sin(turn) * far, up, z - Math.sin(turn) * left - Math.cos(turn) * far);
const [goal, place] = [v3(), v3()];

// The floor of the hall with the chairs pushed back: who stands where, whose hands meet, and where you look from.
export class DanceFloor {
  constructor(company, room) {
    Object.assign(this, { company, room, isOpen: false, dancers: [], turned: 0, struck: NOTHING, sinceStrike: 9, staresFor: 0, isAwaited: false, ease: 0, whirls: 0, isWhirling: false, wardrobe: new Map() });
    this.accordion = new Accordion(room.materials);
    this.accordion.root.visible = false;
    company.host.person.body.add(this.accordion.root);
    room.castShadowsOf(this.accordion.root);
    this.mittens = new OwnMittens(room);
    const { usual, ...others } = Object.fromEntries(Object.entries(YOUR_VIEWS).map(([name, { fov, ...heights }]) => [name, { eye: [0, EYES, 0], aim: [0, heights.talks, 0], fov, heights }]));
    this.views = [usual, ...Object.values(others)];
    room.views.dance = { ...usual, ...others };
    this.stand(0);
  }

  // Everybody finds their place while the camera looks at somebody else. The first of them dances with you.
  gather(ids) {
    const { company, room } = this;
    this.isOpen = true;
    this.isAwaited = false;
    this.ease = 0;
    this.dancers = ids.map((id, i) => ({ id, guest: this.dancerFor(id), ...PLACES[i], isThere: false }));
    for (const dancer of this.dancers) this.begin(dancer);
    const { host } = company;
    Object.assign(host, { busy: null, speed: 0, wantedHeading: PLAYER_LOOKS, heading: PLAYER_LOOKS });
    host.root.position.set(PLAYS_AT.x, 0, PLAYS_AT.z);
    this.accordion.root.visible = true;
    room.stage.lightFloor();
    for (const index of [0, 1]) host.put(index, () => this.onAccordion(index));
    room.tickets.clear();
  }

  dancerFor(id) {
    const { company } = this;
    return company.isHere(id) ? company.guests[id] : company.troupe.mopFor(id);
  }

  begin(dancer) {
    const { guest, id } = dancer;
    guest.hands = [null, null];
    dancer.costume = this.dress(id, guest);
    if (!guest.person.arms) {
      this.putInPlace(dancer);
      return;
    }
    const { x, z } = COMES_FROM[id];
    guest.root.position.set(x, 0, z);
    Object.assign(guest, { pose: {}, resting: RESTING[id] });
    Object.assign(guest.person.now, { sit: 0, knees: 0 });
    guest.do(inOrder(this.getsUp(), this.takesPlace(dancer)));
  }

  // Nobody hurries before you are waiting for them.
  *getsUp() {
    for (let left = GETS_UP_AFTER; left > 0 && !this.isAwaited;) left -= yield;
  }

  // A mop gets dressed up like everybody else.
  dress(id, guest) {
    if (!this.wardrobe.has(guest)) {
      const [part, sew] = WEARS[id];
      const costume = sew(this.room.materials);
      if (part === 'head' && !guest.person.arms) costume.position.y = -SINKS_IN;
      guest.person[part].add(costume);
      this.room.castShadowsOf(costume);
      this.wardrobe.set(guest, costume);
    }
    const costume = this.wardrobe.get(guest);
    costume.visible = true;
    return costume;
  }

  putInPlace(dancer) {
    const { x, z, heading } = this.placeOf(dancer);
    dancer.guest.root.position.set(x, 0, z);
    dancer.guest.wantedHeading = heading;
    dancer.isThere = true;
  }

  *takesPlace(dancer) {
    const { guest } = dancer;
    const { x, z, heading } = this.placeOf(dancer);
    yield* guest.walkTo(x, z);
    guest.wantedHeading = heading;
    dancer.isThere = true;
  }

  // Whether the music can begin. Whoever still sits hears that it is time.
  isReady() {
    this.isAwaited = true;
    return this.dancers.every(({ isThere }) => isThere);
  }

  // Everybody moves up one place.
  moveUp() {
    this.isWhirling = false;
    this.stand(0);
    this.dancers.push(this.dancers.shift());
    for (const [i, dancer] of this.dancers.entries()) {
      Object.assign(dancer, PLACES[i], { isThere: false });
      dancer.guest.put(0, null);
      dancer.guest.put(1, null);
      dancer.guest.do(this.takesPlace(dancer));
    }
    this.ease = 0;
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.room.stage.lightTable();
    this.accordion.root.visible = this.mittens.root.visible = false;
    for (const { guest, costume } of this.dancers) {
      costume.visible = false;
      if (!guest.person.arms) guest.root.visible = false;
    }
    this.dancers = [];
    this.isWhirling = false;
    this.stand(0);
  }

  get partner() {
    return this.dancers[0];
  }

  placeOf({ couple, side }) {
    const { x, z, apart, faces } = COUPLES[couple];
    const turn = faces + this.turned;
    return { x: x + side * apart * Math.sin(turn), z: z - side * apart * Math.cos(turn), heading: side > 0 ? -turn : Math.PI - turn };
  }

  onAccordion(index) {
    const { room, company: { host } } = this;
    return room.root.worldToLocal(host.person.body.localToWorld(this.accordion.handAt(index, v3(0, 0, 0))));
  }

  // You strike when you press, whatever the others do.
  strike(sign) {
    this.struck = sign;
    this.sinceStrike = 0;
  }

  // Somebody clapped where nobody claps.
  stare() {
    this.staresFor = LOOKS_AT_YOU_FOR;
  }

  watchedBy(guest) {
    const { company } = this;
    if (guest === company.speaker || this.staresFor > 0) return () => company.you;
    if (company.speaker) return () => company.headOf(company.speaker);
    const dancer = this.dancers.find((each) => each.guest === guest);
    if (!dancer || dancer.couple === 'yours') return () => company.you;
    const mate = this.dancers.find(({ couple, side }) => couple === dancer.couple && side !== dancer.side);
    return () => company.headOf(mate.guest);
  }

  // Your place, and where you look from it.
  stand(turned) {
    const { x, z, apart, faces } = COUPLES.yours;
    this.turned = turned;
    const [dx, dz] = [apart * Math.sin(faces + turned), apart * Math.cos(faces + turned)];
    const looksUp = Math.max(1 - this.ease, 0.5 * this.whirls, this.staresFor > 0 ? 1 : 0);
    for (const { eye, aim, heights } of this.views) {
      eye[0] = x - dx;
      eye[2] = z + dz;
      aim[0] = x + dx;
      aim[1] = heights.looks + (heights.talks - heights.looks) * looksUp;
      aim[2] = z - dz;
    }
  }

  // The camera glides after you, so whoever whirls with you goes by where it really is.
  get facing() {
    const { x, z } = COUPLES.yours;
    const { eye } = this.room.village.indoors;
    return Math.atan2(x - eye.x, eye.z - z);
  }

  // round: what is being danced, or nothing at all.
  update(dt, round) {
    if (!this.isOpen) return;
    this.ease = damp(this.ease, round ? 1 : 0, 3, dt);
    this.staresFor -= dt;
    this.sinceStrike += dt;
    const whirled = round && !prefersStillness.matches ? smoothstep(0, 1, round.whirled / ROUND_BY) : 0;
    this.stand(whirled * TURN);
    const swirled = this.whirls;
    this.whirls = damp(this.whirls, round?.bar?.kind === 'whirl' ? 1 : 0, 9, dt);
    const isFlaring = Math.abs(this.whirls - swirled) > 0.0005;
    if (whirled > 0 && whirled < 1) this.isWhirling = true;
    else if (Math.abs(wrapAngle(this.facing - this.turned)) < CAUGHT_UP) this.isWhirling = false;
    if (this.isWhirling) this.turned = this.facing;
    const bounce = this.bounceOf(round);
    const reaches = round ? this.reachesFor(round.around, round.time) : [];
    for (const dancer of this.dancers) {
      if (!dancer.guest.person.arms) dancer.guest.update(dt);
      if (!dancer.isThere) continue;
      if (this.isWhirling) this.follow(dancer);
      else this.turnToYou(dancer);
      if (isFlaring && dancer.costume.parent !== dancer.guest.person.head) flare(dancer.costume, this.whirls);
      this.dance(dancer, reaches, bounce);
    }
    this.moveMittens(round);
    this.squeeze(round);
  }

  follow(dancer) {
    const { x, z, heading } = this.placeOf(dancer);
    const { guest } = dancer;
    guest.root.position.set(x, guest.root.position.y, z);
    guest.heading = guest.wantedHeading = heading;
    guest.root.rotation.y = heading;
  }

  // With the shoulders as well, because a neck only goes so far.
  turnToYou(dancer) {
    const { heading, x, z } = this.placeOf(dancer);
    const { guest, couple } = dancer;
    const { eye } = this.room.village.indoors;
    const away = wrapAngle(Math.atan2(eye.x - x, eye.z - z) - heading);
    guest.wantedHeading = heading + (couple === 'others' && this.staresFor > 0 ? TURNS_TO_YOU * away : 0);
  }

  // Up and down once a beat, and not at all in the silence.
  bounceOf(round) {
    if (!round || round.step < 0 || round.bar?.kind === 'silence') return { up: 0, step: 0 };
    return { up: Math.abs(Math.sin((round.step / 2) * Math.PI)), step: round.step };
  }

  // How far the hands are on their way to a clap, 0 to 1.
  reachesFor({ before, after }, time) {
    const from = before ? clamp(1 - (time - before.at) / COMES_BACK, 0, 1) : 0;
    const to = after ? clamp(1 - (after.at - time) / GOES, 0, 1) : 0;
    return [{ sign: before?.sign, share: smoothstep(0, 1, from) }, { sign: after?.sign, share: to * to }, this.answer];
  }

  // Yours, out of turn: whoever dances with you meets it all the same.
  get answer() {
    const { struck, sinceStrike } = this;
    const share = sinceStrike < ANSWERS ? sinceStrike / ANSWERS : 1 - (sinceStrike - ANSWERS) / COMES_BACK;
    return { by: 'yours', sign: struck === 'o' ? NOTHING : struck, share: smoothstep(0, 1, clamp(share, 0, 1)) };
  }

  dance({ guest, side, couple }, reaches, bounce) {
    const { root, person } = guest;
    root.position.y = BOUNCE * bounce.up * this.ease;
    if (!person.arms) return;
    const size = root.scale.y;
    const turn = Math.PI - guest.heading;
    const { apart, meets } = COUPLES[couple];
    for (const index of [0, 1]) {
      const aside = index ? -1 : 1;
      // Who stands on side -1 begins with the left hand, like you.
      const joins = (index === 0) === (side < 0) ? '<' : '>';
      const at = (into, far, out, up) => beside(into, root.position, turn, far, aside * out, up);
      at(goal, READY.ahead, ASIDE, READY.up * size);
      for (const { sign, share, by = couple } of reaches) {
        if (share <= 0 || by !== couple || (sign !== joins && sign !== 'o')) continue;
        goal.lerp(sign === 'o' ? at(place, OWN.ahead, OWN.apart, OWN.up * size) : at(place, apart - side * meets - FINGERS, ASIDE, MEETS_AT), share);
      }
      if (this.whirls > 0.01) goal.lerp(at(place, apart - side * meets, HOLDS.aside, HOLDS.up), this.whirls);
      if (reaches.length) this.bring(guest, index, goal);
      else guest.put(index, null);
    }
    this.step(guest, turn, bounce);
  }

  // Without the usual ease, or the hands would come too late for the music.
  bring(guest, index, hand) {
    const { person, root } = guest;
    const pose = person.reachFor(index, root.parent.localToWorld(hand), 0.05);
    const { now } = person.arms[index];
    for (const key of ['forward', 'out', 'bend', 'inward']) now[key] += (pose[key] - now[key]) * this.ease;
    guest.put(index, now);
  }

  step(guest, turn, { up, step }) {
    const { root, person } = guest;
    const lifted = Math.floor(step / 2) % 2;
    for (const index of [0, 1]) {
      const at = beside(place, root.position, turn, LIFTS.ahead, (index ? -1 : 1) * LIFTS.aside, index === lifted ? LIFTS.foot * up * this.ease : 0);
      person.stepOn(index, root.parent.localToWorld(at));
    }
  }

  moveMittens(round) {
    const { root, arms } = this.mittens;
    root.visible = Boolean(round) || this.ease > 0.2;
    if (!root.visible) return;
    const { eye } = this.room.village.indoors;
    const turn = this.facing;
    const { sinceStrike } = this;
    const share = sinceStrike < STRIKES ? sinceStrike / STRIKES : smoothstep(0, 1, clamp(1 - (sinceStrike - STRIKES) / COMES_BACK, 0, 1));
    const sway = round ? 0.012 * Math.sin((round.step / 2) * Math.PI) : 0;
    for (const arm of arms) {
      const { side, wrist, elbow } = arm;
      const isOwn = this.struck === 'o';
      const strikes = isOwn || this.struck === (side > 0 ? '<' : '>') ? share : 0;
      const at = (into, { ahead: far, aside = ASIDE, up }) => beside(into, eye, turn, far, side * aside, up);
      at(wrist, YOURS.ready).lerp(at(place, isOwn ? YOURS.own : YOURS.met), strikes).lerp(at(place, YOURS.holds), this.whirls);
      wrist.y += sway - YOURS.wrist - 0.5 * (1 - this.ease);
      at(elbow, YOURS.elbow);
      elbow.y -= 0.5 * (1 - this.ease);
      // A mitten is worn on the left like on the right, with the thumb inside.
      this.mittens.place(arm, { turn: -turn, fold: isOwn ? 1.35 * strikes : 0.30 * (1 - strikes), tip: 0.12 + (isOwn ? 0.25 : 0.10) * strikes + 1.05 * this.whirls });
    }
  }

  // In and out every two bars, and held in the silence.
  squeeze(round) {
    if (!round || round.step < 0) {
      this.accordion.squeeze(0.35);
      return;
    }
    const { kind } = round.bar ?? {};
    if (kind === 'silence' || kind === 'over') return;
    const along = (round.step / BELLOWS_TURN_EVERY) % 2;
    this.accordion.squeeze(smoothstep(0, 1, along < 1 ? along : 2 - along));
  }
}
