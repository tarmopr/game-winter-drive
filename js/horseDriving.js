import { contact } from './carPhysics.js';
import { distanceToObstacle } from './colliders.js';
import { drawBehind, pulledApart } from './horseAndSleigh.js';
import { driveHeight, isOnBareIce, roadEdge, WORLD_HALF } from './layout.js';
import { anyWay, RoadSense } from './roadSense.js';
import { clamp, damp, lerp, smoothstep, wrapAngle } from './util.js';

// Metres and seconds. A horse of 420 kilograms with a light sleigh on runners.
const RAUDI = { walks: 1.5, fastest: 5.2, hurries: 1.1, holdsBack: 1.9, tires: 0.9, stepsBack: 0.45, backsAtMost: 2.6 };
const COMMANDS = { urges: 1.5, holds: 3.2, ignoredBelow: 0.06, backsAfter: 0.5 };
const TURNS = { radius: [3.8, 9.5], onTheSpot: 0.40, slowsTo: 2.6, follows: 4 };
const GROUND = { deepFrom: 0.3, deepAt: 2.4, inDeepSnow: 1.6, onIce: 3.0, perSlope: 7, slopeOver: 4 };
const ROAD = { within: 4.5, along: 0.45, looksAhead: 4.5, eager: 1.5, keepsRight: { main: 1.25, lane: 0.6 } };
const FEELERS = { from: 1.5, every: 0.7, atLeast: 2.6, perSpeed: 1.4, needs: 0.62, stands: 1.9, turns: [0, 0.22, -0.22, 0.45, -0.45, 0.7, -0.7, 1.0, -1.0, 1.35, -1.35] };
const BODIES = { horse: { at: [0.75, -0.55], r: 0.38 }, sleigh: { at: [0.62, -0.62], r: 0.50 } };
const RUNNERS = { hold: 5.5, holdOnIce: 1.1 };
const CAUGHT_BEYOND = 0.12;
const EDGE_OF_WORLD = WORLD_HALF - 12;

const stoodOnBy = ({ kind }) => kind === 'brush';

// A horse in front of a sleigh, with somebody holding the reins. He keeps the pace he was asked for, follows the road when nobody
// asks for anything else, and goes round what stands in the way, or stops in front of it.
export class HorseDriving {
  constructor(grid) {
    Object.assign(this, { grid, own: [], sense: new RoadSense(anyWay) });
    this.horse = { x: 0, z: 0, heading: 0 };
    this.sleigh = { x: 0, z: 0, heading: 0 };
    this.drift = { x: 0, z: 0 };
    this.stopHere();
  }

  // own: the bodies in the grid that are the horse and the sleigh themselves.
  startFrom(horse, sleigh, own) {
    Object.assign(this.horse, horse);
    Object.assign(this.sleigh, sleigh);
    this.own = own;
    this.sense.forget();
    this.stopHere();
  }

  stopHere() {
    this.drift.x = this.drift.z = 0;
    this.speed = this.wanted = this.turning = this.rolled = this.heldFor = this.backed = this.refuses = 0;
    this.leadsHimself = this.isCaught = this.mayBack = false;
  }

  get isStanding() {
    return Math.abs(this.speed) < 0.05 + RAUDI.stepsBack && (this.wanted === 0 || this.isRefusing);
  }

  // He stops, and for so many seconds nobody can talk him out of it.
  refuseFor(seconds) {
    this.refuses = seconds;
    this.wanted = 0;
  }

  get isRefusing() {
    return this.refuses > 0;
  }

