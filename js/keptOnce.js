// The graphics chip has a copy of every shape. The one in the memory of the phone is let go when nobody is going to read it again.
export function keepOnce(geometry) {
  geometry.computeBoundingSphere();
  for (const attribute of [geometry.index, ...Object.values(geometry.attributes)]) attribute.onUpload(letGo);
}

// For a shape that somebody is going to read or repaint after all.
export function keepBoth(geometry) {
  for (const attribute of [geometry.index, ...Object.values(geometry.attributes)]) attribute.onUpload(() => {});
}

function letGo() {
  this.array = new this.array.constructor(0);
}
