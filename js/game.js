import * as THREE from 'three';
import { deliveries, roads, houses, groundHeight, LAKE, lakeDistance, WORLD_HALF } from './layout.js';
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

export class Game {
  constructor(car, sound, { onDelivery, thanksFor, onRoundFinished, onEndCard, countSurprises, listProgress }) {
    this.onDelivery = onDelivery;
    this.thanksFor = thanksFor;
    this.cargo = null;
    this.misdirection = null;
    this.landmarks = [];
    this.onEndCard = onEndCard;
    this.countSurprises = countSurprises;
    this.listProgress = listProgress;
    this.onRoundFinished = onRoundFinished;
    this.car = car;
    this.sound = sound;
    this.state = 'title';
    this.delivered = new Set();
    this.elapsed = 0;
    this.hold = 0;
    this.lightUp = new Map();
    this.point = new THREE.Vector3();
    this.mapBase = this.drawMapBase();
    this.map = $('map').getContext('2d');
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
    for (const house of this.evening.stops) {
      const change = this.evening.lightChange(house);
      if (change) levels[change.group] = this.delivered.has(house.id) ? change.to : change.from;
    }
  }

  get remaining() {
    return this.evening.stops.length - this.delivered.size;
  }

  begin() {
    const waiting = this.remaining;
    this.state = waiting ? 'driving' : 'finished';
    document.body.classList.toggle('finished', !waiting);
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
    this.current = null;
    this.cargo = null;
    this.showEndAt = Infinity;
    $('end').classList.remove('on');
    $('dest-arrow').style.display = '';
    document.body.classList.remove('finished');
  }

  leave() {
    this.state = 'title';
    this.messageUntil = 0;
    $('say').classList.remove('on');
  }

  get target() {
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
    return { evening: this.evening.name, state: this.state, delivered: [...this.delivered], elapsed: this.elapsed };
  }

  restore({ state, delivered, elapsed }) {
    this.state = state;
    this.elapsed = elapsed;
    for (const house of this.evening.stops) if (delivered.includes(house.id)) this.delivered.add(house.id);
    this.arrangeLights();
  }

  get isTalking() {
    return this.clock < this.messageUntil;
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
    if (this.state === 'driving') this.elapsed += dt;

    const speed = Math.hypot(this.car.vx, this.car.vz);
    $('speed').textContent = Math.round(speed * 3.6);
    const target = this.state === 'driving' ? this.target : null;
    if (target) {
      const { house } = target.marker;
      const near = target.distance < STOP_RADIUS;
      this.hold = near && speed < 1.2 ? this.hold + dt : 0;
      if (this.hold > 0.45) {
        this.hold = 0;
        this.deliver(house);
      }
      $('dest-name').textContent = house.name;
      $('dest-info').textContent = near ? (speed < 1.2 ? this.evening.handing : 'Stop here') : `${Math.max(10, Math.round(target.distance / 10) * 10)} m${this.cargo ? `, ${this.cargo.note}` : ''}`;
      const misled = this.misdirection;
      if (misled) $('dest-info').textContent = misled.info;
      const bearing = misled ? wrapAngle(misled.turn) : wrapAngle(Math.atan2(target.marker.x - this.car.x, target.marker.z - this.car.z) - this.car.yaw);
      this.arrow = this.arrow === undefined ? bearing : this.arrow + wrapAngle(bearing - this.arrow) * (1 - Math.exp(-8 * dt));
      $('dest-arrow').style.transform = `rotate(${-this.arrow}rad)`;
      this.placeFlag(target, camera, viewport, near);
    } else {
      $('flag').classList.remove('on');
      $('dest-name').textContent = 'Kõik käidud';
      $('dest-info').textContent = 'The road is yours';
      $('dest-arrow').style.display = 'none';
    }
    $('count').textContent = this.remaining ? this.evening.count(this.remaining) : this.listProgress();
    this.drawMap(target);
    if (!this.isTalking && (this.car.stuckTime > 2.5 || this.isPennedIn(dt, target)) && this.clock > this.noticeStuck) {
      this.noticeStuck = this.clock + 14;
      this.say('Kinni jäid?', 'Stuck? Reverse out, or use “Back to road” (R).', 5);
    }
  }

