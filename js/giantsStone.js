import * as THREE from 'three';
import { breakable, solidBox, solidPost } from './colliders.js';
import { SNOW_ON_GRANITE, graniteAt, graniteMaterial } from './granite.js';
import { SNOW, color, signTexture, v3 } from './houseParts.js';
import { GIANTS_STONE, groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { Figure, blend, ellipsoid, mix3, step01 } from './sculpt.js';
import { valueNoise } from './util.js';

// Everything as seen from the stone, looking towards the road.
const SOLID = { halfX: 2.05, halfZ: 1.35 };
const SIGN = { x: 2.9, z: 2.3, yaw: 0.16, wide: 1.25, high: 0.52, top: 1.05 };
const BARE_EARTH = { across: 1.95, along: 1.35, colour: [0.150, 0.095, 0.060] };
const KEY = { x: -0.15, z: 0.25, yaw: 0.55, up: 0.085, colour: [0.40, 0.19, 0.08] };
const WOODEN = color(0x8a6c48);
// Patches that are as large as on a smaller stone, seen from as much further away.
const VEINS = 0.42;
// Somebody has held it before, and not with cold hands.
const FINGERTIPS = [[-0.62, 1.42], [-0.30, 1.56], [0.03, 1.58], [0.35, 1.47], [-0.95, 0.92]];

const fingerprint = (p) => Math.min(...FINGERTIPS.map(([x, y]) => Math.hypot(p.x - x, p.y - y)));

function boulder() {
  const body = blend(0.45, ellipsoid(0.15, 1.05, 0, 2.30, 1.85, 1.72), ellipsoid(-0.95, 1.30, -0.25, 1.25, 1.45, 1.20));
  // Split by frost along flat faces, which the weather has rounded since.
  const faces = [
    body,
    (p) => p.x * 0.80 + p.y * 0.55 + p.z * 0.22 - 2.12,
    (p) => -p.x * 0.70 + p.y * 0.34 + p.z * 0.63 - 1.84,
    (p) => p.x * 0.20 + p.y * 0.10 + p.z * 0.97 - 1.34,
    (p) => p.x * 0.62 + p.y * 0.08 + p.z * 0.78 - 1.86,
    (p) => p.y * 0.975 - p.x * 0.22 - 2.60,
  ];
  const cut = blend(0.13, ...faces.map((face) => (p) => -face(p)));
  const split = (p) => -cut(p);
  const worn = (p) => 0.13 * valueNoise(p.x * 0.9 + 30, p.y * 1.1 + p.z * 0.7 + 30) + 0.035 * valueNoise(p.x * 3.4 + 30, p.y * 3.8 + p.z * 3 + 30);
  const upwards = (p) => (split(v3(p.x, p.y + 0.1, p.z)) - split(v3(p.x, p.y - 0.1, p.z))) * 5;
  const lying = (p) => 0.24 * step01(1.2, 1.9, p.y) * step01(0.60, 1.0, upwards(p) + 0.16 * valueNoise(p.x * 2 + 40, p.z * 2 + 40));
  const held = (p) => (p.z > 0.6 ? 0.075 * step01(0.17, 0.05, fingerprint(p)) : 0);
  const shape = (p) => split(p) - worn(p) * (1 - 0.7 * step01(0, 0.1, lying(p))) - lying(p) + held(p);
  const colourAt = (p) => mix3(graniteAt(v3(p.x, p.y, p.z).multiplyScalar(VEINS)).map((c) => c * (held(p) > 0.03 ? 0.72 : 1)), SNOW_ON_GRANITE, step01(0.01, 0.06, lying(p)));
  return new Figure().sculpt(v3(0, 0.9, 0), shape, colourAt, { across: 88, down: 60, reach: 3.6 });
}

// Nobody knows which door it is for. It must be a large one.
function key(figure) {
  const placed = new THREE.Matrix4().makeRotationY(KEY.yaw).setPosition(KEY.x, KEY.up, KEY.z);
  const put = (geometry) => figure.add(geometry, KEY.colour, placed);
  const rod = (radius, length, x) => put(new THREE.CylinderGeometry(radius, radius, length, 12).rotateZ(Math.PI / 2).translate(x, 0, 0));
  put(new THREE.TorusGeometry(0.19, 0.036, 8, 26).rotateX(Math.PI / 2).translate(-0.52, 0, 0));
  rod(0.036, 0.96, 0.15);
  for (const x of [-0.27, -0.18]) rod(0.056, 0.035, x);
  for (const [x, long] of [[0.56, 0.26], [0.44, 0.18], [0.34, 0.26]]) put(new THREE.BoxGeometry(0.07, 0.05, long).translate(x, 0, long / 2));
  return figure;
}

// Where no snow has fallen for a thousand years.
function bareEarth(figure) {
  const { across, along, colour } = BARE_EARTH;
  const ground = new THREE.RingGeometry(0.02, 1, 52, 18).rotateX(-Math.PI / 2).scale(across, 1, along);
  const { position } = ground.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, z] = [position.getX(i), position.getZ(i)];
    const clods = 0.05 * valueNoise(x * 2.6 + 9, z * 2.6 + 9) + 0.035 * valueNoise(x * 9 + 9, z * 9 + 9);
    position.setY(i, 0.05 + clods - 0.10 * step01(0.75, 1, Math.hypot(x / across, z / along)));
  }
  ground.computeVertexNormals();
  return figure.add(ground, (p) => colour.map((c) => c * (0.75 + 0.7 * valueNoise(p.x * 7 + 9, p.z * 7 + 9))));
}

