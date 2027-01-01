import * as THREE from 'three';
import { BatonHand } from './batonHand.js';
import { drawByApparentSize } from './detail.js';
import { Flush } from './flush.js';
import { Kit } from './kit.js';
import { Mop } from './mop.js';
import { bakeFigures } from './sculpt.js';
import { HALL_PEOPLE } from './hallPeople.js';
import { SONG_PEOPLE } from './songPeople.js';
import { STAGE } from './stage.js';
import { sewn, soon } from './tailor.js';
import { clamp, damp, wrapAngle } from './util.js';
import { Villager } from './villager.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const color = (hex) => new THREE.Color(hex);
const prefersStillness = matchMedia('(prefers-reduced-motion: reduce)');

// Three rows, each in the gaps of the one before it. An upright phone is not wider than that.
const ROWS = [{ z: -3.74, up: 0 }, { z: -4.10, up: 0.22 }, { z: -4.46, up: 0.44 }];
// Where somebody stands, which part they sing, and how long their breath lasts.
const PLACES = {
  tiiu: { row: 0, x: -0.78, part: 'soprano', air: Infinity }, evi: { row: 0, x: -0.26, part: 'soprano', air: 11.0 }, aino: { row: 0, x: 0.26, part: 'alto', air: 12.2 }, milvi: { row: 0, x: 0.78, part: 'alto', air: 11.6 },
  helgi: { row: 1, x: -0.52, part: 'alto', air: 9.2 }, maie: { row: 1, x: 0, part: 'alto', air: 8.4 }, sirje: { row: 1, x: 0.52, part: 'soprano', air: 10.4 },
  jaan: { row: 2, x: -0.78, part: 'bass', air: 5.5 }, ants: { row: 2, x: -0.26, part: 'tenor', air: 9.8 }, rein: { row: 2, x: 0.26, part: 'bass', air: 7.6 }, heino: { row: 2, x: 0.78, part: 'bass', air: 7.0 },
};
const IDS = Object.keys(PLACES);
// Whoever takes a breath in secret is back before anybody has noticed.
const SNEAKS = { id: 'jaan', for: 1.0, air: 8.8 };
const LEADERS = ['aino', 'helgi', 'maie', 'sirje', 'milvi'];
// A mop sings in tune, but quietly.
const AS_A_MOP = 0.3;
// It is shorter than a singer and would vanish behind its folder, so it stands on an upturned bucket.
const BUCKET = { high: 0.43, top: 0.105, rim: 0.145 };

// Behind a folder and two other people there is not much to see of anybody, so it is drawn like something of this radius.
const SEEN_OF_A_BODY = 0.05;
const FACES = 3.4;
const EYES = 1.60;
const FOLDER = { up: 1.13, ahead: 0.335, half: 0.135, height: 0.30, opens: 0.30, leans: 0.55 };
const HAND = { aside: 0.105, up: 1.095, ahead: 0.315, inward: 0.25 };
const [COVER, PAPER, BENCH, LEGS, ZINC] = [0x1d2f57, 0xe9e2cf, 0x9a6a3c, 0x5a3118, 0x8f979b].map(color);

// How far a mouth opens for a vowel, and how wide.
const MOUTHS = { a: [1, 1], ä: [0.9, 1.15], e: [0.6, 1.2], i: [0.34, 1.3], o: [0.75, 0.72], ö: [0.6, 0.72], u: [0.42, 0.56], ü: [0.34, 0.62], õ: [0.5, 1] };
const LIPS_MEET_FOR = 0.06;
const TIPTOE = 0.045;
const NECK = { turns: 1.1, nods: 0.35, follows: 6 };
const SWAYS = 0.016;
const PANTS = { deep: 0.012, often: 11 };
// From when on a held note can be seen in their faces, and when they are as red as they get.
const REDDENS = { from: 2.5, until: 10 };

const placeOf = (id) => {
  const { row, x } = PLACES[id];
  const { z, up } = ROWS[row];
  return { x, y: STAGE.floor + up, z, heading: Math.atan2(-x, FACES) };
};