  step({ steer, throttle, brake }, dt) {
    if (dt <= 0) return;
    this.refuses = Math.max(0, this.refuses - dt);
    const rein = Math.abs(steer) < COMMANDS.ignoredBelow ? 0 : clamp(steer, -1, 1);
    if (!this.isRefusing) this.listen(throttle, brake, dt);
    this.leadsHimself = !rein && !throttle && !brake && this.wanted > 0;
    if (this.heldFor > COMMANDS.backsAfter && this.backed < RAUDI.backsAtMost) {
      this.stepBack(dt);
      return;
    }
    const wish = rein ? rein * FEELERS.turns.at(-2) * 0.6 : this.alongRoad();
    const { turn, free } = this.wayAhead(wish);
    const room = Math.sqrt(2 * RAUDI.holdsBack * Math.max(0, free - FEELERS.stands));
    const pace = Math.min(this.wanted, this.fastestHere(), room, lerp(RAUDI.fastest, TURNS.slowsTo, Math.abs(turn === wish ? rein : turn)));
    const slows = this.wanted < this.speed || room < this.speed ? RAUDI.holdsBack : RAUDI.tires;
    this.speed = clamp(pace, this.speed - slows * dt, this.speed + RAUDI.hurries * dt);

    const radius = lerp(...TURNS.radius, clamp((this.speed - RAUDI.walks) / (RAUDI.fastest - RAUDI.walks), 0, 1));
    const asked = turn === wish && rein ? rein : clamp(turn * ROAD.eager, -1, 1);
    const sharpest = this.wanted ? Math.max(this.speed / radius, TURNS.onTheSpot) : this.speed / radius;
    this.turning = damp(this.turning, asked * sharpest, TURNS.follows, dt);
    const { horse } = this;
    horse.heading = wrapAngle(horse.heading + this.turning * dt);
    this.rolled = this.speed * dt;
    horse.x += Math.sin(horse.heading) * this.rolled;
    horse.z += Math.cos(horse.heading) * this.rolled;
    this.keepClear(horse, BODIES.horse);
    this.drawSleigh(dt);
  }

  // One "nõõ" is enough to make him walk, and he goes on until he is told something else.
  listen(throttle, brake, dt) {
    if (brake > 0) {
      this.wanted = Math.min(this.wanted, Math.max(this.speed, 0)) - COMMANDS.holds * brake * dt;
      if (this.wanted < RAUDI.walks * 0.6) this.wanted = 0;
    } else if (throttle > 0) this.wanted = clamp(this.wanted + COMMANDS.urges * throttle * dt, RAUDI.walks, RAUDI.fastest);
    // Whoever goes on holding him after he has stopped does not mean backwards. A second "ptruu" does.
    const stands = Math.abs(this.speed) < 0.05 + RAUDI.stepsBack;
    if (!brake) this.mayBack = stands && !this.wanted;
    const isHeld = brake > 0 && stands && this.mayBack;
    this.heldFor = isHeld ? this.heldFor + dt : 0;
    if (!isHeld) this.backed = 0;
  }

  // A few short steps, straight back. No horse likes that, and no sleigh steers that way.
  stepBack(dt) {
    const { horse, sleigh } = this;
    const [sin, cos] = [Math.sin(sleigh.heading), Math.cos(sleigh.heading)];
    const isBlocked = this.isTaken(sleigh.x - sin * 1.5, sleigh.z - cos * 1.5);
    this.speed = isBlocked ? 0 : damp(this.speed, -RAUDI.stepsBack, 5, dt);
    this.rolled = this.speed * dt;
    this.backed -= this.rolled;
    for (const body of [horse, sleigh]) {
      body.x += sin * this.rolled;
      body.z += cos * this.rolled;
    }
    this.turning = this.drift.x = this.drift.z = 0;
    if (this.backed >= RAUDI.backsAtMost) this.speed = this.rolled = 0;
  }

  // How far to turn so as to stay on the road, or not at all where there is none.
  alongRoad() {
    const { horse: { x, z, heading }, sense } = this;
    const { distance, tx, tz } = sense.look(x, z, heading);
    const along = Math.abs(Math.sin(heading) * tx + Math.cos(heading) * tz);
    if (distance > ROAD.within || along < ROAD.along) {
      sense.forget();
      return 0;
    }
    const to = sense.ahead(ROAD.looksAhead, ROAD.keepsRight[sense.road.kind] ?? 0);
    return clamp(wrapAngle(Math.atan2(to.x - x, to.z - z) - heading), -1.2, 1.2);
  }

