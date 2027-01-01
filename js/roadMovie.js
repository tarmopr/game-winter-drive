import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { distanceToObstacle } from './colliders.js';
import { shared } from './lighting.js';
import { fromCar, alongside } from './views.js';

const LOWEST = 0.45;
const BLOCKED_FOR = 0.25;
const PASSED_BY = 15;
const ROADSIDE = { ahead: 30, across: [4.6, -4.6, 5.8, -5.8], room: 0.9 };
const HIDES_CAR = { house: 0.3, tree: 1.3 };
const BRANCHES = 2.8;
const UPRIGHT_WIDENS = 1.28;

const above = (height, { x, z }) => new THREE.Vector3(x, groundHeight(x, z) + height, z);

const MURI_AT_WHEEL = { seconds: 6.5, fov: 27, eye: (pose, t, { lift, ahead }) => fromCar(pose, 1.15 - t * 0.07, 1.42 + lift, 3.5 + ahead), aim: (pose, { lift, ahead }) => fromCar(pose, 0.06, 1.06 + lift, 0.1 + ahead) };
const BEHIND = { seconds: 10 };
const LEADING = { seconds: 8, fov: 44, eye: (pose, t) => alongside(pose, 2.2 - t * 0.12, 1.1 + t * 0.05, 7.4), aim: (pose) => alongside(pose, 0, 0.85, 0) };
const BY_THE_WHEEL = { seconds: 6.5, fov: 56, eye: (pose) => alongside(pose, -1.75, 0.62, -2.9), aim: (pose) => alongside(pose, -0.75, 0.75, 3) };
const CRANE = { seconds: 9, fov: 50, eye: (pose, t) => alongside(pose, 0, 5.5 + t * 0.3, -11 - t * 0.2), aim: (pose) => alongside(pose, 0, 0.5, 7) };
const ROADSIDE_PAN = { seconds: 12, fov: 38, isFixed: true, aim: (pose) => fromCar(pose, 0, 0.8, 0) };
const REEL = [MURI_AT_WHEEL, ROADSIDE_PAN, BEHIND, LEADING, CRANE, ROADSIDE_PAN, BY_THE_WHEEL, BEHIND, ROADSIDE_PAN];

// Cuts between cameras while somebody else drives, the way a road film does.
export class RoadMovie {
  constructor(village, chauffeur) {
    const { camera, chase, physics } = village;
    Object.assign(this, { village, camera, chase, car: physics, chauffeur });
    this.shot = null;
  }

  begin() {
    this.next = 0;
    this.shot = null;
    this.isRolling = true;
  }

  end() {
    this.isRolling = false;
    this.shot = null;
  }

  isSeen(from, { x, y, z }) {
    const away = Math.hypot(x - from.x, z - from.z);
    for (let walked = 0; walked < away - 2; walked += 0.8) {
      const share = walked / away;
      const at = { x: from.x + (x - from.x) * share, z: from.z + (z - from.z) * share };
      if (from.y + (y + 1 - from.y) * share < groundHeight(at.x, at.z) + 0.1) return false;
      if (this.car.grid.near(at.x, at.z).some((o) => distanceToObstacle(o, at.x, at.z) < HIDES_CAR[o.kind])) return false;
    }
    return true;
  }

  placeBesideRoad(pose) {
    for (const across of ROADSIDE.across) {
      const spot = this.chauffeur.sense.ahead(ROADSIDE.ahead, across);
      const eye = above(0.95 + Math.random() * 0.8, spot);
      const isFree = this.car.grid.near(spot.x, spot.z).every((o) => distanceToObstacle(o, spot.x, spot.z) > (o.kind === 'tree' ? BRANCHES : ROADSIDE.room));
      if (isFree && this.isSeen(eye, pose)) return eye;
    }
    return null;
  }

  cut(pose) {
    this.shot = REEL[this.next++ % REEL.length];
    this.clock = 0;
    this.blocked = 0;
    this.eye = null;
    if (!this.shot.isFixed) return;
    this.fixedEye = this.placeBesideRoad(pose);
    if (!this.fixedEye) this.shot = BEHIND;
  }

  isOver(pose) {
    if (!this.shot || this.clock > this.shot.seconds || this.blocked > BLOCKED_FOR) return true;
    if (!this.shot.isFixed) return false;
    const { x, z } = this.fixedEye;
    const gone = (x - pose.x) * this.car.vx + (z - pose.z) * this.car.vz < 0;
    return gone && Math.hypot(x - pose.x, z - pose.z) > PASSED_BY;
  }

  // Returns false when the usual camera behind the car should have the picture.
  film(dt, pose, viewport) {
    if (!this.isRolling) return false;
    if (this.isOver(pose)) this.cut(pose);
    this.clock += dt;
    const { shot, camera } = this;
    const { seats } = this.village.car.car;
    if (shot === BEHIND) return false;
    const eye = shot.isFixed ? this.fixedEye.clone() : shot.eye(pose, this.clock, seats);
    eye.y = Math.max(eye.y, groundHeight(eye.x, eye.z) + LOWEST);
    this.blocked = this.isSeen(eye, pose) ? 0 : this.blocked + dt;
    if (dt > 0) this.chase.velocity.copy(eye).sub(this.eye ?? eye).divideScalar(dt).clampLength(0, 40);
    this.eye = eye;
    camera.fov = Math.min(74, shot.fov * (viewport.x < viewport.y ? UPRIGHT_WIDENS : 1));
    camera.updateProjectionMatrix();
    camera.up.set(0, 1, 0);
    camera.position.copy(eye);
    camera.lookAt(shot.aim(pose, seats));
    camera.updateMatrixWorld();
    shared.uSightline.value.w = 0;
    return true;
  }
}
