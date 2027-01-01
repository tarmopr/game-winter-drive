import * as THREE from 'three';
import { lampLitFur } from './fur.js';
import { Horse } from './horse.js';
import { Interior } from './interior.js';
import { Iron, wrought } from './iron.js';
import { Motes } from './motes.js';
import { SmithyCompany } from './smithyCompany.js';
import { stoneWall } from './smithyHouse.js';
import { SMITHY_PEOPLE } from './smithyPeople.js';
import { ANVIL, COALS, HEARTH } from './smithyPlaces.js';
import { Villager } from './villager.js';
import { damp, lerp, makeRandom, smoothstep, valueNoise } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const color = (hex) => new THREE.Color(hex);
const lit = (r, g, b) => new THREE.Color().setRGB(r, g, b);

const [LEFT, RIGHT, BACK, FRONT, WALL_TOP, RIDGE] = [-3.5, 3.1, -2.9, 3.4, 2.25, 3.5];
const HOOD = { from: 1.72, to: 3.2, out: 0.58 };
const BELLOWS = { x: 1.72, y: 1.02, z: -2.25, long: 1.05 };
// The hand pulls one end down, and a cord at the other end lifts the upper board.
const LEVER = { at: v3(1.62, 1.63, -1.95), yaw: -0.59, long: 1.15, lifts: 0.52 };
const STALL = { x: -2.25, z: -0.62 };
const STANDS_IN_STALL = { shod: { ...STALL, yaw: Math.PI }, greets: { x: -2.25, z: -1.05, yaw: 0.42 } };
const WORKS_AT = [[RIGHT - 0.17, 1.62, -0.50], [RIGHT - 0.17, 1.62, -0.05], [RIGHT - 0.17, 1.62, 0.40], [RIGHT - 0.17, 1.62, 0.85]];
const [BOARD_TOP, PEG_ABOVE, SHOWN_LARGER] = [1.81, 0.095, 1.35];
const STANDS = new Set(['candle']);
// The far end of the piece up, its upper side towards the room.
const HANGING = new THREE.Matrix4().makeBasis(v3(0, 0, 1), v3(-1, 0, 0), v3(0, -1, 0));
const LANTERN = v3(0.95, 2.02, 0.25);
const HAND_LAMP = { room: { at: v3(-0.55, 1.95, 0.65), strength: 4.4 }, hoof: { at: v3(-0.95, 1.25, -0.25), strength: 4.0 } };

const [EARTH, OAK, OLD_OAK, IRON, SOOT, MORTAR, STRAW] = [0x5a4836, 0x7a5636, 0x4c3626, 0x4a4744, 0x2a2420, 0x6a6157, 0xb8924a].map(color);
// Close enough to touch, so rounder than they have to be from the road. A hundred winters of smoke took the colour out of them.
const BOULDERS = { net: [16, 4], squareness: [0.62, 0.92], shine: (tint) => tint.lerp(color(0x77736c), 0.55) };
const [COAL, BARK, FORGED, WORN] = [0x15110f, 0x3d2c20, 0x33302d, 0x6b6660].map(color);
const HOOD_STONE = color(0x544c44);
const EDGE_STONES = 6;
const PALE_BOARD = color(0xb9a184);
const FIRELIGHT = { strength: 11, flickers: 0.16, blown: 1.7 };
// Towards the room, or the iron would paint a red spot on the apron behind it.
const GLOWS_FROM = v3(0, 0.16, 0.20);
const EMBERS = { asleep: 0.75, blown: 1.9 };