  fastestHere() {
    const { horse: { x, z, heading } } = this;
    if (isOnBareIce(x, z)) return GROUND.onIce;
    const [dx, dz] = [Math.sin(heading) * GROUND.slopeOver / 2, Math.cos(heading) * GROUND.slopeOver / 2];
    const slope = (driveHeight(x + dx, z + dz) - driveHeight(x - dx, z - dz)) / GROUND.slopeOver;
    const uphill = RAUDI.fastest / (1 + GROUND.perSlope * Math.max(0, slope));
    return lerp(uphill, GROUND.inDeepSnow, smoothstep(GROUND.deepFrom, GROUND.deepAt, roadEdge(x, z)));
  }

  isTaken(x, z) {
    return this.grid.near(x, z).some((one) => !stoodOnBy(one) && !this.own.includes(one) && (distanceToObstacle(one, x, z) < FEELERS.needs || this.leadsIntoBranches(one, x, z)));
  }

  // He does not walk into a spruce, but out of it he may.
  leadsIntoBranches({ branches = 0, x, z }, toX, toZ) {
    const distance = branches && Math.hypot(toX - x, toZ - z);
    return distance < branches && distance < Math.hypot(this.horse.x - x, this.horse.z - z);
  }

  freeAlong(turn, reach) {
    const { x, z, heading } = this.horse;
    const [sin, cos] = [Math.sin(heading + turn), Math.cos(heading + turn)];
    for (let ahead = FEELERS.from; ahead < reach; ahead += FEELERS.every) if (this.isTaken(x + sin * ahead, z + cos * ahead)) return ahead;
    return reach;
  }

  // The way he was asked to go if it is free, or else the nearest to it that is.
  wayAhead(wish) {
    const reach = FEELERS.atLeast + FEELERS.perSpeed * Math.max(0, this.speed);
    let best = { turn: wish, free: 0 };
    for (const aside of FEELERS.turns) {
      const free = this.freeAlong(wish + aside, reach);
      if (free > best.free) best = { turn: wish + aside, free };
      if (free >= reach) break;
    }
    return best;
  }

  // Pushes a body out of whatever it touches.
  keepClear(body, { at, r }) {
    for (const along of at) {
      const [x, z] = [body.x + Math.sin(body.heading) * along, body.z + Math.cos(body.heading) * along];
      for (const one of this.grid.near(x, z)) {
        if (stoodOnBy(one) || this.own.includes(one)) continue;
        const touch = contact(one, x, z, r);
        if (!touch) continue;
        body.x += touch.nx * touch.depth;
        body.z += touch.nz * touch.depth;
      }
    }
    body.x = clamp(body.x, -EDGE_OF_WORLD, EDGE_OF_WORLD);
    body.z = clamp(body.z, -EDGE_OF_WORLD, EDGE_OF_WORLD);
  }

  // The sleigh comes along on its runners: easily forward, and sideways only as far as the snow lets it, so that it swings out in a bend.
  drawSleigh(dt) {
    const { horse, sleigh, drift } = this;
    const [fromX, fromZ] = [sleigh.x, sleigh.z];
    const [sin, cos] = [Math.sin(sleigh.heading), Math.cos(sleigh.heading)];
    const aside = (drift.x * cos - drift.z * sin) * Math.exp(-(isOnBareIce(sleigh.x, sleigh.z) ? RUNNERS.holdOnIce : RUNNERS.hold) * dt);
    sleigh.x += cos * aside * dt;
    sleigh.z -= sin * aside * dt;
    drawBehind(horse, sleigh);
    this.keepClear(sleigh, BODIES.sleigh);
    const pulled = pulledApart(horse, sleigh);
    this.isCaught = pulled > CAUGHT_BEYOND;
    if (this.isCaught) {
      horse.x -= Math.sin(sleigh.heading) * pulled;
      horse.z -= Math.cos(sleigh.heading) * pulled;
      this.speed = Math.min(this.speed, 0.3);
    } else drawBehind(horse, sleigh);
    drift.x = (sleigh.x - fromX) / dt;
    drift.z = (sleigh.z - fromZ) / dt;
  }
}
