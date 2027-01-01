import * as THREE from 'three';
import { SNOW, v3 } from './houseParts.js';
import { solidPost } from './colliders.js';
import { Kit } from './kit.js';
import { GROVE, groundHeight } from './layout.js';
import { GROVE_GROUP, shared, villageMaterial } from './lighting.js';
import { HOLLOW, alongLowLimb, growOldOak, onLimb } from './oldOak.js';
import { Puffs } from './particles.js';
import { Figure, blend, ellipsoid, mix3, step01 } from './sculpt.js';
import { makeRandom, valueNoise } from './util.js';

// Everything as seen from the middle of the clearing, looking towards the road.
const OAK = { x: 2.1, z: -2.9, yaw: -0.42, solid: 1.35 };
const STONE = { x: -1.75, z: 1.75, yaw: 0.35, solid: 0.95, sunk: 0.14 };
export const BOWL = { x: 0.10, y: 0.80, z: 0.10, radius: 0.27, ice: 0.772 };
// A stub of a candle, just inside the hollow.
const CANDLE = { x: -0.04, z: 1.03, foot: 0.62, floor: 0.680, top: 0.83, radius: 0.036, wax: new THREE.Color(0.62, 0.52, 0.36), flame: new THREE.Color(12, 6.4, 2.1) };
const LAMP = { color: [7.6, 4.1, 1.5], radius: 11, at: [0, HOLLOW.y + 0.05, 1.55] };

const NEIGHBOURS = [
  ['linden', 0, 6.6, -6.2, 0.95], ['spruce', 0, -7.2, -4.6, 0.95], ['spruce', 2, 8.6, 0.4, 0.80], ['birch', 1, -8.4, 2.2, 0.92], ['spruce', 1, 0.2, -9.6, 1.05], ['linden', 0, -3.6, -8.6, 0.72], ['spruce', 2, -9.4, -1.4, 0.9],
];

// So much snow is left on the limbs of an oak that has been honked at.
const BARE = 0.12;
const HIDDEN_BY_FOREST_BEYOND = 190;
// What a horn brings down: lumps that fall at once, and a veil that hangs in the air after them.
const AVALANCHE = { waits: 0.35, seconds: 1.9, lumps: 620, veils: 130, capacity: 760 };
const GRANITE = [[0.34, 0.285, 0.26], [0.185, 0.17, 0.17]];
// Grain and the edge of the snow are finer than the mesh.
const granitePars = 'varying vec3 vStone;';
const graniteColor = /* glsl */ `
{
  vec2 side = vec2(vStone.x + vStone.z * 0.63, vStone.y + vStone.z * 0.31), top = vStone.xz;
  float grain = texture2D(uNoise, side * 3.1).b * 0.5 + texture2D(uNoise, top * 3.7).g * 0.5;
  float whiteness = dot(diffuseColor.rgb, vec3(0.333));
  float snow = smoothstep(0.40, 0.52, whiteness + (grain - 0.5) * 0.30);
  vec3 rock = min(diffuseColor.rgb, vec3(0.30)) * mix(0.55, 1.35, smoothstep(0.30, 0.70, grain));
  diffuseColor.rgb = mix(rock, vec3(0.80), snow);
}
`;
const [LICHEN, DEEP_ICE, CLOUDY_ICE, WHITE] = [[0.30, 0.33, 0.22], [0.050, 0.075, 0.095], [0.24, 0.30, 0.35], SNOW.toArray().map((c) => c * 0.8)];

// Ribbons that others have tied, and room for one's own, which goes where the old man can reach.
const CLOTHS = [[0.42, 0.030, 0.028], [0.52, 0.49, 0.42], [0.42, 0.030, 0.028], [0.055, 0.13, 0.34], [0.42, 0.30, 0.10], [0.50, 0.48, 0.44], [0.10, 0.22, 0.09], [0.36, 0.05, 0.10]];
const OLD_RIBBONS = 26;
const OWN_RIBBONS = 14;
export const TIES_AT = 0.535;
const RIBBON = { steps: 14, width: 0.038 };

