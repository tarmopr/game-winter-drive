import * as THREE from 'three';
import { clamp, damp, smoothstep, wrapAngle, lerp, makeRandom } from './util.js';
import { tyreMiddle } from './carShape.js';
import { TailSprings } from './tailSprings.js';
import { Tipping } from './tipping.js';
import { driveHeight, roadEdge, nearestRoad, isOnBareIce, isOnThreshingFloor, obstacles, WORLD_HALF } from './layout.js';

const GRAVITY = 9.81;
const MAX_STEER = 0.60;
const CELL = 8;
const STEADY_ON_ICE = 0.2;
const SPINNING_SWING = 4;
const ROLLING_SPEED = 1.6;
const COMES_TO_REST = 0.35;
const BRUSH_DRAG = 2.4;
const RIGHT_CABLE_BITES_FIRST = 0.75;
// Below this a car leans on things and does not hit them.
const HITS_FROM = 0.8;
const JOLTS_FROM_BREAKING = 0.3;
const BOUNCES_OFF_LOOSE = 0.2;
// Two rolling cars share it.
const OWN_SHARE_OF_JOLT = 0.55;
const PASSES_UNDER_LOAD = ['fence', 'brush', 'soft', 'snowFort'];
const TRACTION = 0.94;
const HILL_HOLDS = 0.187;
const HILL_PULLS = 0.55;
const ROLLING_DRAG = 0.05;
const SINKS_INTO_DEEP_SNOW = 0.10;
// The hardest push along and across that still moves the body and its weight, in m/s².
const MOST_ALONG = 5.3;
const MOST_ACROSS = 4.8;
// Two wheels sharing a load hold better than one carrying most of it.
const LOST_BY_LEANING = 0.45;
// Who rides a motorcycle with a sidecar holds the bar against most of its pull without thinking about it.
const HELD_BY_ARMS = 0.74;
// How far a sidecar comes off the ground for every share of the weight that would have to hold it down, and at most, in radians.
const LIFTS = 6;
const OFF_THE_GROUND = 0.012;
const MOST_LIFT = 0.30;
const LIFT_FOLLOWS = 5;

// What a driven axle can still do with one of its wheels in the air.
const LEFT_BY_ONE_WHEEL = 0.25;
const METAL_ON_SNOW = 0.32;
const SPINS_DOWN = 1.6;

class ObstacleGrid {
  constructor(list) {
    this.cells = new Map();
    this.keysOf = new Map();
    for (const o of list) this.add(o);
  }

  // What gives way is met before whatever stands behind it.
  add(o) {
    const reach = (o.box ? Math.hypot(o.hx, o.hz) : o.r + (o.branches ?? 0)) + 1;
    const keys = new Set(this.keysOf.get(o));
    for (let i = Math.floor((o.x - reach) / CELL); i <= Math.floor((o.x + reach) / CELL); i++) {
      for (let j = Math.floor((o.z - reach) / CELL); j <= Math.floor((o.z + reach) / CELL); j++) {
        const key = `${i}:${j}`;
        if (!this.cells.has(key)) this.cells.set(key, []);
        if (o.breaks) this.cells.get(key).unshift(o);
        else this.cells.get(key).push(o);
        keys.add(key);
      }
    }
    this.keysOf.set(o, keys);
  }

  remove(o) {
    for (const key of this.keysOf.get(o) ?? []) this.cells.set(key, this.cells.get(key).filter((member) => member !== o));
    this.keysOf.delete(o);
  }

  has(o) {
    return this.keysOf.has(o);
  }

  near(x, z) {
    return this.cells.get(`${Math.floor(x / CELL)}:${Math.floor(z / CELL)}`) ?? [];
  }
}

export function contact(o, x, z, r) {
  if (!o.box) {
    const dx = x - o.x;
    const dz = z - o.z;
    const d = Math.hypot(dx, dz) || 1e-4;
    return d < r + o.r ? { nx: dx / d, nz: dz / d, depth: r + o.r - d } : null;
  }
  const c = Math.cos(o.yaw);
  const s = Math.sin(o.yaw);
  const dx = x - o.x;
  const dz = z - o.z;
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const qx = clamp(lx, -o.hx, o.hx);
  const qz = clamp(lz, -o.hz, o.hz);
  let ox = lx - qx;
  let oz = lz - qz;
  let d = Math.hypot(ox, oz);
  let depth = r - d;
  if (d < 1e-5) {
    const px = o.hx - Math.abs(lx);
    const pz = o.hz - Math.abs(lz);
    if (px < pz) { ox = Math.sign(lx) || 1; oz = 0; depth = px + r; } else { ox = 0; oz = Math.sign(lz) || 1; depth = pz + r; }
    d = 1;
  }
  if (depth <= 0) return null;
  const nx = ox / d;
  const nz = oz / d;
  return { nx: nx * c + nz * s, nz: -nx * s + nz * c, depth };
}

