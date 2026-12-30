import * as THREE from 'three';
import { groundHeight, houses, roads, roadEdge, isClearOfHouses, obstacles, clearings } from './layout.js';
import { distanceToObstacle } from './colliders.js';
import { WireSet } from './wires.js';
import { lightString, groupGlowMaterial } from './stringLights.js';
import { MAX_GROUPS } from './lighting.js';
import { Kit } from './kit.js';
import { recall, remember } from './storage.js';
import { clamp, makeRandom, smoothstep } from './util.js';

const TREE = { variant: 3, scale: 0.86, height: 5 * 0.86, radius: 0.3, sunk: 0.06 };
const BESIDE_DRIVE = [2.75, 3.05, 3.4, 2.5];
const INTO_YARD = [3.0, 2.2, 3.8, 4.6, 1.6, 5.4];
const ROOM = { tree: 2.5, post: 1.35, house: 0.9, drive: 0.8 };
const CABLE = { tiedAt: 3.95, sag: 0.42, bulbs: 17, steps: 24, hangs: 0.045, thickness: 0.009 };
const BULB = { onCable: 2.0, onTree: 1.15, look: { GROW: '0.075', UNLIT: '0.045', SHOWN_OFF: '0.8', CORE: '1.6' } };
const EVERY_ON_TREE = 3;
const LAMP = { color: [24, 14, 5.8], radius: 14, below: 0.35 };
const NOWHERE = [1e5, 0, 1e5];
const NEAR_GATE = 14;

const TREES_UP = [0.9, 1.7];
const STANDS_UP_IN = 0.45;
const LIES_AT = 1.25;
const CABLE_UP = { after: 2.5, seconds: 0.7 };
const LIT = { after: 3.6, seconds: 2.4 };
const ADMIRED = { seconds: 5, above: 2.35, size: 2.1 };
// Where the camera stands: on the road or beyond it, so far from the gate, and off to one side by so much.
const VIEWPOINT = { away: [11, 9.5, 12.5, 8.2], angles: [0.32, -0.32, 0.62, -0.62, 0.05, 0.95, -0.95], height: 1.9, clear: 1.3, fromCar: 3.4 };
const LINE_STAYS = 5.2;
const SHADOW_REACH = 6;

const FIRST = ['Auvärav. Suvel tehakse see kaskedest, talvel sellest, mis on.', 'A gate of honour. In summer it is made of birches, in winter of whatever there is.'];
const WORKING = [
  ['Muri hoiab teist otsa. Hammastega.', 'Muri is holding the other end. With his teeth.'],
  ['Kõik pirnid on terved. Seda ei usu keegi.', 'Every bulb is in one piece. Nobody will believe it.'],
  ['Kaks sõlme ja üks Muri sõlm.', 'Two knots, and one of Muri’s.'],
];
const NO_GATE = ['Siin ei ole väravat. Kellelgi kindlasti on.', 'There is no gate here. Somebody is bound to have one.'];
const LIT_ALREADY = ['See värav juba särab. Järgmine on veel pime.', 'This gate is shining already. The next one is still dark.'];
const IN_THE_WAY = ['Auto seisab seal, kuhu kuusk läheb.', 'The car is standing where the spruce goes.'];
const AT_FLATS = ['Maie: „Enne peab olema ühistu koosolek. Järgmine on märtsis.“', '“First the housing association has to hold a meeting. The next one is in March.”'];
const ALL_LIT = ['Kõik väravad säravad. Küla on nüüd Soome ära näha.', 'Every gate is shining. They can see the village from Finland now.'];

