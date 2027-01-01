import * as THREE from 'three';
import { Kit } from './kit.js';
import { Showroom } from './showroom.js';
import { Animal } from './animals.js';
import { numberPlate } from './carModel.js';
import { INDOORS, tyre, ropeCoil, oneMitten } from './thingModels.js';
import { smoothstep, valueNoise, damp } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const color = (hex) => new THREE.Color(hex);

const RIM = 0.43;
// The lid reaches down at the back, so that nobody has to lift a gas bottle over the edge.
const SILL = 0.23;
const GROUND = -0.52;
const SNOW = color(0xdfe8f2);
const [SEAL, MAT, DUST, STEEL, BULB] = [color(0x0c0c0d), color(0x141416), color(0x6d665b), color(0x9a9da0), new THREE.Color(5, 3.6, 2.0)];
const GREY_PRIMER = color(0x55504a);
const CARDBOARD = color(0x54422e);
const CRATE = color(0xa57c4c);
const WEATHERED = color(0x8a7254);
const LOW_SCREEN = 400;
const OPENS_IN = 0.9;
const WIDE_OPEN = -1.72;
const DOOR_OPEN = 1.95;
const FALLS_DOWN = 1.52;
const STANDS_UP = 1.1;

// How the boot of a car opens, and how big it is. A lid swings up on the far side; doors swing out to the sides; a tailboard drops towards you.
const LID = { opens: 'lid', lamp: 20, muri: { x: 0.08, up: 0.28, z: 0.02, facing: -Math.PI / 2 - 0.15 }, width: 1.22, depth: 0.80, rug: 0 };
const DOORS = { opens: 'doors', lamp: 12, muri: { x: -0.27, up: 0.34, z: 0.64, facing: Math.PI + 0.45 }, width: 1.30, depth: 0.84, rug: 1 };
const BED = { opens: 'tailboard', lamp: 24, muri: { ...LID.muri, x: 0.12 }, width: 1.26, depth: 0.84, rug: 0 };
const BED_RIM = 0.32;
const BOOTS = {
  punane: LID,
  mossu: { ...LID, width: 1.28, depth: 0.84, rug: 1 },
  sapakas: { ...LID, width: 1.14, depth: 0.76, rug: 2 },
  taatsun: { ...LID, depth: 0.84, rug: 2 },
  sirje: { ...LID, depth: 0.84 },
  'kärt': { ...LID, width: 1.20, rug: 1 },
  simman: DOORS,
  metsis: { ...DOORS, width: 1.24, rug: 2 },
  paasik: { ...DOORS, width: 1.40, rug: 0 },
  mull: { ...LID, width: 1.02, depth: 0.70, rug: 2 },
  esimees: { ...LID, width: 1.38, depth: 0.88, rug: 1 },
  viuh: { ...LID, width: 0.92, depth: 0.62, rug: 0 },
  jonnipunn: BED,
  kahlaja: BED,
  kolhoosnik: { ...BED, width: 1.40, depth: 0.88 },
  'külgkorv': { ...LID, width: 0.84, depth: 0.60, rug: 1 },
  eilne: { ...LID, width: 0.98, depth: 0.52, rug: 0 },
  kolmas: { ...DOORS, width: 1.12, depth: 0.84, rug: 2 },
};
const RUGS = [
  ['#7d2622', '#d8c9a4', '#2d4468', '#c0843a', '#42633f'],
  ['#2f4a6e', '#cfd3d2', '#8d2f28', '#e0b45a', '#23272e'],
  ['#4a6b3f', '#ded2b0', '#a4502a', '#30405c', '#8a2438'],
];

