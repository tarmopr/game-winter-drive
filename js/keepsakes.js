import * as THREE from 'three';
import { Kit } from './kit.js';
import { roads, groundHeight, obstacles, clearings } from './layout.js';
import { shared, KEEPSAKE_GROUP } from './lighting.js';
import { solidBox, solidPost } from './colliders.js';
import { addSignFactory, roadSign } from './props.js';
import { signTexture, SNOW, color, v3 } from './buildings.js';
import { iceLantern } from './iceHole.js';
import { recall, remember } from './storage.js';
import { WireSet } from './wires.js';

const NOTICED_WITHIN = 17;
const BUILT_BEYOND = 45;
const LINE_STAYS = 5.5;
const LOG = color(0x6b5138);
const PLANK = color(0x8a6a44);
const COAL = color(0x111111);
const WARM_BULB = new THREE.Color(13, 7.8, 3.3);
const FLAME = new THREE.Color(11, 6.2, 2.2);

// A spot beside a road: "out" metres from its edge, to the right of the driving direction when positive.
function verge(road, index, out) {
  const { samples, halfWidth } = roads[road];
  const here = samples[index % samples.length];
  const next = samples[(index + 2) % samples.length];
  const length = Math.hypot(next.x - here.x, next.z - here.z);
  const along = { x: (next.x - here.x) / length, z: (next.z - here.z) / length };
  const side = Math.sign(out);
  const across = side * halfWidth + out;
  return { x: here.x - along.z * across, z: here.z + along.x * across, along, toRoad: { x: along.z * side, z: -along.x * side } };
}

const stand = (kit, { x, z }, facing) => kit.setFrame(x, groundHeight(x, z), z, Math.atan2(facing.x, facing.z));

function lanternsAt(spots) {
  return ({ kit, lights, group }) => spots.forEach((spot, i) => {
    kit.setFrame(spot.x, groundHeight(spot.x, spot.z), spot.z, i);
    iceLantern(kit, lights, group);
  });
}

// Children pile these up from snowballs and hide a candle inside.
function snowballLantern(kit, lights, group) {
  const rings = [[0.36, 9], [0.28, 7], [0.19, 5], [0.09, 3]];
  rings.forEach(([radius, count], level) => {
    for (let i = 0; i < count; i++) {
      const around = ((i + (level % 2) / 2) / count) * Math.PI * 2;
      kit.blob('snow', Math.cos(around) * radius, 0.10 + level * 0.165, Math.sin(around) * radius, 0.105, 0.098, 0.105, SNOW, 10);
    }
  });
  kit.blob('snow', 0, 0.76, 0, 0.10, 0.095, 0.10, SNOW, 10);
  for (const [height, radius] of [[0.19, 0.31], [0.35, 0.225], [0.51, 0.135]]) kit.cylinder('glow', v3(0, height - 0.07, 0), v3(0, height + 0.05, 0), radius, radius * 0.86, 16, new THREE.Color(5.2, 2.7, 0.95));
  lights.add({ position: kit.toWorld(0, 0.95, 0).toArray(), color: [6.2, 3.5, 1.35], radius: 10, group });
  solidPost(kit, 0, 0, 0.42, 'soft');
}

function welcome({ kit, lights, group }) {
  for (const [index, out] of [[25, 1.7], [25, -1.7]]) {
    stand(kit, verge(0, index, out), { x: 0, z: 1 });
    snowballLantern(kit, lights, group);
  }
  lanternsAt([verge(0, 28, 1.5), verge(0, 28, -1.5), verge(0, 31, 1.5), verge(0, 31, -1.5)])({ kit, lights, group });
}