const SAYS = {
  kuuse: ['Nüüd leiavad kõik kohvile. Panen igaks juhuks teise kannu ka.', 'Now everybody will find their way to coffee. I had better put on a second pot.'],
  kase: ['Nii ilus! Ma koon neile kuuskedele sallid.', 'So pretty! I shall knit those spruces a scarf each.'],
  tamme: ['Ilus. Aga vaata teed, mitte tulesid.', 'Lovely. But watch the road, not the lights.'],
  saare: ['Nüüd näen ma ka seda, kes öösel käib.', 'Now I can also see who comes past at night.'],
  nurme: ['Minu ajal oli üks pirn. Terve küla peale.', 'In my day there was one bulb. For the whole village.'],
  mae: ['Kanad arvavad, et on hommik. Kõik munevad.', 'The hens think it is morning. They are all laying.'],
  poldu: ['Nüüd leiab traktor ise koju. Kui kodu on vasakul.', 'Now the tractor will find its own way home. If home is on the left.'],
  oja: ['Mis põleb? Kus põleb? … Ah, ilus!', 'What is on fire? Where? … Oh, how pretty!'],
  metsa: ['…', '… (He has switched off the kitchen light, to see it better.)'],
  ranna: ['Vanaema ütles: tuli väravas, leil kerisel.', 'My grandmother said: a light at the gate and steam on the stones.'],
  lounatalu: ['Nüüd on see valgustatud parkla. Hind tõuseb.', 'So now it is a car park with lighting. The price goes up.'],
  jarve: ['Kass istub all ja ootab, et mõni alla kukuks.', 'The cat is sitting underneath, waiting for one to fall.'],
  pihla: ['Nüüd leiab jõuluvana mind esimesena!', 'Now Santa will find me first!'],
  lepa: ['Tasa! Nüüd näeb naine, mis kell ma koju tulen.', 'Shh! Now my wife can see what time I come home.'],
  soo: ['Nüüd ei ole postiljonil enam ühtegi vabandust.', 'Now the postman has no excuse left.'],
  kivi: ['Lapsed loevad pirne. Jälle kümme sekundit vaikust!', 'The children are counting the bulbs. Another ten seconds of quiet!'],
  vana: ['Kui ilus! … Kes siin elab?', 'How lovely! … Who lives here?'],
  korts: ['Nüüd leiab kõrtsi ka see, kes ei otsinud.', 'Now even those who were not looking will find the pub.'],
};

const driveOf = ({ gate }) => roads.find(({ kind, samples: [first] }) => kind === 'drive' && Math.hypot(first.x - gate.x, first.z - gate.z) < 0.01);
const withGate = houses.filter((house) => SAYS[house.id] && driveOf(house));

// Room for a spruce, with the branches it brings along.
function isFree({ x, z }) {
  if (roadEdge(x, z) < ROOM.drive || !isClearOfHouses(x, z, ROOM.house)) return false;
  return [...obstacles, ...clearings].every((o) => o.kind === 'brush' || distanceToObstacle(o, x, z) > (o.kind === 'fence' ? TREE.radius : o.kind === 'tree' ? ROOM.tree : ROOM.post));
}

// One spruce on each side of the drive, as far in as the fence.
function postsOf({ gate, yard }) {
  const length = Math.hypot(yard.x - gate.x, yard.z - gate.z);
  const inwards = { x: (yard.x - gate.x) / length, z: (yard.z - gate.z) / length };
  const beside = (deep, aside) => ({ x: gate.x + inwards.x * deep - inwards.z * aside, z: gate.z + inwards.z * deep + inwards.x * aside });
  for (const into of INTO_YARD) {
    const free = [-1, 1].map((side) => BESIDE_DRIVE.map((aside) => beside(gate.road.halfWidth + into, side * aside)).find(isFree));
    if (free.every(Boolean)) return free;
  }
  return null;
}

function standingTree({ x, z }) {
  const turned = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), x * 1.7 + z);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, groundHeight(x, z) - TREE.sunk, z), turned, new THREE.Vector3().setScalar(TREE.scale));
}

const GONE = new THREE.Matrix4().makeScale(0, 0, 0);
const OUT_OF_SIGHT = -1e4;

