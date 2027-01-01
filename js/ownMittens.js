import * as THREE from 'three';
import { textureOf } from './coachwork.js';
import { FORE, KNITTED, STITCH, forearm } from './cockpitArms.js';
import { knit } from './mittenPattern.js';
import { Figure, blend, ellipsoid, taperedCapsule, v3 } from './sculpt.js';

const ALONG_Z = v3(0, 0, 1);

// Open, with the fingers up and the back towards whoever wears it. The wrist is at 0, and the thumb points along x.
function openMitten(wool) {
  const hand = blend(0.022, ellipsoid(0, 0.050, 0, 0.045, 0.052, 0.021), ellipsoid(-0.001, 0.112, -0.005, 0.042, 0.060, 0.018));
  const thumb = taperedCapsule(v3(0.022, 0.036, -0.004), v3(0.064, 0.092, -0.010), 0.0175, 0.0135);
  const mesh = new Figure()
    .sculpt(v3(0, 0.080, -0.002), hand, [1, 1, 1], { across: 56, down: 44, reach: 0.2 })
    .sculpt(v3(0.043, 0.064, -0.007), thumb, [1, 1, 1], { across: 28, down: 24, reach: 0.12 })
    .build(wool);
  const { position, uv } = mesh.geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + position.getX(i) / (KNITTED.across * STITCH), 0.06 + position.getY(i) / (KNITTED.along * STITCH * 1.22));
  return mesh;
}

// Your own two arms, as far as you can see them when you stand up.
export class OwnMittens {
  constructor({ materials, root }) {
    this.wool = new THREE.MeshStandardMaterial({ map: textureOf(knit(KNITTED)), roughness: 1 });
    this.wool.map.wrapS = this.wool.map.wrapT = THREE.RepeatWrapping;
    const [mitten, arm] = [openMitten(this.wool), forearm(materials.figure)];
    this.root = new THREE.Group();
    this.root.visible = false;
    this.arms = [1, -1].map((side) => {
      const hand = new THREE.Group().add(mitten.clone());
      hand.scale.x = side;
      const fore = arm.clone();
      this.root.add(hand, fore);
      return { side, hand, fore, wrist: v3(0, 0, 0), elbow: v3(0, 0, 0) };
    });
    root.add(this.root);
  }

  // turn: where its back looks. fold: how far the palm has turned in, and tip: how far the fingers lean away from you.
  place({ side, hand, fore, wrist, elbow }, { turn, fold, tip }) {
    hand.position.copy(wrist);
    hand.rotation.set(-tip, turn - side * fold, 0, 'YXZ');
    const along = elbow.subVectors(wrist, elbow).normalize();
    fore.quaternion.setFromUnitVectors(ALONG_Z, along);
    fore.position.copy(wrist).addScaledVector(along, -FORE);
  }
}