function snowHound({ kit }, spot) {
  stand(kit, spot, spot.toRoad);
  kit.mound(0, 0, 0.8, 0.10);
  kit.blob('snow', 0, 0.30, -0.12, 0.30, 0.32, 0.36, SNOW, 22);
  kit.blob('snow', 0, 0.52, 0.06, 0.22, 0.34, 0.22, SNOW, 20);
  kit.blob('snow', 0, 0.90, 0.12, 0.19, 0.17, 0.20, SNOW, 20);
  kit.blob('snow', 0, 0.84, 0.32, 0.105, 0.085, 0.15, SNOW, 16);
  kit.blob('paint', 0, 0.885, 0.455, 0.038, 0.030, 0.026, COAL, 8);
  for (const s of [-1, 1]) {
    kit.blob('snow', s * 0.12, 0.10, 0.24, 0.075, 0.085, 0.13, SNOW, 12);
    kit.blob('paint', s * 0.075, 0.965, 0.275, 0.022, 0.024, 0.016, COAL, 7);
    kit.blob('paint', s * 0.195, 0.84, 0.10, 0.030, 0.17, 0.075, color(0x4b3423), 10);
  }
  kit.cylinder('snow', v3(0, 0.22, -0.42), v3(0.12, 0.48, -0.62), 0.07, 0.03, 9, SNOW);
  const wool = color(0x2c4f7c);
  kit.grid('paint', 24, 8, (u, v) => {
    const around = u * Math.PI * 2;
    const tube = v * Math.PI * 2;
    const r = 0.185 + 0.035 * Math.cos(tube);
    return v3(Math.cos(around) * r, 0.745 + 0.036 * Math.sin(tube), 0.09 + Math.sin(around) * r);
  }, wool, { flip: true });
  kit.box('paint', 0.10, 0.60, 0.275, 0.075, 0.26, 0.03, wool, { tilt: new THREE.Euler(-0.12, 0, 0.16), skipBottom: false });
  solidPost(kit, 0, 0, 0.4, 'soft');
}

function streetLights({ kit, lights, group, wires }, road, indexes) {
  indexes.forEach((index) => {
    const posts = [verge(road, index, 1.9), verge(road, index, -1.9)];
    const tops = posts.map((post) => {
      stand(kit, post, post.toRoad);
      kit.cylinder('pole', v3(0, -0.5, 0), v3(0, 5.7, 0), 0.085, 0.06, 8, LOG);
      kit.blob('snow', 0, 5.72, 0, 0.09, 0.07, 0.09, SNOW, 8);
      kit.mound(0, 0, 0.45, 0.10);
      solidPost(kit, 0, 0, 0.14);
      return kit.toWorld(0, 5.6, 0);
    });
    const [from, to] = tops;
    const sag = 0.75;
    wires.span(from, to, sag, 16);
    kit.setFrame(0, 0, 0, 0);
    kit.chunkKey = `street:${index}`;
    const count = 11;
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const p = from.clone().lerp(to, t).add(v3(0, -sag * 4 * t * (1 - t), 0));
      kit.cylinder('paint', p.clone().add(v3(0, -0.10, 0)), p, 0.02, 0.02, 6, COAL);
      kit.blob('glow', p.x, p.y - 0.145, p.z, 0.048, 0.062, 0.048, WARM_BULB, 8);
    }
    const middle = from.clone().lerp(to, 0.5);
    lights.add({ position: [middle.x, middle.y - sag - 0.4, middle.z], color: [15, 9, 3.9], radius: 15, group });
  });
}

function bullfinch(kit, x, y, z, turn) {
  const forward = v3(Math.sin(turn), 0, Math.cos(turn));
  const at = (ahead, up) => [x + forward.x * ahead, y + up, z + forward.z * ahead];
  kit.blob('paint', ...at(-0.012, 0.078), 0.050, 0.060, 0.056, color(0x6d7680), 12);
  kit.blob('paint', ...at(0.016, 0.070), 0.044, 0.056, 0.044, color(0xd1452f), 12);
  kit.blob('paint', ...at(0.022, 0.140), 0.034, 0.030, 0.034, COAL, 10);
  kit.blob('paint', ...at(0.056, 0.134), 0.011, 0.010, 0.014, COAL, 6);
  kit.cylinder('paint', v3(...at(-0.05, 0.06)), v3(...at(-0.13, 0.03)), 0.018, 0.010, 6, COAL);
}

