import * as THREE from 'three';
import { clamp, lerp } from './util.js';
import { PartMesh, v3 } from './partMesh.js';
import { sewn } from './tailor.js';
import { CutMetal } from './cutMetal.js';
import { sheetsOf } from './carDoor.js';

const BOTTOM = 0.30;
const HINGE_X = 0.30;
const REACHES_IN = 0.62;
// The skin of the cabin and its lining, but nothing of the seats behind it.
const SKIN = 0.075;
const LARGEST_TRIANGLE = 0.9;
const PILLAR = 0.045;
// Whatever stands out this far from the windows belongs to the mirror.
const STANDS_OUT = 0.012;
const [LEAF, FRAME] = [{ below: 0.655, above: 0.030 }, { below: 0.50, above: 0.055 }];
const UNLIT = 0x0e0f11;
const CARD = { x: 0.650, thick: 0.014, rest: { y: 0.625, out: 0.050, long: 0.62 } };
const STEPS = 10;
// From here on nothing stays on a roof.
const FLAT = 1.5;
const STRUT = { body: [0.565, 1.120, -0.350], leaf: [0.700, 0.900, -0.350], radius: 0.008 };
const STRAP = { at: [0.690, 0.560, 0.180], long: 0.26, wide: 0.026 };
const UP = new THREE.Vector3(0, 1, 0);
const [FROM, TO] = [new THREE.Vector3(), new THREE.Vector3()];

const SNOW_SLIDES = { back: 1.15, down: 0.34 };

// A door that takes a piece of the roof along, on the left where side is 1 and on the right where it is -1.
function outlineOf(shape, side) {
  const [front, rear] = shape.doors;
  const [low, high] = shape.paneHeights;
  const [pane] = shape.panes;
  const belt = shape.cabin.foot;
  const [atBelt, atTop] = [low, high].map((y) => shape.paneEdges(pane, y)[1] + PILLAR);
  const pillarAt = (y) => atBelt + ((atTop - atBelt) * (y - low)) / (high - low);
  const isSkin = (x, y, z) => (y < belt + 0.02 ? x > REACHES_IN : x > shape.cabinX(z, y) - SKIN || y > shape.roofLine(z) - SKIN);
  return {
    front, rear, belt, pillarAt,
    insides: [([, y]) => y - BOTTOM, ([, , z]) => z - rear, ([, , z]) => front - z, ([, y, z]) => (y < belt ? 1 : pillarAt(y) - z), ([x]) => x * side - HINGE_X],
    isNear: ([x, y, z]) => x * side > 0 && z > rear - LARGEST_TRIANGLE && z < front + LARGEST_TRIANGLE && isSkin(x * side, y, z),
    isWhole: ([x, y, z]) => y > belt && x * side > shape.cabinX(z, y) + STANDS_OUT,
  };
}

// The place between two others from which on something is so.
function whereItCrosses(isBeyond, from, to) {
  let [before, after] = [from, to];
  for (let i = 0; i < 20; i++) {
    const middle = (before + after) / 2;
    if (isBeyond(middle)) after = middle;
    else before = middle;
  }
  return before;
}

// How far round the cabin, from its foot, the hinge sits.
function reachesHinge(shape, z) {
  return whereItCrosses((round) => shape.cabinSection(z, round).x <= HINGE_X, 2, 3);
}

// What one sees on the narrow side of a door, and in the frame it has left. depth: how far in it reaches, below the windows and above them.
function edgeOf(shape, { front, rear, belt, pillarAt }, side, depth) {
  const edge = new PartMesh();
  const strip = (steps, outer, inner) => edge.patch(steps, 1, (a, b) => {
    const p = outer(a);
    return p.lerp(inner(p), b).multiply(v3(side, 1, 1));
  }, { mirror: false });
  const straightIn = (p) => v3(depth.below, p.y, p.z);
  const towardsSeat = (p) => p.clone().add(v3(0.25 - p.x, 0.92 - p.y, 0).setLength(depth.above));
  const onSide = (z, y) => v3(shape.sideX(z, y) - 0.004, y, z);
  const upTo = (zOf) => (a) => {
    const round = a * reachesHinge(shape, zOf(shape.cabin.roof));
    return shape.cabinSection(whereItCrosses((z) => z > zOf(shape.cabinSection(z, round).y), rear, front), round);
  };

  strip(STEPS, (a) => onSide(lerp(rear, front, a), BOTTOM), straightIn);
  strip(STEPS, (a) => onSide(front, lerp(BOTTOM, belt, a)), straightIn);
  strip(STEPS, (a) => onSide(rear, lerp(BOTTOM, belt, a)), straightIn);
  strip(STEPS, (a) => onSide(lerp(Math.min(front, pillarAt(belt)), front, a), belt), straightIn);
  strip(STEPS * 3, upTo((y) => Math.min(front, pillarAt(y))), towardsSeat);
  strip(STEPS * 3, upTo(() => rear), towardsSeat);
  strip(STEPS, (a) => {
    const z = lerp(rear, pillarAt(shape.cabin.roof), a);
    return shape.cabinSection(z, reachesHinge(shape, z));
  }, (p) => v3(p.x, p.y - depth.above, p.z));
  return edge.build(new THREE.MeshBasicMaterial({ color: UNLIT, side: THREE.DoubleSide }));
}