function stone() {
  const boulder = blend(0.16, ellipsoid(0.05, 0.20, 0, 1.06, 0.66, 0.80), ellipsoid(-0.48, 0.30, -0.14, 0.52, 0.52, 0.56));
  const hollow = ellipsoid(BOWL.x, BOWL.y + 0.10, BOWL.z, BOWL.radius, 0.17, BOWL.radius * 0.92);
  // Split by frost along flat faces, which the weather has rounded since.
  const faces = [
    boulder,
    (p) => p.x * 0.80 + p.y * 0.52 + p.z * 0.30 - 0.86,
    (p) => -p.x * 0.62 + p.y * 0.42 + p.z * 0.66 - 0.80,
    (p) => p.x * 0.30 - p.y * 0.10 + p.z * 0.95 - 0.66,
    (p) => p.y * 0.985 - p.x * 0.10 - 0.80,
  ];
  const cut = blend(0.10, ...faces.map((face) => (p) => -face(p)));
  const split = (p) => -cut(p);
  const worn = (p) => 0.060 * valueNoise(p.x * 2.1 + 30, p.y * 2.6 + p.z * 1.7 + 30) + 0.018 * valueNoise(p.x * 8 + 30, p.y * 9 + p.z * 7 + 30);
  const upwards = (p) => (split(v3(p.x, p.y + 0.05, p.z)) - split(v3(p.x, p.y - 0.05, p.z))) * 10;
  // Nobody sweeps the snow off, and yet the hollow is always clean.
  const swept = (p) => Math.hypot(p.x - BOWL.x, (p.z - BOWL.z) * 1.08) + 0.06 * valueNoise(p.x * 6 + 12, p.z * 6 + 12);
  const lying = (p) => 0.105 * step01(0.34, 0.58, p.y) * step01(0.62, 1.05, upwards(p) + 0.16 * valueNoise(p.x * 5 + 40, p.z * 5 + 40)) * step01(0.33, 0.50, swept(p));
  const shape = (p) => Math.max(split(p) - worn(p) * (1 - 0.7 * step01(0, 0.05, lying(p))) - lying(p), -hollow(p));
  const colour = (p) => {
    const speckled = mix3(GRANITE[0], GRANITE[1], 0.35 + 0.9 * valueNoise(p.x * 7 + 9, p.y * 7 + p.z * 6 + 9));
    const rock = mix3(speckled, LICHEN, step01(0.15, 0.4, valueNoise(p.x * 4 + 70, p.y * 4 + p.z * 3 + 70) ) * 0.8);
    return mix3(rock.map((c) => c * (hollow(p) < 0.015 ? 0.55 : 1)), WHITE, step01(0.004, 0.030, lying(p)));
  };
  return new Figure().sculpt(v3(0, 0.12, 0), shape, colour, { across: 210, down: 150, reach: 1.7 });
}

// What has been left over the years and was not worth stealing.
function smallChange(figure) {
  figure.add(new THREE.CylinderGeometry(BOWL.radius * 0.66, BOWL.radius * 0.60, 0.012, 40), (p) => mix3(DEEP_ICE, CLOUDY_ICE, step01(0.1, 0.6, valueNoise(p.x * 14 + 60, p.z * 14 + 60)) + step01(BOWL.radius * 0.50, BOWL.radius * 0.66, Math.hypot(p.x - BOWL.x, p.z - BOWL.z))), new THREE.Matrix4().makeTranslation(BOWL.x, BOWL.ice - 0.006, BOWL.z));
  const coin = (x, z, turn, tone, radius = 0.017) => figure.add(new THREE.CylinderGeometry(radius, radius, 0.003, 24), tone, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.05 * Math.sin(turn * 5), turn, 0.05 * Math.cos(turn * 7))).setPosition(BOWL.x + x, BOWL.ice + 0.0025, BOWL.z + z));
  const [BRONZE, NICKEL, COPPER] = [[0.42, 0.27, 0.09], [0.46, 0.45, 0.41], [0.36, 0.16, 0.07]];
  coin(-0.085, 0.045, 0.4, BRONZE);
  coin(-0.060, 0.075, 2.1, NICKEL, 0.020);
  coin(0.090, -0.060, 1.2, BRONZE);
  coin(-0.030, -0.095, 3.0, COPPER, 0.014);
  coin(0.045, 0.110, 0.9, NICKEL);
  coin(0.110, 0.030, 1.7, COPPER, 0.014);
  return figure;
}