function birdTable({ kit, lights, group }, spot) {
  stand(kit, spot, spot.toRoad);
  kit.cylinder('paint', v3(0, -0.4, 0), v3(0, 1.32, 0), 0.055, 0.045, 8, LOG);
  kit.mound(0, 0, 0.45, 0.10);
  kit.box('paint', 0, 1.34, 0, 0.74, 0.035, 0.52, PLANK, { skipBottom: false });
  for (const s of [-1, 1]) {
    kit.box('paint', 0, 1.375, s * 0.25, 0.74, 0.05, 0.02, PLANK);
    for (const t of [-1, 1]) kit.box('paint', s * 0.33, 1.56, t * 0.2, 0.03, 0.42, 0.03, LOG);
    kit.box('paint', 0, 1.845, s * 0.17, 0.88, 0.022, 0.42, color(0x7c241f), { tilt: new THREE.Euler(s * 0.52, 0, 0), skipBottom: false });
  }
  kit.grid('snow', 14, 10, (u, v) => {
    const across = v * 2 - 1;
    const edge = Math.sqrt(Math.max(0, Math.min(1, Math.min(u, 1 - u) * 12) * Math.min(1, (1 - Math.abs(across)) * 6)));
    return v3((u - 0.5) * 0.9, 1.955 - Math.abs(across) * 0.20 + 0.085 * edge, -across * 0.37);
  }, SNOW);
  kit.blob('paint', 0.06, 1.362, 0.02, 0.20, 0.022, 0.13, color(0x3a2f22), 10);
  kit.cylinder('paint', v3(0.26, 1.74, 0), v3(0.26, 1.60, 0), 0.004, 0.004, 4, COAL);
  kit.blob('paint', 0.26, 1.56, 0, 0.045, 0.055, 0.045, color(0xe6dcc0), 9);
  bullfinch(kit, -0.20, 1.355, 0.08, 1.2);
  bullfinch(kit, 0.02, 1.355, -0.12, -0.5);
  bullfinch(kit, -0.02, 1.40, 0.255, 2.7);
  bullfinch(kit, 0.10, 2.02, 0.02, 0.3);
  kit.blob('glow', -0.30, 1.72, 0, 0.03, 0.04, 0.03, FLAME, 8);
  lights.add({ position: kit.toWorld(-0.1, 1.72, 0.25).toArray(), color: [2.4, 1.45, 0.62], radius: 6, group });
  solidPost(kit, 0, 0, 0.14);
}

function pawPrint(canvas, x, y, size) {
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  const pad = (dx, dy, rx, ry) => {
    ctx.beginPath();
    ctx.ellipse(x + dx * size, y + dy * size, rx * size, ry * size, 0, 0, 7);
    ctx.fill();
  };
  pad(0, 0.28, 0.36, 0.28);
  for (const [dx, dy] of [[-0.42, -0.10], [-0.16, -0.36], [0.16, -0.36], [0.42, -0.10]]) pad(dx, dy, 0.13, 0.17);
  return canvas;
}

function streetName({ kit, addSign }, spot) {
  const canvas = signTexture(['   MURI TEE'], { w: 1024, h: 230, font: '700 138px "Overpass", "Helvetica Neue", Arial, sans-serif' });
  roadSign(kit, addSign, spot.x, spot.z, -spot.along.x, -spot.along.z, pawPrint(canvas, 165, 112, 100), 2.1, 0.47, 1.9);
}