const LOW_SCREEN = 400;
// Words stand across the top of a wide picture and answers across the lower half of its middle, so whoever speaks stands to the left of both. An upright one has its words in the middle, and the face above them.
const VIEWS = {
  door: { eye: [0.9, 1.62, 3.0], aim: [1.45, 1.20, -2.0], fov: 52, wide: { eye: [0.9, 1.62, 3.0], aim: [1.45, 1.52, -2.0], fov: 50, below: LOW_SCREEN }, upright: { eye: [0.75, 1.62, 3.05], aim: [0.55, 1.02, -2.0], fov: 52 } },
  hilja: { eye: [0.10, 1.56, 0.95], aim: [1.66, 1.40, -1.15], fov: 42, wide: { eye: [0.10, 1.56, 0.95], aim: [1.50, 1.64, -1.15], fov: 42, below: LOW_SCREEN }, upright: { eye: [0.35, 1.56, 0.95], aim: [0.55, 1.00, -1.15], fov: 42 } },
  forge: { eye: [-0.02, 1.52, -0.72], aim: [0.62, 1.02, -2.1], fov: 46, upright: { eye: [0.12, 1.58, -0.35], aim: [0.58, 1.16, -2.1], fov: 46 } },
  anvil: { eye: [0.0, 1.42, 0.75], aim: [1.47, 1.00, -0.62], fov: 50, wide: { eye: [-0.22, 1.42, 1.22], aim: [1.78, 0.82, -0.62], fov: 50, below: LOW_SCREEN }, upright: { eye: [0.15, 1.50, 0.95], aim: [0.58, 1.06, -0.62], fov: 50 } },
  stall: { eye: [1.15, 1.45, 0.75], aim: [-2.0, 1.16, -0.85], fov: 52, wide: { eye: [1.15, 1.45, 0.75], aim: [-2.0, 1.48, -0.85], fov: 52, below: LOW_SCREEN }, upright: { eye: [1.25, 1.55, 1.05], aim: [-1.45, 2.02, -1.05], fov: 58 } },
  hoof: { eye: [-1.02, 1.24, 0.08], aim: [-2.14, 1.12, -0.66], fov: 54, upright: { eye: [-0.94, 1.34, 0.38], aim: [-1.78, 0.90, -0.86], fov: 54 } },
  sole: { eye: [-1.30, 1.06, -0.36], aim: [-1.90, 0.74, -0.84], fov: 40, upright: { eye: [-1.26, 1.10, -0.28], aim: [-1.84, 0.82, -0.86], fov: 44 } },
  works: { eye: [1.55, 1.58, 0.25], aim: [RIGHT, 1.64, 0.17], fov: 46, upright: { eye: [0.75, 1.58, 0.25], aim: [RIGHT, 2.02, 0.17], fov: 44 } },
};

// Low, dark and warm: a hearth under a hood, bellows, an anvil on an oak stump, and room for one horse.
export class SmithyRoom extends Interior {
  // Built bit by bit, so that the curtain of the game can go on moving in front of it.
  static async build(village, pause) {
    const room = new SmithyRoom(village);
    room.buildShell();
    await pause();
    room.buildHearth();
    room.buildTools();
    room.buildStall();
    room.light();
    await pause();
    room.invite('hilja');
    await pause();
    await room.stable(pause);
    room.settle([0.4, 1.4, 0.4]);
    room.company = new SmithyCompany(room);
    return room;
  }

  constructor(village) {
    super(village);
    this.views = VIEWS;
    this.people = {};
    this.random = makeRandom(1907);
    this.clock = 0;
    this.blast = 0;
    this.iron = new Iron();
    this.root.add(this.iron.root);
    this.sparks = new Motes(this, 'sparks', 90);
    this.smoke = new Motes(this, 'smoke', 36);
    this.works = new THREE.Group();
    this.made = new Set();
    this.root.add(this.works);
  }

  // Iron that is worked every day is dull. Polished like a doorknob it would look hot wherever the fire is mirrored in it.
  makeMaterials(outdoors) {
    const materials = super.makeMaterials(outdoors);
    Object.assign(materials.metal, { roughness: 0.56, metalness: 0.55 });
    return materials;
  }

  buildShell() {
    const { kit, random } = this;
    this.floorAndCeiling('plaster', [LEFT, BACK], [RIGHT, FRONT], 0, EARTH);
    for (let i = 0; i < 70; i++) kit.blob('cloth', random.range(-0.6, 2.2), 0.002, random.range(-1.5, 0.6), random.range(0.006, 0.018), 0.006, random.range(0.006, 0.018), SOOT, 5);
    const walls = [[[RIGHT, BACK], [LEFT, BACK], [0, 1]], [[LEFT, BACK], [LEFT, FRONT], [1, 0]], [[RIGHT, FRONT], [RIGHT, BACK], [-1, 0]], [[LEFT, FRONT], [RIGHT, FRONT], [0, -1]]];
    for (const [from, to, [x, z]] of walls) {
      this.wall('plaster', to, from, 0, WALL_TOP, MORTAR);
      stoneWall(kit, random, { from: v3(from[0], 0, from[1]), to: v3(to[0], 0, to[1]), bottom: 0, top: WALL_TOP, outward: v3(x, 0, z), ...BOULDERS });
    }
    this.buildRoof();
  }

