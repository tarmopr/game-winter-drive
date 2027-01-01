import * as THREE from 'three';

const [WIDE, LONG, IRON, THICK] = [0.058, 0.064, 0.022, 0.009];
const OPENS = 0.62;
const NAILS = [0.95, 1.25, 1.55];

const on = (turn, out) => new THREE.Vector2(Math.cos(turn) * (WIDE + out), Math.sin(turn) * (LONG + out));

// A shoe for a hoof of some twelve centimetres: open at the heels, three nails on each side. Lies flat, toe towards +z.
export function horseshoe() {
  const [from, to] = [-Math.PI / 2 + OPENS, Math.PI * 1.5 - OPENS];
  const turns = Array.from({ length: 41 }, (_, i) => from + ((to - from) * i) / 40);
  const shape = new THREE.Shape([...turns.map((turn) => on(turn, 0)), ...turns.toReversed().map((turn) => on(turn, -IRON))]);
  for (const nail of NAILS) for (const side of [1, -1]) {
    const { x, y } = on(Math.PI / 2 + side * nail, -IRON * 0.45);
    shape.holes.push(new THREE.Path().absarc(x, y, 0.0032, 0, Math.PI * 2, true));
  }
  const shoe = new THREE.ExtrudeGeometry(shape, { depth: THICK, bevelEnabled: true, bevelSize: 0.0016, bevelThickness: 0.0016, bevelSegments: 2, curveSegments: 6 }).rotateX(Math.PI / 2).translate(0, THICK, 0);
  return shoe.setIndex([...shoe.attributes.position.array.keys()].slice(0, shoe.attributes.position.count));
}

// Where the heads of the nails are, on the shoe as it lies.
export const NAIL_HOLES = NAILS.flatMap((nail) => [1, -1].map((side) => { const { x, y } = on(Math.PI / 2 + side * nail, -IRON * 0.45); return new THREE.Vector3(x, 0, y); }));