function snowCastle({ kit, lights, group, addSign }, spot) {
  stand(kit, spot, spot.toRoad);
  const tower = (x, z, radius, height) => {
    kit.cylinder('snow', v3(x, -0.2, z), v3(x, height, z), radius * 1.12, radius, 18, SNOW);
    for (let i = 0; i < 6; i++) {
      const around = (i / 6) * Math.PI * 2;
      kit.blob('snow', x + Math.cos(around) * radius * 0.78, height - 0.02, z + Math.sin(around) * radius * 0.78, radius * 0.33, 0.13, radius * 0.33, SNOW, 10);
    }
    kit.box('glow', x, height * 0.62, z + radius * 1.035, 0.15, 0.24, 0.02, new THREE.Color(5.5, 3.0, 1.1));
  };
  const wall = (x0, z0, x1, z1, height) => kit.grid('snow', 12, 8, (u, v) => {
    const around = v * Math.PI;
    const length = Math.hypot(x1 - x0, z1 - z0);
    const out = Math.cos(around) * 0.24;
    const rise = Math.sin(around) ** 0.4 * height * (1 + 0.05 * Math.sin(u * 17));
    return v3(x0 + (x1 - x0) * u + ((z1 - z0) / length) * out, rise - 0.05, z0 + (z1 - z0) * u - ((x1 - x0) / length) * out);
  }, SNOW);
  wall(-1.5, 0.9, -0.42, 0.9, 0.85);
  wall(0.42, 0.9, 1.5, 0.9, 0.85);
  wall(-1.5, -0.9, -1.5, 0.9, 0.8);
  wall(1.5, 0.9, 1.5, -0.9, 0.8);
  tower(-1.5, 0.9, 0.40, 1.35);
  tower(1.5, 0.9, 0.40, 1.35);
  tower(0, -0.8, 0.62, 1.95);
  kit.cylinder('paint', v3(0, 1.9, -0.8), v3(0, 3.0, -0.8), 0.014, 0.010, 6, LOG);
  const flag = signTexture([''], { w: 256, h: 176, background: '#a3261c', border: false });
  for (const [yaw, z] of [[0, -0.795], [Math.PI, -0.805]]) addSign(pawPrint(flag, 128, 92, 84), kit, 0.27, 2.80, z, 0.52, 0.36, yaw);
  kit.blob('glow', 0, 0.16, 0.35, 0.03, 0.06, 0.03, FLAME, 8);
  lights.add({ position: kit.toWorld(0, 0.75, 1.35).toArray(), color: [6.4, 3.6, 1.4], radius: 9, group });
  solidBox(kit, 0, 0, 2.0, 1.5, 'fence');
}

const BEAM = 3.9;