const WHOLE_CHOIR = {
  eye: [0, 2.0, -1.45], aim: [0, 2.40, -4.1], fov: 40,
  wide: { eye: [0, 2.0, -1.35], aim: [0, 2.52, -4.1], fov: 38 },
  upright: { eye: [0, 2.0, -0.85], aim: [0, 1.72, -4.1], fov: 66 },
};
// Closer to whoever speaks, without stepping out of the place from which one leads.
const closerTo = (id) => {
  const { x, y, z } = placeOf(id);
  const eye = [x * 0.45, 2.05, -1.75];
  const face = y + 1.58;
  return { eye, aim: [x * 0.9, face + 0.04, z], fov: 32, wide: { eye, aim: [x * 0.9, face + 0.24, z], fov: 36 }, upright: { eye, aim: [x * 0.9, face - 0.50, z], fov: 21 } };
};

// Stands still, and is therefore drawn in one go, except for the head.
class Singer {
  constructor(id, person, material) {
    const { name, pitch, scale } = SONG_PEOPLE[id];
    Object.assign(this, { id, name, pitch, watching: null });
    person.update(0);
    for (const index of [0, 1]) bend(person, index, folderHand(index, v3()));
    const { head, expression } = person;
    head.updateWorldMatrix(true, false);
    head.matrixWorld.decompose(head.position, head.quaternion, head.scale);
    sewn(person.root);
    head.removeFromParent();
    this.root = new THREE.Group();
    this.root.scale.set(...scale);
    const body = bakeFigures(person.root, material);
    drawByApparentSize(body, SEEN_OF_A_BODY);
    this.root.add(head, body);
    this.person = { head, expression };
  }

  update(dt) {
    const { root, person: { head, expression } } = this;
    expression.update(dt);
    if (!this.watching) return;
    const { x, y, z } = this.watching();
    const { position } = root;
    const turn = clamp(wrapAngle(Math.atan2(x - position.x, z - position.z) - root.rotation.y), -NECK.turns, NECK.turns);
    const nod = clamp(Math.atan2(position.y + EYES * root.scale.y - y, Math.hypot(x - position.x, z - position.z)), -NECK.nods, NECK.nods);
    head.rotation.y = damp(head.rotation.y, turn, NECK.follows, dt);
    head.rotation.x = damp(head.rotation.x, nod, NECK.follows, dt);
  }
}

const folderHand = (index, into) => into.set(index ? -HAND.aside : HAND.aside, HAND.up, HAND.ahead);

function bend(person, index, at) {
  const { side, shoulder, elbow } = person.arms[index];
  const { forward, out, bend: bent, inward } = person.reachFor(index, at, HAND.inward);
  shoulder.rotation.set(-forward, 0, side * out);
  elbow.rotation.set(-bent, -side * inward, 0);
}

// The choir behind the red curtain: who stands where, who still has breath, and what it looks like.
export class SongStand {
  constructor(company, room) {
    Object.assign(this, { company, room, isOpen: false, people: null, singers: {}, mops: {}, buckets: {}, members: [], gaze: v3(), clock: 0, soloist: null });
    this.toYou = () => company.you;
    this.toGaze = () => this.gaze;
    Object.assign(room.views, { choir: WHOLE_CHOIR }, Object.fromEntries(IDS.map((id) => [`sings ${id}`, closerTo(id)])));
  }

  // Seven more people take a while to sculpt, so it begins as soon as somebody thinks of singing.
  expect() {
    const { figure } = this.room.materials;
    this.people ??= Object.entries(SONG_PEOPLE).map(([id, { outfit }]) => [id, soon(() => new Villager(figure, { ...outfit, isSeated: PLACES[id].row > 0 }))]);
  }

  build() {
    this.expect();
    const { room, people } = this;
    this.root = new THREE.Group();
    room.stage.set.add(this.root);
    const kit = new Kit().setFrame(0, 0, 0, 0);
    for (const { z, up } of ROWS) if (up) this.bench(kit, z, up);
    for (const id of IDS) this.folder(kit, placeOf(id), (SONG_PEOPLE[id] ?? HALL_PEOPLE[id]).scale);
    kit.setFrame(0, 0, 0, 0);
    kit.finish(this.root, room.materials);
    for (const [id, person] of people) {
      const singer = new Singer(id, person, room.materials.figure);
      this.singers[id] = singer;
      this.root.add(singer.root);
    }
    this.flush = new Flush(room.materials.figure);
    this.hand = new BatonHand(room, this.company.floor.mittens);
    room.castShadowsOf(this.root);
  }

