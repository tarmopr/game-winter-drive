import { distanceToObstacle } from './colliders.js';
import { nearestRoad } from './layout.js';
import { trackAlong, trackOnwards, trackOutOf, parkedAt, wayBetween, wholeRound } from './roadNet.js';
import { clamp } from './util.js';

const ROOM_BESIDE = 0.32;
const LOOKS_BACK = 3;
const LEAVES_GAP_AT_JUNCTION = 4.5;
const SLOWEST_GUESS = 2;
const [CROSSES_FROM, IS_ONCOMING, CROSSING_NEEDS] = [0.3, -0.9, 3.6];
const LEAVES_GAP_FOR_BACKING = 8.5;
const BACKS_OUT_AFTER = { seconds: 7, metres: 12 };
const STOPS_FOR_ANIMALS = 13;
const BACKS_AT = 1.9;
const CREEPS = 0.35;
const STANDS = 0.5;
// How somebody drives who has all evening, in m/s²: how hard they pull away, how hard they can brake and how hard they like to. goesRoundBelow: whoever is slower than that is overtaken.
// leavesGap: metres behind whoever is ahead. swings: metres sideways for every metre driven.
const UNHURRIED = { eagerness: 1, pullsAwayAt: () => 1.5, brakes: 3.4, stopsGently: 1.3, goesRoundBelow: STANDS, leavesGap: 2.6, swings: 0.14 };
const STEERS_SLOWLY = 0.5;
const IS_THERE_WITHIN = 0.12;
// How far to the right of the own lane one may go to let somebody by. Negative: round something that stands in the way.
const MAKES_ROOM = [0, 0.35, 0.65];
const GOES_ROUND = [-0.7, -1.3, -1.9, -2.4];
const SEES_ONCOMING = 34;
// Any later, and there is no room left to swing out.
const PULLS_OUT_WITHIN = 24;

const towards = (from, to, most) => from + clamp(to - from, -most, most);

// Somebody driving from one yard to another: out backwards, along the right-hand lane, and in again. Knows nothing of what the car looks like.
export class Traveller {
  constructor(village, { cruises, stance }) {
    const { physics, wildlife, game } = village;
    Object.assign(this, { player: physics, grid: physics.grid, wildlife, game, stance, usually: { ...UNHURRIED, cruises } });
    this.manner = this.usually;
    this.needsRoom = stance.size.hx + ROOM_BESIDE;
    this.body = { box: true, x: 0, z: 0, yaw: 0, ...stance.size, kind: 'house', pace: 0, isBacking: false };
    this.playersBody = { box: true };
    this.speed = this.aside = this.turned = this.blockedFor = 0;
    this.track = null;
    this.stopsAt = null;
    this.isHeldUp = false;
    // Everybody else who drives. The first ones go first where two ways meet.
    this.others = [];
    this.goFirst = [];
  }

  get isParked() {
    return !this.track;
  }

  get isBacking() {
    return this.leg === 'backing';
  }

  // Along the main road one way or the other, or 0 anywhere else.
  get directionOnMainRoad() {
    const { x, z, yaw } = this.body;
    const { road, distance, tx, tz } = nearestRoad(x, z, ['main', 'lane']);
    return road.kind === 'main' && distance < road.halfWidth ? Math.sign(Math.sin(yaw) * tx + Math.cos(yaw) * tz) : 0;
  }

  // The rear axle stands behind the front one, along the way.
  standAt({ x, z, tx, tz }) {
    const { wheelbase } = this.stance;
    this.front = { x, z };
    this.rear = { x: x - tx * wheelbase, z: z - tz * wheelbase };
    this.settle();
  }

  // Which way it looks, as a place on a track.
  get pose() {
    const { front, rear, stance: { wheelbase } } = this;
    return { ...front, tx: (front.x - rear.x) / wheelbase, tz: (front.z - rear.z) / wheelbase };
  }

  parkAt(id) {
    Object.assign(this, { at: id, to: null, leg: 'parked', track: null, speed: 0, aside: 0, blockedFor: 0, stopsAt: null, manner: this.usually });
    this.standAt(parkedAt(id));
  }

  // to: a house. The same one again means once all the way round.
  setOff(to) {
    this.way = to === this.at ? wholeRound(to, 1) : wayBetween(this.at, to);
    Object.assign(this, { to, leg: 'backing', metres: this.stance.wheelbase, blockedFor: 0 });
    this.track = trackOutOf(this.at, this.way);
  }

  driveOff() {
    Object.assign(this, { leg: 'ahead', metres: 0, aside: 0, speed: 0 });
    this.track = trackAlong(this.way, this.to, this.pose);
  }

  // From where the track begins, with a manner of its own.
  race(track, manner) {
    Object.assign(this, { track, manner, leg: 'ahead', metres: 0, aside: 0, speed: 0, blockedFor: 0, stopsAt: null });
    this.standAt(track.pose(0));
  }

