import * as THREE from 'three';
import { deliveries, houses, groundHeight, headroomAt, WORLD_HALF } from './layout.js';
import { Chart } from './chart.js';
import { shared } from './lighting.js';
import { damp, lerp, wrapAngle } from './util.js';
import { distanceToObstacle } from './colliders.js';
import { DRAWN } from './carShape.js';
import { recall, remember } from './storage.js';

const STOP_RADIUS = 9;
const SWITCH_RADIUS = 28;
const TURN_ROUND_COST = 160;
const PENNED_RADIUS = 7;
const PENNED_SECONDS = 9;

const COUNT_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

const $ = (id) => document.getElementById(id);
const roughly = (metres) => `${Math.max(10, Math.round(metres / 10) * 10)} m`;

const ALL_DONE = ['Kõik käidud', 'The road is yours'];
// Without deliveries the night moves on by itself, one step in so many seconds.
const ROAMS_PER_STEP = 150;

export class Game {
  constructor(car, sound, { onDelivery, thanksFor, onRoundFinished, onEndCard, countSurprises, listProgress, mode, nextIdea }) {
    this.onDelivery = onDelivery;
    this.thanksFor = thanksFor;
    this.cargo = null;
    this.misdirection = null;
    this.race = null;
    this.isByHorse = false;
    this.landmarks = [];
    this.litGates = [];
    this.wayfinder = null;
    this.mode = mode;
    this.nextIdea = nextIdea;
    this.onEndCard = onEndCard;
    this.countSurprises = countSurprises;
    this.listProgress = listProgress;
    this.onRoundFinished = onRoundFinished;
    this.car = car;
    this.sound = sound;
    this.state = 'title';
    this.delivered = new Set();
    this.elapsed = 0;
    this.roamed = 0;
    this.hold = 0;
    this.lightUp = new Map();
    this.point = new THREE.Vector3();
    this.chart = new Chart($('map'));
    this.messageUntil = 0;
    this.noticeStuck = 0;
    this.showEndAt = Infinity;
  }

  plan(evening) {
    this.evening = evening;
    this.gateMarkers = evening.stops.map((house) => {
      const { gate, tree } = house;
      return { house, x: gate.x, z: gate.z, y: groundHeight(gate.x, gate.z), flag: tree ?? { x: lerp(gate.x, house.x, 0.4), z: lerp(gate.z, house.z, 0.4) } };
    });
    this.arrangeLights();
  }

  arrangeLights() {
    const levels = shared.uGroupLevel.value;
    this.lightUp.clear();
    for (const { deliveryIndex } of deliveries) levels[deliveryIndex] = this.evening.treesAreLit ? 1 : 0;
    for (const { windowGroup } of houses) levels[windowGroup] = 1;
    if (!this.delivers) {
      for (const { deliveryIndex } of deliveries) levels[deliveryIndex] = 1;
      return;
    }
    for (const house of this.evening.stops) {
      const change = this.evening.lightChange(house);
      if (change) levels[change.group] = this.delivered.has(house.id) ? change.to : change.from;
    }
  }

  get remaining() {
    return this.evening.stops.length - this.delivered.size;
  }

  // Without deliveries there is nothing to finish.
  get delivers() {
    return this.mode.has('deliveries');
  }

  // How far the night has come: by deliveries, or by the time spent just driving about.
  get progress() {
    return this.delivered.size + Math.floor(this.roamed / ROAMS_PER_STEP);
  }

  // Whether this house still waits for its delivery.
  expects(id) {
    return this.delivers && this.evening.stops.some((house) => house.id === id) && !this.delivered.has(id);
  }

  settleState() {
    this.state = this.remaining || !this.delivers ? 'driving' : 'finished';
    document.body.classList.toggle('finished', this.state === 'finished');
  }

  begin() {
    const waiting = this.remaining;
    this.settleState();
    if (!this.delivers) {
      this.say(...this.mode.greeting, 6);
      return;
    }
    if (!waiting) {
      this.say('Kõik majad on käidud. Tee on sinu.', 'Every house is done. The road is yours.', 6);
      return;
    }
    const neighbours = waiting === 1 ? 'one neighbour is' : `${COUNT_WORDS[waiting]} neighbours are`;
    if (this.delivered.size) this.say(...this.evening.goesOn(neighbours), 6);
    else this.say(...this.evening.begins(neighbours), 7);
  }