  // Boards on rafters, black from a hundred years of smoke.
  buildRoof() {
    const { kit } = this;
    const middle = (LEFT + RIGHT) / 2;
    const long = (FRONT - BACK) / 1.6;
    for (const [side, edge] of [[1, RIGHT], [-1, LEFT]]) {
      const corners = [v3(edge, WALL_TOP, BACK), v3(edge, WALL_TOP, FRONT), v3(middle, RIDGE, FRONT), v3(middle, RIDGE, BACK)];
      if (side > 0) corners.reverse();
      kit.quad('boardV', ...corners, OLD_OAK, side > 0 ? [[long, 2], [0, 2], [0, 0], [long, 0]] : [[0, 0], [long, 0], [long, 2], [0, 2]]);
    }
    for (const z of [BACK, FRONT]) {
      const ends = [v3(LEFT, WALL_TOP, z), v3(RIGHT, WALL_TOP, z), v3(middle, RIDGE, z)];
      if (z === FRONT) ends.reverse();
      kit.triangle('boardV', ...ends, OLD_OAK);
    }
    for (const z of [-1.55, 0.25, 2.05]) kit.box('boardH', middle, WALL_TOP + 0.10, z, RIGHT - LEFT, 0.19, 0.17, OAK, { skipBottom: false });
    for (const z of [-2.4, -1.5, -0.6, 0.3, 1.2, 2.1, 3.0]) for (const edge of [LEFT, RIGHT]) kit.cylinder('boardV', v3(edge, WALL_TOP - 0.03, z), v3(middle, RIDGE - 0.05, z), 0.055, 0.05, 8, OAK, { caps: false });
  }

  buildHearth() {
    const { kit, random } = this;
    const { x, z, width, depth, top } = HEARTH;
    const front = z + depth / 2;
    kit.box('plaster', x, top / 2, z, width, top, depth, MORTAR);
    stoneWall(kit, random, { from: v3(x - width / 2, 0, front), to: v3(x + width / 2, 0, front), bottom: 0, top: top - 0.05, outward: v3(0, 0, 1), ...BOULDERS });
    for (const s of [-1, 1]) stoneWall(kit, random, { from: v3(x + s * width / 2, 0, z - depth / 2), to: v3(x + s * width / 2, 0, front), bottom: 0, top: top - 0.05, outward: v3(s, 0, 0), ...BOULDERS });
    for (let i = 0; i < EDGE_STONES; i++) {
      const wide = (width + 0.12) / EDGE_STONES;
      kit.box('stone', x - width / 2 - 0.06 + (i + 0.5) * wide, top - 0.02 + random.range(-0.006, 0.006), front - 0.06 + random.range(-0.012, 0.012), wide - 0.012, 0.08, 0.20, HOOD_STONE.clone().multiplyScalar(random.range(1.0, 1.5)), { skipBottom: false });
    }
    kit.box('plaster', x, top - 0.01, z - 0.05, width - 0.06, 0.03, depth - 0.1, SOOT);
    this.hood();
    this.coals();
    this.buildBellows();
  }