function villageSwing({ kit, lights, group, hang }, spot) {
  stand(kit, spot, spot.toRoad);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      kit.cylinder('log', v3(s * 1.75, -0.4, t * 1.35), v3(s * 1.55, BEAM + 0.25, -t * 0.10), 0.115, 0.095, 10, LOG);
      kit.mound(s * 1.75, t * 1.35, 0.5, 0.12);
      solidPost(kit, s * 1.72, t * 1.2, 0.2);
    }
    kit.box('paint', s * 1.66, 1.6, 0, 0.09, 0.12, 1.75, LOG, { skipBottom: false });
  }
  kit.cylinder('log', v3(-1.95, BEAM, 0), v3(1.95, BEAM, 0), 0.115, 0.115, 12, LOG);
  kit.snowRidge(v3(-1.9, BEAM + 0.10, 0), v3(1.9, BEAM + 0.10, 0), 0.12, 0.11);
  solidBox(kit, 0, 0, 1.3, 1.1, 'fence');
  const lamp = v3(-1.62, 2.55, 0.42);
  kit.blob('glow', lamp.x, lamp.y, lamp.z, 0.045, 0.075, 0.045, FLAME, 8);
  for (const y of [-0.12, 0.13]) kit.box('paint', lamp.x, lamp.y + y, lamp.z, 0.17, 0.03, 0.17, COAL, { skipBottom: false });
  lights.add({ position: kit.toWorld(lamp.x + 0.2, lamp.y, lamp.z + 0.5).toArray(), color: [8.4, 5.0, 2.1], radius: 12, group });

  const place = kit.toWorld(0, BEAM, 0);
  hang(place, Math.atan2(spot.toRoad.x, spot.toRoad.z), (seat) => {
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) seat.cylinder('paint', v3(s * 1.2, 0, t * 0.08), v3(s * 1.2, -3.35, t * 0.52), 0.045, 0.045, 8, PLANK);
      seat.box('paint', s * 1.2, -2.45, 0, 0.06, 0.07, 0.95, PLANK, { skipBottom: false });
      seat.box('paint', 0, -2.55, s * 0.47, 2.4, 0.07, 0.06, PLANK, { skipBottom: false });
    }
    for (let i = 0; i < 5; i++) seat.box('paint', 0, -3.36, (i - 2) * 0.21, 2.55, 0.05, 0.185, PLANK, { skipBottom: false });
    seat.grid('snow', 16, 6, (u, v) => v3((u - 0.5) * 2.4, -3.33 + 0.11 * Math.sqrt(Math.max(0, Math.min(1, Math.min(u, 1 - u) * 14)) * Math.max(0, 1 - (v * 2 - 1) ** 2)), (0.5 - v) * 0.95), SNOW);
  });
}

const swingSpot = verge(1, 176, 9);
const castleSpot = { x: -10, z: -48.5, toRoad: { x: -1, z: 0.05 } };
const feederSpot = verge(0, 205, 2.6);
const signSpot = verge(1, 12, 1.9);
const HOUND_SPOT = { x: -7.6, z: -35.2, toRoad: { x: -0.93, z: 0.36 } };

// One for each finished round, in this order, and they stay for good.
const KEEPSAKES = [
  {
    find: 'lanterns by the sign', at: verge(0, 26, 1.6), build: welcome,
    rumour: 'Somebody has lit a few flames by the village sign.',
    line: ['Lumelaternad. Muri tunneb, et teda oodati.', 'Snow lanterns. Muri feels expected.'],
  },
  {
    find: 'snow hound', at: HOUND_SPOT, build: (tools) => snowHound(tools, HOUND_SPOT),
    rumour: 'They say the snowman is not alone any more.',
    line: ['Lumememm sai koera. Muri arvates on sarnasus juhuslik.', 'The snowman has got a dog. Muri sees no likeness.'],
  },
  {
    find: 'street lights', at: verge(0, 214, 0.1), build: (tools) => streetLights(tools, 0, [208, 216, 224]),
    rumour: 'Something bright is hanging by the shop.',
    line: ['Poe-Vello riputas tuled üles. Kolm pirni jäid üle.', 'Vello has put up the lights. He had three bulbs left over.'],
  },
  {
    find: 'bird table', at: feederSpot, build: (tools) => birdTable(tools, feederSpot),
    rumour: 'A new place to eat has opened along the main road. Very small tables.',
    line: ['Leevikesed. Kui pekk on väljas, siis keegi ei maga.', 'Bullfinches. Nobody sleeps while there is lard about.'],
  },
  {
    find: 'muri road', at: signSpot, build: (tools) => streetName(tools, signSpot),
    rumour: 'One of the roads has been given a name.',
    line: ['Muri tee! Muri nõuab nüüd eesõigust.', 'Muri Road! Muri now insists on right of way.'],
  },
  {
    find: 'snow castle', at: castleSpot, build: (tools) => snowCastle(tools, castleSpot),
    rumour: 'The children at the flats have been very busy with shovels.',
    line: ['Lumekindlus. Sissepääs üks kommikott.', 'A snow castle. Entry costs one bag of sweets.'],
  },
  {
    find: 'lanterns by the lake', at: verge(3, 12, 1.4), build: lanternsAt([5, 9, 13, 17, 21].flatMap((index) => [verge(3, index, 1.0), verge(3, index, -1.0)])),
    rumour: 'The way down to the ice road glows at night.',
    line: ['Tuled kuni jääni välja. Haug palus hämaramat valgust.', 'Lights all the way to the ice. The pike has asked for dimmer ones.'],
  },
  {
    find: 'village swing', at: swingSpot, build: (tools) => villageSwing(tools, swingSpot),
    rumour: 'Somebody in the west has built something very large out of logs.',
    line: ['Külakiik! Talvel ehitatud, sest suvel ei olnud aega.', 'A village swing! Built in winter, because summer was too busy.'],
  },
];