const ribbonPars = 'attribute vec2 hang; attribute vec3 blows; uniform float uTime;';
const ribbonSways = /* glsl */ `
{
  float gust = sin(uTime * 0.37 + hang.x * 0.2) * 0.5 + 0.5;
  float sway = (0.35 + 0.65 * gust) * sin(uTime * 1.7 + hang.x - hang.y * 2.4);
  transformed += blows * hang.y * hang.y * (0.55 * gust + 0.30 * sway);
}
`;

class Ribbons {
  constructor() {
    this.position = [];
    this.normal = [];
    this.color = [];
    this.hang = [];
    this.blows = [];
    this.index = [];
    this.ends = [];
  }

  vertex(point, normal, color, hang, blows) {
    this.position.push(point.x, point.y, point.z);
    this.normal.push(normal.x, normal.y, normal.z);
    this.color.push(...color);
    this.hang.push(...hang);
    this.blows.push(blows.x, blows.y, blows.z);
    return this.position.length / 3 - 1;
  }

  // Once round the branch, and two ends that hang down.
  tie(t, color, lengths, seed) {
    const { at, along, radius } = alongLowLimb(t);
    const across = v3(along.z, 0, -along.x).normalize();
    const up = v3().crossVectors(along, across).multiplyScalar(-1);
    const still = v3(0, 0, 0);
    const turns = 18;
    const wound = Array.from({ length: turns + 1 }, (_, i) => {
      const turn = (i / turns) * Math.PI * 2;
      const out = across.clone().multiplyScalar(Math.cos(turn)).addScaledVector(up, Math.sin(turn));
      return [-1, 1].map((s) => this.vertex(at.clone().addScaledVector(out, radius * 1.12 + 0.012).addScaledVector(along, s * RIBBON.width * 0.62), out, color, [seed, 0], still));
    });
    this.sew(wound);
    lengths.forEach((length, k) => {
      const side = k ? -1 : 1;
      const from = at.clone().addScaledVector(across, side * (radius * 1.1 + 0.012)).add(v3(0, -radius * 0.25, 0));
      const twist = 0.9 * Math.sin(seed * 3 + k);
      const blows = across.clone().multiplyScalar(0.10).addScaledVector(along, 0.05 * Math.sin(seed));
      const strip = Array.from({ length: RIBBON.steps + 1 }, (_, i) => {
        const down = i / RIBBON.steps;
        const turn = twist * down + 0.5 * k;
        const wide = along.clone().multiplyScalar(Math.cos(turn)).addScaledVector(across, Math.sin(turn));
        const facing = v3().crossVectors(wide, v3(0, 1, 0)).normalize();
        const middle = from.clone().add(v3(0, -length * down, 0)).addScaledVector(across, side * 0.03 * Math.sin(down * 3)).addScaledVector(facing, 0.018 * Math.sin(down * 6 + seed));
        const frayed = i === RIBBON.steps ? 0.012 : 0;
        return [-1, 1].map((s) => this.vertex(middle.clone().addScaledVector(wide, s * RIBBON.width * 0.5).add(v3(0, s * frayed, 0)), facing, color.map((c) => c * (1 - 0.25 * down)), [seed, down], blows));
      });
      this.sew(strip);
    });
    this.ends.push(this.index.length);
  }