  hood() {
    const { kit } = this;
    const { x, z, width } = HEARTH;
    const [low, high] = [{ half: width / 2 + 0.10, out: z + HOOD.out, y: HOOD.from }, { half: 0.34, out: z - 0.15, y: HOOD.to }];
    const corner = ({ half, out, y }, s) => v3(x + s * half, y, out);
    const wall = ({ half, y }, s) => v3(x + s * half, y, BACK);
    kit.quad('plaster', corner(low, -1), corner(low, 1), corner(high, 1), corner(high, -1), HOOD_STONE);
    kit.quad('plaster', corner(low, 1), wall(low, 1), wall(high, 1), corner(high, 1), HOOD_STONE);
    kit.quad('plaster', wall(low, -1), corner(low, -1), corner(high, -1), wall(high, -1), HOOD_STONE);
    kit.quad('plaster', corner(low, 1), corner(low, -1), corner(high, -1), corner(high, 1), SOOT);
    kit.box('boardH', x, HOOD.from, z + HOOD.out, width + 0.34, 0.15, 0.14, OAK, { skipBottom: false });
    for (const s of [-1, 1]) kit.box('boardH', x + s * (width / 2 + 0.10), HOOD.from, (z + HOOD.out + BACK) / 2, 0.13, 0.15, z + HOOD.out - BACK, OAK, { skipBottom: false });
    for (const [i, long] of [0.50, 0.38, 0.56, 0.42].entries()) this.hangingTool(x - 0.72 + i * 0.16, HOOD.from + 0.02, z + HOOD.out + 0.085, long);
  }

  hangingTool(x, y, z, long) {
    const { kit } = this;
    const rivet = y - long * 0.20;
    for (const s of [-1, 1]) {
      const bends = [[s * 0.006, y], [s * 0.030, y - long * 0.07], [0, rivet], [-s * 0.016, y - long * 0.36], [-s * 0.026, y - long]].map(([across, up]) => v3(x + across, up, z + 0.004 * s));
      for (let i = 1; i < bends.length; i++) kit.cylinder('metal', bends[i - 1], bends[i], 0.0065, 0.0065, 6, IRON);
    }
    kit.blob('metal', x, rivet, z + 0.008, 0.014, 0.014, 0.010, IRON, 8);
    kit.cylinder('metal', v3(x, y - long * 0.13, z - 0.04), v3(x, y - long * 0.13, z + 0.03), 0.005, 0.005, 6, IRON);
  }