  // Lets the others go, and drives on to a house as usual.
  goOnTo(to, direction) {
    Object.assign(this, { to, leg: 'ahead', metres: 0, aside: 0, manner: this.usually });
    this.track = trackOnwards(this.pose, direction, to);
  }

  takeAway() {
    this.grid.remove(this.body);
  }

  // Returns the metres rolled, negative when backing.
  update(dt) {
    if (!this.track) return 0;
    const { brakes, pullsAwayAt, stopsGently } = this.manner;
    const ahead = this.lookAhead();
    const left = this.track.length - this.metres;
    const behindOthers = this.fastestBehind(ahead);
    const wanted = Math.min(this.wants, behindOthers);
    this.isHeldUp = behindOthers < this.wants;
    this.speed = clamp(wanted, this.speed - brakes * dt, this.speed + pullsAwayAt(this.speed) * dt);
    if (this.stopsAt !== null) this.speed = Math.min(this.speed, Math.sqrt(2 * stopsGently * Math.max(0, this.stopsAt - this.metres)));
    this.blockedFor = this.speed < STANDS && this.stopsAt === null && wanted < STANDS ? this.blockedFor + dt : 0;

    const rolled = Math.min(this.speed * dt, left);
    this.aside = towards(this.aside, ahead.way, rolled * this.steersBy);
    this.metres += rolled;
    this.follow(dt);
    if (left - rolled < IS_THERE_WITHIN) this.arrive();
    return this.isBacking ? -rolled : rolled;
  }

  arrive() {
    if (this.isBacking) this.driveOff();
    else {
      Object.assign(this, { at: this.to, to: null, leg: 'parked', track: null, speed: 0 });
      this.body.pace = 0;
    }
  }

  get steersBy() {
    return this.speed < 3 ? STEERS_SLOWLY : this.manner.swings;
  }

  // How fast it would go here with nobody in the way.
  get wants() {
    const { cruises, eagerness } = this.manner;
    return this.isBacking ? BACKS_AT : Math.min(cruises, Math.max(CREEPS, this.track.pose(this.metres).fastest)) * eagerness;
  }

  // As fast as whoever is ahead, and faster only as far as there is room to brake.
  fastestBehind({ free, gap = this.manner.leavesGap, pace = 0 }) {
    return free === Infinity ? Infinity : Math.sqrt(pace ** 2 + 2 * this.manner.stopsGently * Math.max(0, free - gap));
  }

  // The axle that leads stays on the line, and the other one is drawn after it.
  follow(dt) {
    const { x, z, tx, tz } = this.track.pose(this.metres);
    const lead = { x: x - tz * this.aside, z: z + tx * this.aside };
    const [leader, trailer] = this.isBacking ? ['rear', 'front'] : ['front', 'rear'];
    this[leader] = lead;
    const dx = this[trailer].x - lead.x;
    const dz = this[trailer].z - lead.z;
    const { wheelbase } = this.stance;
    const length = Math.hypot(dx, dz) || 1;
    this[trailer] = { x: lead.x + (dx / length) * wheelbase, z: lead.z + (dz / length) * wheelbase };
    const before = this.body.yaw;
    this.settle();
    this.turned = dt > 0 ? Math.atan2(Math.sin(this.body.yaw - before), Math.cos(this.body.yaw - before)) / dt : 0;
  }

  settle() {
    const { front, rear, body, stance: { axles: [, behind] } } = this;
    const yaw = Math.atan2(front.x - rear.x, front.z - rear.z);
    this.takeAway();
    Object.assign(body, { x: rear.x - Math.sin(yaw) * behind, z: rear.z - Math.cos(yaw) * behind, yaw, pace: this.speed, isBacking: this.isBacking });
    this.grid.add(body);
  }

  // The best way past whatever there is, and how many metres of it are free.
  lookAhead() {
    if (this.isLettingSomebodyBy()) return { free: 0, way: 0 };
    const { wants } = this;
    const reach = LEAVES_GAP_FOR_BACKING + this.speed ** 2 / (2 * this.manner.stopsGently);
    const straight = this.freeAlong(0, reach);
    const isClosingIn = straight.isStanding && straight.free < PULLS_OUT_WITHIN && straight.pace < wants;
    if ((this.fastestBehind(straight) >= wants && !isClosingIn) || this.isBacking) return { ...straight, way: 0 };
    const tries = [this.aside, ...(straight.isStanding ? GOES_ROUND : []), ...MAKES_ROOM].map((way) => ({ ...this.freeAlong(way, way < 0 ? SEES_ONCOMING : reach), way }));
    return tries.find(({ free }) => free === Infinity) ?? tries.reduce((best, one) => (one.free > best.free ? one : best));
  }

