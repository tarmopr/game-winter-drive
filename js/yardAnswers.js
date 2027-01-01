import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { yardThings } from './yards.js';
import { Cellars } from './cellars.js';
import { FrozenWashing } from './frozenWashing.js';
import { HiveChoir } from './hiveChoir.js';
import { HOSTS } from './hosts.js';
import { Kennels } from './kennels.js';
import { MilkStand } from './milkStand.js';
import { Outhouses } from './outhouses.js';
import { Talk } from './talk.js';

const ANSWERS = { outhouse: Outhouses, hive: HiveChoir, washing: FrozenWashing, kennel: Kennels, cellar: Cellars, milkStand: MilkStand };
const KINDS = Object.keys(ANSWERS);
const HEARS_WITHIN = 10;
const LINE_STAYS = 5;
const STILL_BELOW = 0.5;

// Three doors in a row are one place to stop at, and so are four hives.
function spotsOf(kind) {
  const things = yardThings.filter((thing) => thing.kind === kind);
  const homes = [...new Set(things.map(({ house }) => house))];
  return homes.map((house) => ({ kind, house, things: things.filter((thing) => thing.house === house), honks: 0 }));
}

const isStanding = ({ piece }) => !piece?.isBroken;

// What stands in the yards, and answers. Each kind of thing has somebody who knows how: hearHorn(spot) returns whether it has answered, seeLamps(spot), deedAt(spot), update(dt, near, stoodFor), attraction and reset().
export class YardAnswers {
  constructor(scene, village) {
    const { physics, game, sound } = village;
    Object.assign(this, { village, car: physics, game, sound });
    this.talk = new Talk(village);
    this.spots = KINDS.flatMap(spotsOf);
    this.answerers = Object.fromEntries(Object.entries(ANSWERS).map(([kind, Answerer]) => [kind, new Answerer(scene, village, this.spots.filter((spot) => spot.kind === kind), this)]));
    this.reset();
  }

  reset() {
    this.talk.stop();
    Object.assign(this, { near: null, stoodFor: 0, discovery: null });
    for (const spot of this.spots) spot.honks = 0;
    for (const kind of KINDS) this.answerers[kind].reset();
  }

  save() {
    return { free: this.answerers.outhouse.free };
  }

  restore({ free }) {
    this.answerers.outhouse.leaveFree(free);
  }

  get mayAnswer() {
    const { game, choice, chauffeur, stroll } = this.village;
    return ['driving', 'finished'].includes(game.state) && !game.isWrappingUp && !choice.isOpen && !chauffeur.isDriving && !stroll.isGoing && !game.race;
  }

  get isCarStill() {
    return Math.hypot(this.car.vx, this.car.vz) < STILL_BELOW;
  }

  awayFromCar({ x, z }) {
    return Math.hypot(this.car.x - x, this.car.z - z);
  }

  distanceTo({ things }) {
    let nearest = Infinity;
    for (const thing of things) if (isStanding(thing)) nearest = Math.min(nearest, this.awayFromCar(thing));
    return nearest;
  }

  // Whoever stands closer to the door means the people inside.
  nearest() {
    let best = null;
    let distance = HEARS_WITHIN;
    for (const spot of this.spots) {
      const away = this.distanceTo(spot);
      if (away < distance) [best, distance] = [spot, away];
    }
    return best && distance < Math.min(this.awayFromCar(best.house.yard), this.awayFromCar(best.house.doorstep)) ? best : null;
  }

  isNearerThan(metres) {
    return Boolean(this.near) && this.distanceTo(this.near) < metres;
  }

  update(dt) {
    this.talk.update();
    const near = this.nearest();
    this.stoodFor = near && near === this.near && this.isCarStill ? this.stoodFor + dt : 0;
    this.near = near;
    // Muri would honk out of boredom, and speak out of turn.
    if (this.stoodFor) this.village.passenger.dozeOff();
    for (const kind of KINDS) this.answerers[kind].update(dt, near?.kind === kind ? near : null, this.stoodFor);
  }

  hearHorn() {
    const { near } = this;
    if (!near || !this.mayAnswer) return false;
    near.honks++;
    return this.answerers[near.kind].hearHorn(near);
  }

  seeLamps() {
    if (this.near && this.mayAnswer) this.answerers[this.near.kind].seeLamps?.(this.near);
  }

  get deed() {
    const { near, stoodFor } = this;
    return near && stoodFor > 0.8 && this.mayAnswer ? this.answerers[near.kind].deedAt?.(near) ?? null : null;
  }

  get attraction() {
    for (const kind of KINDS) {
      const { attraction } = this.answerers[kind];
      if (attraction) return attraction;
    }
    return null;
  }

  // How the album takes its picture: from so many metres in front of a thing and beside it, looking at a point so high up.
  portraitOf({ x, z, yaw }, { out, aside = 0, up, at, height, flash }) {
    const from = new THREE.Vector3(x + Math.sin(yaw) * out + Math.cos(yaw) * aside, 0, z + Math.cos(yaw) * out - Math.sin(yaw) * aside);
    from.y = groundHeight(from.x, from.z) + up;
    return Object.assign(new THREE.Vector3(x, groundHeight(x, z) + at, z), { viewpoint: from, height, flash });
  }

  discover(find, subject) {
    this.discovery = { find, subject };
    this.village.surprises.found.add(find);
  }

  placeOf(find) {
    return this.discovery?.find === find ? this.discovery.subject : null;
  }

  // Out for a drive, or singing somewhere.
  isOut({ id }) {
    const { evenings, stories, surprises } = this.village;
    return evenings.aboard.includes(id) || stories.traffic.out.includes(id) || Boolean(surprises.noteOnDoorOf({ id }));
  }

  ownerOf({ id, person }) {
    return { name: person, pitch: HOSTS[id]?.pitch ?? 130 };
  }

  tell(by, ...lines) {
    this.talk.tell(lines.map((says) => ({ by, says })));
  }

  narrate([estonian, english]) {
    this.talk.stop();
    this.game.say(estonian, english, LINE_STAYS);
  }
}