// The stone that has lain in the field by the main road for as long as anybody can remember.
export class GiantsStone {
  constructor(scene, kit, addSign) {
    this.place = new THREE.Object3D();
    this.place.position.set(GIANTS_STONE.x, groundHeight(GIANTS_STONE.x, GIANTS_STONE.z), GIANTS_STONE.z);
    this.place.rotation.y = GIANTS_STONE.yaw;
    this.place.updateMatrixWorld(true);
    this.lying = boulder().build(graniteMaterial());
    this.lying.position.copy(this.place.position);
    this.lying.rotation.copy(this.place.rotation);
    this.carried = this.lying.clone();
    this.carried.visible = false;
    this.beneath = key(bareEarth(new Figure())).build(villageMaterial({ vertexColors: true, roughness: 0.95 }, { wrap: 0.15 }));
    this.beneath.position.copy(this.place.position);
    this.beneath.rotation.copy(this.place.rotation);
    this.beneath.visible = false;
    scene.add(this.lying, this.carried, this.beneath);
    this.surround(kit, addSign);
  }

  at(x, up, z) {
    const at = this.place.localToWorld(v3(x, 0, z));
    return at.setY(Math.max(this.place.position.y, groundHeight(at.x, at.z)) + up);
  }

  setFrame(kit, x, z, yaw) {
    const at = this.at(x, 0, z);
    kit.setFrame(at.x, groundHeight(at.x, at.z), at.z, GIANTS_STONE.yaw + yaw);
  }

  surround(kit, addSign) {
    this.setFrame(kit, 0, 0, 0);
    solidBox(kit, 0, 0, SOLID.halfX, SOLID.halfZ);
    for (const s of [-1, 1]) solidPost(kit, s * 0.95, 0, 1.55, 'house');
    this.drift(kit);
    this.setFrame(kit, SIGN.x, SIGN.z, SIGN.yaw);
    this.plank(kit, addSign);
  }

  // What the wind has piled up round it, and left standing in a ring where there is no stone.
  drift(kit) {
    kit.grid('snow', 24, 4, (u, v) => {
      const turn = u * Math.PI * 2;
      const lobe = 1 + 0.07 * Math.sin(turn * 3 + 1) + 0.05 * Math.sin(turn * 5);
      const [x, z] = [Math.cos(turn) * (1.72 + 1.25 * v) * lobe * 1.18, Math.sin(turn) * (1.20 + 1.10 * v) * lobe];
      const under = kit.toWorld(x, 0, z);
      const bank = 0.42 * Math.sin(Math.min(1, v * 3.2) * Math.PI / 2) * (1 - v) ** 1.5 * (0.8 + 0.4 * valueNoise(x * 1.2 + 9, z * 1.2 + 9));
      return v3(x, groundHeight(under.x, under.z) - under.y + bank - 0.14 * v * v, z);
    }, SNOW);
  }

  plank(kit, addSign) {
    const { wide, high, top } = SIGN;
    kit.mound(0, -0.05, 0.45, 0.10);
    const canvas = signTexture(['PALUN MITTE', 'TÕSTA'], { w: 640, h: 266, background: '#c9b78f', border: false, ink: '#3a2413', font: '700 108px "Comic Neue", "Overpass", Arial, sans-serif' });
    const signs = [];
    this.post = breakable(kit, { kind: 'sign', signs }, () => kit.asOneBit(() => {
      for (const s of [-1, 1]) kit.cylinder('paint', v3(s * wide * 0.36, -0.4, -0.06), v3(s * wide * 0.34, top + high * 0.62, -0.05), 0.045, 0.038, 6, WOODEN);
      kit.box('paint', 0, top, -0.014, wide + 0.03, high + 0.03, 0.026, WOODEN, { skipBottom: false });
      kit.snowRidge(v3(-wide / 2, top + high / 2, -0.014), v3(wide / 2, top + high / 2, -0.014), 0.10, 0.07);
      signs.push(addSign(canvas, kit, 0, top, 0.002, wide, high));
      solidBox(kit, 0, -0.04, wide / 2, 0.08, 'pole');
    }));
    [this.words] = signs;
  }

  get isLying() {
    return this.lying.visible;
  }

  // A post that has been run over sees to its words itself.
  showWords(areNear) {
    if (!this.post.isBroken) this.words.visible = areNear;
  }

  pickUp() {
    this.carried.position.copy(this.lying.position);
    this.carried.rotation.copy(this.lying.rotation);
    this.lying.visible = false;
    this.carried.visible = this.beneath.visible = true;
  }

  putBack() {
    this.lying.visible = true;
    this.carried.visible = this.beneath.visible = false;
  }
}
