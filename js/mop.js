import * as THREE from 'three';
import { Kit } from './kit.js';
import { cardboard } from './costumes.js';
import { inOrder } from './guest.js';
import { damp, makeRandom } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const color = (hex) => new THREE.Color(hex);
const HEAD = 1.46;
const SHOULDERS = 1.16;
const HOPS = { pace: 1.15, high: 0.05, often: 9 };
const ARRIVED = 0.03;
// Whoever bows this deep without a spine ends up on the floor.
const BOWS_AT = 0.9;
const FLAT = 1.50;
const FALLS = 5.5;

// Plays whoever could not come. Does everything a Guest does on the stage, only stiffer.
export class Mop {
  constructor(room, name, { pitch }) {
    Object.assign(this, { name: `${name} (mopp)`, pitch, busy: null, heading: 0, wantedHeading: 0, clock: 0, hands: [null, null], pose: {} });
    const random = makeRandom(name.length * 7);
    const kit = new Kit().setFrame(0, 0, 0, 0);
    const [wood, cotton] = [color(0xb08a55), [0xd8d2c2, 0xc8c1ae, 0xe2ddd0].map(color)];
    kit.cylinder('varnish', v3(0, 0, 0), v3(0, HEAD, 0), 0.015, 0.015, 10, wood);
    kit.cylinder('varnish', v3(-0.21, SHOULDERS, 0), v3(0.21, SHOULDERS, 0), 0.013, 0.013, 10, wood);
    kit.box('metal', 0, HEAD, 0, 0.13, 0.035, 0.05, color(0x8a8e92), { skipBottom: false });
    for (let i = 0; i < 46; i++) {
      const turn = random.range(0, 6.28);
      const [out, long] = [random.range(0.06, 0.105), random.range(0.20, 0.31)];
      const from = v3(Math.sin(turn) * 0.03, HEAD + 0.03, Math.cos(turn) * 0.02);
      const over = v3(Math.sin(turn) * out, HEAD + 0.015, Math.cos(turn) * out);
      const end = v3(Math.sin(turn) * (out + 0.012), HEAD - long, Math.cos(turn) * (out + 0.006));
      kit.cylinder('cloth', from, over, 0.011, 0.012, 6, cotton[i % 3], { caps: false });
      kit.cylinder('cloth', over, end, 0.012, 0.009, 6, cotton[i % 3]);
    }
    this.root = room.add(new THREE.Group());
    this.wobbles = new THREE.Group();
    kit.finish(this.wobbles, room.materials);
    const sign = room.picture(cardboard(name.toUpperCase(), 0.30, 0.13), 0, SHOULDERS - 0.13, 0.062, 0.30, 0.13, 0);
    sign.rotation.set(-0.06, 0, 0.05);
    this.wobbles.add(sign);
    this.root.add(this.wobbles);
    // Where a costume hangs on a mop, which is as thin as it looks.
    this.person = { head: this.peg(HEAD + 0.005), body: this.peg(SHOULDERS - 0.50, 0.2), root: this.peg(SHOULDERS - 1.40, 0.45), expression: { isTalking: false } };
    room.castShadowsOf(this.root);
    this.root.visible = false;
  }

  peg(y, thickness = 1) {
    const peg = new THREE.Group();
    peg.position.y = y;
    peg.scale.z = thickness;
    this.wobbles.add(peg);
    return peg;
  }

  do(task) {
    this.busy = task;
  }

  doNext(task) {
    this.do(this.busy ? inOrder(this.busy, task) : task);
  }

  put() {}

  *wait(seconds) {
    for (let passed = 0; passed < seconds;) passed += yield;
  }

  *walkTo(x, z) {
    for (;;) {
      const { position } = this.root;
      const [dx, dz] = [x - position.x, z - position.z];
      const left = Math.hypot(dx, dz);
      if (left < ARRIVED) break;
      const step = Math.min(left, HOPS.pace * (yield));
      position.x += (dx / left) * step;
      position.z += (dz / left) * step;
      this.wobbles.position.y = HOPS.high * Math.abs(Math.sin(this.clock * HOPS.often));
    }
    this.wobbles.position.y = 0;
  }

  update(dt) {
    this.clock += dt;
    if (this.busy?.next(dt).done) this.busy = null;
    this.heading = this.wantedHeading;
    const { isTalking } = this.person.expression;
    const { lean = 0 } = this.pose;
    this.root.rotation.y = this.heading + (isTalking ? 0.16 * Math.sin(this.clock * 8.3) : 0);
    this.wobbles.rotation.z = isTalking ? 0.05 * Math.sin(this.clock * 6.1) : 0.012 * Math.sin(this.clock * 1.1);
    this.wobbles.rotation.x = damp(this.wobbles.rotation.x, lean > BOWS_AT ? FLAT : lean, FALLS, dt);
  }
}
