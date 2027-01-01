import * as THREE from 'three';
import { solidPost } from './colliders.js';
import { Kit } from './kit.js';
import { v3 } from './sculpt.js';
import { damp, lerp } from './util.js';

// As seen from the middle of the well.
const PIVOT = v3(-2.5, 3.1, 0);
const SWEEP = { ahead: 3.52, behind: 3.36, upright: 0.731, dipped: 0.274 };
const ROD = 3.95;
const BUCKET_X = 0.12;
const WOOD = new THREE.Color(0x4a3b2f);
const BUCKET = new THREE.Color(0x6f6250);

// The fork it lies in, and where its heavy end comes down.
export function sweepPosts(kit) {
  for (const s of [-1, 1]) kit.cylinder('pole', v3(PIVOT.x, -0.3, s * 0.13), v3(PIVOT.x, PIVOT.y + 0.2, s * 0.10), 0.09, 0.07, 7, WOOD);
  solidPost(kit, PIVOT.x, 0, 0.22);
  solidPost(kit, PIVOT.x - 2.3, 0, 0.2);
}

// The long pole over a well, with a bucket on a rod at its light end.
export class WellSweep {
  constructor(root, materials) {
    const beam = new Kit().setFrame(0, 0, 0, 0);
    beam.cylinder('paint', v3(-SWEEP.behind, 0, 0), v3(SWEEP.ahead, 0, 0), 0.10, 0.045, 9, WOOD);
    this.sweep = new THREE.Group();
    this.sweep.position.copy(PIVOT);
    beam.finish(this.sweep, materials);

    const kit = new Kit().setFrame(0, 0, 0, 0);
    kit.cylinder('paint', v3(0, -ROD, 0), v3(0, 0, 0), 0.02, 0.02, 6, WOOD);
    kit.cylinder('paint', v3(0, -ROD - 0.33, 0), v3(0, -ROD, 0), 0.11, 0.13, 12, BUCKET, { caps: false });
    kit.cylinder('paint', v3(0, -ROD - 0.33, 0), v3(0, -ROD - 0.05, 0), 0.10, 0.115, 12, WOOD);
    for (const y of [0.05, 0.25]) kit.cylinder('metal', v3(0, -ROD - y - 0.02, 0), v3(0, -ROD - y, 0), 0.134 - y * 0.06, 0.134 - y * 0.06, 14, WOOD, { caps: false });
    this.rod = new THREE.Group();
    kit.finish(this.rod, materials);

    root.add(this.sweep, this.rod);
    this.dip = this.wanted = 0;
    this.update(1);
  }

  // wanted: 0 with the bucket up in the air, 1 with it down in the water.
  update(dt) {
    this.dip = damp(this.dip, this.wanted, 3.2, dt);
    const angle = lerp(SWEEP.upright, SWEEP.dipped, this.dip);
    this.sweep.rotation.z = angle;
    this.rod.position.set(PIVOT.x + Math.cos(angle) * SWEEP.ahead, PIVOT.y + Math.sin(angle) * SWEEP.ahead, 0);
    this.rod.rotation.z = -Math.asin((this.rod.position.x - BUCKET_X) / ROD);
  }
}