  bench(kit, z, up) {
    const y = STAGE.floor + up;
    kit.box('varnish', 0, y - 0.02, z + 0.02, 2.30, 0.04, 0.34, BENCH, { skipBottom: false });
    for (const x of [-1.02, 0, 1.02]) kit.box('varnish', x, STAGE.floor + (up - 0.04) / 2, z + 0.02, 0.05, up - 0.04, 0.28, LEGS);
  }

  // Open, with the notes towards whoever sings.
  folder(kit, { x, y, z, heading }, [, tall, deep]) {
    kit.setFrame(x, y, z, heading);
    const { up, ahead, half, height, opens, leans } = FOLDER;
    const at = (across, along, off) => {
      const [dx, dy, dz] = [across * half * Math.cos(opens), (along - 0.5) * height, off - Math.abs(across) * half * Math.sin(opens)];
      return v3(dx, up * tall + dy * Math.cos(leans) - dz * Math.sin(leans), ahead * deep + dy * Math.sin(leans) + dz * Math.cos(leans));
    };
    for (const [a, b] of [[-1, 0], [0, 1]]) {
      kit.quad('paint', at(a, 0, 0), at(b, 0, 0), at(b, 1, 0), at(a, 1, 0), COVER);
      kit.quad('cloth', at(b * 0.96, 0.03, -0.004), at(a * 0.96, 0.03, -0.004), at(a * 0.96, 0.98, -0.004), at(b * 0.96, 0.98, -0.004), PAPER);
    }
  }

  // Everybody climbs up while it is dark. isAway: of somebody who lives there.
  gather(isAway) {
    if (!this.root) this.build();
    const { company } = this;
    this.isOpen = this.root.visible = true;
    document.body.classList.add('at-choir');
    for (const [id, { home }] of Object.entries(SONG_PEOPLE)) {
      this.singers[id].root.visible = !isAway(home);
      company.guests[id] = this.singers[id];
    }
    this.members = IDS.map((id) => this.memberFor(id));
    for (const member of this.members) this.standUp(member);
    this.leader = LEADERS.find((id) => company.isHere(id));
    this.beQuiet();
  }

  memberFor(id) {
    const isHere = this.company.isHere(id);
    const { part, air } = PLACES[id];
    const place = placeOf(id);
    if (!isHere) this.putBucketAt(id, place);
    return { id, part, air, isHere, body: isHere ? this.company.guests[id] : this.mopFor(id), ...place, y: place.y + (isHere ? 0 : BUCKET.high), isOut: false, openness: 0, width: 1, lift: 0 };
  }

  mopFor(id) {
    const { company, room, mops } = this;
    if (!(id in SONG_PEOPLE)) return company.troupe.mopFor(id);
    mops[id] ??= new Mop(room, SONG_PEOPLE[id].name, SONG_PEOPLE[id]);
    mops[id].root.visible = true;
    return mops[id];
  }

  putBucketAt(id, { x, y, z }) {
    this.buckets[id] ??= this.makeBucket(x, y, z);
    this.buckets[id].visible = true;
  }

  makeBucket(x, y, z) {
    const { high, top, rim } = BUCKET;
    const bucket = new THREE.Group();
    const kit = new Kit().setFrame(x, y, z, 0);
    kit.cylinder('metal', v3(0, 0.012, 0), v3(0, high, 0), rim, top, 18, ZINC);
    kit.cylinder('metal', v3(), v3(0, 0.024, 0), rim + 0.008, rim + 0.008, 18, ZINC);
    kit.finish(bucket, this.room.materials);
    this.room.castShadowsOf(bucket);
    this.root.add(bucket);
    return bucket;
  }

  standUp({ id, body, isHere, x, y, z, heading }) {
    body.root.position.set(x, y, z);
    body.root.rotation.y = heading;
    Object.assign(body, { heading, wantedHeading: heading });
    if (!isHere) return;
    this.flush.tint(body.person.head);
    if (id in SONG_PEOPLE) return;
    const { person, root } = body;
    Object.assign(body, { busy: null, speed: 0, pose: {}, hands: [null, null] });
    Object.assign(person.now, { sit: 0, lean: 0, knees: 0 });
    person.update(0);
    body.resting = [0, 1].map((index) => person.reachFor(index, root.localToWorld(folderHand(index, v3())), HAND.inward));
  }