// What the village has put up because somebody kept coming by.
export class Keepsakes {
  constructor(scene, materials, lights, resolution) {
    this.rounds = recall('rounds') ?? (recall('best') ? 1 : 0);
    this.clock = 0;
    this.seats = [];
    this.items = KEEPSAKES.map((keepsake, i) => this.prepare(keepsake, i, scene, materials, lights, resolution));
    this.items.slice(0, this.rounds).forEach((item) => this.putUp(item));
  }

  // Everything is built at the start, since lamps cannot be added to the village later.
  prepare(keepsake, i, scene, materials, lights, resolution) {
    const root = new THREE.Group();
    const kit = new Kit();
    const wires = new WireSet(0.016);
    const group = KEEPSAKE_GROUP + i;
    kit.lightGroup = group;
    const ownFrom = obstacles.length;
    const hang = (place, yaw, build) => {
      const seat = new Kit().setFrame(0, 0, 0, 0);
      build(seat);
      const model = new THREE.Group();
      seat.finish(model, materials);
      model.position.copy(place);
      model.rotation.y = yaw;
      root.add(model);
      this.seats.push(model);
    };
    keepsake.build({ kit, lights, group, wires, addSign: addSignFactory(root), hang });
    const solids = obstacles.splice(ownFrom);
    clearings.push(...solids);
    kit.finish(root, materials);
    if (wires.position.length) root.add(wires.build(resolution));
    root.visible = false;
    shared.uGroupLevel.value[group] = 0;
    scene.add(root);
    return { ...keepsake, root, group, solids, isUp: false };
  }

  putUp(item, grid = null) {
    item.isUp = true;
    item.root.visible = true;
    shared.uGroupLevel.value[item.group] = 1;
    obstacles.push(...item.solids);
    if (grid) for (const solid of item.solids) grid.add(solid);
  }

  // By the next evening the work is done, whoever may be looking.
  finishBuilding(grid) {
    for (const item of this.items.slice(0, this.rounds)) if (!item.isUp) this.putUp(item, grid);
  }

  // Returns what people say about the newest one.
  roundFinished() {
    this.rounds++;
    remember('rounds', this.rounds);
    return this.items[this.rounds - 1]?.rumour ?? null;
  }

  get standing() {
    return this.items.filter(({ isUp }) => isUp);
  }

  placeOf(find) {
    const item = this.items.find((other) => other.find === find);
    return item ? new THREE.Vector3(item.at.x, groundHeight(item.at.x, item.at.z) + 1.2, item.at.z) : null;
  }

  update(dt, { physics: car, game, album, surprises }) {
    this.clock += dt;
    for (const seat of this.seats) seat.rotation.x = 0.055 * Math.sin(this.clock * 1.35);
    for (const item of this.items.slice(0, this.rounds)) {
      const away = Math.hypot(car.x - item.at.x, car.z - item.at.z);
      if (!item.isUp && away > BUILT_BEYOND) this.putUp(item, car.grid);
      if (!item.isUp || away > NOTICED_WITHIN || game.isTalking || album.found.has(item.find)) continue;
      surprises.found.add(item.find);
      game.say(...item.line, LINE_STAYS);
    }
  }
}