// Trees and lamps cannot join the village later, so those of every gate wait from the start.
export function reserveGates(vegetation, lights) {
  const lit = recall('gates') ?? [];
  return withGate.map((house) => ({ house, posts: postsOf(house) })).filter(({ posts }) => posts).map(({ house, posts }) => {
    const isLit = lit.includes(house.id);
    const trees = posts.map((post) => {
      const standing = standingTree(post);
      const tree = vegetation.detail.add(vegetation.models.spruce[TREE.variant], vegetation.material, standing.clone(), null);
      const visibleAt = tree.sphere.center.clone();
      if (!isLit) {
        tree.matrix.copy(GONE);
        tree.sphere.center.y = OUT_OF_SIGHT;
      }
      return { tree, standing, visibleAt };
    });
    const [left, right] = posts.map(({ x, z }) => new THREE.Vector3(x, groundHeight(x, z) + CABLE.tiedAt, z));
    const middle = left.clone().lerp(right, 0.5);
    middle.y -= CABLE.sag;
    const lampAt = middle.clone().setY(middle.y - LAMP.below).toArray();
    const light = lights.add({ position: isLit ? lampAt : NOWHERE, color: LAMP.color, radius: LAMP.radius });
    return { house, posts, trees, ties: [left, right], middle, lampAt, light, isLit };
  });
}

// Strings of lights over the gates of the neighbours. Whoever gets one has it for good.
export class GateLights {
  constructor(scene, { gates, physics, game, sound, surprises, purse, passenger, puffs, lights, bakedShadows, materials, resolution, vegetation }) {
    Object.assign(this, { scene, gates, car: physics, game, sound, surprises, purse, passenger, puffs, lights, bakedShadows, materials, resolution });
    this.levels = { value: new Float32Array(MAX_GROUPS) };
    this.bulbs = { geometry: new THREE.SphereGeometry(0.0165, 8, 6), material: groupGlowMaterial(BULB.look, this.levels) };
    const ends = vegetation.models.spruce[TREE.variant].userData.branchEnds.map((p) => p.clone().multiplyScalar(TREE.scale));
    this.roundTree = lightString(ends, TREE.height).filter((_, i) => i % EVERY_ON_TREE === 0);
    this.work = null;
    this.gates.forEach((gate, index) => {
      gate.index = index;
      if (!gate.isLit) return;
      this.dress(gate);
      this.makeSolid(gate);
      this.levels.value[index] = 1;
    });
    this.tellMap();
  }

  reset() {
    if (this.work) this.finishWork();
  }

  save() {
    return {};
  }

  restore() {}

  tellMap() {
    this.game.litGates = this.litHouses;
  }

  get litHouses() {
    return this.gates.filter(({ isLit }) => isLit).map(({ house }) => house);
  }

  // Whose gates are near, also when somebody has gone past one into the yard. The nearest comes first.
  get housesHere() {
    const away = ({ x, z }) => Math.hypot(this.car.x - x, this.car.z - z);
    const awayFrom = ({ gate, yard }) => Math.min(away(gate), away(yard));
    return houses.filter((house) => awayFrom(house) < NEAR_GATE).sort((a, b) => awayFrom(a) - awayFrom(b));
  }

  gateOf(house) {
    return this.gates.find((gate) => gate.house === house);
  }

  // Why the lights stay in the boot, if there is a reason.
  objection(house) {
    if (house?.type === 'flats') return AT_FLATS;
    const gate = this.gateOf(house);
    if (!gate) return NO_GATE;
    if (gate.isLit) return LIT_ALREADY;
    const { reach } = this.car.dynamics.stance;
    const [sin, cos] = [Math.sin(this.car.yaw), Math.cos(this.car.yaw)];
    const isUnderCar = ({ x, z }) => {
      const [dx, dz] = [x - this.car.x, z - this.car.z];
      const along = dx * sin + dz * cos;
      return Math.abs(dx * cos - dz * sin) < reach.aside + TREE.radius && along < reach.front + TREE.radius && along > -reach.back - TREE.radius;
    };
    return gate.posts.some(isUnderCar) ? IN_THE_WAY : null;
  }

  begin(id) {
    if (this.work) this.finishWork();
    const { housesHere } = this;
    const house = housesHere.find((near) => ![NO_GATE, LIT_ALREADY].includes(this.objection(near))) ?? housesHere[0];
    const objection = this.objection(house);
    if (objection) {
      this.game.say(...objection, LINE_STAYS);
      return;
    }
    const gate = this.gateOf(house);
    this.purse.take(id);
    const already = this.litHouses.length;
    gate.isLit = true;
    remember('gates', this.litHouses.map((lit) => lit.id));
    this.dress(gate);
    gate.model.visible = gate.bulbs.visible = false;
    this.makeSolid(gate);
    this.work = { gate, clock: 0, standing: 0, viewpoint: this.viewpointOf(gate) };
    this.game.say(...(already ? WORKING[(already - 1) % WORKING.length] : FIRST), LIT.after + LIT.seconds);
  }