// Where everything has its place, in metres from the middle of the floor, and the step from one to the next when there are several.
const PLACES = {
  tankard: { at: [-0.335, 0.012, -0.235], turn: 0.7 },
  coffee: { at: [-0.235, 0.012, -0.275], turn: -0.3, step: [0.084, 0, 0.09] },
  carrot: { at: [0.020, 0.012, -0.185], turn: 1.45, step: [0.036, 0, 0.026] },
  mandarin: { at: [0.165, 0.012, -0.215], turn: 0.5, step: [0, 0.068, 0.046] },
  apple: { at: [0.310, 0.012, -0.215], turn: 0.3, step: [0, 0.076, 0.058] },
  kohuke: { at: [-0.330, 0.012, 0.005], turn: 0.18, step: [0, 0.046, 0.0265] },
  gingerbread: { at: [-0.170, 0.012, 0.015], turn: -0.12, step: [0.018, 0.014, 0.011] },
  sausage: { at: [-0.015, 0.012, 0.020], turn: 0.12, step: [0, 0.040, 0.031] },
  bloodSausage: { at: [-0.215, 0.012, 0.105], turn: 0.5, step: [0.012, 0.036, 0.010] },
  egg: { at: [0.115, 0.012, 0.015], turn: 0.6, step: [0.048, 0, 0.036] },
  kroon: { at: [0.212, 0.012, 0.045], turn: 0.25, step: [0.05, 0.02, 0.004] },
  socks: { at: [-0.330, 0.012, 0.215], turn: 0.25, step: [0.02, 0.01, 0.046] },
  candle: { at: [-0.130, 0.012, 0.200], turn: 0.08, step: [0, 0.028, 0.022] },
  sparkler: { at: [0.095, 0.012, 0.190], turn: -0.10, step: [0.004, 0.028, 0.008] },
  lights: { at: [0.350, 0.012, 0.050], turn: 0.4, step: [0.012, 0.010, 0.030] },
  bolt: { at: [0.225, 0.012, 0.190], turn: 0.5, step: [0.01, 0.034, 0.018] },
  cone: { at: [0.330, 0.012, 0.255], turn: 0.9, step: [0.06, 0.018, 0.028] },
  cranberries: { at: [0.030, 0.012, 0.112], turn: 0.12, step: [0.108, 0, 0.044] },
  wellington: { at: [0.175, 0.098, -0.215], turn: 0.22, step: [0, 0.10, 0.09] },
  alarm: { at: [0.262, 0.012, -0.090], turn: -0.25, step: [0.09, 0, 0.02] },
  bowl: { at: [0.300, 0.012, -0.215], turn: 0.6, step: [0, 0.040, 0] },
  calendar: { at: [-0.225, 0.012, -0.110], turn: 0.30, step: [0.02, 0, 0.05] },
  doily: { at: [-0.075, 0.011, 0.105], turn: 0.4, step: [0.02, 0.012, 0.004] },
  pigPortrait: { at: [0.060, 0.012, -0.270], turn: 0.10, step: [0.03, 0, 0.05] },
  knob: { at: [0.268, 0.012, 0.118], turn: 0.5, step: [0.03, 0.02, 0.03] },
  sourCream: { at: [-0.092, 0.012, -0.064], turn: 0.1, step: [0.088, 0, 0] },
  goldenGrain: { at: [0.118, 0.012, -0.075], turn: 0.9, step: [0.05, 0, 0.02] },
  bundle: { at: [0.010, 0.012, -0.095], turn: 0.3, step: [0.10, 0, 0] },
  rye: { at: [-0.270, 0.012, 0.110], turn: 0.4, step: [0.12, 0, 0.03] },
  devilsGold: { at: [0.160, 0.012, 0.125], turn: 0.2, step: [0.08, 0, 0.02] },
  jug: { at: [-0.122, 0.012, -0.225], turn: 0.35, step: [0.15, 0, 0.20] },
};
const HAND = { towards: 0.1, y: 0.44, z: 0.27 };

// The outline of the opening: a rectangle with round corners, walked once round.
function outline(width, depth, corner = 0.085) {
  const [w, d] = [width / 2 - corner, depth / 2 - corner];
  const steps = 10;
  const points = [];
  for (const [cx, cz, from] of [[w, d, 0], [-w, d, 1], [-w, -d, 2], [w, -d, 3]]) {
    for (let i = 0; i <= steps; i++) {
      const angle = (from + i / steps) * Math.PI / 2;
      points.push({ x: cx + Math.cos(angle) * corner, z: cz + Math.sin(angle) * corner, nx: Math.cos(angle), nz: Math.sin(angle) });
    }
  }
  return [...points, points[0]];
}