// Two doors with their hinges in the middle of the roof. Whoever opens them needs room above, and no parcels up there.
export class RoofDoors {
  constructor({ coachRoot, coach, materials, hang, car: { shape } }) {
    sewn(coachRoot);
    this.snow = coachRoot.children.filter(({ material }) => material === materials.snow);
    const sheets = sheetsOf(coachRoot, coach, materials).filter((part) => !this.snow.includes(part));
    const height = shape.cabinSection(shape.doors[1], reachesHinge(shape, shape.doors[1])).y;
    this.wings = [1, -1].map((side) => {
      const outline = outlineOf(shape, side);
      const inverse = { value: new THREE.Matrix4() };
      const hung = hang(inverse);
      const [pivot, leaf] = [new THREE.Group(), new THREE.Group()];
      pivot.position.set(side * HINGE_X, height, 0);
      leaf.position.copy(pivot.position).negate();
      const pane = side > 0 ? coach.driverWindow : coach.passengerWindow;
      pane.material = hung.glass;
      const lining = [this.strap(side, materials.ribbon), this.card(outline, side, hung.seat), edgeOf(shape, outline, side, LEAF)];
      leaf.add(pane, ...lining);
      pivot.add(leaf);
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(STRUT.radius, STRUT.radius, 1, 8).translate(0, 0.5, 0), materials.chrome);
      const frame = edgeOf(shape, outline, side, FRAME);
      coachRoot.add(pivot, strut, frame);
      return { side, outline, inverse, hung, pivot, leaf, strap: lining[0], strut, seenWhenOpen: [...lining, strut, frame] };
    });
    this.covers = coach.coversInside;
    this.metal = new CutMetal({ meshes: sheets, materials, doors: this.wings });
    this.slid = 0;
    this.swing(0);
  }

  // Õie is not tall enough to pull it down again without one.
  strap(side, material) {
    const [x, y, z] = STRAP.at;
    const strap = new PartMesh().box(0, -STRAP.long / 2, 0, 0.004, STRAP.long, STRAP.wide, 0.001).build(material);
    strap.position.set(side * x, y, z);
    return strap;
  }

  // What the elbow rests on.
  card({ front, rear, belt }, side, material) {
    const { x, thick, rest } = CARD;
    const middle = (front + rear) / 2;
    return new PartMesh()
      .box(side * x, (BOTTOM + belt) / 2 + 0.01, middle, thick, belt - BOTTOM - 0.02, front - rear - 0.02, 0.006)
      .box(side * (x - rest.out / 2), rest.y, middle - 0.10, rest.out, 0.055, rest.long, 0.018)
      .build(material);
  }

  cutNext() {
    if (!this.metal.cutNext()) this.metal.show(this.angle !== 0);
  }

  swing(angle) {
    if (angle) while (this.metal.cutNext());
    this.angle = angle;
    this.metal.show(angle !== 0);
    for (const cover of this.covers) cover.visible = !angle;
    this.slideSnow(clamp(angle / FLAT, 0, 1));
    for (const wing of this.wings) this.swingOne(wing, angle);
    this.follow();
  }

  // The snow on the roof goes down over the engine the first time, and does not come back.
  slideSnow(share) {
    if (share <= this.slid) return;
    this.slid = share;
    for (const heap of this.snow) {
      heap.position.set(0, -SNOW_SLIDES.down * share ** 2, -SNOW_SLIDES.back * share ** 2);
      heap.visible = share < 1;
    }
  }

  swingOne({ side, pivot, leaf, strap, strut, seenWhenOpen }, angle) {
    pivot.rotation.z = side * angle;
    for (const part of seenWhenOpen) part.visible = angle !== 0;
    strap.rotation.z = -side * angle;
    pivot.updateMatrix();
    leaf.updateMatrix();
    const [x, y, z] = STRUT.leaf;
    TO.set(side * x, y, z).applyMatrix4(leaf.matrix).applyMatrix4(pivot.matrix);
    strut.position.set(side * STRUT.body[0], STRUT.body[1], STRUT.body[2]);
    FROM.copy(TO).sub(strut.position);
    strut.scale.set(1, FROM.length(), 1);
    strut.quaternion.setFromUnitVectors(UP, FROM.normalize());
  }

  follow() {
    for (const { pivot, leaf, inverse } of this.wings) {
      pivot.updateWorldMatrix(true, true);
      inverse.value.copy(leaf.matrixWorld).invert();
    }
  }
}