  get attraction() {
    if (!this.work) return null;
    const { gate, viewpoint } = this.work;
    return Object.assign(gate.middle.clone().setY(gate.middle.y - CABLE.tiedAt + CABLE.sag + ADMIRED.above), { size: ADMIRED.size, viewpoint });
  }

  // The first place outside from which neither a tree nor the car is in the way.
  viewpointOf({ house: { gate, yard }, middle }) {
    const { away, angles, height, clear, fromCar } = VIEWPOINT;
    const outwards = Math.atan2(gate.x - yard.x, gate.z - yard.z);
    const near = obstacles.filter(({ kind, x, z }) => kind !== 'fence' && kind !== 'brush' && Math.hypot(x - middle.x, z - middle.z) < 20);
    const isBlocked = (from) => [0, 0.2, 0.4, 0.6].some((t) => {
      const [x, z] = [from.x + (middle.x - from.x) * t, from.z + (middle.z - from.z) * t];
      return Math.hypot(x - this.car.x, z - this.car.z) < fromCar || near.some((o) => distanceToObstacle(o, x, z) < clear);
    });
    for (const distance of away) {
      for (const angle of angles) {
        const from = { x: middle.x + Math.sin(outwards + angle) * distance, z: middle.z + Math.cos(outwards + angle) * distance };
        if (!isBlocked(from)) return new THREE.Vector3(from.x, groundHeight(from.x, from.z) + height, from.z);
      }
    }
    return null;
  }

  // The cable goes up round one spruce, across, and down round the other.
  dress(gate) {
    const { posts, ties: [left, right], index } = gate;
    const random = makeRandom(index + 7);
    const wires = new WireSet(CABLE.thickness);
    const bulbs = [];
    const roundTree = (post) => this.roundTree.map((p) => p.clone().applyMatrix4(standingTree(post).multiply(new THREE.Matrix4().makeScale(1 / TREE.scale, 1 / TREE.scale, 1 / TREE.scale))));
    const wind = (string, tie) => string.forEach((at, i) => {
      bulbs.push({ at, size: BULB.onTree, tree: true });
      const next = string[i + 1] ?? tie;
      if (next && next.distanceTo(at) < 1.6) wires.span(at, next, 0.06, 4);
    });
    wind(roundTree(posts[0]).reverse(), left);
    gate.across = wires.span(left, right, CABLE.sag, CABLE.steps);
    for (let i = 0; i < CABLE.bulbs; i++) {
      const t = (i + 0.5) / CABLE.bulbs;
      const at = left.clone().lerp(right, t);
      at.y -= CABLE.sag * 4 * t * (1 - t) + CABLE.hangs;
      bulbs.push({ at, size: BULB.onCable });
    }
    wind(roundTree(posts[1]), null);
    wires.span(right, roundTree(posts[1])[0], 0.05, 4);

    gate.wires = wires;
    gate.bulbs = this.shine(bulbs, index, random);
    gate.model = new THREE.Group().add(wires.build(this.resolution), gate.bulbs);
    this.scene.add(gate.model);
    const kit = new Kit();
    for (const { x, z } of posts) kit.setFrame(x, groundHeight(x, z), z, 0).mound(0, 0, 0.62, 0.15);
    gate.mounds = kit.finish(this.scene, this.materials);
  }

  shine(bulbs, index, random) {
    const geometry = this.bulbs.geometry.clone();
    geometry.setAttribute('bulb', new THREE.InstancedBufferAttribute(new Float32Array(bulbs.flatMap((_, i) => [index, i / bulbs.length, random.range(6, 12)])), 3));
    const mesh = new THREE.InstancedMesh(geometry, this.bulbs.material, bulbs.length);
    bulbs.forEach(({ at, size }, i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(size, size, size).setPosition(at)));
    mesh.layers.set(1);
    return mesh;
  }

  makeSolid({ posts }) {
    for (const { x, z } of posts) {
      const solid = { x, z, r: TREE.radius, kind: 'tree' };
      obstacles.push(solid);
      this.car.grid.add(solid);
    }
  }

