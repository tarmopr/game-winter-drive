// Works out where everything stands, once for all the pictures of a frame. What is hidden is left alone until it is seen again.
export function settlePlaces(scene) {
  for (const thing of scene.children) settle(thing, scene, false);
}

function settle(thing, parent, hasParentMoved) {
  if (hasParentMoved) thing.matrixWorldNeedsUpdate = true;
  if (!thing.visible) return;
  if (thing.matrixAutoUpdate) thing.updateMatrix();
  const hasMoved = thing.matrixWorldNeedsUpdate;
  if (hasMoved) {
    thing.matrixWorld.multiplyMatrices(parent.matrixWorld, thing.matrix);
    thing.matrixWorldNeedsUpdate = false;
  }
  for (const child of thing.children) settle(child, thing, hasMoved);
}
