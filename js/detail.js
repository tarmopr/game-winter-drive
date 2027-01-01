import * as THREE from 'three';
import { askFor } from './tailor.js';

// A shape that looks small needs fewer triangles. Every level uses each so many-th row and column of the same vertices.
// from: how many pixels of the picture its radius has to cover. A ball of 44 columns drawn with 22 is then a third of a pixel too flat.
const LEVELS = [{ step: 1, from: 30 }, { step: 2, from: 9 }, { step: 3, from: 0 }];
const FEWEST_STEPS = 4;

const scratch = new THREE.Vector3();

export const cornerLists = () => LEVELS.map(() => []);

const every = (count) => Array.from({ length: count + 1 }, (_, i) => i);

// The outermost lines stay, because that is where a sheet bends down to its rim.
const linesOver = (count, step) => {
  const stride = Math.max(1, Math.min(step, Math.floor(count / FEWEST_STEPS)));
  return every(count).filter((i) => i % stride === 0 || i === 1 || i >= count - 1);
};

// Joins the vertices of a grid, row after row from base.
export function joinRows(list, base, across, down, { columns = every(across), rows = every(down), isTurned = false } = {}) {
  for (let j = 1; j < rows.length; j++) {
    const top = base + rows[j - 1] * (across + 1);
    const bottom = base + rows[j] * (across + 1);
    for (let i = 1; i < columns.length; i++) {
      const [left, right] = [columns[i - 1], columns[i]];
      if (isTurned) list.push(top + left, top + right, bottom + left, top + right, bottom + right, bottom + left);
      else list.push(top + left, bottom + left, top + right, top + right, bottom + left, bottom + right);
    }
  }
}

// The same once for every level. finerBy: so many levels finer than the rest, for what shows every line that is missing. A belt would slip between two rows, snow would sink into the roof under it, a knitted pattern would lose its colours, and paint would glint at its edges.
export function joinGrid(lists, base, across, down, { isTurned, finerBy = 0 } = {}) {
  LEVELS.forEach((_, level) => {
    const { step } = LEVELS[Math.max(0, level - finerBy)];
    const [columns, rows] = [across, down].map((count) => linesOver(count, step));
    joinRows(lists[level], base, across, down, { columns, rows, isTurned });
  });
}

// Things that lie in a list one after the other: every so many-th of them, and always the first.
export function joinBundle(lists, base, corners, cornersOfEach) {
  LEVELS.forEach(({ step }, level) => corners.forEach((corner, i) => {
    if (Math.floor(i / cornersOfEach) % step === 0) lists[level].push(base + corner);
  }));
}

export function setCorners(geometry, lists) {
  const kept = [];
  const levels = [];
  let total = 0;
  for (const list of lists) {
    const finer = levels.at(-1);
    // As many corners as one level finer means that nothing could be left out, so both use the same ones.
    if (finer?.count === list.length) {
      levels.push(finer);
      continue;
    }
    levels.push({ start: total, count: list.length });
    kept.push(list);
    total += list.length;
  }
  // The highest number of the short kind means the end of a strip.
  const Numbers = geometry.attributes.position.count > 0xffff ? Uint32Array : Uint16Array;
  const corners = new Numbers(total);
  kept.reduce((start, list) => {
    corners.set(list, start);
    return start + list.length;
  }, 0);
  geometry.userData.levels = levels;
  geometry.setIndex(new THREE.BufferAttribute(corners, 1));
  geometry.setDrawRange(0, lists[0].length);
}

// How far from the eye the middle of a shape is.
export const distanceTo = ({ boundingSphere }, { matrixWorld }, camera) => scratch.copy(boundingSphere.center).applyMatrix4(matrixWorld).applyMatrix4(camera.matrixWorldInverse).length();

// A camera that takes reflections stands on its head, and its scale is negative.
export const pixelsPerMetre = (distance, camera, height) => (height * Math.abs(camera.projectionMatrix.elements[5])) / 2 / distance;

export const heightOfPicture = (renderer) => (renderer.getRenderTarget() ?? renderer.domElement).height;

// size: the radius of what one looks at, which is not all of the mesh when that is a whole person or a whole car.
export function levelFor({ userData: { levels } }, size, distance, camera, height) {
  const pixels = size * pixelsPerMetre(distance, camera, height);
  let level = 0;
  while (pixels < LEVELS[level].from) level++;
  return levels[level];
}

// Without a size it is that of the whole mesh.
export function drawByApparentSize(mesh, size) {
  const { geometry } = mesh;
  const chooseDetail = (camera, height) => {
    const distance = distanceTo(geometry, mesh, camera);
    if (geometry.userData.order) askFor(geometry.userData, distance);
    const { start, count } = levelFor(geometry, size ?? geometry.boundingSphere.radius, distance, camera, height);
    geometry.setDrawRange(start, count);
  };
  mesh.onBeforeRender = (renderer, scene, camera) => chooseDetail(camera, heightOfPicture(renderer));
  // While a shadow is drawn the target is its map, which says nothing about how large the thing looks.
  mesh.onBeforeShadow = (renderer, scene, camera) => chooseDetail(camera, renderer.domElement.height);
}
