import * as THREE from 'three';
import { lerp } from './util.js';

const SIZES = { position: 3, normal: 3, uv: 2 };

// Splits triangles along a line. A vertex is a list of numbers, of which the first three are its place.
function split(polygon, inside) {
  const [within, beyond] = [[], []];
  polygon.forEach((corner, i) => {
    const next = polygon[(i + 1) % polygon.length];
    const [here, there] = [inside(corner), inside(next)];
    (here >= 0 ? within : beyond).push(corner);
    if (here >= 0 === there >= 0) return;
    const crossing = corner.map((value, k) => lerp(value, next[k], here / (here - there)));
    within.push(crossing);
    beyond.push(crossing);
  });
  return { within, beyond };
}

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

// Sorts triangles into those of a door and those that stay. Whatever lies across the outline is cut in two.
// insides: for each edge of the door a line that is positive within it. isNear: whether a place may belong to the door at all.
// isWhole: what goes along with the door even where it sticks out beyond the outline.
function cutOut(attributes, index, { insides, isNear, isWhole }) {
  const { array: places } = attributes.position;
  const vertexAt = (i) => Object.entries(SIZES).flatMap(([name, size]) => Array.from({ length: size }, (_, k) => attributes[name].array[i * size + k]));
  const placeOf = (i) => [places[i * 3], places[i * 3 + 1], places[i * 3 + 2]];
  const door = { index: [], pieces: [] };
  const rest = { index: [], pieces: [] };
  const fan = (polygon, { pieces }) => { for (let i = 2; i < polygon.length; i++) pieces.push(polygon[0], polygon[i - 1], polygon[i]); };

  for (let t = 0; t < index.length; t += 3) {
    const triangle = [index[t], index[t + 1], index[t + 2]];
    const at = triangle.map(placeOf);
    if (!at.every(isNear)) {
      rest.index.push(...triangle);
      continue;
    }
    const across = insides.filter((inside) => at.some((corner) => inside(corner) < 0));
    if (!across.length || at.every(isWhole)) {
      door.index.push(...triangle);
      continue;
    }
    if (across.some((inside) => at.every((corner) => inside(corner) <= 0))) {
      rest.index.push(...triangle);
      continue;
    }
    let polygon = triangle.map(vertexAt);
    for (const inside of across) {
      const { within, beyond } = split(polygon, inside);
      fan(beyond, rest);
      polygon = within;
    }
    fan(polygon, door);
  }
  return { door, rest };
}

// Doors in metal that is all in one piece. They are only cut out when somebody is about to open one for the first time.
// doors: the outline of each, the group that swings and the materials that know where it is.
export class CutMetal {
  constructor({ meshes, materials, doors }) {
    this.uncut = meshes;
    this.doors = doors;
    this.nameOf = new Map(Object.entries(materials).map(([name, material]) => [material, name]));
    this.sheets = [];
  }

  // One sheet of metal after the other, so that nobody notices the work. Returns whether there was one left.
  cutNext() {
    const mesh = this.uncut.pop();
    if (!mesh) return false;
    const { geometry: whole, material, layers } = mesh;
    const { attributes, index, userData: { levels } } = whole;
    const like = (geometry, hung) => Object.assign(new THREE.Mesh(geometry, hung), { layers });
    let stays = index.array.subarray(0, (levels ? levels[0] : index).count);
    const alongTheCut = [];
    const pieces = [];
    for (const { outline, leaf, hung } of this.doors) {
      const { door, rest } = cutOut(attributes, stays, outline);
      if (!door.index.length && !door.pieces.length) continue;
      stays = rest.index;
      alongTheCut.push(...rest.pieces);
      const metal = hung[this.nameOf.get(material)] ?? material;
      const onLeaf = [like(withIndex(whole, door.index), metal), like(geometryOf(door.pieces), metal)];
      leaf.add(...onLeaf);
      pieces.push(...onLeaf);
    }
    if (!pieces.length) return true;
    const edges = like(geometryOf(alongTheCut), material);
    mesh.add(edges);
    this.sheets.push({ mesh, whole, cut: withIndex(whole, stays), pieces: [...pieces, edges] });
    this.show(true);
    return true;
  }

  // The whole sheets have simpler shapes for when the car is far away, the cut ones have not. So a shut door wears the whole ones.
  show(isCut) {
    for (const { mesh, whole, cut, pieces } of this.sheets) {
      mesh.geometry = isCut ? cut : whole;
      for (const piece of pieces) piece.visible = isCut;
    }
  }
}
