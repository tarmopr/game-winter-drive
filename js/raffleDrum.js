import * as THREE from 'three';
import { Kit } from './kit.js';
import { makeRandom } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const color = (hex) => new THREE.Color(hex);

const [RADIUS, LENGTH, AXLE_AT] = [0.215, 0.36, 1.12];
const CRANK = { out: 0.075, reach: 0.125, handle: 0.10 };
const FULL_SPEED = 4.6;
// An arm eases after its goal, so the goal runs ahead by what the arm would lag behind.
const ARM_EASES = 7;

// Steel with holes in it, and here and there a ticket pressed against one from the inside.
function drumSkin() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1024, height: 280 });
  const ctx = canvas.getContext('2d');
  const random = makeRandom(60);
  ctx.fillStyle = '#c9cdd0';
  ctx.fillRect(0, 0, 1024, 280);
  for (let row = 0; row < 9; row++) for (let i = 0; i < 36; i++) {
    const [x, y] = [(i + (row % 2) / 2) * (1024 / 36) + 8, 24 + row * 29];
    ctx.fillStyle = random() < 0.24 ? ['#d8a83c', '#c4584a', '#e6dfc8', '#6f94b8'][Math.floor(random() * 4)] : '#17191b';
    ctx.beginPath();
    ctx.arc(x, y, 6.6, 0, 7);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// The drum of a washing machine on a wooden trestle, with a crank. It has never spun anything drier than tickets.
export class RaffleDrum {
  constructor(room, { x, z }) {
    this.angle = 0;
    this.speed = this.wantedSpeed = 0;
    this.axle = v3(x, AXLE_AT, z);
    this.buildTrestle(room.kit, x, z);
    this.root = room.add(new THREE.Group(), x, AXLE_AT, z);
    const metal = { roughness: 0.34, metalness: 0.75 };
    const skin = new THREE.Mesh(new THREE.CylinderGeometry(RADIUS, RADIUS, LENGTH, 48, 1, true).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ map: drumSkin(), ...metal }));
    this.root.add(skin);
    this.buildEnds(room.materials);
    room.castShadowsOf(this.root);
  }

  buildTrestle(kit, x, z) {
    const wood = color(0x8a5c33);
    for (const s of [-1, 1]) {
      const at = x + s * (LENGTH / 2 + 0.055);
      for (const f of [-1, 1]) kit.cylinder('paint', v3(at, 0, z + f * 0.26), v3(at, AXLE_AT + 0.02, z + f * 0.018), 0.024, 0.024, 8, wood);
      kit.box('varnish', at, 0.42, z, 0.03, 0.05, 0.36, wood, { skipBottom: false });
      kit.cylinder('metal', v3(at - 0.018, AXLE_AT, z), v3(at + 0.018, AXLE_AT, z), 0.036, 0.036, 16, color(0x8a8e92));
    }
    kit.box('varnish', x, 0.42, z, LENGTH + 0.10, 0.05, 0.05, wood, { skipBottom: false });
  }

  buildEnds(materials) {
    const kit = new Kit().setFrame(0, 0, 0, 0);
    const steel = color(0xb4b9bc);
    for (const s of [-1, 1]) {
      const end = (s * LENGTH) / 2;
      kit.cylinder('metal', v3(end - 0.004, 0, 0), v3(end + 0.004, 0, 0), RADIUS + 0.006, RADIUS + 0.006, 48, steel);
      kit.cylinder('metal', v3(end, 0, 0), v3(end + s * 0.010, 0, 0), RADIUS * 0.62, RADIUS * 0.55, 32, color(0x9aa0a4));
      for (let i = 0; i < 3; i++) {
        const turn = (i * Math.PI * 2) / 3;
        kit.cylinder('metal', v3(end + s * 0.008, 0, 0), v3(end + s * 0.008, Math.cos(turn) * RADIUS * 0.96, Math.sin(turn) * RADIUS * 0.96), 0.020, 0.014, 8, color(0x8a8f93));
      }
    }
    kit.cylinder('metal', v3(-LENGTH / 2 - 0.08, 0, 0), v3(LENGTH / 2 + CRANK.out, 0, 0), 0.012, 0.012, 10, color(0x707478));
    kit.box('paint', 0, RADIUS + 0.004, 0, 0.17, 0.012, 0.11, color(0x9c2a22), { skipBottom: false });
    kit.blob('metal', 0, RADIUS + 0.018, 0.036, 0.018, 0.010, 0.010, color(0xc9a24a), 8);
    const elbow = v3(LENGTH / 2 + CRANK.out, 0, 0);
    const grip = elbow.clone().add(v3(0, CRANK.reach, 0));
    kit.cylinder('metal', elbow, grip, 0.012, 0.012, 10, color(0x707478));
    kit.cylinder('varnish', grip, grip.clone().add(v3(CRANK.handle, 0, 0)), 0.016, 0.019, 12, color(0xb0221c));
    kit.finish(this.root, materials);
  }

  // Where the hand goes that turns it.
  get grip() {
    const ahead = Math.atan2(this.speed, ARM_EASES);
    const reach = CRANK.reach / Math.cos(ahead);
    return v3(LENGTH / 2 + CRANK.out + CRANK.handle / 2, Math.cos(this.angle + ahead) * reach, Math.sin(this.angle + ahead) * reach).add(this.axle);
  }

  get hatch() {
    return this.axle.clone().add(v3(0.02, RADIUS + 0.05, -0.04));
  }

  turn() {
    this.wantedSpeed = FULL_SPEED;
  }

  // The hatch ends up on top.
  rest() {
    this.wantedSpeed = 0;
  }

  get isTurning() {
    return this.speed > 0;
  }

  update(dt) {
    if (this.wantedSpeed) this.speed = Math.min(this.wantedSpeed, this.speed + 14 * dt);
    else if (this.speed) this.comeToRest(dt);
    this.angle = (this.angle + this.speed * dt) % (Math.PI * 2);
    this.root.rotation.x = this.angle;
  }

  comeToRest(dt) {
    const left = Math.PI * 2 - this.angle;
    this.speed = Math.max(1.4, Math.min(this.speed, left * 2.2));
    if (left > this.speed * dt) return;
    this.angle = this.speed = 0;
  }
}