  get isWrappingUp() {
    return this.showEndAt < Infinity || $('end').classList.contains('on');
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

  placeFlag(target, camera, viewport, near) {
    const flag = $('flag');
    this.point.set(target.marker.flag.x, target.marker.y + 3.1, target.marker.flag.z).project(camera);
    const visible = this.point.z < 1 && Math.abs(this.point.x) < 1.05 && target.distance < 130 && !this.misdirection && !(this.clock < this.messageUntil && Math.min(viewport.x, viewport.y) < 600);
    flag.classList.toggle('on', visible);
    if (!visible) return;
    flag.style.transform = `translate(${((this.point.x * 0.5 + 0.5) * viewport.x).toFixed(1)}px, ${((-this.point.y * 0.5 + 0.5) * viewport.y).toFixed(1)}px) translate(-50%, -100%)`;
    flag.textContent = near ? `${target.marker.house.person || 'The pastor'} is waiting` : target.marker.house.name;
  }

  drawMapBase() {
    const size = 460;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const at = (v) => ((v + 250) / 500) * size;
    ctx.fillStyle = '#3d6488';
    ctx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const a = (i / 80) * Math.PI * 2;
      let r = 80;
      while (lakeDistance(LAKE.x + Math.cos(a) * r, LAKE.z + Math.sin(a) * r) > 0) r -= 1;
      ctx.lineTo(at(LAKE.x + Math.cos(a) * r), at(LAKE.z + Math.sin(a) * r));
    }
    ctx.fill();
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const road of [...roads].reverse()) {
      if (road.kind === 'drive') continue;
      ctx.strokeStyle = road.kind === 'main' ? '#f2f7fc' : '#b3c4d6';
      ctx.lineWidth = road.kind === 'main' ? 7 : 5;
      ctx.setLineDash(road.kind === 'ice' ? [3, 9] : []);
      ctx.beginPath();
      road.samples.forEach((s, i) => (i ? ctx.lineTo(at(s.x), at(s.z)) : ctx.moveTo(at(s.x), at(s.z))));
      if (road.closed) ctx.closePath();
      ctx.stroke();
    }
    for (const house of houses) {
      ctx.save();
      ctx.translate(at(house.x), at(house.z));
      ctx.rotate(-house.yaw);
      ctx.fillStyle = house.type === 'church' ? '#ffffff' : '#93a8be';
      ctx.fillRect(-house.length * 0.46, -house.depth * 0.46, house.length * 0.92, house.depth * 0.92);
      ctx.restore();
    }
    return canvas;
  }

  drawBus(ctx, x, y) {
    ctx.fillStyle = '#e0a03a';
    ctx.strokeStyle = '#0b1522';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x - 13, y - 9, 26, 18, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0b1522';
    for (const across of [-9, -2.5, 4]) ctx.fillRect(x + across, y - 5, 5, 6);
  }

  drawMap(target) {
    const ctx = this.map;
    const size = ctx.canvas.width;
    const at = (v) => ((v + 250) / 500) * size;
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(this.mapBase, 0, 0, size, size);
    for (const marker of this.gateMarkers) {
      const done = this.delivered.has(marker.house.id);
      const active = target?.marker === marker;
      ctx.beginPath();
      ctx.arc(at(marker.house.x), at(marker.house.z), active ? 11 + Math.sin(this.clock * 4) * 1.5 : 8, 0, 7);
      ctx.fillStyle = done ? '#ffd27a' : '#e2463a';
      ctx.globalAlpha = done ? 0.95 : active ? 1 : 0.75;
      ctx.fill();
      if (active) {
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#fff';
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    for (const { x, z, isShown } of this.landmarks) if (isShown) this.drawBus(ctx, at(x), at(z));
    ctx.save();
    ctx.translate(at(this.car.x), at(this.car.z));
    ctx.rotate(-this.car.yaw);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#0b1522';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 15);
    ctx.lineTo(10, -11);
    ctx.lineTo(0, -5);
    ctx.lineTo(-10, -11);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
}

const WALL_SIZE = 1.2;
const EAVES_CLEARANCE = 1.0;
const CLOSEST_VIEW = 0.9;
const POST_CLEARANCE = 0.55;
const BELOW_CAMERA = ['fence', 'brush', 'soft'];
const VIEWS = [
  { back: 6.9, up: 2.5, look: 1.15, fov: 52 },
  { back: 9.0, up: 4.1, look: 1.2, fov: 50 },
  { hood: true, fov: 62 },
];
const REVERSING_SECONDS = 0.45;

const ROOF = { height: 1.85, ahead: 0.6, halfWidth: 1.15 };
const HIDDEN_WITHIN = [2.5, 26];
const STANDING_HEIGHT = 1;
const HIGHEST_RISE = 1.9;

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
    this.seenFrom = -Infinity;
    this.risen = 0;
    this.attraction = new THREE.Vector3();
  }

  // room: how much more of everything a larger vehicle needs.
  sitIn({ shape: { eyes }, dynamics: { clearance }, room }) {
    this.eyes = { ...eyes, height: eyes.height + clearance - DRAWN.clearance };
    this.room = room;
  }

  next() {
    this.mode = (this.mode + 1) % VIEWS.length;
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
    const rises = view.hood ? [] : spectacle.map(({ x, z, height = STANDING_HEIGHT }) => {
      const [dx, dz] = [x - pose.x, z - pose.z];
      const distance = dx * ahead[0] + dz * ahead[1];
      const [nearest, farthest] = HIDDEN_WITHIN;
      const shadow = ROOF.halfWidth * (1 + distance / back) + 0.6;
      if (distance < nearest || distance > farthest || Math.abs(dx * aside[0] + dz * aside[1]) > shadow) return 0;
      const slope = (roof - height) / (distance - ROOF.ahead);
      return roof + slope * (back + ROOF.ahead) - view.up - this.room.up;
    });
    const wanted = THREE.MathUtils.clamp(Math.max(view.hood ? 0 : roofLoadHeight, ...rises), 0, HIGHEST_RISE);
    this.risen = damp(this.risen, wanted, wanted > this.risen ? 2.6 : 0.9, dt);
  }

  // While the car stands still, the driver may as well enjoy the show.
  watch(dt, car, pose, attraction, { throttle, brake, steer, look, lookBack }) {
    const free = attraction && Math.hypot(car.vx, car.vz) < 0.8 && !throttle && !brake && !steer && !look && !lookBack;
    if (attraction) {
      this.attractionSize = attraction.size ?? 1;
      this.seenFrom = attraction.seenFrom ?? -Infinity;
    }
    this.watching = damp(this.watching, free ? 1 : 0, free ? 2.2 : 7, dt);
    if (this.watching < 0.002) return;
    if (attraction) this.attraction.lerp(attraction, this.watching < 0.05 ? 1 : 1 - Math.exp(-6 * dt));
    const { camera } = this;
    const away = this.attraction.clone().sub(new THREE.Vector3(pose.x, this.attraction.y, pose.z));
    const distance = away.length();
    const ahead = Math.min(VIEWPOINT_AHEAD + this.room.ahead, distance - COMES_NO_CLOSER);
    const eye = away.normalize().multiplyScalar(ahead).add(new THREE.Vector3(pose.x, 0, pose.z));
    eye.y = Math.max(this.seenFrom, Math.max(pose.y, groundHeight(eye.x, eye.z)) + (ahead < BESIDE_CAR + this.room.ahead ? ABOVE_ROOF + this.room.roof : VIEWPOINT_HEIGHT));
    const share = this.watching * this.watching * (3 - 2 * this.watching);
    camera.position.lerp(eye, share);
    const screen = window.innerHeight < SHORT_SCREEN.below ? SHORT_SCREEN : camera.aspect < 0.8 ? UPRIGHT_SCREEN : ROOMY_SCREEN;
    const target = this.attraction.clone().setY(this.attraction.y + screen.raisedBy);
    camera.lookAt(this.look.clone().lerp(target, share));
    const closeUp = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan((screen.height * this.attractionSize) / Math.max(distance, COMES_NO_CLOSER))), 12, this.attractionSize > 1 && camera.aspect < 0.8 ? WIDE_UPRIGHT_VIEW : 45);
    camera.fov = this.fov + (closeUp - this.fov) * share;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  update(dt, car, pose, { look: lookAround = 0, lookBack = false }, snapped = false) {
    const { camera } = this;
    const view = VIEWS[this.mode];
    const before = this.position.clone();
    const speed = Math.hypot(car.vx, car.vz);
    const travel = speed > 2 && car.speed > 0 ? Math.atan2(car.vx, car.vz) : car.yaw;
    const wanted = car.yaw + wrapAngle(travel - car.yaw) * 0.45;
    this.yaw = snapped ? wanted : this.yaw + wrapAngle(wanted - this.yaw) * (1 - Math.exp(-(3.2 + speed * 0.16) * dt));
    this.orbit = damp(this.orbit, lookAround * 2.6, 6, dt);
    this.turnedBack = damp(this.turnedBack, this.wantsRearView(dt, car, lookBack) ? 1 : 0, 9, dt);
    this.height = snapped ? pose.y : damp(this.height, pose.y, 7, dt);
    this.shake *= Math.exp(-7 * dt);
    if (view.hood) {
      const facing = this.turnedBack > 0.5 ? -1 : 1;
      const forward = new THREE.Vector3(0, 0, facing).applyQuaternion(pose.orientation);
      this.position.set(0, this.eyes.height, facing > 0 ? this.eyes.front : this.eyes.rear).applyQuaternion(pose.orientation).add(new THREE.Vector3(pose.x, pose.y, pose.z));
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
      this.position.set(x, this.smoothY, z);
      const ahead = 3.2 * (1 - Math.abs(Math.sin(this.orbit / 2))) * (1 - 2 * this.turnedBack);
      this.look.set(pose.x + Math.sin(this.yaw) * ahead, this.height + view.look, pose.z + Math.cos(this.yaw) * ahead);
    }
    if (this.shake > 0.001) this.position.add(new THREE.Vector3(Math.sin(this.shake * 90), Math.sin(this.shake * 71 + 1), 0).multiplyScalar(this.shake * 0.05));
    this.fov = damp(this.fov, view.fov + Math.min(9, speed * 0.42), 3, dt || 1);
    camera.position.copy(this.position);
    camera.lookAt(this.look);
    if (Math.abs(camera.fov - this.fov) > 0.01) {
      camera.fov = this.fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    shared.uSightline.value.set(pose.x, pose.y + 0.9, pose.z, view.hood ? 0 : 1);
    if (dt > 0) this.velocity.copy(this.position).sub(before).divideScalar(dt).clampLength(0, 40);
  }
}