// How fast another car moves along the normal by itself. Nothing else that is solid goes anywhere.
function movesAway({ box, pace, yaw, isBacking }, { nx, nz }) {
  return box && pace ? (Math.sin(yaw) * nx + Math.cos(yaw) * nz) * pace * (isBacking ? -1 : 1) : 0;
}

export class CarPhysics {
  constructor(dynamics) {
    this.dynamics = dynamics;
    this.grid = new ObstacleGrid(obstacles);
    this.orientation = new THREE.Quaternion();
    // How far the middle of the car is from where it would be on all its wheels.
    this.leansTo = new THREE.Vector3();
    this.suspension = [0, 0, 0, 0];
    this.spin = [0, 0, 0, 0];
    this.up = new THREE.Vector3(0, 1, 0);
    this.impact = 0;
    this.brush = null;
    // What gave way since the last frame, and what did not.
    this.smashed = [];
    this.withstood = [];
    // Load that sticks out beyond the car, high enough to pass over fences and shrubs.
    this.overhang = [];
    this.overhangImpact = 0;
    this.towing = null;
    this.tipping = new Tipping();
    this.tail = new TailSprings();
    this.random = makeRandom(41);
    this.placeAt(70, 205, 0);
  }

  // What hangs on the hook, in kilograms.
  get towed() {
    return this.towing?.mass ?? 0;
  }

  // towing: whatever follows the car from now on, or null.
  hitch(towing) {
    this.towing = towing;
    this.previous = this.snapshot();
  }

  placeAt(x, z, yaw) {
    Object.assign(this, { x, z, yaw, vx: 0, vz: 0, yawRate: 0, steer: 0, bodyPitch: 0, bodyRoll: 0, pitchRate: 0, rollRate: 0, bodyHeave: 0, heaveRate: 0, lift: 0, throttle: 0, brake: 0, slip: 0, rearSlip: 0, wheelSpin: 0, frontSpin: 0, rearSpin: 0, offroad: 0, speed: 0, lateral: 0, handbrake: false, cablePull: 0, handbrakePull: 0, stuckTime: 0 });
    this.y = driveHeight(x, z);
    this.up.set(0, 1, 0);
    this.tipping.reset();
    this.tail.reset();
    this.settle(1);
    this.towing?.lineUp();
    this.previous = this.snapshot();
  }

  // Keeps the speed and the slide, so the driver does not feel the change of place.
  moveTo(x, z, yaw) {
    const turn = yaw - this.yaw;
    const { vx, vz } = this;
    const lift = this.y - driveHeight(this.x, this.z);
    this.vx = vx * Math.cos(turn) + vz * Math.sin(turn);
    this.vz = vz * Math.cos(turn) - vx * Math.sin(turn);
    Object.assign(this, { x, z, yaw, y: driveHeight(x, z) + lift });
    this.tail.changeRoads();
    this.towing?.lineUp();
    this.previous = this.snapshot();
  }

  rescue() {
    const hit = nearestRoad(this.x, this.z, ['main', 'lane', 'ice', 'track']);
    const facing = Math.sin(this.yaw) * hit.tx + Math.cos(this.yaw) * hit.tz >= 0 ? 1 : -1;
    const right = hit.road.kind === 'main' ? 1.2 : 0;
    this.placeAt(hit.x - hit.tz * facing * right, hit.z + hit.tx * facing * right, Math.atan2(hit.tx * facing, hit.tz * facing));
  }

  snapshot() {
    const { x, y, z } = this.leansTo;
    return { x: this.x + x, y: this.y + y, z: this.z + z, orientation: this.orientation.clone(), bodyPitch: this.bodyPitch, bodyRoll: this.bodyRoll, bodyHeave: this.bodyHeave, tailHeight: this.tail.height, steer: this.steer, suspension: [...this.suspension], spin: [...this.spin], towedYaw: this.towing?.heading };
  }

