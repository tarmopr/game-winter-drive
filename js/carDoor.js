import * as THREE from 'three';
import { lerp } from './util.js';
import { PartMesh, v3 } from './partMesh.js';
import { sewn } from './tailor.js';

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

// The outline of the driver's door, seen from the side: corners as [z, y], and for each edge a line that is positive inside.
function outlineOf(shape) {
  const [front, rear] = shape.doors;
  const [low, high] = shape.paneHeights;
  const [pane] = shape.panes;
  const top = high + FRAME;
  const belt = shape.cabin.foot;
  const pillarAt = (y) => shape.paneEdges(pane, y)[1] + FRAME * 1.25;
  const slope = (pillarAt(high) - pillarAt(low)) / (high - low);
  const corners = [[rear, BOTTOM], [front, BOTTOM], [front, belt], [Math.min(front, pillarAt(belt)), belt], [pillarAt(top), top], [rear, top], [rear, belt]];
  const insides = [([, y]) => y - BOTTOM, ([, y]) => top - y, ([z]) => z - rear, ([z]) => front - z, ([z, y]) => (y < belt ? 1 : pillarAt(low) + slope * (y - low) - z)];
  return { corners, insides, front, rear, belt, mirrorsFrom: shape.plan.halfWidth + MIRRORS.beside };
}

// Splits triangles along a line. A vertex is a list of numbers, of which the first three are its place.
function split(polygon, inside) {
  const [within, beyond] = [[], []];
  polygon.forEach((corner, i) => {
    const next = polygon[(i + 1) % polygon.length];
    const [here, there] = [corner, next].map(([, y, z]) => inside([z, y]));
    (here >= 0 ? within : beyond).push(corner);
    if (here >= 0 === there >= 0) return;
    const crossing = corner.map((value, k) => lerp(value, next[k], here / (here - there)));
    within.push(crossing);
    beyond.push(crossing);
  });
  return { within, beyond };
}

const SIZES = { position: 3, normal: 3, uv: 2 };

// The same vertices once more, for other triangles.
function withIndex({ attributes }, index) {
  const geometry = new THREE.BufferGeometry();
  for (const name of Object.keys(SIZES)) geometry.setAttribute(name, attributes[name]);
  return geometry.setIndex(index);
}

function geometryOf(vertices) {
  const geometry = new THREE.BufferGeometry();
  let from = 0;
  for (const [name, size] of Object.entries(SIZES)) {
    const start = from;
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(vertices.flatMap((vertex) => vertex.slice(start, start + size)), size));
    from += size;
  }
  return geometry;
}