  clear() {
    this.delivered.clear();
    this.elapsed = 0;
    this.roamed = 0;
    this.current = null;
    this.cargo = null;
    this.showEndAt = Infinity;
    $('end').classList.remove('on');
    document.body.classList.remove('finished');
  }

  leave() {
    this.state = 'title';
    this.messageUntil = 0;
    $('say').classList.remove('on');
  }

  get target() {
    if (!this.delivers) return null;
    const open = this.gateMarkers
      .filter(({ house }) => !this.delivered.has(house.id) && (house !== this.evening.lastStop || this.remaining === 1))
      .map((marker) => ({ marker, distance: Math.hypot(marker.x - this.car.x, marker.z - this.car.z) }));
    if (!open.length) return null;
    const current = open.find(({ marker }) => marker === this.current);
    const nearest = open.reduce((a, b) => (b.distance < a.distance ? b : a));
    const passingAnother = current && nearest !== current && this.detour(nearest) === nearest.distance && nearest.distance < SWITCH_RADIUS && current.distance > SWITCH_RADIUS * 2;
    if (current && !passingAnother) return current;
    const expectsCargo = open.find(({ marker }) => marker.house.id === this.cargo?.to);
    const chosen = passingAnother ? nearest : expectsCargo ?? open.reduce((a, b) => (this.detour(b) < this.detour(a) ? b : a));
    this.current = chosen.marker;
    return chosen;
  }

  detour({ marker, distance }) {
    const ahead = (marker.x - this.car.x) * Math.sin(this.car.yaw) + (marker.z - this.car.z) * Math.cos(this.car.yaw);
    return distance + (ahead < 0 ? TURN_ROUND_COST : 0);
  }

  save() {
    return { evening: this.evening.name, state: this.state, delivered: [...this.delivered], elapsed: this.elapsed, roamed: this.roamed };
  }

  restore({ delivered, elapsed, roamed = 0 }) {
    this.elapsed = elapsed;
    this.roamed = roamed;
    for (const house of this.evening.stops) if (delivered.includes(house.id)) this.delivered.add(house.id);
    this.settleState();
    this.arrangeLights();
  }

  get isTalking() {
    return this.clock < this.messageUntil;
  }

  // Somebody is being led astray, or races, or goes along at the pace of a horse. Nobody else drives out onto the road or starts a story there.
  get isRoadTaken() {
    return Boolean(this.misdirection || this.race || this.isByHorse);
  }

  say(estonian, english, seconds = 5) {
    $('say-et').textContent = estonian;
    $('say-en').textContent = english;
    $('say').classList.add('on');
    this.messageUntil = this.clock + seconds;
  }

  clock = 0;

  deliver(house) {
    this.delivered.add(house.id);
    const change = this.evening.lightChange(house);
    if (change) this.lightUp.set(change, 0);
    this.sound.chime();
    const [estonian, english] = this.thanksFor(house) ?? this.evening.words[house.id];
    this.onDelivery(house);
    this.say(`${house.person || 'Õpetaja'}: „${estonian}“`, english, 5.5);
    if (!this.remaining) this.finish();
  }

  finish() {
    this.state = 'finished';
    document.body.classList.add('finished');
    for (let i = 0; i < 6; i++) this.sound.bell(1.4 + i * 1.7, 1);
    const minutes = Math.floor(this.elapsed / 60);
    const seconds = Math.floor(this.elapsed % 60);
    const time = `${minutes}:${String(seconds).padStart(2, '0')}`;
    const { bestTime, ends, restsAfter = 6.5 } = this.evening;
    const best = recall(bestTime);
    if (!best || this.elapsed < best) remember(bestTime, this.elapsed);
    [$('end-title').textContent, $('end-text').textContent] = ends;
    $('end-time').textContent = time;
    $('end-best').textContent = best && best < this.elapsed ? `Your best is ${Math.floor(best / 60)}:${String(Math.floor(best % 60)).padStart(2, '0')}.` : best ? 'That is your fastest round yet.' : '';
    $('end-new').textContent = this.onRoundFinished() ?? '';
    $('end-found').textContent = this.countSurprises();
    this.showEndAt = this.clock + restsAfter;
  }

  passTime(dt) {
    this.clock += dt;
    if (this.clock > this.messageUntil) $('say').classList.remove('on');
  }