  sew(rows) {
    for (let i = 1; i < rows.length; i++) {
      const [[a, b], [c, d]] = [rows[i - 1], rows[i]];
      this.index.push(a, c, b, b, c, d);
    }
  }

  build() {
    const geometry = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['hang', 2], ['blows', 3]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(this[name], size));
    geometry.setIndex(this.index);
    return new THREE.Mesh(geometry, villageMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }, { wrap: 0.5, ambient: 1.2, vertexPars: ribbonPars, vertexPosition: ribbonSways }));
  }
}

function hangRibbons() {
  const random = makeRandom(77);
  const ribbons = new Ribbons();
  for (let i = 0; i < OLD_RIBBONS; i++) {
    const t = 0.30 + 0.56 * ((i + 0.7 * random()) / OLD_RIBBONS);
    const faded = random.range(0.55, 1);
    ribbons.tie(t + (Math.abs(t - TIES_AT) < 0.022 ? 0.03 : 0), CLOTHS[i % CLOTHS.length].map((c) => c * faded + 0.03 * (1 - faded)), [random.range(0.22, 0.52), random.range(0.16, 0.44)], random() * 9);
  }
  for (let i = 0; i < OWN_RIBBONS; i++) ribbons.tie(TIES_AT + 0.016 * (i % 2 ? -1 : 1) * Math.ceil(i / 2), CLOTHS[(i * 3) % CLOTHS.length].map((c) => c * 1.5), [0.46 + 0.05 * Math.sin(i * 5), 0.38 + 0.05 * Math.cos(i * 3)], i * 1.7);
  return ribbons;
}

// A clearing with an oak in it that was old when the church was built, and a stone that is never empty.
export class Grove {
  constructor(scene, materials, lights, vegetation) {
    this.root = new THREE.Group();
    this.root.position.set(GROVE.x, groundHeight(GROVE.x, GROVE.z), GROVE.z);
    this.root.rotation.y = GROVE.yaw;
    this.root.updateMatrixWorld(true);
    this.snowOnLimbs = { value: 1 };
    const kit = new Kit('grove');
    kit.lightGroup = GROVE_GROUP;

    this.oak = growOldOak(vegetation, this.snowOnLimbs);
    this.stand(this.oak, OAK);
    this.stone = stone().build(villageMaterial({ vertexColors: true, roughness: 0.9 }, { wrap: 0.12, vertexPars: granitePars, vertexPosition: 'vStone = position;', fragmentPars: granitePars, fragmentColor: graniteColor }));
    this.stone.add(smallChange(new Figure()).build(villageMaterial({ vertexColors: true, roughness: 0.9 }, { wrap: 0.12 })));
    this.stand(this.stone, STONE);
    const ribbons = hangRibbons();
    this.ribbonEnds = ribbons.ends;
    this.ribbons = ribbons.build();
    this.oak.add(this.ribbons);
    this.root.updateMatrixWorld(true);

    for (const [part, { solid }] of [[this.oak, OAK], [this.stone, STONE]]) {
      const { x, z } = part.getWorldPosition(v3());
      kit.setFrame(x, groundHeight(x, z), z, 0);
      solidPost(kit, 0, 0, solid, 'house');
      kit.mound(0, 0, solid * 1.75, 0.20);
    }
    const at = this.oak.getWorldPosition(v3());
    kit.setFrame(at.x, at.y, at.z, GROVE.yaw + OAK.yaw);
    kit.cylinder('paint', v3(CANDLE.x, CANDLE.foot, CANDLE.z), v3(CANDLE.x, CANDLE.top, CANDLE.z), CANDLE.radius * 1.1, CANDLE.radius, 14, CANDLE.wax);
    kit.blob('paint', CANDLE.x, CANDLE.floor, CANDLE.z, CANDLE.radius * 2.3, 0.022, CANDLE.radius * 2.0, CANDLE.wax, 14);
    kit.blob('glow', CANDLE.x, CANDLE.top + 0.055, CANDLE.z, 0.014, 0.042, 0.014, CANDLE.flame, 10);
    lights.add({ position: kit.toWorld(...LAMP.at).toArray(), color: LAMP.color, radius: LAMP.radius, group: GROVE_GROUP });
    kit.finish(scene, materials);
    scene.add(this.root);
    this.falling = new Puffs(scene, AVALANCHE.capacity);
    this.shedsFor = 0;

    this.neighbours = NEIGHBOURS.map(([, , x, z]) => this.root.localToWorld(v3(x, 0, z)));
    NEIGHBOURS.forEach(([species, variant, , , scale], i) => {
      const at = this.neighbours[i];
      vegetation.place(species, variant, at.x, at.z, scale, {});
      solidPost(kit.setFrame(at.x, 0, at.z, 0), 0, 0, 0.26 * scale, 'tree');
    });
    this.showRibbons(0);
  }