  surface() {
    const edge = roadEdge(this.x, this.z);
    if (isOnBareIce(this.x, this.z)) return { grip: 0.13, drag: 0.02, edge, deep: 0, steadiness: STEADY_ON_ICE };
    if (isOnThreshingFloor(this.x, this.z)) return { grip: 0.6, drag: ROLLING_DRAG, edge, deep: 0, steadiness: 1 };
    const deep = smoothstep(0.1, 1.8, edge);
    const lost = smoothstep(4.5, 9, edge);
    return { grip: lerp(0.52, 0.40, deep), drag: ROLLING_DRAG + (0.41 * deep + lost * 0.26) * this.dynamics.heldBySnow, edge, deep, steadiness: 1 };
  }

  step(input, dt) {
    this.previous = this.snapshot();
    if (this.tipping.isDown) {
      this.slideOnSide(dt);
      return;
    }
    const { mass, weight, inertia, toFrontAxle, toRearAxle, wheelbase, tyres, brakes, steering, pull, power, topSpeed, stance, aside, drive: { toFront } } = this.dynamics;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    let forward = this.vx * sin + this.vz * cos;
    let side = this.vx * cos - this.vz * sin;
    const { grip, drag, deep, steadiness } = this.surface();
    this.offroad = deep;

    const speed = Math.abs(forward);
    const steerLimit = MAX_STEER / (1 + speed * 0.075);
    const drift = Math.atan2(side, Math.max(speed, 2));
    const assist = clamp(drift * 0.55 * smoothstep(3, 8, speed), -0.35, 0.35) * steadiness * (input.handbrake ? 0.2 : 1);
    const wanted = clamp(input.steer * steerLimit + assist * Math.sign(forward || 1), -MAX_STEER, MAX_STEER);
    this.steer = damp(this.steer, wanted, input.steer === 0 ? steering * 1.4 : steering, dt);

    const wantsReverse = input.brake > 0 && forward < 0.6;
    const wantsForward = input.throttle > 0;
    let drive = 0;
    let braking = 0;
    if (wantsForward && (forward > -0.6 || steadiness < 1)) drive = input.throttle * Math.min(pull, power / Math.max(speed, 4)) * (1 - smoothstep(topSpeed * 0.86, topSpeed, forward));
    else if (wantsForward) braking = input.throttle;
    if (wantsReverse) drive = -input.brake * pull * 0.7 * (1 - smoothstep(4.2, 6, -forward));
    else braking = Math.max(braking, input.brake);
    this.throttle = Math.abs(drive) / pull;
    this.brake = braking;
    this.reversing = wantsReverse && input.brake > 0;
    if (input.handbrake && !this.handbrake) this.cablePull = (this.random() < RIGHT_CABLE_BITES_FIRST ? -1 : 1) * this.random.range(0.6, 1);
    const unloadedInnerWheel = clamp((this.yawRate * forward) / (GRAVITY * grip), -1, 1) * 1.6;
    this.handbrakePull = clamp(this.cablePull + unloadedInnerWheel, -1, 1);
    this.handbrake = input.handbrake;

    const { frontLoad, rearLoad, besideLoad, evenness } = this.loads();
    const maxFront = frontLoad * grip * tyres.front * evenness;
    const maxRear = rearLoad * grip * tyres.rear * evenness;
    const maxBeside = besideLoad * grip * tyres.rear * evenness;
    const maxPull = this.tipping.isOffGround ? maxRear * LEFT_BY_ONE_WHEEL : Infinity;
    const [frontDrive, rearDrive] = [drive * toFront, drive * (1 - toFront)];
    const spinning = (force, most) => clamp((Math.abs(force) - most * 0.92) / most, 0, 1);
    this.frontSpin = spinning(frontDrive, maxFront);
    this.rearSpin = spinning(rearDrive, Math.min(maxPull, maxRear));
    this.wheelSpin = Math.max(this.frontSpin, this.rearSpin);
    const handbrakeDrag = input.handbrake ? Math.sign(forward) * maxRear * 0.7 * smoothstep(0, 0.8, speed) : 0;
    const frontLong = clamp(frontDrive, -maxFront * TRACTION, maxFront * TRACTION);
    const rearLong = clamp(clamp(rearDrive, -maxPull, maxPull) - handbrakeDrag, -maxRear * TRACTION, maxRear * TRACTION);
    const brakeForce = braking * weight * grip * 0.85 * brakes;

    const safeForward = Math.max(speed, ROLLING_SPEED);
    const steerBite = this.steer * (forward / safeForward);
    const direction = forward >= 0 ? 1 : -1;
    const frontAngle = Math.atan2(side + this.yawRate * toFrontAxle, safeForward) - steerBite;
    const rearAngle = Math.atan2(side - this.yawRate * toRearAxle, safeForward);
    const stiffness = 8.5;
    const curve = (a) => Math.sin(1.35 * Math.atan(stiffness * a));
    // What the tyres spend on driving they no longer have for turning.
    const leftAfter = (force, most, atLeast) => Math.sqrt(Math.max(atLeast, 1 - (force / most) ** 2));
    const rearRoom = leftAfter(rearLong, maxRear, 0.10) * (input.handbrake ? 0.26 : 1);
    const frontRoom = Math.sqrt(Math.max(0.25, 1 - (braking * 0.8) ** 2)) * leftAfter(frontLong, maxFront, 0.26);
    const frontSide = -maxFront * frontRoom * curve(frontAngle);
    const rearSide = -(maxRear * rearRoom + maxBeside) * curve(rearAngle);
    this.slip = clamp((Math.abs(rearAngle) - 0.11) * 3.2, 0, 1) * smoothstep(1.5, 5, Math.hypot(forward, side));
    this.rearSlip = rearAngle;

    const slopeX = driveHeight(this.x + 0.6, this.z) - driveHeight(this.x - 0.6, this.z);
    const slopeZ = driveHeight(this.x, this.z + 0.6) - driveHeight(this.x, this.z - 0.6);
    const isResting = !wantsForward && !wantsReverse && speed < COMES_TO_REST;
    const uphill = isResting ? 0 : weight * clamp(((slopeX * sin + slopeZ * cos) / 1.2) * HILL_PULLS, -HILL_HOLDS, HILL_HOLDS);

    const resist = drag * mass * forward + 0.42 * forward * speed;
    const [ahead, across] = [Math.cos(this.steer), Math.sin(this.steer)];
    let forceForward = rearLong + frontLong * ahead - frontSide * across * direction - resist - uphill;
    const forceSide = frontSide * ahead + frontLong * across + rearSide - drag * mass * side * 0.8;
    const stop = Math.sign(forward) * Math.min(brakeForce, (Math.abs(forward) * (mass + this.towed)) / dt);
    forceForward -= stop;
    // On ice the tyres alone need ten seconds for a turn, so spinning wheels swing the car harder than they should.
    const swing = SPINNING_SWING * inertia * (1 - steadiness) * this.wheelSpin * (this.steer / MAX_STEER) * Math.sign(drive);
    const pullsAside = (stop - rearLong - frontLong) * aside * (1 - HELD_BY_ARMS);
    const torque = (frontSide * ahead + frontLong * across) * toFrontAxle - rearSide * toRearAxle + handbrakeDrag * this.handbrakePull * stance.rearHalfTrack + swing + pullsAside;
    const acceleration = forceForward / (mass + this.towed);
    const sideAcceleration = forceSide / mass;

    forward += (acceleration + side * this.yawRate) * dt;
    side += (sideAcceleration - forward * this.yawRate) * dt;
    this.yawRate += (torque / inertia) * dt;
    this.yawRate *= Math.exp(-(1.5 * steadiness + drag * 1.5) * dt);

    const crawl = (1 - smoothstep(0.5, 3.0, Math.hypot(forward, side))) * (1 - this.wheelSpin * (1 - steadiness));
    if (crawl > 0) {
      const rolling = (forward * Math.tan(this.steer)) / wheelbase;
      this.yawRate = lerp(this.yawRate, rolling, crawl * (1 - Math.exp(-14 * dt)));
      side *= 1 - crawl * (1 - Math.exp(-10 * dt));
    }
    if (isResting) forward *= Math.exp(-6 * dt);

    this.yaw = wrapAngle(this.yaw + this.yawRate * dt);
    const s2 = Math.sin(this.yaw);
    const c2 = Math.cos(this.yaw);
    this.vx = forward * s2 + side * c2;
    this.vz = forward * c2 - side * s2;
    this.x = clamp(this.x + this.vx * dt, -WORLD_HALF + 12, WORLD_HALF - 12);
    this.z = clamp(this.z + this.vz * dt, -WORLD_HALF + 12, WORLD_HALF - 12);
    this.collide(dt);
    this.towing?.follow(dt);
    this.speed = forward;
    this.lateral = side;
    this.wheelSpeed = forward + Math.sign(drive) * this.wheelSpin * 5;
    this.stuckTime = input.throttle > 0.5 && Math.abs(forward) < 0.3 ? this.stuckTime + dt : 0;

    this.lift = damp(this.lift, this.liftOf(sideAcceleration), LIFT_FOLLOWS, dt);
    this.tip(acceleration, sideAcceleration, dt);
    this.settle(1 - Math.exp(-22 * dt));
    // A slope pulls at the body itself, so the tyres push harder than the car speeds up.
    this.sway(acceleration + uphill / mass, sideAcceleration, dt);
    this.tail.step(this.dynamics, this.x, this.z, dt);
    stance.wheels.forEach((place, i) => {
      if (place.isBeside) return;
      const { radius } = this.dynamics.tyreOf(place);
      const turned = (spin) => ((forward + Math.sign(drive) * spin * 5) / radius) * dt;
      if (place.front) this.spin[i] += turned(this.frontSpin);
      else if (!input.handbrake || speed < 0.4) this.spin[i] += turned(this.rearSpin);
      else if (!this.isLocked(i)) this.spin[i] += turned(0) * 0.35;
    });
  }

