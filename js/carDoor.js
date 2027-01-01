import * as THREE from 'three';
import { lerp } from './util.js';
import { PartMesh, v3 } from './partMesh.js';
import { sewn } from './tailor.js';
import { CutMetal } from './cutMetal.js';

const BOTTOM = 0.30;
const FRAME = 0.036;
const REACHES_IN = 0.55;
const LARGEST_TRIANGLE = 0.9;
const [LEAF_FROM, FRAME_FROM] = [0.618, 0.42];
const MIRRORS = { beside: 0.025, above: 0.85 };
const [GRIP_ABOVE_BELT, GRIP_INSIDE] = [0.06, 0.05];
const HINGE_INSIDE = 0.03;
const UNLIT = 0x050505;
const STEPS_ALONG_EDGE = 10;
const WINDOW_FRAME_DEPTH = 0.018;

// The outline of the driver's door, seen from the side: corners as [z, y], and what belongs to it.
function outlineOf(shape) {
  const [front, rear] = shape.doors;
  const [low, high] = shape.paneHeights;
  const [pane] = shape.panes;
  const top = high + FRAME;
  const belt = shape.cabin.foot;
  const pillarAt = (y) => shape.paneEdges(pane, y)[1] + FRAME * 1.25;
  const slope = (pillarAt(high) - pillarAt(low)) / (high - low);
  const corners = [[rear, BOTTOM], [front, BOTTOM], [front, belt], [Math.min(front, pillarAt(belt)), belt], [pillarAt(top), top], [rear, top], [rear, belt]];
  const insides = [([, y]) => y - BOTTOM, ([, y]) => top - y, ([, , z]) => z - rear, ([, , z]) => front - z, ([, y, z]) => (y < belt ? 1 : pillarAt(low) + slope * (y - low) - z)];
  const isNear = ([x, , z]) => x > REACHES_IN && z > rear - LARGEST_TRIANGLE && z < front + LARGEST_TRIANGLE;
  const mirrorsFrom = shape.plan.halfWidth + MIRRORS.beside;
  return { corners, insides, isNear, isWhole: ([x, y]) => x > mirrorsFrom && y > MIRRORS.above, front, rear, belt };
}

// What one sees on the narrow side of a door, and in the frame it has left. from: how far in it begins.
function edgeOf(shape, { corners, belt }, from) {
  const edge = new PartMesh();
  corners.forEach(([z, y], i) => {
    const [nextZ, nextY] = corners[(i + 1) % corners.length];
    edge.patch(STEPS_ALONG_EDGE, 1, (a, b) => {
      const [atZ, atY] = [lerp(z, nextZ, a), lerp(y, nextY, a)];
      const isFrame = (y + nextY) / 2 > belt;
      const outside = isFrame ? shape.cabinX(atZ, atY) : shape.sideX(atZ, Math.min(atY, belt));
      return v3(lerp(isFrame ? outside - WINDOW_FRAME_DEPTH : from, outside - 0.004, b), atY, atZ);
    }, { mirror: false });
  });
  return edge.build(new THREE.MeshBasicMaterial({ color: UNLIT, side: THREE.DoubleSide }));
}

// What of a coach may have to be cut for a door: not what is hidden from inside, nor its underside, nor the windows, which wind down.
export function sheetsOf(coachRoot, { coversInside, driverWindow, passengerWindow }, { underside }) {
  const stays = [...coversInside, driverWindow, passengerWindow];
  return coachRoot.children.filter((part) => part.isMesh && part.geometry.index && !stays.includes(part) && part.material !== underside);
}

// The driver's door of a car whose metal is all in one piece.
export class CarDoor {
  constructor({ coachRoot, coach, materials, hang, car: { shape } }) {
    sewn(coachRoot);
    const outline = outlineOf(shape);
    const hinge = v3(shape.sideX(outline.front, 0.6) - HINGE_INSIDE, 0, outline.front);
    this.inverse = { value: new THREE.Matrix4() };
    const hung = hang(this.inverse);
    this.pivot = new THREE.Group();
    this.pivot.position.copy(hinge);
    this.leaf = new THREE.Group();
    this.leaf.position.copy(hinge).negate();
    this.pivot.add(this.leaf);

    this.metal = new CutMetal({ meshes: sheetsOf(coachRoot, coach, materials), materials, doors: [{ outline, leaf: this.leaf, hung }] });
    coach.driverWindow.material = hung.glass;
    this.leaf.add(coach.driverWindow, edgeOf(shape, outline, LEAF_FROM));
    coachRoot.add(this.pivot, edgeOf(shape, outline, FRAME_FROM));
    this.outline = outline;
    this.swing(0);
  }

  // As long as the door is shut it cannot be seen how far the work has got.
  cutNext() {
    if (!this.metal.cutNext()) this.metal.show(this.pivot.rotation.y !== 0);
  }

  swing(angle) {
    if (angle) while (this.metal.cutNext());
    this.metal.show(angle !== 0);
    this.pivot.rotation.y = -angle;
    this.follow();
  }

  // The upper corner where a hand takes hold of it, in the world.
  get corner() {
    const { rear, belt } = this.outline;
    return this.leaf.localToWorld(v3(this.pivot.position.x, belt + GRIP_ABOVE_BELT, rear + GRIP_INSIDE));
  }

  follow() {
    this.pivot.updateWorldMatrix(true, true);
    this.inverse.value.copy(this.leaf.matrixWorld).invert();
  }
}

// The whole face of a bubble car, which was made to open. It only has to change into metal that knows where it swings.
export class FaceDoor {
  constructor({ coach: { frontDoor }, materials, hang }) {
    Object.assign(this, frontDoor, { inverse: { value: new THREE.Matrix4() } });
    const hung = hang(this.inverse);
    const nameOf = new Map(Object.entries(materials).map(([name, material]) => [material, name]));
    this.leaf.traverse((part) => { part.material = hung[nameOf.get(part.material)] ?? part.material; });
    this.swing(0);
  }

  // There is nothing to cut.
  cutNext() {}

  swing(angle) {
    this.pivot.rotation.y = angle;
    this.follow();
  }

  get corner() {
    return this.leaf.localToWorld(this.grip.clone());
  }

  follow() {
    this.pivot.updateWorldMatrix(true, true);
    this.inverse.value.copy(this.leaf.matrixWorld).invert();
  }
}