  stand(part, { x, z, yaw, sunk = 0 }) {
    const at = this.root.localToWorld(v3(x, 0, z));
    part.position.set(x, groundHeight(at.x, at.z) - this.root.position.y - sunk, z);
    part.rotation.y = yaw;
    this.root.add(part);
  }

  // How many of one's own hang there besides those of others.
  showRibbons(own) {
    this.ribbons.geometry.setDrawRange(0, this.ribbonEnds[OLD_RIBBONS - 1 + Math.min(own, OWN_RIBBONS)]);
  }

  shed() {
    this.shedsFor = AVALANCHE.seconds + AVALANCHE.waits;
  }

  update(dt, seenFrom) {
    this.root.visible = seenFrom.distanceTo(this.root.position) < HIDDEN_BY_FOREST_BEYOND;
    if (this.shedsFor > 0) {
      this.shedsFor -= dt;
      if (this.shedsFor < AVALANCHE.seconds) this.letGo(dt);
      this.snowOnLimbs.value = Math.max(BARE, this.snowOnLimbs.value - dt / AVALANCHE.seconds);
    }
    this.falling.update(dt);
  }

  gatherSnow() {
    this.snowOnLimbs.value = 1;
  }

  letGo(dt) {
    this.letFall(AVALANCHE.lumps, dt, { spread: 0.35, sinks: 0.4 }, () => ({ size: 0.10 + 0.36 * Math.random() ** 2, growth: 0.45, life: 0.8 + 0.6 * Math.random(), alpha: 1, gravity: 7 }));
    this.letFall(AVALANCHE.veils, dt, { spread: 0.9, sinks: 1.3 }, () => ({ size: 0.8 + 0.9 * Math.random(), growth: 0.8, life: 2.0 + 1.4 * Math.random(), alpha: 0.30, gravity: 0.5 }));
  }

  letFall(amount, dt, { spread, sinks }, looks) {
    const share = (amount * dt) / AVALANCHE.seconds;
    const count = Math.floor(share) + (Math.random() < share % 1 ? 1 : 0);
    const drift = () => (Math.random() - 0.5) * spread;
    for (let i = 0; i < count; i++) {
      const from = this.oak.localToWorld(onLimb(Math.random() ** 1.4, 0.12 + 0.8 * Math.random()).clone().add(v3(drift(), -0.1, drift())));
      this.falling.emit(from, { x: drift(), y: -sinks, z: drift() }, looks());
    }
  }

  set light(level) {
    shared.uGroupLevel.value[GROVE_GROUP] = level;
  }

  groundAt(x, z) {
    const at = this.root.localToWorld(v3(x, 0, z));
    return groundHeight(at.x, at.z) - this.root.position.y;
  }

  // Where the next ribbon is going to hang, in the world.
  get tie() {
    const { at, radius } = alongLowLimb(TIES_AT);
    return this.oak.localToWorld(at.clone().add(v3(0, -radius, 0)));
  }
}