  freeAlong(way, sees) {
    if (this.isBlockedByAnimal()) return { free: 0, isStanding: false };
    const { track, metres, stance: { reach, axles: [front] } } = this;
    const overhang = reach.front - front;
    for (let ahead = -LOOKS_BACK; ahead < Math.min(sees, track.length - metres + overhang); ahead++) {
      const { x, z, tx, tz } = track.pose(metres + ahead);
      if (ahead > 0 && this.isLetThrough({ x, z, tx, tz }, ahead)) return { free: ahead, isStanding: false, gap: LEAVES_GAP_AT_JUNCTION };
      const aside = towards(this.aside, way, Math.max(0, ahead) * this.steersBy);
      const at = ahead > 0 ? aside : way;
      const blocker = this.blockerAt(x - tz * at, z + tx * at);
      if (!blocker) continue;
      if (ahead > 0) return { free: ahead, isStanding: this.goesRound(blocker) && !blocker.isBacking, gap: blocker.isBacking ? LEAVES_GAP_FOR_BACKING : this.manner.leavesGap, pace: this.paceAlong(blocker) };
      if (way !== this.aside) return { free: 0, isStanding: this.goesRound(blocker) };
    }
    return { free: Infinity, isStanding: false };
  }

  goesRound({ pace, isOvertaken }) {
    return pace < this.manner.goesRoundBelow || isOvertaken;
  }

  // How fast somebody ahead gets out of the way without being asked.
  paceAlong({ pace, yaw, isBacking }) {
    return pace && !isBacking ? Math.max(0, pace * Math.cos(yaw - this.body.yaw)) : 0;
  }

  // Whether somebody who goes first comes across the own way just when this car would be there.
  isLetThrough({ x, z, tx, tz }, ahead) {
    const seconds = ahead / Math.max(this.speed, SLOWEST_GUESS);
    return this.goFirst.some((other) => {
      if (other.isParked || other.speed < STANDS || this.isBefore(other)) return false;
      const there = other.track.pose(Math.min(other.metres + other.speed * seconds, other.track.length));
      const isAcross = Math.abs(tx * there.tz - tz * there.tx) > CROSSES_FROM || Math.abs(Math.sin(other.body.yaw - this.body.yaw)) > CROSSES_FROM;
      return isAcross && tx * there.tx + tz * there.tz > IS_ONCOMING && Math.hypot(there.x - x, there.z - z) < CROSSING_NEEDS;
    });
  }

  // In the same lane, and farther on.
  isBefore({ body: { x, z, yaw } }) {
    const { body } = this;
    return Math.cos(yaw - body.yaw) > 0.9 && (x - body.x) * Math.sin(body.yaw) + (z - body.z) * Math.cos(body.yaw) < 0;
  }

  blockerAt(x, z) {
    const { player, playersBody, body, needsRoom } = this;
    const { size } = player.dynamics.stance;
    const offCentre = player.dynamics.stance.offCentre + player.tipping.aside;
    Object.assign(playersBody, size, { x: player.x + Math.cos(player.yaw) * offCentre, z: player.z - Math.sin(player.yaw) * offCentre, yaw: player.yaw, pace: Math.hypot(player.vx, player.vz), isOvertaken: this.game.isByHorse });
    if (distanceToObstacle(playersBody, x, z) < needsRoom) return playersBody;
    const solid = this.grid.near(x, z).find((one) => one !== body && one.kind !== 'brush' && distanceToObstacle(one, x, z) < needsRoom);
    return solid && { pace: solid.pace ?? 0, yaw: solid.yaw ?? 0, isBacking: solid.isBacking, isOvertaken: solid.isOvertaken };
  }

  // Looks both ways before the tail is out on the road.
  isLettingSomebodyBy() {
    if (!this.isBacking || this.track.length - this.metres < BACKS_OUT_AFTER.metres) return false;
    const { x, z } = this.track.pose(this.track.length);
    const { player } = this;
    const isComing = (one, pace) => {
      const [dx, dz] = [x - one.x, z - one.z];
      return pace > STANDS && Math.hypot(dx, dz) < pace * BACKS_OUT_AFTER.seconds && dx * Math.sin(one.yaw) + dz * Math.cos(one.yaw) > 0;
    };
    return isComing(player, Math.hypot(player.vx, player.vz)) || this.others.some(({ body }) => isComing(body, body.pace));
  }

  isBlockedByAnimal() {
    const { x, z, yaw } = this.body;
    return this.wildlife.active.some((animal) => {
      const [dx, dz] = [animal.x - x, animal.z - z];
      return Math.hypot(dx, dz) < STOPS_FOR_ANIMALS && (dx * Math.sin(yaw) + dz * Math.cos(yaw)) * (this.isBacking ? -1 : 1) > 0.8 * Math.hypot(dx, dz);
    });
  }

  // Where along the own way somebody stands, if it is not far: metres from here until the two cars are side by side, and how far off.
  metresTo({ x, z }, within) {
    let nearest = { ahead: 0, off: Infinity };
    for (let ahead = 0; ahead < within; ahead++) {
      const at = this.track.pose(this.metres + ahead);
      const off = Math.hypot(at.x - x, at.z - z);
      if (off < nearest.off) nearest = { ahead, off };
    }
    return { ahead: nearest.ahead + this.stance.axles[0], off: nearest.off };
  }
}