  update(dt, camera, viewport) {
    this.passTime(dt);
    if (this.clock > this.showEndAt) {
      this.showEndAt = Infinity;
      this.onEndCard();
      $('end').classList.add('on');
    }
    for (const [change, share] of this.lightUp) {
      const next = Math.min(1, share + dt / 2.6);
      shared.uGroupLevel.value[change.group] = lerp(change.from, change.to, next);
      if (next >= 1) this.lightUp.delete(change); else this.lightUp.set(change, next);
    }
    if (this.state === 'title') return;
    if (!this.delivers) this.roamed += dt;
    else if (this.state === 'driving') this.elapsed += dt;

    const speed = Math.hypot(this.car.vx, this.car.vz);
    $('speed').textContent = Math.round(speed * 3.6);
    const target = this.state === 'driving' ? this.target : null;
    const isAtGate = target !== null && target.distance < STOP_RADIUS;
    if (target) this.waitAt(target.marker.house, isAtGate && speed < 1.2 && !this.race, dt);
    const { goal } = this.wayfinder;
    if (goal && !isAtGate) this.signTo(this.signOfGoal(), dt, camera, viewport);
    else if (target) this.signTo(this.signOfDelivery(target, isAtGate, speed), dt, camera, viewport);
    else {
      $('flag').classList.remove('on');
      $('dest-arrow').style.display = 'none';
      [$('dest-name').textContent, $('dest-info').textContent] = this.delivers ? ALL_DONE : this.nextIdea();
    }
    $('count').textContent = this.countLine;
    this.chart.draw(this, target);
    if (!this.isTalking && (this.car.stuckTime > 2.5 || this.isPennedIn(dt, target)) && this.clock > this.noticeStuck) {
      this.noticeStuck = this.clock + 14;
      this.say('Kinni jäid?', 'Stuck? Reverse out, or use “Back to road” (R).', 5);
    }
  }

  get countLine() {
    if (this.delivers && this.remaining) return this.evening.count(this.remaining);
    return this.mode.has('hints') ? this.listProgress() : '';
  }

  waitAt(house, isStill, dt) {
    this.hold = isStill ? this.hold + dt : 0;
    if (this.hold <= 0.45) return;
    this.hold = 0;
    this.deliver(house);
  }

  signOfDelivery({ marker: { house, x, z, y, flag }, distance }, isNear, speed) {
    const info = isNear ? (speed < 1.2 ? this.evening.handing : 'Stop here') : `${roughly(distance)}${this.cargo ? `, ${this.cargo.note}` : ''}`;
    return { name: house.name, info, x, z, distance, flag: { ...flag, y, says: isNear ? `${house.person || 'The pastor'} is waiting` : house.name } };
  }

  signOfGoal() {
    const { goal: { name, x, z, at }, distance, hasArrived } = this.wayfinder;
    return { name, info: hasArrived ? 'Kohal. Here it is' : roughly(distance), x, z, distance, flag: { ...at, y: groundHeight(at.x, at.z), says: name } };
  }

  signTo({ name, info, x, z, distance, flag }, dt, camera, viewport) {
    const { car, misdirection: misled } = this;
    $('dest-arrow').style.display = '';
    $('dest-name').textContent = name;
    $('dest-info').textContent = misled ? misled.info : info;
    const bearing = wrapAngle(misled ? misled.turn : Math.atan2(x - car.x, z - car.z) - car.yaw);
    this.arrow = this.arrow === undefined ? bearing : this.arrow + wrapAngle(bearing - this.arrow) * (1 - Math.exp(-8 * dt));
    $('dest-arrow').style.transform = `rotate(${-this.arrow}rad)`;
    this.placeFlag(flag, distance, camera, viewport);
  }

  get isWrappingUp() {
    return this.showEndAt < Infinity || $('end').classList.contains('on');
  }

  // Where a delivery is still expected tonight.
  get waitingAt() {
    return this.state === 'driving' ? this.evening.stops.filter(({ id }) => this.expects(id)) : [];
  }

  awaits(house) {
    return this.state === 'driving' && this.target?.marker.house === house;
  }

  freed() {
    this.pen = null;
    if (this.clock < this.noticeStuck) this.messageUntil = Math.min(this.messageUntil, this.clock);
  }