  update(dt) {
    if (!this.work) return;
    const { work } = this;
    work.clock += dt;
    TREES_UP.forEach((after, i) => this.raise(i, clamp((work.clock - after) / STANDS_UP_IN, 0, 1)));
    this.stretch(clamp((work.clock - CABLE_UP.after) / CABLE_UP.seconds, 0, 1));
    this.lightUp(clamp((work.clock - LIT.after) / LIT.seconds, 0, 1));
    if (work.clock > LIT.after + LIT.seconds + ADMIRED.seconds) this.work = null;
  }

  // Out of the snow and onto its foot, the way it would fall, backwards.
  raise(i, share) {
    const { gate } = this.work;
    if (share === 0 || i < this.work.standing) return;
    const { tree, standing, visibleAt } = gate.trees[i];
    const { yard, gate: road } = gate.house;
    const axis = new THREE.Vector3(yard.z - road.z, 0, road.x - yard.x).normalize();
    const lean = LIES_AT * (1 - share * share);
    const foot = new THREE.Vector3().setFromMatrixPosition(standing);
    tree.matrix.makeTranslation(...foot.toArray()).multiply(new THREE.Matrix4().makeRotationAxis(axis, lean)).multiply(new THREE.Matrix4().makeTranslation(...foot.clone().negate().toArray())).multiply(standing);
    tree.sphere.center.copy(visibleAt);
    if (share < 1) return;
    tree.matrix.copy(standing);
    this.work.standing = i + 1;
    this.thump(gate.posts[i]);
    this.bakedShadows.changedAt(foot, SHADOW_REACH);
  }

  thump({ x, z }) {
    const y = groundHeight(x, z);
    this.sound.burst({ filter: 'lowpass', from: 240, to: 70, q: 0.7, seconds: 0.22, gain: 0.5 });
    for (let i = 0; i < 26; i++) {
      const angle = Math.random() * Math.PI * 2;
      const high = Math.random() * TREE.height * 0.8;
      const out = 0.3 + 0.7 * (1 - high / TREE.height);
      this.puffs.emit({ x: x + Math.cos(angle) * out, y: y + high, z: z + Math.sin(angle) * out }, { x: Math.cos(angle) * 0.7, y: 0.1, z: Math.sin(angle) * 0.7 }, { size: 0.16, growth: 0.5, life: 1.3, alpha: 0.22, gravity: 0.7 });
    }
  }

  stretch(share) {
    const { gate } = this.work;
    if (share === 0 || this.work.isTied) return;
    gate.model.visible = true;
    const k = smoothstep(0, 1, share);
    const [left, right] = gate.ties;
    gate.wires.hang(gate.across, 'to', { at: left.clone().lerp(right, 0.55 + 0.45 * k).setY(right.y), loose: 1 - k });
    if (share < 1) return;
    gate.wires.hang(gate.across, 'to', { at: right, loose: 0 });
    this.work.isTied = gate.bulbs.visible = true;
    this.sound.creak();
  }

  lightUp(share) {
    const { gate } = this.work;
    if (share === 0 || this.work.isLit) return;
    if (!this.work.isSwitchedOn) {
      this.work.isSwitchedOn = true;
      this.sound.lightSwitch();
      this.lights.moveTo(gate.light, gate.lampAt);
    }
    this.levels.value[gate.index] = share;
    this.lights.setLevel(gate.light, share);
    if (share < 1) return;
    this.work.isLit = true;
    this.admire(gate);
  }

  admire({ house }) {
    const areAllLit = this.litHouses.length === this.gates.length;
    this.surprises.found.add('gate lights');
    if (areAllLit) this.surprises.found.add('every gate');
    this.passenger.perform('joy');
    this.sound.chime();
    this.tellMap();
    const [estonian, english] = SAYS[house.id];
    if (areAllLit) this.game.say(...ALL_LIT, LINE_STAYS);
    else this.game.say(`${house.person}: „${estonian}“`, `“${english}”`, LINE_STAYS);
  }

  finishWork() {
    [0, 1].forEach((i) => this.raise(i, 1));
    this.stretch(1);
    this.lightUp(1);
    this.work = null;
  }
}