  disperse() {
    if (!this.isOpen) return;
    const { company, members } = this;
    this.isOpen = this.root.visible = false;
    document.body.classList.remove('at-choir');
    this.hand.lower();
    for (const { id, body, isHere } of members) {
      if (!isHere) body.root.visible = this.buckets[id].visible = false;
      else if (!(id in SONG_PEOPLE)) {
        body.root.rotation.z = 0;
        body.person.expression.sing(0, 1, false);
        this.flush.washOff(body.person.head);
      }
      if (id in SONG_PEOPLE) delete company.guests[id];
    }
    this.members = [];
  }

  isMissing(count) {
    return this.members.filter(({ isHere }) => !isHere).length >= count;
  }

  watchedBy(guest) {
    const { company, soloist } = this;
    if (guest === company.speaker) return this.toYou;
    const interesting = company.speaker ?? soloist;
    if (!interesting || interesting === guest) return this.toYou;
    const { x, y, z } = interesting.root.position;
    this.gaze.set(x, y + EYES, z);
    return this.toGaze;
  }

  // How much of a part is still singing, from 0 to 1.
  strengthOf(part) {
    let singing = 0;
    let all = 0;
    for (const member of this.members) {
      if (member.part !== part) continue;
      all++;
      if (!member.isOut) singing += member.isHere ? 1 : AS_A_MOP;
    }
    return singing / all;
  }

  // Who sings now: one of them, or everybody. The others look at whoever sings alone, and then at you, and that is how you know that it is your turn.
  shape(vowel, id = null) {
    [this.opensTo, this.widensTo] = MOUTHS[vowel];
    this.sinceSyllable = 0;
    this.alone = id;
    this.soloist = id ? this.company.guests[id] : null;
  }

  lookAt(id) {
    this.soloist = this.company.guests[id];
  }

  turnToYou() {
    this.soloist = null;
  }

  beQuiet() {
    this.opensTo = 0;
    this.widensTo = 1;
    this.sinceSyllable = 1;
    this.alone = this.soloist = null;
    for (const member of this.members) member.isOut = false;
  }

  // seconds: how long the note has been held. Returns whether somebody has just taken a breath in secret, and nobody was meant to see it.
  strain(seconds) {
    let isCaught = false;
    for (const member of this.members) {
      const isSneaking = member.id === SNEAKS.id && seconds > member.air && seconds < member.air + SNEAKS.for;
      const isOut = isSneaking || seconds > (member.id === SNEAKS.id ? SNEAKS.air : member.air);
      if (isSneaking && !member.isOut && member.isHere) isCaught = true;
      member.isOut = isOut;
    }
    this.flush.wanted = clamp((seconds - REDDENS.from) / (REDDENS.until - REDDENS.from), 0, 1);
    return isCaught;
  }

  // The only one who still has breath, if there is only one.
  get soleSinger() {
    let sole = null;
    for (const { id, isOut } of this.members) {
      if (isOut) continue;
      if (sole) return null;
      sole = id;
    }
    return sole;
  }

  calmDown() {
    this.flush.wanted = 0;
  }

  // height: of your hand, or null when it is down. beat: how far the song has got.
  update(dt, height, beat) {
    if (!this.isOpen) return;
    this.clock += dt;
    this.sinceSyllable += dt;
    this.flush.update(dt);
    const shut = this.sinceSyllable < LIPS_MEET_FOR ? 0.2 : 1;
    const loud = height ?? 0.5;
    const sway = prefersStillness.matches ? 0 : SWAYS * Math.sin((beat / 4) * Math.PI);
    for (const member of this.members) {
      const isSinging = this.opensTo > 0 && !member.isOut && (!this.alone || this.alone === member.id);
      this.move(member, dt, isSinging, shut * this.opensTo * (0.45 + 0.55 * loud), isSinging && !this.alone ? loud : 0, sway);
    }
  }

  move(member, dt, isSinging, opens, lifts, sway) {
    const { body, isHere, y } = member;
    member.openness = damp(member.openness, isSinging ? opens : 0, 22, dt);
    member.width = damp(member.width, this.widensTo, 16, dt);
    member.lift = damp(member.lift, lifts, 5, dt);
    const pants = member.isOut ? PANTS.deep * Math.sin(this.clock * PANTS.often) : 0;
    body.root.position.y = y + TIPTOE * member.lift + pants;
    body.root.rotation.z = sway;
    if (isHere) body.person.expression.sing(member.openness, member.width, isSinging && (member.air === Infinity || lifts > 0.8 || (this.alone === member.id && member.id !== this.leader)));
    else body.update(dt);
  }
}