  isPennedIn(dt, target) {
    const { x, z, throttle } = this.car;
    const waiting = target && target.distance < STOP_RADIUS;
    if (!this.pen || waiting || Math.hypot(x - this.pen.x, z - this.pen.z) > PENNED_RADIUS) this.pen = { x, z, trying: 0 };
    if (throttle > 0.2) this.pen.trying += dt;
    return this.pen.trying > PENNED_SECONDS;
  }

  placeFlag({ x, y, z, says }, distance, camera, viewport) {
    const flag = $('flag');
    this.point.set(x, y + 3.1, z).project(camera);
    const visible = this.point.z < 1 && Math.abs(this.point.x) < 1.05 && distance < 130 && !this.misdirection && !(this.clock < this.messageUntil && Math.min(viewport.x, viewport.y) < 600);
    flag.classList.toggle('on', visible);
    if (!visible) return;
    flag.style.transform = `translate(${((this.point.x * 0.5 + 0.5) * viewport.x).toFixed(1)}px, ${((-this.point.y * 0.5 + 0.5) * viewport.y).toFixed(1)}px) translate(-50%, -100%)`;
    flag.textContent = says;
  }
}

const WALL_SIZE = 1.2;
const EAVES_CLEARANCE = 1.0;
const CLOSEST_VIEW = 0.9;
const POST_CLEARANCE = 0.55;
const BELOW_CAMERA = ['fence', 'brush', 'soft', 'snowFort'];
const VIEWS = [
  { back: 6.9, up: 2.5, look: 1.15, fov: 52 },
  { back: 9.0, up: 4.1, look: 1.2, fov: 50 },
  { hood: true, fov: 62 },
  { seat: true, fov: 64 },
];
// How the driver sits: a little behind the wheel, looking down over it, and able to turn the head this far.
const DRIVER = { height: 1.125, z: -0.17, nods: 0.10, turns: 1.25, widens: 14 };
const OVER_SHOULDER = { x: 0.02, height: 1.14, z: -0.30, turn: Math.PI };
const REVERSING_SECONDS = 0.45;
// When the car goes over, the neck does a part of the work, and the picture turns less than the car.
const UPRIGHT = new THREE.Vector3(0, 1, 0);
const HEAD_STAYS_UP = 0.45;
const TILTS = [0.10, 1.2];

const ROOF = { height: 1.85, ahead: 0.6, halfWidth: 1.15 };
const HIDDEN_WITHIN = [2.5, 26];
const STANDING_HEIGHT = 1;
const HIGHEST_RISE = 1.9;

const SEES_CAR_AT = 1;
const UNDER_ROOF_STEP = 1 / 24;

const VIEWPOINT_AHEAD = 2.6;
const COMES_NO_CLOSER = 4;
const BESIDE_CAR = 1.1;
const ABOVE_ROOF = 2.15;
const VIEWPOINT_HEIGHT = 1.75;
const ATTRACTION_HEIGHT = 2.5;
// The subtitle covers the upper third of a phone held sideways, so the show moves down and back.
const SHORT_SCREEN = { below: 480, height: 3.5, raisedBy: 0.42 };
const WIDE_UPRIGHT_VIEW = 78;
const UPRIGHT_SCREEN = { height: 3.2, raisedBy: 0.50 };
const ROOMY_SCREEN = { height: ATTRACTION_HEIGHT, raisedBy: 0 };

export class ChaseCamera {
  constructor(camera) {
    this.camera = camera;
    this.mode = 0;
    this.seat = 'driver';
    this.yaw = 0;
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.fov = 54;
    this.height = 0;
    this.shake = 0;
    this.orbit = 0;
    this.turnedBack = 0;
    this.reversingFor = 0;
    this.watching = 0;
    this.attractionSize = 1;
    this.sways = 0;
    this.seenFrom = -Infinity;
    this.risen = 0;
    this.attraction = new THREE.Vector3();
    this.tow({ back: 0, up: 0 });
  }

  // room: how much more of everything a larger vehicle needs. body: the vehicle itself, which carries whoever looks out from its driver's seat.
  sitIn({ shape: { eyes }, dynamics: { clearance }, room, seats }, body) {
    this.body = body;
    this.seats = seats;
    this.eyes = { ...eyes, height: eyes.height + clearance - DRAWN.clearance };
    this.vehicleRoom = room;
  }