function painted(width, height, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// Kaltsuvaip: old shirts and sheets, torn into strips and woven.
const rugCloth = (colours) => painted(512, 1024, (ctx, w, h) => {
  const row = 8;
  for (let y = 0, i = 0; y < h; y += row, i++) {
    const at = (Math.floor(i / 5) * 7 + Math.floor(i / 17) * 3) % 11;
    ctx.fillStyle = colours[at % colours.length];
    ctx.fillRect(0, y, w, row);
    for (let x = 0; x < w; x += 8) {
      const isOver = ((x / 8) + i) % 2;
      ctx.fillStyle = isOver ? `rgb(255 250 235 / ${0.05 + 0.10 * Math.abs(Math.sin(x * 1.7 + i * 5.3))})` : 'rgb(0 0 0 / .26)';
      ctx.fillRect(x, y, 8, row);
    }
    ctx.fillStyle = 'rgb(0 0 0 / .28)';
    ctx.fillRect(0, y + row - 1, w, 1);
  }
});

const packingList = () => painted(512, 360, (ctx, w, h) => {
  ctx.fillStyle = '#e8dfc6';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#23324f';
  ctx.font = 'italic 700 40px Georgia, serif';
  ['Kaasas alati:', '✓ varuratas', '✓ köis', '✓ kinnas', '    teine kinnas ?'].forEach((line, i) => ctx.fillText(line, 38, 66 + i * 60));
  ctx.strokeStyle = '#a3281e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(74, 316);
  ctx.lineTo(392, 304);
  ctx.stroke();
});

// Looking down into the open boot of your own car. The snow behind the car is all there is of the outdoors.
export class BootRoom extends Showroom {
  constructor(village, car) {
    super(village);
    this.hand = HAND;
    this.boot = BOOTS[car.id];
    this.scene.background = new THREE.Color(0x02050b);
    Object.assign(this.materials, {
      lacquer: new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.12 }),
      tub: new THREE.MeshStandardMaterial({ roughness: 0.62, vertexColors: true }),
      rubber: new THREE.MeshStandardMaterial({ roughness: 0.7, vertexColors: true }),
    });
    this.layRug();
    this.buildBehind(car.plate.text);
    ({
      lid: () => this.buildTrunk(),
      doors: () => this.buildVan(),
      tailboard: () => this.buildBed(),
    })[this.boot.opens]();
    this.layFittings();
    this.light();
    this.muri = new Animal('hound');
    this.muri.root.scale.setScalar(1.2);
    this.root.add(this.muri.root);
    this.opened = this.wanted = this.clock = this.wagsUntil = this.gaze = 0;
    this.settle([0, 0.9, 0.5]);
    this.castShadowsOf(this.root);
  }

  // Painted, or dressed, the way the car is tonight.
  wearCoatOf({ coach, bodywork }) {
    const { lacquer, tub } = this.materials;
    const cloth = bodywork.coats.uniforms.uCloth.value;
    const paint = coach.skin.paint.color;
    if (lacquer.map !== cloth) lacquer.needsUpdate = true;
    lacquer.map = cloth;
    lacquer.clearcoat = cloth ? 0 : 1;
    lacquer.roughness = cloth ? 0.95 : 0.42;
    if (cloth) lacquer.color.set(0xffffff);
    else lacquer.color.copy(paint);
    tub.color.copy(paint).lerp(GREY_PRIMER, 0.55);
  }

  pleaseMuri() {
    this.wagsUntil = this.clock + 3;
  }

  get views() {
    const lid = { eye: [0, 1.16, 0.90], aim: [0, 0.03, 0.06], fov: 49, wide: { eye: [-0.66, 1.16, 0.92], aim: [-0.66, 0.02, 0.06], fov: 59, below: LOW_SCREEN }, upright: { eye: [0, 1.36, 1.06], aim: [0, -0.08, 0.20], fov: 40 } };
    const doors = { eye: [0, 1.10, 0.96], aim: [0, 0.00, 0.08], fov: 50, wide: { eye: [-0.66, 1.10, 0.98], aim: [-0.66, 0.00, 0.06], fov: 60, below: LOW_SCREEN }, upright: { eye: [0, 1.30, 1.10], aim: [0, -0.08, 0.20], fov: 40 } };
    return { boot: this.boot.opens === 'doors' ? doors : lid };
  }

  // Sweeps a section, given as [outwards, up], round the opening.
  sweep(material, section, tint, { width = this.boot.width, depth = this.boot.depth, corner = 0.085, uvScale = 1 } = {}) {
    const round = outline(width, depth, corner);
    const steps = section.length - 1;
    this.kit.grid(material, round.length - 1, steps, (u, v) => {
      const { x, z, nx, nz } = round[Math.round(u * (round.length - 1))];
      const [out, up] = section[Math.round(v * steps)];
      const lowered = 1 - (1 - SILL / RIM) * smoothstep(depth / 2 - 0.16, depth / 2 - 0.03, z);
      return v3(x + nx * out, up * (up > 0 ? lowered : 1), z + nz * out);
    }, tint, { uvScale });
  }

  buildTub() {
    const { kit, boot: { width, depth } } = this;
    const floor = (inset, y, material, tint, nu = 1, nv = 1, rise = () => 0) => kit.grid(material, nu, nv, (u, v) => {
      const [x, z] = [(u - 0.5) * (width - inset), (v - 0.5) * (depth - inset)];
      return v3(x, y + rise(x, z), z);
    }, tint, { flip: true });
    floor(0, -0.006, 'tub', DUST);
    floor(0.05, 0, 'rubber', MAT, 260, 2, (x) => 0.0022 * Math.sign(Math.sin(x * 300)));
  }

  buildTrunk() {
    this.buildTub();
    this.buildBumper();
    this.sweep('tub', [[-0.055, 0], [-0.014, 0.028], [0, 0.09], [0, 0.16], [-0.012, 0.18], [-0.012, 0.21], [0, 0.23], [0.002, RIM - 0.05], [0.004, RIM]], new THREE.Color(0.86, 0.85, 0.82));
    this.sweep('lacquer', [[0.004, RIM], [0.010, RIM + 0.012], [0.018, RIM + 0.012], [0.024, RIM - 0.004], [0.036, RIM - 0.006], [0.043, RIM + 0.004], [0.050, RIM + 0.010], [0.075, RIM + 0.012], [0.100, RIM + 0.004], [0.122, RIM - 0.020], [0.134, RIM - 0.060], [0.138, RIM - 0.20], [0.130, RIM - 0.42], [0.10, GROUND + 0.20]], SNOW, { uvScale: 3 });
    this.sweep('rubber', Array.from({ length: 9 }, (_, i) => [0.013 + 0.010 * Math.cos(i / 8 * Math.PI * 2), RIM + 0.014 - 0.010 * Math.sin(i / 8 * Math.PI * 2)]), SEAL);
    this.buildLid();
  }

  buildVan() {
    this.buildTub();
    this.buildBumper();
    this.threeWalls([[-0.05, 0], [-0.012, 0.03], [0, 0.10], [0, 0.42], [0.004, 0.62], [0.010, 0.95], [0.02, 1.30]]);
    this.buildDoors();
  }

  // The box behind the seat of a tractor: planks, a few bolts, and the sky for a lid.
  buildBed() {
    const { kit, boot: { width, depth } } = this;
    const [w, d] = [width / 2, depth / 2];
    const plank = (...at) => kit.box('boardH', ...at, { skipBottom: false });
    const planks = 7;
    for (let i = 0; i < planks; i++) {
      const wide = depth / planks;
      plank(0, -0.014 + 0.0015 * Math.sin(i * 5.1), -d + (i + 0.5) * wide, width, 0.024, wide - 0.005, WEATHERED.clone().multiplyScalar(0.72 + 0.10 * Math.sin(i * 2.7)));
    }
    const high = BED_RIM / 3;
    for (let i = 0; i < 3; i++) {
      const y = (i + 0.5) * high;
      const tint = WEATHERED.clone().multiplyScalar(0.98 + 0.08 * Math.sin(i * 4.1));
      plank(0, y, -d - 0.013, width + 0.05, high - 0.005, 0.026, tint);
      for (const side of [-1, 1]) plank(side * (w + 0.013), y, 0, 0.026, high - 0.005, depth, tint);
    }
    for (const side of [-1, 1]) for (const z of [-d + 0.05, d - 0.05]) {
      kit.box('metal', side * (w - 0.004), BED_RIM / 2, z, 0.008, BED_RIM, 0.045, SEAL, { skipBottom: false });
      for (const y of [0.05, 0.16, 0.27]) kit.cylinder('metal', v3(side * (w - 0.008), y, z), v3(side * (w - 0.015), y, z), 0.010, 0.008, 10, STEEL);
    }
    kit.box('metal', 0, -0.03, d + 0.012, width, 0.03, 0.020, SEAL, { skipBottom: false });
    this.buildTailboard();
  }

  buildTailboard() {
    const { width, depth } = this.boot;
    this.tailboard = new THREE.Group();
    this.tailboard.position.set(0, -0.008, depth / 2 + 0.014);
    const kit = new Kit().setFrame(0, 0, 0, 0);
    const high = BED_RIM / 3;
    for (let i = 0; i < 3; i++) kit.box('boardH', 0, (i + 0.5) * high + 0.008, 0.013, width + 0.04, high - 0.005, 0.026, WEATHERED.clone().multiplyScalar(1 + 0.08 * Math.sin(i * 3.3)), { skipBottom: false });
    for (const x of [-0.46, 0.46]) {
      kit.box('metal', x, BED_RIM / 2, -0.004, 0.045, BED_RIM - 0.02, 0.008, SEAL, { skipBottom: false });
      for (const y of [0.05, 0.16, 0.27]) kit.cylinder('metal', v3(x, y, -0.008), v3(x, y, -0.015), 0.010, 0.008, 10, STEEL);
    }
    kit.finish(this.tailboard, this.materials);
    const note = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.12), new THREE.MeshStandardMaterial({ map: packingList(), roughness: 0.9 }));
    note.rotation.set(Math.PI, 0, 0.06);
    note.position.set(-0.22, 0.17, -0.003);
    this.plate.position.set(0, 0.12, 0.030);
    this.tailboard.add(note, this.plate);
    this.root.add(this.tailboard);
  }

  layRug() {
    const { kit, boot: { rug } } = this;
    const cloth = rugCloth(RUGS[rug]);
    const [w, d] = [0.86, 0.62];
    const geometry = new THREE.PlaneGeometry(w, d, 60, 44).rotateX(-Math.PI / 2);
    const { position } = geometry.attributes;
    for (let i = 0; i < position.count; i++) position.setY(i, 0.0035 + 0.0035 * Math.max(0, valueNoise(position.getX(i) * 5 + 40, position.getZ(i) * 7 + 40)));
    geometry.computeVertexNormals();
    cloth.center.set(0.5, 0.5);
    cloth.rotation = Math.PI / 2;
    this.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: cloth, bumpMap: cloth, bumpScale: 1.2, roughness: 0.96 })));
    for (const s of [-1, 1]) for (let i = 0; i < 46; i++) {
      const z = (i / 45 - 0.5) * (d - 0.01);
      const lean = 0.008 * Math.sin(i * 7.3);
      kit.cylinder('cloth', v3(s * w / 2, 0.004, z), v3(s * (w / 2 + 0.028), 0.002, z + lean), 0.0018, 0.0008, 5, color(0xcfc4a6), { caps: false });
    }
  }

  // A van has no wall where its doors are.
  threeWalls(section) {
    const { kit, boot: { width, depth } } = this;
    const steps = section.length - 1;
    const [w, d] = [width / 2, depth / 2];
    const path = [[w, d + 0.02, 1, 0], [w, 0, 1, 0], [w, -d + 0.05, 1, 0], [w - 0.015, -d + 0.015, 0.7, -0.7], [w - 0.05, -d, 0, -1], [0, -d, 0, -1], [-w + 0.05, -d, 0, -1], [-w + 0.015, -d + 0.015, -0.7, -0.7], [-w, -d + 0.05, -1, 0], [-w, 0, -1, 0], [-w, d + 0.02, -1, 0]];
    kit.grid('tub', path.length - 1, steps, (u, v) => {
      const [x, z, nx, nz] = path[Math.round(u * (path.length - 1))];
      const [out, up] = section[Math.round(v * steps)];
      return v3(x + nx * out, up, z + nz * out);
    }, new THREE.Color(0.86, 0.85, 0.82), { flip: true });
    for (const x of [-0.42, 0, 0.42]) kit.box('tub', x * width, 0.66, -d + 0.006, 0.035, 1.2, 0.012, new THREE.Color(0.74, 0.73, 0.70));
    for (const s of [-1, 1]) {
      kit.box('lacquer', s * (w + 0.035), 0.42, d + 0.05, 0.07, 1.76, 0.07, SNOW, { skipBottom: false });
      kit.box('rubber', s * (w - 0.004), 0.44, d + 0.05, 0.012, 1.72, 0.03, SEAL, { skipBottom: false });
    }
    kit.box('lacquer', 0, -0.035, d + 0.055, width + 0.14, 0.055, 0.075, SNOW, { skipBottom: false });
    for (let i = 0; i < 7; i++) kit.box('metal', 0, -0.004, d + 0.034 + i * 0.007, width - 0.02, 0.004, 0.003, STEEL);
    kit.box('lacquer', 0, -0.20, d + 0.05, width + 0.14, 0.28, 0.06, SNOW, { skipBottom: false });
  }

  // Where the car ends and the snow begins.
  get back() {
    const { depth, opens } = this.boot;
    return depth / 2 + (opens === 'lid' ? 0.140 : 0.085);
  }

  buildBumper() {
    const { kit, back, boot: { width } } = this;
    kit.cylinder('metal', v3(-width / 2 - 0.10, -0.12, back + 0.07), v3(width / 2 + 0.10, -0.12, back + 0.07), 0.045, 0.045, 18, STEEL);
  }

  buildBehind(plateText) {
    const { kit, back } = this;
    const plate = painted(512, 112, () => {});
    plate.image = numberPlate(plateText);
    this.plate = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.095), new THREE.MeshStandardMaterial({ map: plate, roughness: 0.5 }));
    kit.grid('cloth', 110, 90, (u, v) => {
      const [x, z] = [(u - 0.5) * 5.2, back - 0.6 + v * 3.4];
      const steps = [[-0.20, 0.42, 0.15], [0.02, 0.50, -0.1], [-0.17, 0.98, 0.1], [0.07, 1.10, -0.1]];
      const pressed = steps.reduce((sum, [sx, sz, turn]) => {
        const [dx, dz] = [x - sx, z - back - sz];
        const [across, along] = [dx * Math.cos(turn) - dz * Math.sin(turn), dx * Math.sin(turn) + dz * Math.cos(turn)];
        return Math.max(sum, smoothstep(1.15, 0.85, Math.hypot(across / 0.055, along / 0.15)));
      }, 0);
      return v3(x, GROUND + 0.05 * valueNoise(x * 1.7 + 40, z * 1.7 + 40) + 0.014 * valueNoise(x * 9 + 40, z * 9 + 40) - 0.055 * pressed, z);
    }, SNOW, { flip: true });
  }

  buildLid() {
    const { width, depth } = this.boot;
    this.lid = new THREE.Group();
    this.lid.position.set(0, RIM + 0.03, -depth / 2 - 0.045);
    const kit = new Kit().setFrame(0, 0, 0, 0);
    const [w, d] = [width + 0.085, depth + 0.085];
    const plate = (inset, y, material, tint, flip) => {
      const round = outline(w - inset, d - inset, 0.10);
      kit.grid(material, round.length - 1, 5, (u, v) => {
        const { x, z } = round[Math.round(u * (round.length - 1))];
        const bulge = material === 'lacquer' ? 0.022 * (1 - v * v) : 0;
        return v3(x * v, y + bulge, d / 2 + z * v);
      }, tint, { flip, uvScale: 3 });
    };
    plate(0, 0.020, 'lacquer', SNOW, true);
    plate(0.012, 0.000, 'tub', new THREE.Color(0.80, 0.79, 0.76), false);
    const edge = outline(w, d, 0.10);
    const flap = (inset, material, tint, flip) => kit.grid(material, edge.length - 1, 4, (u, v) => {
      const { x, z, nx, nz } = edge[Math.round(u * (edge.length - 1))];
      const reach = (RIM - SILL + 0.01) * smoothstep(d / 2 - 0.16, d / 2 - 0.05, z);
      return v3(x - nx * inset, -reach * v, d / 2 + z - nz * inset);
    }, tint, { flip });
    flap(0, 'lacquer', SNOW, false);
    flap(0.014, 'tub', new THREE.Color(0.80, 0.79, 0.76), true);
    kit.grid('lacquer', edge.length - 1, 3, (u, v) => {
      const { x, z, nx, nz } = edge[Math.round(u * (edge.length - 1))];
      const bow = 0.006 * Math.sin(v * Math.PI);
      return v3(x + nx * bow, v * 0.020, d / 2 + z + nz * bow);
    }, SNOW, { flip: true });
    const rib = (x0, z0, x1, z1, wide = 0.060) => {
      const along = v3(x1 - x0, 0, z1 - z0);
      const length = along.length();
      along.normalize();
      const side = v3(-along.z, 0, along.x);
      kit.grid('tub', 12, 8, (u, v) => {
        const angle = v * Math.PI;
        return v3(x0, 0, z0).addScaledVector(along, u * length).addScaledVector(side, Math.cos(angle) * wide / 2).add(v3(0, -0.018 * Math.sin(angle) ** 0.6, 0));
      }, new THREE.Color(0.92, 0.91, 0.88), { flip: true });
    };
    const [ex, near, far] = [w / 2 - 0.085, 0.075, d - 0.075];
    rib(-ex, near, ex, near);
    rib(-ex, far, ex, far);
    rib(-ex, near, -ex, far);
    rib(ex, near, ex, far);
    rib(-ex, near, -0.10, d / 2 + 0.05, 0.045);
    rib(ex, near, 0.10, d / 2 + 0.05, 0.045);
    rib(-0.10, d / 2 + 0.05, -0.16, far, 0.045);
    rib(0.10, d / 2 + 0.05, 0.16, far, 0.045);
    kit.box('metal', 0, -0.030, far + 0.018, 0.075, 0.034, 0.030, STEEL, { skipBottom: false });
    for (const s of [-1, 1]) kit.box('metal', s * (w / 2 - 0.13), -0.012, 0.012, 0.030, 0.020, 0.09, STEEL, { skipBottom: false });
    kit.box('paint', 0, -0.014, near + 0.052, 0.090, 0.020, 0.036, color(0xd8d2c0), { skipBottom: false });
    kit.box('glow', 0, -0.026, near + 0.052, 0.066, 0.008, 0.022, BULB, { skipBottom: false });
    kit.finish(this.lid, this.materials);
    const note = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.12), new THREE.MeshStandardMaterial({ map: packingList(), roughness: 0.9 }));
    note.rotation.set(Math.PI / 2, 0, 0.06);
    note.position.set(-0.33, -0.004, 0.42);
    this.plate.position.set(0, -(RIM - SILL) / 2, d + 0.004);
    this.lid.add(note, this.plate);
    this.root.add(this.lid);
  }

  buildDoors() {
    const { width, depth } = this.boot;
    this.add(this.plate, 0, -0.15, this.back + 0.012).rotation.x = -0.10;
    const w = width / 2 + 0.03;
    this.doors = [-1, 1].map((side) => {
      const kit = new Kit().setFrame(0, 0, 0, 0);
      kit.box('lacquer', -side * w / 2, 0.42, 0.018, w - 0.008, 1.72, 0.020, SNOW, { skipBottom: false });
      kit.box('tub', -side * w / 2, 0.42, 0.002, w - 0.05, 1.66, 0.014, new THREE.Color(0.80, 0.79, 0.76), { skipBottom: false });
      kit.box('boardH', -side * w / 2, 0.20, -0.010, w - 0.13, 0.62, 0.008, CARDBOARD, { skipBottom: false });
      for (const y of [-0.06, 0.46]) for (const x of [0.10, w - 0.10]) kit.cylinder('metal', v3(-side * x, y, -0.013), v3(-side * x, y, -0.018), 0.009, 0.007, 10, STEEL);
      kit.box('metal', -side * (w - 0.06), 0.62, -0.012, 0.028, 0.11, 0.022, STEEL, { skipBottom: false });
      const door = new THREE.Group();
      kit.finish(door, this.materials);
      door.position.set(side * w, 0, depth / 2 + 0.09);
      this.root.add(door);
      return { door, side };
    });
    this.kit.box('paint', 0, 1.16, -depth / 2 + 0.02, 0.16, 0.05, 0.03, color(0xd8d2c0), { skipBottom: false });
    this.kit.box('glow', 0, 1.16, -depth / 2 + 0.04, 0.13, 0.03, 0.012, BULB, { skipBottom: false });
  }

  // What always lies in there, whatever is bought or eaten.
  layFittings() {
    const { kit, boot: { width, depth, opens } } = this;
    const [right, tankWidth] = [width / 2, 0.155];
    const height = opens === 'doors' ? 0.30 : 0.235;
    const corner = 0.035;
    kit.grid('boardH', 8, 12, (u, v) => {
      const z = (v - 0.5) * (depth - 0.10);
      const section = [[-tankWidth, 0], [-tankWidth, height * 0.4], [-tankWidth, height - corner], [-tankWidth + corner * 0.3, height - corner * 0.3], [-tankWidth + corner, height], [-tankWidth * 0.5, height], [0, height], [0, height], [0, height]];
      const [out, y] = section[Math.round(u * 8)];
      return v3(right + out, y, z);
    }, CARDBOARD, { flip: true, uvScale: 0.5 });
    for (const s of [-1, 1]) kit.quad('boardH', ...(s > 0 ? [v3(right, 0, depth / 2 - 0.05), v3(right - tankWidth, 0, depth / 2 - 0.05), v3(right - tankWidth, height, depth / 2 - 0.05), v3(right, height, depth / 2 - 0.05)] : [v3(right - tankWidth, 0, -depth / 2 + 0.05), v3(right, 0, -depth / 2 + 0.05), v3(right, height, -depth / 2 + 0.05), v3(right - tankWidth, height, -depth / 2 + 0.05)]), CARDBOARD);
    this.buildCrate();
    const left = -width / 2;
    const fitting = (id, model, x, y, z, rotation) => {
      this.add(model, x, y, z).rotation.set(...rotation);
      return [id, this.settled(model)];
    };
    this.fittings = new Map([
      fitting('spare', tyre(INDOORS), left + 0.115, 0.175, -0.01, [0, 0, -1.40]),
      fitting('rope', ropeCoil(INDOORS), right - 0.115, height + 0.002, -0.17, [0, 1.75, 0]),
      fitting('mitten', oneMitten(INDOORS), right - 0.085, height + 0.002, 0.18, [0, 0.35, 0]),
    ]);
  }

  // Halved apples have been in it, and nails, and once a hen.
  buildCrate() {
    const { kit } = this;
    const [x, z, w, d, h] = [0.165, -0.205, 0.44, 0.27, 0.085];
    const board = (cx, cy, cz, bw, bh, bd, shade = 1) => kit.box('boardH', cx, cy, cz, bw, bh, bd, CRATE.clone().multiplyScalar(shade), { skipBottom: false });
    board(x, 0.008, z, w, 0.006, d, 0.7);
    for (const s of [-1, 1]) {
      for (const [y, shade] of [[0.026, 0.96], [0.068, 1.06]]) board(x, y, z + s * (d / 2), w + 0.012, 0.034, 0.008, shade);
      board(x + s * w / 2, h / 2 + 0.004, z, 0.010, h, d - 0.008, 0.9);
    }
    for (const s of [-1, 1]) board(x + s * w / 6, h / 2, z, 0.006, h - 0.014, d - 0.008, 0.84);
  }

  light() {
    const lampAt = this.boot.opens === 'doors' ? [0, 1.24, -0.26] : [0.05, 1.70, -0.26];
    this.lamp = this.shadowLight(...lampAt, [0, 0, 0.08], 0xffc98a, 0, { angle: 0.95, softness: 4, distance: 5, size: 2048 });
    this.lamp.shadow.camera.near = 0.08;
    this.fill = this.pointLight(-0.55, 1.70, 1.30, 0xffdcb4, 0, 5);
    this.scene.add(new THREE.HemisphereLight(0x4a6aa0, 0x1a2130, 0.55));
    const moon = new THREE.DirectionalLight(0x7fa3e0, 0.65);
    moon.position.set(-3, 5, 3);
    this.scene.add(moon);
  }

  // What was put into the boot, and what is always there.
  show(purse) {
    this.layOut(purse.aboard.map((id) => [id, purse.count(id)]), PLACES);
    for (const [id, fitting] of this.fittings) this.lying.set(id, fitting);
  }

  open() {
    this.wanted = 1;
  }

  shut() {
    this.wanted = 0;
    this.putBack();
  }

  update(dt) {
    super.update(dt);
    const { wanted } = this;
    this.opened += Math.sign(wanted - this.opened) * Math.min(dt / OPENS_IN, Math.abs(wanted - this.opened));
    const k = smoothstep(0, 1, this.opened);
    if (this.lid) this.lid.rotation.x = WIDE_OPEN * k;
    if (this.tailboard) this.tailboard.rotation.x = FALLS_DOWN * k;
    for (const { door, side } of this.doors ?? []) door.rotation.y = side * DOOR_OPEN * k;
    this.lamp.intensity = this.boot.lamp * smoothstep(0.25, 0.5, this.opened);
    this.fill.intensity = 1.4 + 2.8 * smoothstep(0.25, 0.8, this.opened);
    this.letMuriLook(dt);
  }

  // On hind legs beside you, with both front paws on the edge.
  letMuriLook(dt) {
    const { muri, boot } = this;
    this.clock += dt;
    const isWagging = this.clock < this.wagsUntil;
    muri.root.position.set(boot.width / 2 + boot.muri.x, GROUND + boot.muri.up, boot.muri.z);
    muri.root.rotation.set(-STANDS_UP, boot.muri.facing, 0, 'YXZ');
    this.gaze = damp(this.gaze, this.held ? 0.25 : 0.35 * Math.sin(this.clock * 0.6), 4, dt);
    muri.animate(dt, 0, this.gaze, 1);
    muri.neck.rotation.x += STANDS_UP + 0.25;
    for (const { hip, shin, hind } of muri.legs) {
      hip.rotation.x += hind ? STANDS_UP * 0.8 : -0.25;
      shin.rotation.x += hind ? 0 : 0.5;
    }
    muri.tail.rotation.y = (isWagging ? 0.6 : 0.18) * Math.sin(this.clock * (isWagging ? 14 : 5));
  }
}