// Sorts the triangles of a mesh into those of the door and those that stay. Whatever lies across the outline is cut in two.
function cutOut({ geometry: { attributes, index, userData: { levels } } }, { insides, front, rear, mirrorsFrom }) {
  const { array: places } = attributes.position;
  const vertexAt = (i) => Object.entries(SIZES).flatMap(([name, size]) => Array.from({ length: size }, (_, k) => attributes[name].array[i * size + k]));
  const isNear = (i) => places[i * 3] > REACHES_IN && places[i * 3 + 2] > rear - LARGEST_TRIANGLE && places[i * 3 + 2] < front + LARGEST_TRIANGLE;
  const isMirror = (i) => places[i * 3] > mirrorsFrom && places[i * 3 + 1] > MIRRORS.above;
  const door = { index: [], pieces: [] };
  const rest = { index: [], pieces: [] };
  const fan = (polygon, { pieces }) => { for (let i = 2; i < polygon.length; i++) pieces.push(polygon[0], polygon[i - 1], polygon[i]); };

  const { count } = levels ? levels[0] : index;
  for (let t = 0; t < count; t += 3) {
    const [a, b, c] = [index.array[t], index.array[t + 1], index.array[t + 2]];
    if (!isNear(a) || !isNear(b) || !isNear(c)) {
      rest.index.push(a, b, c);
      continue;
    }
    const at = [a, b, c].map((i) => [places[i * 3 + 2], places[i * 3 + 1]]);
    const across = insides.filter((inside) => at.some((corner) => inside(corner) < 0));
    if (!across.length || (isMirror(a) && isMirror(b) && isMirror(c))) {
      door.index.push(a, b, c);
      continue;
    }
    if (across.some((inside) => at.every((corner) => inside(corner) <= 0))) {
      rest.index.push(a, b, c);
      continue;
    }
    let polygon = [a, b, c].map(vertexAt);
    for (const inside of across) {
      const { within, beyond } = split(polygon, inside);
      fan(beyond, rest);
      polygon = within;
    }
    fan(polygon, door);
  }
  return { door, rest };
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

// The driver's door of a car whose metal is all in one piece. It is only cut out when somebody is about to open it for the first time.
export class CarDoor {
  constructor({ coachRoot, coach, materials, hingedMaterials, inverse, car: { shape } }) {
    sewn(coachRoot);
    const outline = outlineOf(shape);
    const hinge = v3(shape.sideX(outline.front, 0.6) - HINGE_INSIDE, 0, outline.front);
    this.inverse = inverse;
    this.pivot = new THREE.Group();
    this.pivot.position.copy(hinge);
    this.leaf = new THREE.Group();
    this.leaf.position.copy(hinge).negate();
    this.pivot.add(this.leaf);

    this.nameOf = new Map(Object.entries(materials).map(([name, material]) => [material, name]));
    this.uncut = coachRoot.children.filter((part) => part.isMesh && part.geometry.index && !coach.coversInside.includes(part) && part.material !== materials.underside && part !== coach.driverWindow);
    coach.driverWindow.material = hingedMaterials.glass;
    this.leaf.add(coach.driverWindow, edgeOf(shape, outline, LEAF_FROM));
    coachRoot.add(this.pivot, edgeOf(shape, outline, FRAME_FROM));
    Object.assign(this, { outline, hingedMaterials });
    this.sheets = [];
    this.swing(0);
  }

  // One sheet of metal after the other, so that nobody notices the work. As long as the door is shut it cannot be seen how far it has got.
  cutNext() {
    const mesh = this.uncut.pop();
    if (!mesh) {
      this.showCut(this.pivot.rotation.y !== 0);
      return;
    }
    const { door, rest } = cutOut(mesh, this.outline);
    if (!door.index.length && !door.pieces.length) return;
    const hung = this.hingedMaterials[this.nameOf.get(mesh.material)] ?? mesh.material;
    const like = (geometry, material) => Object.assign(new THREE.Mesh(geometry, material), { layers: mesh.layers });
    const onLeaf = [like(withIndex(mesh.geometry, door.index), hung), like(geometryOf(door.pieces), hung)];
    const alongTheCut = like(geometryOf(rest.pieces), mesh.material);
    this.leaf.add(...onLeaf);
    mesh.add(alongTheCut);
    this.sheets.push({ mesh, whole: mesh.geometry, cut: withIndex(mesh.geometry, rest.index), pieces: [...onLeaf, alongTheCut] });
    this.showCut(true);
  }

  // The whole sheets have simpler shapes for when the car is far away, the cut ones have not. So a shut door wears the whole ones.
  showCut(isCut) {
    for (const { mesh, whole, cut, pieces } of this.sheets) {
      mesh.geometry = isCut ? cut : whole;
      for (const piece of pieces) piece.visible = isCut;
    }
  }

  swing(angle) {
    while (angle && this.uncut.length) this.cutNext();
    this.showCut(angle !== 0);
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
  constructor({ coach: { frontDoor }, materials, hingedMaterials, inverse }) {
    Object.assign(this, frontDoor, { inverse });
    const nameOf = new Map(Object.entries(materials).map(([name, material]) => [material, name]));
    this.leaf.traverse((part) => { part.material = hingedMaterials[nameOf.get(part.material)] ?? part.material; });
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