  // How much more a trailer needs, which the camera has to see over.
  tow(room) {
    this.towRoom = room;
  }

  get room() {
    const { vehicleRoom, towRoom } = this;
    return { ...vehicleRoom, back: vehicleRoom.back + towRoom.back, up: vehicleRoom.up + towRoom.up };
  }

  next() {
    this.mode = (this.mode + 1) % VIEWS.length;
  }

  get isInside() {
    return Boolean(VIEWS[this.mode].hood) || this.isInSeat;
  }

  get isInSeat() {
    return Boolean(VIEWS[this.mode].seat);
  }

  snap(car, pose) {
    this.yaw = car.yaw;
    this.height = pose.y;
    this.turnedBack = 0;
    this.reversingFor = 0;
    this.watching = 0;
    this.risen = 0;
    this.update(0, car, pose, {}, true);
  }

  unobstructed(grid, pose, angle, wanted) {
    for (let back = CLOSEST_VIEW; back < wanted; back += 0.25) {
      const x = pose.x - Math.sin(angle) * back;
      const z = pose.z - Math.cos(angle) * back;
      const blocked = grid.near(x, z).some((o) => o.box && Math.min(o.hx, o.hz) > WALL_SIZE && distanceToObstacle(o, x, z) < EAVES_CLEARANCE);
      if (blocked) return this.clearOfPosts(grid, pose, angle, back - 0.25);
    }
    return this.clearOfPosts(grid, pose, angle, wanted);
  }

  clearOfPosts(grid, pose, angle, wanted) {
    for (let back = wanted; back > CLOSEST_VIEW; back -= 0.25) {
      const x = pose.x - Math.sin(angle) * back;
      const z = pose.z - Math.cos(angle) * back;
      if (!grid.near(x, z).some((o) => !BELOW_CAMERA.includes(o.kind) && distanceToObstacle(o, x, z) < POST_CLEARANCE)) return back;
    }
    return CLOSEST_VIEW;
  }

  // As high as one may look from without a roof coming between, when the car stands or drives under one.
  lowestView(pose, x, z) {
    const seen = pose.y + SEES_CAR_AT;
    let lowest = Infinity;
    for (let t = UNDER_ROOF_STEP; t <= 1; t += UNDER_ROOF_STEP) {
      const headroom = headroomAt(pose.x + (x - pose.x) * t, pose.z + (z - pose.z) * t);
      lowest = Math.min(lowest, seen + (headroom - seen) / t);
    }
    return lowest;
  }

  follow(turn, rise) {
    this.yaw += turn;
    this.height += rise;
    this.smoothY += rise;
  }

  wantsRearView(dt, car, lookBack) {
    if (car.speed > 0.3 || (car.throttle > 0 && !car.reversing)) this.reversingFor = 0;
    else if (car.speed < -0.5) this.reversingFor += dt;
    return lookBack || this.reversingFor > REVERSING_SECONDS;
  }

  // The car would hide small animals on the road ahead, so the camera rises until it sees them over the roof.
  lookOverRoof(dt, pose, spectacle, roofLoadHeight) {
    const view = VIEWS[this.mode];
    const [back, roof] = [view.back + this.room.back, ROOF.height + this.room.roof];
    const angle = this.yaw + this.orbit + this.turnedBack * Math.PI;
    const [ahead, aside] = [[Math.sin(angle), Math.cos(angle)], [Math.cos(angle), -Math.sin(angle)]];
    const rises = this.isInside ? [] : spectacle.map(({ x, z, height = STANDING_HEIGHT }) => {
      const [dx, dz] = [x - pose.x, z - pose.z];
      const distance = dx * ahead[0] + dz * ahead[1];
      const [nearest, farthest] = HIDDEN_WITHIN;
      const shadow = ROOF.halfWidth * (1 + distance / back) + 0.6;
      if (distance < nearest || distance > farthest || Math.abs(dx * aside[0] + dz * aside[1]) > shadow) return 0;
      const slope = (roof - height) / (distance - ROOF.ahead);
      return roof + slope * (back + ROOF.ahead) - view.up - this.room.up;
    });
    const wanted = THREE.MathUtils.clamp(Math.max(this.isInside ? 0 : roofLoadHeight, ...rises), 0, HIGHEST_RISE);
    this.risen = damp(this.risen, wanted, wanted > this.risen ? 2.6 : 0.9, dt);
  }