  // White-hot at the back where the nozzle is, and black at the front, so that one can tell the iron from the coals.
  coals() {
    const { kit, random } = this;
    const hot = [];
    for (let i = 0; i < 110; i++) {
      const [turn, out] = [random.range(0, Math.PI * 2), random() ** 0.55];
      const [across, along] = [Math.cos(turn) * out, Math.sin(turn) * out];
      const heat = Math.max(0, 1 - Math.hypot(across, along + 0.42) * 1.10);
      const size = random.range(0.028, 0.050);
      const at = v3(COALS.x + across * 0.46, HEARTH.top + 0.02 + (1 - out) * 0.060, COALS.z + along * 0.31);
      if (heat > 0.10) hot.push({ at, size, tint: lit(lerp(0.14, 3.4, heat), lerp(0.008, 0.95, heat ** 1.6), lerp(0.001, 0.10, heat ** 2)) });
      else kit.blob('cloth', ...at, size, size * 0.8, size, COAL, 7);
    }
    this.embers = this.add(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial(), hot.length), 0, 0, 0);
    this.embers.layers.set(1);
    const place = new THREE.Matrix4();
    hot.forEach(({ at, size, tint }, i) => {
      this.embers.setMatrixAt(i, place.makeScale(size, size * 0.8, size).setPosition(at));
      this.embers.setColorAt(i, tint);
    });
    this.fire(COALS.x, HEARTH.top + 0.07, COALS.z - 0.16, 0.62, 0.46, 0, 4);
  }

  // Two boards with a bag of hide between them. The upper one goes up and down with the lever.
  buildBellows() {
    const { kit } = this;
    const { x, y, z, long } = BELLOWS;
    const outline = new THREE.Shape();
    outline.moveTo(0, -0.05).bezierCurveTo(long * 0.45, -0.10, long * 0.55, -0.34, long * 0.82, -0.33).bezierCurveTo(long * 1.05, -0.30, long * 1.05, 0.30, long * 0.82, 0.33).bezierCurveTo(long * 0.55, 0.34, long * 0.45, 0.10, 0, 0.05);
    const wood = new THREE.MeshStandardMaterial({ map: this.materials.boardH.map, color: 0x9a6c40, roughness: 0.7 });
    const hide = new THREE.MeshStandardMaterial({ color: 0x4a2a18, roughness: 0.75, side: THREE.DoubleSide });
    const board = () => new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: 0.035, bevelEnabled: false, curveSegments: 16 }).rotateX(Math.PI / 2), wood);
    const lower = this.add(board(), x - 0.42, y - 0.02, z);
    this.topBoard = this.add(board(), x - 0.42, y + 0.05, z);
    const edge = outline.getSpacedPoints(64);
    const folds = 8;
    this.bag = this.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1, edge.length - 1, folds), hide), x - 0.42, y - 0.02, z);
    Object.assign(this.bag, { edge, folds });
    for (const part of [lower, this.topBoard, this.bag]) part.castShadow = part.receiveShadow = true;
    kit.cylinder('metal', v3(x - 0.40, y, z), v3(COALS.x + 0.42, HEARTH.top + 0.07, COALS.z - 0.06), 0.045, 0.026, 12, IRON);
    for (const s of [-1, 1]) kit.box('boardV', x + 0.15, 0.46, z + s * 0.26, 0.10, 0.94, 0.10, OAK);
    kit.box('boardH', x + 0.15, 0.93, z, 0.12, 0.07, 0.66, OAK, { skipBottom: false });
    this.lever = new THREE.Group();
    this.lever.rotation.set(0, LEVER.yaw, 0, 'YXZ');
    this.lever.add(new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.026, LEVER.long, 10).rotateX(Math.PI / 2), wood));
    this.add(this.lever, ...LEVER.at.toArray());
    this.cord = this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 6).rotateX(Math.PI / 2), hide), 0, 0, 0);
    this.cordEnds = [v3(0, 0, 0), v3(0, 0, 0)];
    for (const [dx, dz] of [[-0.03, -0.05], [0.03, 0.05]]) kit.cylinder('boardV', LEVER.at.clone().add(v3(dx, 0.75, dz)), LEVER.at.clone().add(v3(dx, 0, dz)), 0.008, 0.008, 6, IRON);
    this.puffs(0);
  }

  // open: 0 is flat, 1 is as full of air as it gets.
  puffs(open) {
    const { bag, topBoard, lever } = this;
    topBoard.rotation.z = lerp(0.10, 0.46, open);
    lever.rotation.x = lerp(-0.16, 0.20, open);
    const [top, board] = this.cordEnds;
    this.root.worldToLocal(lever.localToWorld(top.set(0, 0, -LEVER.long / 2 + 0.03)));
    this.root.worldToLocal(topBoard.localToWorld(board.set(LEVER.lifts, 0, 0)));
    this.cord.position.lerpVectors(top, board, 0.5);
    this.cord.scale.z = top.distanceTo(board);
    this.cord.lookAt(this.root.localToWorld(top));
    const { position } = bag.geometry.attributes;
    const slope = Math.tan(topBoard.rotation.z);
    const columns = bag.edge.length;
    for (let j = 0; j <= bag.folds; j++) bag.edge.forEach(({ x, y }, i) => {
      const up = j / bag.folds;
      const fold = 1 - 0.07 * (j % 2) * Math.min(1, x * 1.6);
      position.setXYZ(j * columns + i, x * fold, up * (0.05 + x * slope), y * fold);
    });
    position.needsUpdate = true;
    bag.geometry.computeVertexNormals();
  }

  // Where the hand takes hold of it.
  leverEnd(into) {
    return this.root.worldToLocal(this.lever.localToWorld(into.set(0, 0, LEVER.long / 2 - 0.06)));
  }

  buildTools() {
    this.stump();
    this.anvil();
    this.tub(1.60, -0.75);
    this.workbench();
  }

  // The thick end of an oak, standing on its head.
  stump() {
    const { kit } = this;
    const { x, y, z } = ANVIL;
    const top = y - 0.30;
    const reach = (turn) => 0.240 + 0.010 * Math.sin(turn * 3 + 1) + 0.006 * Math.sin(turn * 7 + 2) + 0.004 * Math.sin(turn * 12);
    const at = (turn, share, height) => v3(x + Math.cos(turn) * reach(turn) * share, height, z - Math.sin(turn) * reach(turn) * share);
    kit.grid('plaster', 72, 6, (u, v) => at(u * Math.PI * 2, 1.06 - 0.06 * v, v * top), (place) => BARK.clone().multiplyScalar(0.75 + 0.5 * valueNoise(Math.atan2(place.z - z, place.x - x) * 14 + 60, place.y * 4)));
    kit.grid('plaster', 40, 22, (u, v) => at(u * Math.PI * 2, 1 - v, top), (place) => OAK.clone().multiplyScalar(1.1 + 0.25 * Math.sin(Math.hypot(place.x - x, place.z - z) * 260)));
  }

  // Face, heel and horn are one piece of iron. Only what the hammer has been on is bright.
  anvil() {
    const { kit } = this;
    const { x, y, z } = ANVIL;
    const worn = (place, normal) => WORN.clone().lerp(FORGED, 1 - smoothstep(0.55, 0.95, normal.y));
    kit.box('metal', x, y - 0.27, z, 0.30, 0.07, 0.22, FORGED);
    const squared = (value, power) => Math.sign(value) * Math.abs(value) ** power;
    kit.grid('metal', 20, 6, (u, v) => {
      const turn = u * Math.PI * 2;
      const waist = 1 - 0.34 * Math.sin(v * Math.PI);
      return v3(x + squared(Math.cos(turn), 0.55) * 0.135 * waist, y - 0.235 + v * 0.15, z - squared(Math.sin(turn), 0.55) * 0.088 * waist);
    }, FORGED);
    kit.grid('metal', 24, 40, (u, v) => {
      const turn = u * Math.PI * 2;
      const along = lerp(0.21, -0.41, v);
      const out = Math.max(0, (-0.14 - along) / 0.27);
      const tapers = Math.sqrt(Math.max(0, 1 - out ** 1.7));
      const isEnd = v === 0 || v === 1;
      const half = isEnd ? 0.0005 : lerp(0.062, 0.050, Math.min(1, out * 8)) * Math.max(0.10, tapers);
      const thick = isEnd ? 0.0005 : lerp(0.050, 0.100, smoothstep(0.21, 0.08, along)) * Math.max(0.12, tapers);
      const power = lerp(0.28, 0.95, Math.min(1, out * 6));
      const drop = isEnd ? 0.024 : 0.010 * Math.min(1, out * 8);
      return v3(x + along, y - drop - thick / 2 + squared(Math.cos(turn), power) * thick / 2, z + squared(Math.sin(turn), power) * half);
    }, worn);
  }

  // Water for the iron.
  tub(x, z) {
    const { kit } = this;
    const widths = [0.25, 0.285, 0.30, 0.295];
    for (let i = 0; i < 3; i++) kit.cylinder('boardV', v3(x, i * 0.17, z), v3(x, (i + 1) * 0.17, z), widths[i], widths[i + 1], 22, OAK, { caps: false });
    for (const y of [0.09, 0.40]) kit.cylinder('metal', v3(x, y, z), v3(x, y + 0.03, z), 0.295, 0.299, 22, IRON, { caps: false });
    kit.cylinder('polish', v3(x, 0.42, z), v3(x, 0.425, z), 0.285, 0.285, 22, color(0x0c1418));
  }

  // Along the right wall: a bench, and above it a board with pegs for what has been made here.
  workbench() {
    const { kit, random } = this;
    kit.box('boardH', RIGHT - 0.30, 0.80, 0.15, 0.52, 0.07, 2.3, OAK, { skipBottom: false });
    for (const z of [-0.85, 1.15]) for (const dx of [-0.48, -0.10]) kit.box('boardV', RIGHT + dx, 0.38, z, 0.08, 0.77, 0.08, OLD_OAK);
    kit.box('boardH', RIGHT - 0.10, 1.66, 0.17, 0.08, 0.30, 1.95, PALE_BOARD, { skipBottom: false });
    for (const [x, y, z] of WORKS_AT) kit.cylinder('metal', v3(x + 0.05, y + 0.06, z), v3(x - 0.04, y + 0.09, z), 0.006, 0.006, 6, IRON);
    for (let i = 0; i < 16; i++) kit.cylinder('metal', v3(RIGHT - random.range(0.15, 0.5), 0.84, random.range(-0.8, -0.1)), v3(RIGHT - random.range(0.15, 0.5), 0.85, random.range(-0.8, -0.1)), 0.004, 0.006, 5, IRON);
    kit.box('boardH', RIGHT - 0.32, 0.875, 0.95, 0.30, 0.08, 0.22, OLD_OAK);
  }

  buildStall() {
    const { kit, random } = this;
    const post = (x, z) => kit.cylinder('boardV', v3(x, 0, z), v3(x, 1.55, z), 0.075, 0.068, 12, OAK);
    post(-1.35, 0.92);
    post(-3.15, 0.92);
    kit.cylinder('boardH', v3(-3.3, 0.95, 0.92), v3(-1.25, 0.95, 0.92), 0.045, 0.045, 10, OAK);
    for (let i = 0; i < 340; i++) {
      const [x, z, turn, long] = [STALL.x + random.range(-0.95, 1.0), random.range(-2.5, 1.0), random.range(0, Math.PI), random.range(0.04, 0.10)];
      const [dx, dz] = [Math.cos(turn) * long, Math.sin(turn) * long];
      kit.cylinder('cloth', v3(x - dx, random.range(0.004, 0.028), z - dz), v3(x + dx, random.range(0.004, 0.028), z + dz), 0.0028, 0.0028, 4, STRAW.clone().multiplyScalar(random.range(0.55, 1.1)), { caps: false });
    }
  }

  light() {
    const { kit } = this;
    this.scene.add(new THREE.HemisphereLight(0xe8dccb, 0x3a2c20, 0.50));
    this.fireLight = this.pointLight(COALS.x, COALS.y + 0.48, COALS.z + 0.34, 0xff8a3c, FIRELIGHT.strength, 7);
    this.glowFromIron = this.pointLight(0, 0, 0, 0xff7a30, 0, 2.2);
    this.shadowLight(LANTERN.x - 0.15, LANTERN.y - 0.05, LANTERN.z + 1.35, [0.1, 0.6, -1.0], 0xffd2a0, 30, { angle: 1.05, softness: 4 });
    this.handLamp = this.pointLight(0, 0, 0, 0xffd9b0, 0, 5);
    this.holdLamp('room');
    this.pointLight(2.3, 2.0, 0.7, 0xffc890, 2.4, 3.5);
    this.pointLight(-0.2, 1.5, 3.1, 0x7fa4e0, 7, 6);
    kit.cylinder('metal', LANTERN.clone().setY(2.30), LANTERN.clone().setY(2.14), 0.005, 0.005, 6, IRON);
    kit.cylinder('metal', LANTERN.clone().setY(2.09), LANTERN.clone().setY(2.15), 0.062, 0.030, 16, IRON);
    kit.cylinder('metal', LANTERN.clone().setY(1.88), LANTERN.clone().setY(1.93), 0.062, 0.062, 16, IRON);
    for (let i = 0; i < 4; i++) { const turn = i * Math.PI / 2; kit.cylinder('metal', LANTERN.clone().add(v3(Math.cos(turn) * 0.056, -0.09, Math.sin(turn) * 0.056)), LANTERN.clone().add(v3(Math.cos(turn) * 0.056, 0.08, Math.sin(turn) * 0.056)), 0.003, 0.003, 5, IRON); }
    kit.blob('glow', LANTERN.x, LANTERN.y - 0.03, LANTERN.z, 0.014, 0.030, 0.014, lit(6, 3.6, 1.4), 10);
    this.halo(LANTERN.x, LANTERN.y - 0.03, LANTERN.z, [0.050, 0.031, 0.014]);
    this.halo(COALS.x, COALS.y + 0.1, COALS.z, [0.13, 0.045, 0.012]);
  }

  // The same lamp for the whole room or close to the hoof.
  holdLamp(place) {
    const { at, strength } = HAND_LAMP[place];
    this.handLamp.position.copy(at);
    this.handLamp.intensity = strength;
  }

  invite(id) {
    const { outfit, scale } = SMITHY_PEOPLE[id];
    const person = new Villager(this.materials.figure, outfit);
    person.root.scale.set(...scale);
    this.root.add(person.root);
    this.castShadowsOf(person.root);
    this.people[id] = person;
  }

  // Raudi has his own place, and is in it only while he is being shod.
  async stable(pause) {
    const { materials } = this;
    this.horse = new Horse({ leather: materials.paint, fur: lampLitFur(), eyes: materials.polish });
    await pause();
    this.turnHorse('shod');
    this.horse.root.visible = false;
    this.horse.root.traverse((part) => { if (part.isMesh && !part.material.transparent && !part.material.alphaToCoverage) part.castShadow = part.receiveShadow = true; });
    this.root.add(this.horse.root);
  }

  // 'greets': looks at whoever comes in. 'shod': his nose to the wall, and his foot to the light.
  turnHorse(how) {
    const { x, z, yaw } = STANDS_IN_STALL[how];
    this.horse.root.position.set(x, 0, z);
    this.horse.root.rotation.y = yaw;
  }

  // What has been made here so far is over the bench: on its peg, or on top of the board if it can stand.
  show(shapes) {
    shapes.forEach((shape, i) => this.made.has(shape) || this.hang(shape, WORKS_AT[i]));
  }

  hang(shape, [x, y, z]) {
    this.made.add(shape);
    const piece = wrought(shape);
    piece.scale.setScalar(SHOWN_LARGER);
    if (STANDS.has(shape)) piece.position.set(RIGHT - 0.10, BOARD_TOP, z);
    else {
      piece.quaternion.setFromRotationMatrix(HANGING);
      piece.position.set(x, y + PEG_ABOVE - new THREE.Box3().setFromObject(piece).max.y, z);
    }
    this.works.add(piece);
    this.castShadowsOf(piece);
  }

  blow() {
    this.blast = 1;
    for (let i = 0; i < 14; i++) this.sparks.emit(v3(COALS.x + (this.random() - 0.5) * 0.4, COALS.y, COALS.z + (this.random() - 0.5) * 0.2), [(this.random() - 0.5) * 0.5, 0.7 + this.random() * 1.3, this.random() * 0.25], { life: 0.5 + this.random() * 0.7, size: 0.008, color: [5, 1.9, 0.35] });
  }

  shower(at, count, fierce = 1) {
    for (let i = 0; i < count; i++) {
      const [turn, out] = [this.random() * Math.PI * 2, (1.0 + this.random() * 2.2) * fierce];
      this.sparks.emit(at, [Math.cos(turn) * out, 0.5 + this.random() * 2.0 * fierce, Math.sin(turn) * out], { life: 0.28 + this.random() * 0.5, size: 0.007, falls: 7, color: [7, 3.4, 0.9] });
    }
  }

  fume(at, count) {
    for (let i = 0; i < count; i++) this.smoke.emit(at, [(this.random() - 0.5) * 0.16, 0.22 + this.random() * 0.34, (this.random() - 0.5) * 0.16], { life: 1.8 + this.random() * 1.4, size: 0.06, grows: 0.20, color: [0.42, 0.37, 0.32], alpha: 0.34 });
  }

  update(dt) {
    this.clock += dt;
    this.blast = damp(this.blast, 0, 1.1, dt);
    const flicker = Math.sin(this.clock * 11.3) * 0.5 + Math.sin(this.clock * 7.1 + 1) * 0.3 + Math.sin(this.clock * 23) * 0.2;
    this.fireLight.intensity = FIRELIGHT.strength * (1 + FIRELIGHT.flickers * flicker + FIRELIGHT.blown * this.blast);
    this.embers.material.color.setScalar(EMBERS.asleep + EMBERS.blown * this.blast);
    for (const { uVigour } of this.fires) uVigour.value = 0.35 + 0.65 * this.blast;
    this.iron.update(dt);
    const { root, heat } = this.iron;
    this.root.worldToLocal(root.getWorldPosition(this.glowFromIron.position)).add(GLOWS_FROM);
    this.glowFromIron.intensity = root.visible ? 1.5 * Math.max(0, heat - 0.25) : 0;
    this.sparks.update(dt);
    this.smoke.update(dt);
    if (this.horse.root.visible) this.horse.update(dt, 0, 0);
    this.company.update(dt);
  }
}
