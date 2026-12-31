import { distanceToObstacle } from './colliders.js';
import { clamp } from './util.js';

const OUT_OF_THE_WAY = 135;
const DRIVES = 0.6;
const STANDS_FOR_GOOD = 0.6;

// Somebody slow who goes along a closed round all evening. Keeps to the edge of the road, goes round whatever stands in the way,
// and stops beside a car that waits.
export class SlowTraveller {
  // manner: waysRound is how far aside of the usual line, best first. sees: from and to so many metres ahead; from is negative for whoever pulls something, which must be past as well before the way leads back. veers: metres aside for each one ahead.
  // minds: how near something that drives may come. stopsBeyond: how far past the middle of a car, and sitsBehind: how far behind the middle of the road user the one who talks sits.
  constructor(village, round, manner) {
    const { game, sound, physics } = village;
    Object.assign(this, { village, round, manner, game, sound, player: physics, grid: physics.grid, bodies: [], clock: 0 });
  }

  startAnywhere() {
    this.metres = Math.random() * this.round.length;
    this.speed = this.aside = this.stoodFor = 0;
    this.hailedUntil = this.talksAgainAt = this.leavesAt = 0;
  }

  get distance() {
    return Math.hypot(this.player.x - this.spot.x, this.player.z - this.spot.z);
  }

  get hasTime() {
    const { game, choice, chauffeur, stroll } = this.village;
    return ['driving', 'finished'].includes(game.state) && !game.isWrappingUp && !choice.isOpen && !chauffeur.isDriving && !stroll.isGoing;
  }

  get maySpeak() {
    return this.hasTime && !this.game.isTalking && !this.talk.isGoing;
  }

  get isTelling() {
    return this.talk.isGoing && this.talk.speaker === this.voice;
  }

  get isStopped() {
    return this.speed < 0.05;
  }

  get isCarWaiting() {
    return this.stoodFor > STANDS_FOR_GOOD;
  }

  watchCar(dt) {
    this.stoodFor = Math.hypot(this.player.vx, this.player.vz) < 0.5 ? this.stoodFor + dt : 0;
  }

  // aside: to the right of the usual line.
  spotAt(metres, aside) {
    const { round } = this;
    const at = round.pose(((metres % round.length) + round.length) % round.length);
    return { x: at.x - at.tz * aside, z: at.z + at.tx * aside, heading: Math.atan2(at.tx, at.tz) };
  }

  // While nobody looks: far enough along the round to be out of the way.
  rideOnUnseen() {
    while (this.distance < OUT_OF_THE_WAY) {
      this.metres += OUT_OF_THE_WAY / 2;
      this.aside = 0;
      this.place();
    }
  }

  wayRound() {
    const free = this.manner.waysRound.find((way) => this.isFreeAlong(way));
    return free === undefined ? { way: this.aside, isFree: false } : { way: free, isFree: true };
  }

  // Whatever drives will be gone before anybody gets there, unless it is right in front.
  isFreeAlong(way) {
    const { player, bodies, manner: { sees: [from, to], needsRoom, veers, minds } } = this;
    const { x: carX, z: carZ, yaw } = player;
    const car = { box: true, x: carX, z: carZ, yaw, hx: 0.80, hz: 1.88 };
    const isParked = Math.hypot(player.vx, player.vz) < DRIVES;
    const isChange = Math.abs(way - this.aside) > 0.1;
    for (let ahead = isChange ? from : Math.max(from, 1); ahead < to; ahead++) {
      const isClose = ahead < minds;
      const { x, z } = this.spotAt(this.metres + ahead, ahead < 0 ? way : this.aside + clamp(way - this.aside, -veers * ahead, veers * ahead));
      if ((isParked || isClose) && distanceToObstacle(car, x, z) < needsRoom) return false;
      if (this.grid.near(x, z).some((one) => !bodies.includes(one) && one.kind !== 'brush' && (isClose || !(one.pace > DRIVES)) && distanceToObstacle(one, x, z) < needsRoom)) return false;
    }
    return true;
  }

  veerTo(way, rolled) {
    const { veers } = this.manner;
    this.aside = clamp(way, this.aside - veers * rolled, this.aside + veers * rolled);
  }

  // Slows down for a car that waits, and stays while there is something to talk about.
  get fastestToCompany() {
    if (!this.keepsCompany) return Infinity;
    const { stopsBeyond, sitsBehind, stopsGently } = this.manner;
    const { x, z } = this.player;
    const at = this.spotAt(this.metres, 0);
    const ahead = (x - at.x) * Math.sin(at.heading) + (z - at.z) * Math.cos(at.heading) + sitsBehind;
    const left = ahead + stopsBeyond * Math.sign(Math.cos(this.player.yaw - at.heading));
    if (left < -4) return this.clock < this.hailedUntil ? 0 : Infinity;
    return Math.sqrt(2 * stopsGently * Math.max(0, left));
  }

  get keepsCompany() {
    const { hearsHornWithin, noticesWithin } = this.manner;
    if (this.clock < this.hailedUntil && this.distance < hearsHornWithin) return true;
    if (!this.isCarWaiting || this.distance > noticesWithin) return false;
    if (this.talk.isGoing || this.clock < this.leavesAt) return true;
    return this.clock > this.talksAgainAt;
  }

  // How far somebody at from, who looks the way of its heading, turns his head towards a place.
  bearingTo(to, most, { x, z, heading } = this.spot) {
    const bearing = Math.atan2(to.x - x, to.z - z) - heading;
    return clamp(Math.atan2(Math.sin(bearing), Math.cos(bearing)), -most, most);
  }

  // Nobody is told anything through ninety metres of forest.
  breakOff() {
    this.talk.stop();
    this.game.messageUntil = 0;
  }

  isWithin(reach, x, z) {
    return this.root.visible && Math.hypot(this.spot.x - x, this.spot.z - z) < reach;
  }
}