  // From a place of its own, and not from beside the car.
  get isStaged() {
    return this.watching > 0.5 && Boolean(this.viewpoint);
  }

  // Is there already when the curtain opens.
  startWatching(attraction) {
    this.watching = 1;
    this.attraction.copy(attraction);
  }

  // While the car stands still, or lies, the driver may as well enjoy the show.
  watch(dt, car, pose, attraction, { throttle, brake, steer, look, lookBack }) {
    const isIdle = Math.hypot(car.vx, car.vz) < 0.8 && !throttle && !brake && !steer;
    const hasTime = (isIdle || car.tipping.isDown) && !look && !lookBack;
    if (attraction) {
      this.attractionSize = attraction.size ?? 1;
      this.seenFrom = attraction.seenFrom ?? -Infinity;
      this.viewpoint = attraction.viewpoint ?? null;
      this.sways = attraction.sways ?? 0;
    }
    this.watching = damp(this.watching, attraction && hasTime ? 1 : 0, hasTime ? 2.2 : 7, dt);
    if (this.watching < 0.002) return;
    if (attraction) this.attraction.lerp(attraction, this.watching < 0.05 ? 1 : 1 - Math.exp(-6 * dt));
    const { camera } = this;
    const away = this.attraction.clone().sub(new THREE.Vector3(pose.x, this.attraction.y, pose.z));
    const distance = this.viewpoint?.distanceTo(this.attraction) ?? away.length();
    const ahead = Math.min(VIEWPOINT_AHEAD + this.room.ahead, distance - COMES_NO_CLOSER);
    const eye = away.normalize().multiplyScalar(ahead).add(new THREE.Vector3(pose.x, 0, pose.z));
    eye.y = Math.max(this.seenFrom, Math.max(pose.y, groundHeight(eye.x, eye.z)) + (ahead < BESIDE_CAR + this.room.ahead ? ABOVE_ROOF + this.room.roof : VIEWPOINT_HEIGHT));
    if (this.viewpoint) eye.copy(this.viewpoint);
    const share = this.watching * this.watching * (3 - 2 * this.watching);
    camera.position.lerp(eye, share);
    const screen = window.innerHeight < SHORT_SCREEN.below ? SHORT_SCREEN : camera.aspect < 0.8 ? UPRIGHT_SCREEN : ROOMY_SCREEN;
    const target = this.attraction.clone().setY(this.attraction.y + screen.raisedBy * Math.min(1, this.attractionSize) * Math.min(1, distance / COMES_NO_CLOSER));
    target.y += this.sways;
    camera.lookAt(this.look.clone().lerp(target, share));
    const closeUp = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan((screen.height * this.attractionSize) / Math.max(distance, COMES_NO_CLOSER))), 12, this.attractionSize > 1 && camera.aspect < 0.8 ? WIDE_UPRIGHT_VIEW : 45);
    camera.fov = this.fov + (closeUp - this.fov) * share;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  // The head turns with the shoulders, and to look back it leans over to the middle.
  lookFromSeat({ tipping: { angle: tilted } }) {
    const { seats, turnedBack, body } = this;
    const lerp = THREE.MathUtils.lerp;
    const x = lerp(seats[this.seat], OVER_SHOULDER.x, turnedBack);
    const turn = lerp(this.orbit * DRIVER.turns, OVER_SHOULDER.turn, turnedBack);
    const eye = new THREE.Vector3(x, lerp(DRIVER.height, OVER_SHOULDER.height, turnedBack) + seats.lift + (this.seat === 'dog' ? seats.perch ?? 0 : 0), lerp(DRIVER.z, OVER_SHOULDER.z, turnedBack) + seats.ahead);
    const ahead = new THREE.Vector3(-Math.sin(turn), -Math.tan(DRIVER.nods * (1 - 0.6 * turnedBack)), Math.cos(turn));
    this.position.copy(body.localToWorld(eye.clone()));
    this.look.copy(body.localToWorld(eye.add(ahead)));
    this.camera.up.set(0, 1, 0).transformDirection(body.matrixWorld);
    this.camera.up.lerp(UPRIGHT, HEAD_STAYS_UP * THREE.MathUtils.smoothstep(tilted, ...TILTS)).normalize();
  }

  update(dt, car, pose, { look: lookAround = 0, lookBack = false }, snapped = false) {
    const { camera } = this;
    const view = VIEWS[this.mode];
    const before = this.position.clone();
    const speed = Math.hypot(car.vx, car.vz);
    const travel = speed > 2 && car.speed > 0 ? Math.atan2(car.vx, car.vz) : car.yaw;
    const wanted = car.yaw + wrapAngle(travel - car.yaw) * 0.45;
    this.yaw = snapped ? wanted : this.yaw + wrapAngle(wanted - this.yaw) * (1 - Math.exp(-(3.2 + speed * 0.16) * dt));
    this.orbit = damp(this.orbit, THREE.MathUtils.clamp(lookAround, -1, 1) * (view.seat ? 1 : 2.6), 6, dt);
    this.turnedBack = damp(this.turnedBack, this.wantsRearView(dt, car, lookBack) ? 1 : 0, 9, dt);
    this.height = snapped ? pose.y : damp(this.height, pose.y, 7, dt);
    this.shake *= Math.exp(-7 * dt);
    if (view.seat) this.lookFromSeat(car);
    else if (view.hood) {
      const facing = this.turnedBack > 0.5 ? -1 : 1;
      const forward = new THREE.Vector3(0, 0, facing).applyQuaternion(pose.orientation);
      this.position.set(facing > 0 ? this.eyes.x : 0, this.eyes.height, facing > 0 ? this.eyes.front : this.eyes.rear).applyQuaternion(pose.orientation).add(new THREE.Vector3(pose.x, pose.y, pose.z));
      this.look.copy(this.position).addScaledVector(forward, 10).add(new THREE.Vector3(0, -0.5, 0));
      camera.up.set(0, 1, 0).applyQuaternion(pose.orientation).lerp(new THREE.Vector3(0, 1, 0), 0.5).normalize();
    } else {
      camera.up.set(0, 1, 0);
      const angle = this.yaw + this.orbit + this.turnedBack * Math.PI;
      const fullBack = view.back + this.room.back + speed * 0.045;
      const freeBack = this.unobstructed(car.grid, pose, angle, fullBack);
      this.reach = snapped || this.reach === undefined ? freeBack : damp(this.reach, freeBack, freeBack < this.reach ? 14 : 2.2, dt);
      const back = Math.min(this.reach, fullBack);
      const x = pose.x - Math.sin(angle) * back;
      const z = pose.z - Math.cos(angle) * back;
      let y = this.height + view.up + this.room.up + this.risen + (1 - back / fullBack) * 1.7 + this.turnedBack * 0.8;
      const limit = WORLD_HALF - 2;
      for (const t of [0.6, 0.8, 1]) y = Math.max(y, groundHeight(THREE.MathUtils.clamp(pose.x + (x - pose.x) * t, -limit, limit), THREE.MathUtils.clamp(pose.z + (z - pose.z) * t, -limit, limit)) + 0.85);
      this.smoothY = snapped || this.smoothY === undefined ? y : damp(this.smoothY, y, 6, dt);
      this.smoothY = Math.min(this.smoothY, this.lowestView(pose, x, z));
      this.position.set(x, this.smoothY, z);
      const ahead = 3.2 * (1 - Math.abs(Math.sin(this.orbit / 2))) * (1 - 2 * this.turnedBack);
      this.look.set(pose.x + Math.sin(this.yaw) * ahead, this.height + view.look, pose.z + Math.cos(this.yaw) * ahead);
    }
    if (this.shake > 0.001) this.position.add(new THREE.Vector3(Math.sin(this.shake * 90), Math.sin(this.shake * 71 + 1), 0).multiplyScalar(this.shake * 0.05));
    const widened = view.seat && camera.aspect < 1 ? DRIVER.widens : 0;
    this.fov = damp(this.fov, view.fov + widened + Math.min(9, speed * 0.42), 3, dt || 1);
    camera.position.copy(this.position);
    camera.lookAt(this.look);
    if (Math.abs(camera.fov - this.fov) > 0.01) {
      camera.fov = this.fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    shared.uSightline.value.set(pose.x, pose.y + 0.9, pose.z, this.isInside ? 0 : 1);
    if (dt > 0) this.velocity.copy(this.position).sub(before).divideScalar(dt).clampLength(0, 40);
  }
}
