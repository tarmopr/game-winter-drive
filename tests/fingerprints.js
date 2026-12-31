import { mayBeLeftOut } from '/js/sightlines.js';

const round = (value) => Math.round(value * 10) / 10;

// What each piece of the village looked like when the record of the sightlines was written: enough to notice that it has moved or changed its shape.
export function fingerprints(scene) {
  scene.updateMatrixWorld(true);
  const prints = {};
  for (const { children } of scene.children) {
    for (const piece of children) {
      if (!mayBeLeftOut(piece)) continue;
      const { geometry, matrixWorld } = piece;
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      const { center, radius } = geometry.boundingSphere.clone().applyMatrix4(matrixWorld);
      (prints[piece.name] ??= []).push([geometry.attributes.position.count, ...center.toArray(), radius].map(round).join(' '));
    }
  }
  return Object.fromEntries(Object.entries(prints).sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, parts]) => [name, parts.sort().join(', ')]));
}