  tip(along, across, dt) {
    const { tipping, dynamics } = this;
    tipping.step(dynamics, along, across, Math.hypot(this.vx, this.vz), dt);
    this.impact = Math.max(this.impact, tipping.jolt);
    tipping.jolt = 0;
  }

  // No wheel does anything any more, and the metal rubs along the snow.
  slideOnSide(dt) {
    const pace = Math.hypot(this.vx, this.vz);
    const left = pace ? Math.max(0, pace - METAL_ON_SNOW * GRAVITY * dt) / pace : 0;
    this.vx *= left;
    this.vz *= left;
    this.yawRate *= Math.exp(-SPINS_DOWN * dt);
    this.yaw = wrapAngle(this.yaw + this.yawRate * dt);
    this.x = clamp(this.x + this.vx * dt, -WORLD_HALF + 12, WORLD_HALF - 12);
    this.z = clamp(this.z + this.vz * dt, -WORLD_HALF + 12, WORLD_HALF - 12);
    this.collide(dt);
    this.towing?.follow(dt);
    this.speed = this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw);
    this.lateral = this.vx * Math.cos(this.yaw) - this.vz * Math.sin(this.yaw);
    Object.assign(this, { throttle: 0, brake: 0, reversing: false, handbrake: false, slip: smoothstep(0.5, 6, pace), rearSlip: 0, wheelSpin: 0, frontSpin: 0, rearSpin: 0, wheelSpeed: 0, stuckTime: 0 });
    this.tip(0, 0, dt);
    this.settle(1 - Math.exp(-22 * dt));
    this.sway(0, 0, dt);
  }

  isInAir(wheel) {
    const { x, front, isBeside } = this.dynamics.stance.wheels[wheel];
    const { isDown, isOffGround, side } = this.tipping;
    return isDown || (isOffGround && !front && x * side < 0) || (this.lift > OFF_THE_GROUND && Boolean(isBeside));
  }

  spinOf(wheel) {
    const { front, isBeside } = this.dynamics.stance.wheels[wheel];
    if (isBeside) return 0;
    return front ? this.frontSpin : this.rearSpin;
  }

  isLocked(wheel) {
    const { x, front, isBeside } = this.dynamics.stance.wheels[wheel];
    return this.handbrake && !front && !isBeside && (!x || Math.sign(x) === Math.sign(this.handbrakePull));
  }

  collide(dt) {
    const { mass, inertia, stance } = this.dynamics;
    this.brush = null;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const own = mass + this.towed;
    for (const part of [...stance.hull, ...this.overhang]) {
      const sticksOut = this.overhang.includes(part);
      const aside = (part.x ?? 0) + this.tipping.aside;
      const [rx, rz] = [sin * part.z + cos * aside, cos * part.z - sin * aside];
      const [x, z] = [this.x + rx, this.z + rz];
      for (const o of this.grid.near(x, z)) {
        const hit = contact(o, x, z, part.r);
        if (!hit || (sticksOut && PASSES_UNDER_LOAD.includes(o.kind))) continue;
        const { nx, nz } = hit;
        const arm = rz * nx - rx * nz;
        const bump = this.meet(o, hit, {
          x, z,
          vx: this.vx + this.yawRate * rz,
          vz: this.vz - this.yawRate * rx,
          lightness: 1 / own + (arm * arm) / inertia,
          shift: (metres) => {
            this.x += nx * metres;
            this.z += nz * metres;
          },
          push: (impulse) => {
            this.vx += (impulse * nx) / own;
            this.vz += (impulse * nz) / own;
            this.yawRate += (impulse * arm) / inertia;
          },
        });
        if (o.kind === 'brush' && this.grid.has(o)) this.brush = o;
        if (sticksOut) this.overhangImpact = Math.max(this.overhangImpact, bump);
      }
    }
    if (!this.brush) return;
    const slowing = Math.exp(-BRUSH_DRAG * dt);
    this.vx *= slowing;
    this.vz *= slowing;
  }

  // body: the part of the car or of what it pulls that touches the thing, how lightly it moves along the normal, and how
  // it is moved by metres or by an impulse. Returns how fast it ran into something that stayed.
  meet(o, hit, body) {
    const closing = body.vx * hit.nx + body.vz * hit.nz - movesAway(o, hit);
    if (o.breaks && -closing > HITS_FROM && this.smash(o.breaks, body, -closing)) return 0;
    if (o.kind === 'brush') return 0;
    if (o.load) {
      this.shove(o.load, hit, body, closing);
      return 0;
    }
    body.shift(hit.depth);
    if (closing >= 0) return 0;
    const bounce = o.kind === 'fence' || o.kind === 'soft' ? 0.05 : 0.22;
    const jolt = o.pace ? -closing * OWN_SHARE_OF_JOLT : -closing;
    body.push(((1 + bounce) * jolt) / body.lightness);
    this.impact = Math.max(this.impact, jolt);
    return jolt;
  }

  // It gives way if the car brings more energy along than it takes, and keeps that much of it.
  smash(piece, { x, z, lightness, push }, closing) {
    const left = closing * closing - 2 * piece.strength * lightness;
    const blow = { piece, x, z, vx: this.vx, vz: this.vz };
    if (left <= 0) {
      this.withstood.push(blow);
      return false;
    }
    for (const solid of piece.solids) this.grid.remove(solid);
    this.smashed.push(blow);
    const lost = closing - Math.sqrt(left);
    push(lost / lightness);
    this.impact = Math.max(this.impact, closing * JOLTS_FROM_BREAKING, lost);
    return true;
  }

  // A loose thing is pushed along, and takes as much of the car's swing as its weight asks for.
  shove(load, { nx, nz, depth }, { lightness, shift, push }, closingOnGround) {
    const own = this.dynamics.mass + this.towed;
    const heavier = own / (own + load.mass);
    load.moveBy(-nx * depth * heavier, -nz * depth * heavier);
    shift(depth * (1 - heavier));
    const closing = closingOnGround - load.vx * nx - load.vz * nz;
    if (closing >= 0) return;
    const impulse = (-(1 + BOUNCES_OFF_LOOSE) * closing) / (lightness + 1 / load.mass);
    push(impulse);
    load.push((-impulse * nx) / load.mass, (-impulse * nz) / load.mass);
    this.impact = Math.max(this.impact, (impulse / own) * 0.8, -closing * JOLTS_FROM_BREAKING * 0.6);
  }

  settle(rate) {
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const { stance } = this.dynamics;
    const { wheels, wheelbase, track } = stance;
    const heights = wheels.map((w) => driveHeight(this.x + cos * w.x + sin * w.z, this.z - sin * w.x + cos * w.z) - 0.015 - SINKS_INTO_DEEP_SNOW * this.offroad);
    const { base, climbs, tilts } = stance.lieOf(heights);
    const forwardAxis = new THREE.Vector3(sin * wheelbase, climbs, cos * wheelbase).normalize();
    const leftAxis = new THREE.Vector3(cos * track, tilts - Math.tan(this.lift) * track, -sin * track).normalize();
    const up = forwardAxis.clone().cross(leftAxis).normalize();
    this.up.lerp(up, rate).normalize();
    const flatForward = new THREE.Vector3(sin, 0, cos);
    const z = flatForward.addScaledVector(this.up, -flatForward.dot(this.up)).normalize();
    const x = this.up.clone().cross(z).normalize();
    this.orientation.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, this.up, z));
    this.tipping.lean(stance);
    this.leansTo.copy(this.tipping.moved).applyQuaternion(this.orientation);
    this.orientation.multiply(this.tipping.turned);
    this.y = rate >= 1 ? base : lerp(this.y, base, rate);
    wheels.forEach((w, i) => {
      const plane = this.y + (x.y * w.x + z.y * w.z);
      const offset = clamp(heights[i] - plane, -0.07, 0.07);
      this.suspension[i] = rate >= 1 ? offset : lerp(this.suspension[i], offset, rate);
    });
  }

  // Weight reaches the tyres through the springs: as fast as the body leans, and as far.
  loads() {
    const { weight, frontLoad, rearLoad, besideLoad, lead, pitches, rolls, shiftsAlong, shiftsAcross, shiftsBeside } = this.dynamics;
    const along = clamp(-this.bodyPitch / pitches, -MOST_ALONG, MOST_ALONG);
    const across = clamp(this.bodyRoll / rolls, -MOST_ACROSS, MOST_ACROSS);
    const toRear = weight * along * shiftsAlong;
    const aside = Math.max(-besideLoad, weight * across * shiftsBeside);
    return { frontLoad: frontLoad - toRear - aside * lead, rearLoad: (rearLoad + toRear - aside * (1 - lead)) * this.tail.load, besideLoad: besideLoad + aside, evenness: 1 - LOST_BY_LEANING * (across * shiftsAcross) ** 2 };
  }

  // A bend towards the sidecar takes the weight off it, until it flies. The rider hangs out on that side, so it never goes over.
  liftOf(sideAcceleration) {
    const { weight, besideLoad, shiftsBeside } = this.dynamics;
    return clamp(-(besideLoad / weight + sideAcceleration * shiftsBeside) * LIFTS, 0, MOST_LIFT);
  }

  sway(acceleration, sideAcceleration, dt) {
    const { pitches, rolls, springs, dampers } = this.dynamics;
    const pitchTarget = pitches * clamp(-acceleration, -MOST_ALONG, MOST_ALONG);
    const rollTarget = rolls * clamp(sideAcceleration, -MOST_ACROSS, MOST_ACROSS);
    this.pitchRate += ((pitchTarget - this.bodyPitch) * springs - this.pitchRate * dampers) * dt;
    this.rollRate += ((rollTarget - this.bodyRoll) * springs - this.rollRate * dampers) * dt;
    this.bodyPitch += this.pitchRate * dt;
    this.bodyRoll += this.rollRate * dt;
    const jolt = this.offroad * Math.sin(this.x * 5.1) * Math.sin(this.z * 4.7) * Math.min(1, Math.abs(this.speed) / 5) * 0.03;
    this.heaveRate += ((jolt - this.bodyHeave) * 140 - this.heaveRate * 10) * dt;
    this.bodyHeave += this.heaveRate * dt;
  }

  wheelWorld(i) {
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const wheel = this.dynamics.stance.wheels[i];
    const across = tyreMiddle(this.dynamics, wheel);
    return { x: this.x + cos * across + sin * wheel.z, z: this.z - sin * across + cos * wheel.z };
  }
}

export function blendStates(a, b, t) {
  return {
    x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t),
    orientation: a.orientation.clone().slerp(b.orientation, t),
    bodyPitch: lerp(a.bodyPitch, b.bodyPitch, t), bodyRoll: lerp(a.bodyRoll, b.bodyRoll, t), bodyHeave: lerp(a.bodyHeave, b.bodyHeave, t), tailHeight: lerp(a.tailHeight, b.tailHeight, t), steer: lerp(a.steer, b.steer, t),
    suspension: a.suspension.map((v, i) => lerp(v, b.suspension[i], t)), spin: a.spin.map((v, i) => lerp(v, b.spin[i], t)),
    towedYaw: a.towedYaw + wrapAngle(b.towedYaw - a.towedYaw) * t,
  };
}
