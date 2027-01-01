import * as THREE from 'three';
import { FORE, forearm, mitten } from './cockpitArms.js';
import { Figure, blend, ellipsoid, taperedCapsule, v3 } from './sculpt.js';
import { damp, smoothstep } from './util.js';

const AHEAD = 0.56;
// Of half the picture: how far to the right, and how high a hand goes that leads softly, loudly and not at all. On an upright phone the song lies below it.
const ASIDE = 0.88;
const HIGH = { soft: -0.82, loud: -0.30, rests: -1.02 };
const HIGH_UPRIGHT = { soft: -0.52, loud: -0.12, rests: -0.66 };
const BECKONS = { by: 0.045, often: 4.2 };
const FARTHEST_ASIDE = 0.34;
const ELBOW = v3(0.13, -0.25, 0.10);
const WRIST = v3(0.030, -0.050, 0.052);
const FOLLOWS = 13;
const WOOD = [0.50, 0.30, 0.13];
const prefersStillness = matchMedia('(prefers-reduced-motion: reduce)');
const ALONG_Z = v3(0, 0, 1);

// Borrowed from the kitchen of the village hall, and back there by Sunday.
function woodenSpoon(material) {
  const handle = new THREE.CylinderGeometry(0.0052, 0.0078, 0.250, 14).rotateZ(Math.PI / 2).translate(-0.020, 0, 0);
  const at = v3(-0.160, 0, 0);
  const bowl = blend(0.010, ellipsoid(at.x, 0, 0, 0.030, 0.0215, 0.0085), taperedCapsule(v3(-0.130, 0, 0), v3(-0.120, 0, 0), 0.0065, 0.0054));
  return new Figure()
    .add(handle, WOOD)
    .sculpt(at, bowl, (p) => WOOD.map((v) => v * (1.12 - 0.5 * smoothstep(0.016, 0.004, Math.hypot(p.x - at.x, p.y) * 0.6) * (p.z > 0 ? 1 : 0))), { across: 34, down: 30, reach: 0.12 })
    .build(material);
}

// Your right hand with a wooden spoon in it, as far as you can see it while you lead.
export class BatonHand {
  constructor(room, { wool }) {
    this.room = room;
    const { figure } = room.materials;
    this.root = new THREE.Group();
    this.root.visible = false;
    this.fist = new THREE.Group().add(mitten(wool), woodenSpoon(figure));
    this.fist.rotation.set(0.25, 0, -Math.PI / 2 + 0.14, 'YXZ');
    this.fore = forearm(figure);
    this.root.add(this.fist, this.fore);
    room.root.add(this.root);
    this.up = HIGH.rests;
    this.clock = 0;
    this.along = v3();
  }

  lower() {
    this.up = HIGH.rests;
    this.root.visible = false;
  }

  // height: from 0 to 1, or null for a hand that rests, though not without a hint.
  update(dt, height) {
    const { root, room, fist, fore, along } = this;
    const { camera } = room.village;
    const { soft, loud, rests } = camera.aspect < 1 ? HIGH_UPRIGHT : HIGH;
    this.clock += dt;
    const beckons = prefersStillness.matches ? 0 : BECKONS.by * Math.max(0, Math.sin(this.clock * BECKONS.often));
    this.up = damp(this.up, height === null ? rests + beckons : soft + (loud - soft) * height, FOLLOWS, dt);
    root.visible = true;
    room.root.worldToLocal(root.position.copy(camera.position));
    root.quaternion.copy(camera.quaternion);
    const tall = AHEAD * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    fist.position.set(Math.min(FARTHEST_ASIDE, ASIDE * tall * camera.aspect), this.up * tall, -AHEAD);
    const wrist = fore.position.copy(fist.position).add(WRIST);
    along.copy(fist.position).add(ELBOW).sub(wrist).negate().normalize();
    fore.quaternion.setFromUnitVectors(ALONG_Z, along);
    wrist.addScaledVector(along, -FORE);
  }
}
