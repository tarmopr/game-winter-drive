import { bogDistance, nearestPool, withBog, withTussocks } from './bogLand.js';
import { clamp, lerp, smoothstep, valueNoise, fbm } from './util.js';

export const WORLD_HALF = 320;
export const FIELD_CELL = 0.5;
export const FIELD_SIZE = (WORLD_HALF * 2) / FIELD_CELL;
const FIELD_REACH = 15;

// Each reaches as far as the nearest road.
export const WELLS = [{ x: -32.5, z: 22.5, yaw: -0.5, reach: 17 }, { x: -168.5, z: -32, yaw: 0, reach: 17 }, { x: 84, z: 178, yaw: 1.2, reach: 19 }];
export const LAKE = { x: 120, z: 44, rx: 54, rz: 43, level: 0.6 };
export const RINK = { x: 149, z: 50, rx: 14, rz: 8.5, yaw: 0.5 };

const MAIN_HALF_WIDTH = 2.9;
const LANE_HALF_WIDTH = 2.1;
const DRIVE_HALF_WIDTH = 1.45;
export const ICE_ROAD_HALF_WIDTH = 3.4;
const JOINS_SHORE_OVER = 14;

const mainPoints = [
  [70, 205], [20, 178], [-18, 130], [-30, 70], [-14, 10], [-26, -50], [-8, -105], [38, -150],
  [100, -176], [165, -150], [212, -95], [222, -20], [206, 50], [214, 115], [185, 172], [130, 205],
];

function catmullRom(points, closed, spacing = 1) {
  const dense = [];
  const count = points.length;
  const at = (i) => (closed ? points[(i + count) % count] : points[clamp(i, 0, count - 1)]);
  const segments = closed ? count : count - 1;
  for (let i = 0; i < segments; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < 64; k++) {
      const t = k / 64;
      const blend = (a) =>
        0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t +
          (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t * t * t);
      dense.push([blend(0), blend(1)]);
    }
  }
  dense.push(closed ? dense[0] : points[count - 1]);

  const samples = [];
  let carried = 0;
  for (let i = 0; i < dense.length - 1; i++) {
    const [ax, az] = dense[i];
    const [bx, bz] = dense[i + 1];
    const length = Math.hypot(bx - ax, bz - az);
    while (carried < length) {
      const t = carried / length;
      samples.push({ x: lerp(ax, bx, t), z: lerp(az, bz, t) });
      carried += spacing;
    }
    carried -= length;
  }
  if (!closed) samples.push({ x: points[count - 1][0], z: points[count - 1][1] });
  return samples;
}

function makeRoad(kind, points, halfWidth, closed = false) {
  return { kind, halfWidth, closed, samples: catmullRom(points, closed) };
}

export const roads = [makeRoad('main', mainPoints, MAIN_HALF_WIDTH, true)];
const mainRoad = roads[0];

export function nearestOnRoad(road, x, z) {
  const { samples } = road;
  let index = 0;
  let nearestSquared = Infinity;
  for (let i = 0; i < samples.length; i++) {
    const squared = (samples[i].x - x) ** 2 + (samples[i].z - z) ** 2;
    if (squared >= nearestSquared) continue;
    nearestSquared = squared;
    index = i;
  }
  const next = samples[road.closed ? (index + 1) % samples.length : Math.min(index + 1, samples.length - 1)];
  const previous = samples[road.closed ? (index - 1 + samples.length) % samples.length : Math.max(index - 1, 0)];
  const length = Math.hypot(next.x - previous.x, next.z - previous.z) || 1;
  const here = samples[index];
  return { distance: Math.sqrt(nearestSquared), index, road, x: here.x, z: here.z, tx: (next.x - previous.x) / length, tz: (next.z - previous.z) / length };
}

function snapToMain([x, z]) {
  const hit = nearestOnRoad(mainRoad, x, z);
  return [hit.x, hit.z];
}

roads.push(
  makeRoad('lane', [snapToMain([-30, 66]), [-72, 62], [-122, 34], [-148, -22], [-124, -72], [-72, -92], snapToMain([-12, -92])], LANE_HALF_WIDTH),
  makeRoad('lane', [snapToMain([-14, 8]), [12, 14], [38, 27], [56, 32]], LANE_HALF_WIDTH),
  makeRoad('lane', [snapToMain([206, 50]), [192, 53], [181, 47]], LANE_HALF_WIDTH),
);

export const houses = [
  { id: 'kuuse', name: 'Kuuse talu', person: 'Leida', x: -39, z: 140, type: 'farm', wall: 'boardV', tint: 0xb98a3a, length: 17, deliver: false },
  { id: 'kase', name: 'Kase talu', person: 'Aino', x: -46, z: 100, type: 'cottage', wall: 'boardH', tint: 0x8c2f24, length: 10, deliver: true },
  { id: 'tamme', name: 'Tamme talu', person: 'Jaan', x: -43, z: 38, type: 'farm', wall: 'log', tint: 0x6b5138, length: 16 },
  { id: 'kauplus', name: 'Kauplus', person: '', x: -36, z: 7, type: 'shop', wall: 'plaster', tint: 0xc9b891, length: 15 },
  { id: 'saare', name: 'Saare talu', person: 'Helgi', x: -39, z: -30, type: 'cottage', wall: 'boardV', tint: 0x4f6b50, length: 11 },
  { id: 'nurme', name: 'Nurme talu', person: 'Kalju', x: -45, z: -64, type: 'farm', wall: 'boardH', tint: 0x7b4a2a, length: 15 },
  { id: 'mae', name: 'Mäe talu', person: 'Evi', x: 4, z: 124, type: 'cottage', wall: 'boardH', tint: 0x6f8590, length: 10.5 },
  { id: 'poldu', name: 'Põllu talu', person: 'Ants', x: -7, z: 88, type: 'farm', wall: 'boardV', tint: 0xa8794a, length: 15 },
  { id: 'kuur', name: 'Kuur', person: '', x: 0, z: 50, type: 'barn', wall: 'log', tint: 0x7a6a58, length: 13 },
  { id: 'korterid', name: 'Kortermaja', person: 'Maie', x: 6, z: -44, type: 'flats', wall: 'brick', tint: 0xcfc8b8, length: 24 },
  { id: 'oja', name: 'Oja talu', person: 'Tiiu', x: 5, z: -84, type: 'cottage', wall: 'boardV', tint: 0xb79a4c, length: 11, deliver: true },
  { id: 'kirik', name: 'Härma kirik', person: '', x: -4, z: -161, type: 'church', wall: 'plaster', tint: 0xdedace, length: 20 },
  { id: 'metsa', name: 'Metsa talu', person: 'Uno', x: 152, z: -124, type: 'farm', wall: 'log', tint: 0x584331, length: 14, deliver: true },
  { id: 'ranna', name: 'Ranna saun', person: 'Kaja', x: 181, z: 65, type: 'sauna', wall: 'log', tint: 0x7d5a3a, length: 8.5, deliver: true },
  { id: 'lounatalu', name: 'Lõuna talu', person: 'Rein', x: 97, z: 187, type: 'farm', wall: 'boardH', tint: 0x9b3a28, length: 17, deliver: true },
  { id: 'jarve', name: 'Järve talu', person: 'Mall', x: 45, z: 14, type: 'cottage', wall: 'boardV', tint: 0x5e7f86, length: 10, deliver: true },
  { id: 'pihla', name: 'Pihla talu', person: 'Sirje', x: -82, z: 78, type: 'cottage', wall: 'boardV', tint: 0xa55a34, length: 11 },
  { id: 'lepa', name: 'Lepa talu', person: 'Heino', x: -108, z: 12, type: 'farm', wall: 'boardH', tint: 0x8a6a35, length: 16, deliver: true },
  { id: 'soo', name: 'Soo talu', person: 'Urmas', x: -167, z: -16, type: 'farm', wall: 'log', tint: 0x66503c, length: 15 },
  { id: 'kivi', name: 'Kivi talu', person: 'Linda', x: -126, z: -96, type: 'cottage', wall: 'boardH', tint: 0x7f8f6a, length: 11, deliver: true },
  { id: 'ait', name: 'Ait', person: '', x: -139, z: 42, type: 'barn', wall: 'boardV', tint: 0x6d3b2b, length: 14 },
  { id: 'vana', name: 'Vana talu', person: 'Õie', x: -78, z: -110, type: 'farm', wall: 'boardV', tint: 0x5a463a, length: 15 },
  { id: 'korts', name: 'Kirikukõrts', person: 'Urmo', x: -17.5, z: -130, type: 'pub', wall: 'log', tint: 0x74492c, length: 15, driveSide: -1 },
  { id: 'rahvamaja', name: 'Rahvamaja', person: 'Milvi', x: 51, z: 180, type: 'hall', wall: 'boardH', tint: 0xf2bd52, length: 18, driveSide: 1 },
  { id: 'sepikoda', name: 'Sepikoda', person: 'Hilja', x: -4, z: 172, type: 'smithy', wall: 'plaster', tint: 0x8f8a80, length: 6.6, driveSide: 1 },
];

// Where somebody has left a slipper on the windowsill for the elves, in the light of the candles.
export const SLIPPER_HOUSES = ['kuuse', 'tamme', 'saare', 'nurme', 'poldu', 'pihla', 'soo', 'vana'];

export function nearestRoad(x, z, kinds = ['main', 'lane']) {
  return roads
    .filter((road) => kinds.includes(road.kind))
    .map((road) => nearestOnRoad(road, x, z))
    .reduce((best, hit) => (hit.distance - hit.road.halfWidth < best.distance - best.road.halfWidth ? hit : best));
}

const depthByType = { farm: 8, cottage: 7.4, shop: 9, barn: 8, flats: 10.5, church: 9, sauna: 5.5, pub: 8.4, hall: 10, smithy: 7.6 };

for (const house of houses) {
  const hit = nearestRoad(house.x, house.z);
  house.depth = depthByType[house.type];
  house.yaw = Math.atan2(hit.x - house.x, hit.z - house.z);
  if (house.type === 'church') house.yaw += 0.35;
  house.right = { x: Math.cos(house.yaw), z: -Math.sin(house.yaw) };
  house.front = { x: Math.sin(house.yaw), z: Math.cos(house.yaw) };
  const side = house.driveSide ?? (Math.sin(house.x * 3.1 + house.z) > 0 ? 1 : -1);
  house.driveSide = side;
  const offset = side * (house.length / 2 + 3.4);
  house.yard = { x: house.x + house.right.x * offset, z: house.z + house.right.z * offset };
  const gate = nearestRoad(house.yard.x, house.yard.z);
  house.gate = { x: gate.x, z: gate.z, tx: gate.tx, tz: gate.tz, road: gate.road, distance: gate.distance };
  if (house.type !== 'flats' && house.type !== 'church') {
    roads.push(makeRoad('drive', [[gate.x, gate.z], [lerp(gate.x, house.yard.x, 0.5), lerp(gate.z, house.yard.z, 0.5)], [house.yard.x, house.yard.z]], DRIVE_HALF_WIDTH));
  }
}

const [, westernLane, westShoreLane, eastShoreLane] = roads;
const shoreEnd = (lane) => lane.samples.at(-1);
const asPoint = ({ x, z }) => [x, z];
export const iceRoad = makeRoad('ice', [asPoint(shoreEnd(westShoreLane)), [73, 32], [98, 26], [124, 24], [150, 29], [169, 39], asPoint(shoreEnd(eastShoreLane))], ICE_ROAD_HALF_WIDTH);
roads.push(iceRoad);

// "out" metres from the middle of the main road, on the side that turns away from the village.
function outsideMain(index, out) {
  const { samples } = mainRoad;
  const [before, here, after] = [-1, 0, 1].map((step) => samples[(index + step) % samples.length]);
  const length = Math.hypot(after.x - before.x, after.z - before.z);
  return { x: here.x + ((after.z - before.z) / length) * out, z: here.z - ((after.x - before.x) / length) * out };
}

// Nobody ploughs it, and it is never snowed in. It leaves the main road in the forest and comes back to it a little further on.
const groveTrack = makeRoad('track', [[566, 0], [571, 8], [578, 15], [586, 18.5], [594, 15], [601, 8], [606, 0]].map(([index, out]) => asPoint(outsideMain(index, out))), DRIVE_HALF_WIDTH);
roads.push(groveTrack);

const groveMiddle = outsideMain(586, 26);
const roadByGrove = mainRoad.samples[586];
// Local z looks towards the road.
export const GROVE = { ...groveMiddle, yaw: Math.atan2(roadByGrove.x - groveMiddle.x, roadByGrove.z - groveMiddle.z), radius: 10.5, track: groveTrack };
const GROVE_REACH = 40;
const TREES_KEEP_OFF_TRACK = 4.2;

export function isInGrove(x, z) {
  const fromMiddle = Math.hypot(x - GROVE.x, z - GROVE.z);
  return fromMiddle < GROVE.radius || (fromMiddle < GROVE_REACH && nearestOnRoad(groveTrack, x, z).distance < TREES_KEEP_OFF_TRACK);
}

// A big spruce came down here in an old storm, and somebody has moved in under its roots. Local z looks towards the road, and the trunk lies away from it.
const denSpot = outsideMain(532, 9.4);
const roadByDen = mainRoad.samples[532];
export const DEN = { ...denSpot, yaw: Math.atan2(roadByDen.x - denSpot.x, roadByDen.z - denSpot.z) };
const TREES_KEEP_OFF_DEN = { aside: 3.6, behind: 2.2, ahead: 9.4, trunk: { aside: 1.5, behind: 11 } };

function isByDen(x, z) {
  const [dx, dz] = [x - DEN.x, z - DEN.z];
  const aside = Math.abs(dx * Math.cos(DEN.yaw) - dz * Math.sin(DEN.yaw));
  const ahead = dx * Math.sin(DEN.yaw) + dz * Math.cos(DEN.yaw);
  const { trunk } = TREES_KEEP_OFF_DEN;
  return ahead < TREES_KEEP_OFF_DEN.ahead && ((aside < TREES_KEEP_OFF_DEN.aside && ahead > -TREES_KEEP_OFF_DEN.behind) || (aside < trunk.aside && ahead > -trunk.behind));
}

// Hay and timber used to come home this way as soon as the bog could bear a horse. Urmas still marks it with spruce twigs.
const onWesternLane = (index) => asPoint(westernLane.samples[index]);
export const bogTrack = makeRoad('track', [onWesternLane(200), [-158, -59], [-182, -52], [-205, -39], [-219, -20], [-219, -1], [-211, 17], [-195, 30], [-174, 31], [-156, 19], onWesternLane(132)], LANE_HALF_WIDTH);
roads.push(bogTrack);
const BOG_FOREST_REACH = 24;

// The bog, and the forest that one sees from it or drives through on the way there.
export function isByBog(x, z) {
  const beyond = bogDistance(x, z);
  return beyond < BOG_FOREST_REACH || (beyond < Infinity && nearestOnRoad(bogTrack, x, z).distance < BOG_FOREST_REACH);
}

// Out in the field by itself, because of the fire. One drives in at one end of its threshing floor and out at the other.
// Local z runs the way of the main road and through both gates, local x away from the road to where the kiln is.
const byBarn = outsideMain(1002, 17);
export const THRESHING_BARN = {
  ...byBarn, yaw: Math.atan2(mainRoad.samples[1004].x - mainRoad.samples[1000].x, mainRoad.samples[1004].z - mainRoad.samples[1000].z),
  walls: { left: -4.6, right: 13.2, half: 4.2 }, headroom: 3.1,
};
const TREES_KEEP_OFF_BARN = 5;
const BARN_FLOOR_ENDS = 0.5;
const BARN_EAVES = 1;

const [BARN_SIN, BARN_COS] = [Math.sin(THRESHING_BARN.yaw), Math.cos(THRESHING_BARN.yaw)];

// How far it is to the walls. Less than nothing inside.
export function barnDistance(x, z) {
  const [dx, dz] = [x - THRESHING_BARN.x, z - THRESHING_BARN.z];
  const across = dx * BARN_COS - dz * BARN_SIN;
  const { left, right, half } = THRESHING_BARN.walls;
  return Math.max(left - across, across - right, Math.abs(dx * BARN_SIN + dz * BARN_COS) - half);
}

export const isOnThreshingFloor = (x, z) => barnDistance(x, z) < 0;

// How high something may be there. A camera wants to know, and a snowflake.
export const headroomAt = (x, z) => (barnDistance(x, z) < BARN_EAVES ? THRESHING_BARN.floor + THRESHING_BARN.headroom : Infinity);

const throughBarn = (along) => [THRESHING_BARN.x + Math.sin(THRESHING_BARN.yaw) * along, THRESHING_BARN.z + Math.cos(THRESHING_BARN.yaw) * along];
const onBarnTrack = ([index, out]) => asPoint(outsideMain(index, out));
const barnTrack = makeRoad('track', [...[[954, 0], [963, 4.5], [975, 12]].map(onBarnTrack), ...[-13, -6, 6, 13].map(throughBarn), ...[[1029, 12], [1041, 4.5], [1050, 0]].map(onBarnTrack)], DRIVE_HALF_WIDTH);
roads.push(barnTrack);

const isByBarn = (x, z) => barnDistance(x, z) < TREES_KEEP_OFF_BARN || (barnDistance(x, z) < GROVE_REACH && nearestOnRoad(barnTrack, x, z).distance < TREES_KEEP_OFF_TRACK);

// Out in the open, where there is room for whoever it belongs to. Local z runs to the road.
const facingRoad = (x, z) => {
  const road = nearestRoad(x, z);
  return { x, z, yaw: Math.atan2(road.x - x, road.z - z) };
};
export const GIANTS_STONE = facingRoad(164, 208);
export const WITCHES_WELL = facingRoad(-134.6, -40.2);

// Where the forest leaves room for something else.
export const isKeptClear = (x, z) => isInGrove(x, z) || isByDen(x, z) || isByBog(x, z) || isByBarn(x, z);

export const deliveries = houses.filter((house) => house.deliver);
export const sauna = houses.find((house) => house.type === 'sauna');

// Local z runs out along the jetty, from the shore to the far end of the opening.
export const ICE_HOLE = { x: 167.2, z: 57.6, yaw: Math.atan2(-0.947, -0.32), halfWidth: 0.85, halfLength: 1.25, water: LAKE.level - 0.16, jettyStart: -4.9, jettyHalfWidth: 0.62, deck: LAKE.level + 0.34 };

export function besideIceHole(across, along) {
  const sin = Math.sin(ICE_HOLE.yaw);
  const cos = Math.cos(ICE_HOLE.yaw);
  return [ICE_HOLE.x + cos * across + sin * along, ICE_HOLE.z - sin * across + cos * along];
}

function iceHoleDistance(x, z) {
  const sin = Math.sin(ICE_HOLE.yaw);
  const cos = Math.cos(ICE_HOLE.yaw);
  const dx = x - ICE_HOLE.x;
  const dz = z - ICE_HOLE.z;
  return Math.max(Math.abs(dx * cos - dz * sin) - ICE_HOLE.halfWidth, Math.abs(dx * sin + dz * cos) - ICE_HOLE.halfLength);
}

const besideSauna = ([right, front]) => [sauna.x + sauna.right.x * right + sauna.front.x * front, sauna.z + sauna.right.z * right + sauna.front.z * front];
export const saunaPath = catmullRom([
  ...[[-2.7, 0.3], [-4.7, 0.6], [-5.6, 2.0], [-4.9, 3.9], [-1.5, 4.5], [3.5, 4.3]].map(besideSauna),
  besideIceHole(0, ICE_HOLE.jettyStart - 0.6), besideIceHole(0, -ICE_HOLE.halfLength - 0.15),
], false, 0.25);

export function saunaPathDistance(x, z) {
  if (Math.abs(x - 177) > 14 || Math.abs(z - 62) > 10) return Infinity;
  return saunaPath.reduce((nearest, p) => Math.min(nearest, Math.hypot(p.x - x, p.z - z)), Infinity);
}

deliveries.forEach((house, index) => { house.deliveryIndex = index; });
houses.forEach((house, index) => { house.lightGroup = deliveries.length + index; });

// Asked a million times while the village is built. Chrome keeps giving up on fast code that reads numbers out of small objects, so here they are bare.
const [LAKE_X, LAKE_Z, LAKE_RX, LAKE_RZ, LAKE_LEVEL] = [LAKE.x, LAKE.z, LAKE.rx, LAKE.rz, LAKE.level];

export function lakeDistance(x, z) {
  const dx = x - LAKE_X;
  const dz = z - LAKE_Z;
  const angle = Math.atan2(dz, dx);
  const wobble = 1 + 0.09 * Math.sin(angle * 3 + 0.6) + 0.06 * Math.sin(angle * 5 + 2.1);
  const r = Math.hypot(dx / LAKE_RX, dz / LAKE_RZ) / wobble;
  return (r - 1) * 46;
}

export function rinkDistance(x, z) {
  const dx = x - RINK.x;
  const dz = z - RINK.z;
  const c = Math.cos(RINK.yaw);
  const s = Math.sin(RINK.yaw);
  const px = Math.abs(dx * c + dz * s) / RINK.rx;
  const pz = Math.abs(-dx * s + dz * c) / RINK.rz;
  return (Math.pow(px ** 4 + pz ** 4, 0.25) - 1) * RINK.rz;
}

function hills(x, z) {
  const church = 5.5 * Math.exp(-(((x + 4) / 62) ** 2 + ((z + 158) / 48) ** 2));
  const rolling = 5.2 * fbm(x / 170 + 3.1, z / 170 - 1.7, 3) + 1.4 * fbm(x / 47, z / 47, 2);
  const natural = withBog(x, z, 3.6 + rolling + church + 2.5 * smoothstep(150, 320, Math.hypot(x, z)));
  const shore = lakeDistance(x, z);
  const bowl = lerp(LAKE_LEVEL, LAKE_LEVEL + 1.1, smoothstep(0, 5, shore));
  return lerp(bowl, natural, smoothstep(1, 46, shore));
}

// The level ground around each house: x, z, height, radius.
const PAD_FIGURES = 4;
const [PAD_LEVEL, PAD_ENDS] = [1, 13];
const padOf = ({ x, z, length, depth }) => [x, z, hills(x, z), Math.hypot(length, depth) / 2];
const barnPad = { x: THRESHING_BARN.x, z: THRESHING_BARN.z, length: THRESHING_BARN.walls.half * 2, depth: THRESHING_BARN.walls.right };
const pads = Float64Array.from([...houses, barnPad].flatMap(padOf));

function groundWithPads(x, z) {
  let y = hills(x, z);
  for (let i = 0; i < pads.length; i += PAD_FIGURES) {
    const dx = x - pads[i];
    const dz = z - pads[i + 1];
    const radius = pads[i + 3];
    const ends = radius + PAD_ENDS;
    if (dx * dx + dz * dz < ends * ends) y = lerp(pads[i + 2], y, smoothstep(radius + PAD_LEVEL, ends, Math.hypot(dx, dz)));
  }
  return y;
}

function smoothProfile(heights, closed, radius) {
  const n = heights.length;
  return heights.map((_, i) => {
    let sum = 0;
    let weight = 0;
    for (let k = -radius; k <= radius; k++) {
      const j = closed ? (i + k + n) % n : clamp(i + k, 0, n - 1);
      const w = 1 + Math.cos((Math.PI * k) / (radius + 1));
      sum += heights[j] * w;
      weight += w;
    }
    return sum / weight;
  });
}

const SMOOTHED_OVER = { main: 22, lane: 22, ice: 22, track: 9, drive: 4 };
for (const road of roads) {
  const raw = road.samples.map((s) => groundWithPads(s.x, s.z));
  const smooth = smoothProfile(raw, road.closed, SMOOTHED_OVER[road.kind]);
  road.samples.forEach((s, i) => { s.y = smooth[i]; });
}

function pinEnd(road, fromStart, y, blend) {
  const samples = fromStart ? road.samples : [...road.samples].reverse();
  const delta = y - samples[0].y;
  samples.forEach((s, i) => { s.y += delta * (1 - smoothstep(0, blend, i)); });
}

const heightOnMain = (s) => mainRoad.samples[nearestOnRoad(mainRoad, s.x, s.z).index].y;
for (const road of roads.filter((r) => r.kind === 'lane')) {
  pinEnd(road, true, heightOnMain(road.samples[0]), 26);
  const last = road.samples[road.samples.length - 1];
  if (nearestOnRoad(mainRoad, last.x, last.z).distance < 1.5) pinEnd(road, false, heightOnMain(last), 26);
}
for (const track of [groveTrack, barnTrack]) for (const fromStart of [true, false]) pinEnd(track, fromStart, heightOnMain(track.samples.at(fromStart ? 0 : -1)), JOINS_SHORE_OVER);
THRESHING_BARN.floor = barnTrack.samples[nearestOnRoad(barnTrack, THRESHING_BARN.x, THRESHING_BARN.z).index].y;
for (const fromStart of [true, false]) {
  const { x, z } = bogTrack.samples.at(fromStart ? 0 : -1);
  pinEnd(bogTrack, fromStart, westernLane.samples[nearestOnRoad(westernLane, x, z).index].y, JOINS_SHORE_OVER);
}
pinEnd(iceRoad, true, shoreEnd(westShoreLane).y, JOINS_SHORE_OVER);
pinEnd(iceRoad, false, shoreEnd(eastShoreLane).y, JOINS_SHORE_OVER);
for (const house of houses) {
  const drive = roads.find((r) => r.kind === 'drive' && Math.hypot(r.samples[0].x - house.gate.x, r.samples[0].z - house.gate.z) < 0.01);
  if (!drive) continue;
  const parent = nearestOnRoad(house.gate.road, house.gate.x, house.gate.z);
  pinEnd(drive, true, house.gate.road.samples[parent.index].y, drive.samples.length);
}

const cellCount = FIELD_SIZE * FIELD_SIZE;
const edgeField = new Float32Array(cellCount).fill(FIELD_REACH);
const lateralField = new Float32Array(cellCount).fill(FIELD_REACH);
const heightSum = new Float32Array(cellCount);
const heightWeight = new Float32Array(cellCount);
const widthField = new Float32Array(cellCount).fill(2);
const ownerField = new Int16Array(cellCount).fill(-1);
const rivalField = new Float32Array(cellCount).fill(FIELD_REACH);

function rasterizeRoad(road, roadIndex) {
  const edge = new Map();
  const samples = road.samples;
  const last = road.closed ? samples.length : samples.length - 1;
  const step = 2;
  for (let i = 0; i < last; i += step) {
    const a = samples[i];
    const b = samples[road.closed ? (i + step) % samples.length : Math.min(i + step, samples.length - 1)];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const lengthSquared = abx * abx + abz * abz || 1;
    const reach = FIELD_REACH;
    const x0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - reach + WORLD_HALF) / FIELD_CELL));
    const x1 = Math.min(FIELD_SIZE - 1, Math.ceil((Math.max(a.x, b.x) + reach + WORLD_HALF) / FIELD_CELL));
    const z0 = Math.max(0, Math.floor((Math.min(a.z, b.z) - reach + WORLD_HALF) / FIELD_CELL));
    const z1 = Math.min(FIELD_SIZE - 1, Math.ceil((Math.max(a.z, b.z) + reach + WORLD_HALF) / FIELD_CELL));
    for (let iz = z0; iz <= z1; iz++) {
      const z = (iz + 0.5) * FIELD_CELL - WORLD_HALF;
      for (let ix = x0; ix <= x1; ix++) {
        const x = (ix + 0.5) * FIELD_CELL - WORLD_HALF;
        const t = clamp(((x - a.x) * abx + (z - a.z) * abz) / lengthSquared, 0, 1);
        const distance = Math.hypot(x - a.x - abx * t, z - a.z - abz * t);
        if (distance >= reach) continue;
        const cell = iz * FIELD_SIZE + ix;
        const known = edge.get(cell);
        if (known === undefined || distance < known.d) edge.set(cell, { d: distance, y: lerp(a.y, b.y, t) });
      }
    }
  }
  for (const [cell, { d, y }] of edge) {
    const e = d - road.halfWidth;
    const weight = 1 / (Math.max(e, 0) + 0.25) ** 3;
    heightSum[cell] += y * weight;
    heightWeight[cell] += weight;
    if (e < edgeField[cell]) {
      rivalField[cell] = edgeField[cell];
      edgeField[cell] = e;
      lateralField[cell] = d;
      widthField[cell] = road.halfWidth;
      ownerField[cell] = roadIndex;
    } else if (e < rivalField[cell]) {
      rivalField[cell] = e;
    }
  }
}
roads.forEach(rasterizeRoad);

const ruts = new Float32Array(cellCount);
for (let i = 0; i < cellCount; i++) ruts[i] = smoothstep(0.2, 3.5, rivalField[i]);
roads.forEach((road, roadIndex) => {
  if (road.kind !== 'drive') return;
  const end = road.samples[road.samples.length - 1];
  const cx = Math.floor((end.x + WORLD_HALF) / FIELD_CELL);
  const cz = Math.floor((end.z + WORLD_HALF) / FIELD_CELL);
  const reach = Math.ceil(6 / FIELD_CELL);
  for (let iz = cz - reach; iz <= cz + reach; iz++) {
    for (let ix = cx - reach; ix <= cx + reach; ix++) {
      const cell = iz * FIELD_SIZE + ix;
      if (ownerField[cell] === roadIndex) ruts[cell] *= smoothstep(1.5, 5.5, Math.hypot(ix - cx, iz - cz) * FIELD_CELL);
    }
  }
});

function bilinear(field, x, z) {
  const fx = clamp((x + WORLD_HALF) / FIELD_CELL - 0.5, 0, FIELD_SIZE - 1.001);
  const fz = clamp((z + WORLD_HALF) / FIELD_CELL - 0.5, 0, FIELD_SIZE - 1.001);
  const ix = Math.floor(fx);
  const iz = Math.floor(fz);
  const tx = fx - ix;
  const tz = fz - iz;
  const i = iz * FIELD_SIZE + ix;
  return lerp(lerp(field[i], field[i + 1], tx), lerp(field[i + FIELD_SIZE], field[i + FIELD_SIZE + 1], tx), tz);
}

const roadHeight = new Float32Array(cellCount);
for (let i = 0; i < cellCount; i++) roadHeight[i] = heightWeight[i] > 0 ? heightSum[i] / heightWeight[i] : NaN;

export const roadEdge = (x, z) => bilinear(edgeField, x, z);
export const roadHalfWidthAt = (x, z) => bilinear(widthField, x, z);

const RUT_CENTRES = [0.74, 2.16];
function rutDepth(lateral, halfWidth) {
  let depth = Math.exp(-(((lateral - RUT_CENTRES[0]) / 0.2) ** 2));
  if (halfWidth > 2.5) depth += 0.7 * Math.exp(-(((lateral - RUT_CENTRES[1]) / 0.22) ** 2));
  return depth;
}

export function groundHeight(x, z) {
  const toBarn = barnDistance(x, z);
  if (toBarn > BARN_FLOOR_ENDS) return openGroundHeight(x, z);
  if (toBarn < 0) return THRESHING_BARN.floor;
  return lerp(THRESHING_BARN.floor, openGroundHeight(x, z), smoothstep(0, BARN_FLOOR_ENDS, toBarn));
}

function openGroundHeight(x, z) {
  const e = roadEdge(x, z);
  let y = groundWithPads(x, z);
  const lake = lakeDistance(x, z);
  const openGround = smoothstep(0.3, 2.2, e);
  let bankOnIce = 0;
  if (lake > 0) y += openGround * (0.16 + 0.12 * valueNoise(x / 3.1, z / 3.1) + 0.05 * valueNoise(x / 0.9, z / 0.9)) * smoothstep(0, 3, lake);
  y = withTussocks(x, z, y, smoothstep(0.6, 3.5, e));
  if (e < FIELD_REACH - 1) {
    const profile = bilinear(roadHeight, x, z);
    if (Number.isFinite(profile)) {
      const halfWidth = roadHalfWidthAt(x, z);
      const major = smoothstep(1.6, 2.6, halfWidth);
      y = lerp(profile, y, smoothstep(0.2, 11, e));
      const lumps = 0.72 + 0.3 * valueNoise(x / 1.7, z / 1.7) + 0.2 * valueNoise(x / 0.55, z / 0.55);
      const height = lerp(0.2, 0.5, major) * lumps * smoothstep(0.0, 1.6, bilinear(rivalField, x, z));
      const inner = smoothstep(-0.25, 0.55, e);
      const outer = 1 - smoothstep(0.8, 3.0, e);
      y += height * inner * outer;
      if (halfWidth > ICE_ROAD_HALF_WIDTH - 0.3) bankOnIce = height * inner * outer;
      const strength = bilinear(ruts, x, z) * (1 - smoothstep(-0.5, 0.1, e));
      y -= 0.035 * strength * rutDepth(bilinear(lateralField, x, z), halfWidth);
      y += 0.016 * valueNoise(x / 0.45, z / 0.45) * (1 - openGround);
    }
  }
  if (lake < 1.5 && e > 0) y = lerp(LAKE_LEVEL + 0.05 * valueNoise(x / 4, z / 4) - 0.28 * (1 - smoothstep(0.1, 0.9, rinkDistance(x, z))) + bankOnIce, y, smoothstep(-0.6, 1.5, lake));
  if (lake < 1.5) y += 0.3 * Math.exp(-(((rinkDistance(x, z) - 0.9) / 0.55) ** 2)) * (0.7 + 0.4 * valueNoise(x / 0.8, z / 0.8));
  if (lake < 1.5) y -= 0.9 * (1 - smoothstep(0.12, 0.38, iceHoleDistance(x, z)));
  return y - 0.13 * (1 - smoothstep(0.22, 0.62, saunaPathDistance(x, z)));
}

export const ICE_LEVEL = LAKE_LEVEL - 0.05;

export function driveHeight(x, z) {
  const ground = groundHeight(x, z);
  if (rinkDistance(x, z) < 1) return Math.max(ground, ICE_LEVEL);
  const { pool, distance } = nearestPool(x, z);
  return distance < 1 ? Math.max(ground, pool.level) : ground;
}

export const isOnBareIce = (x, z) => rinkDistance(x, z) < 0 || nearestPool(x, z).distance < -0.2;

export function packRoadField() {
  const packed = new Float32Array(cellCount * 4);
  for (let i = 0; i < cellCount; i++) {
    packed[i * 4] = edgeField[i];
    packed[i * 4 + 1] = lateralField[i];
    packed[i * 4 + 2] = ruts[i];
    packed[i * 4 + 3] = widthField[i];
  }
  return packed;
}

const openAreas = [
  { x: -62, z: 5, rx: 118, rz: 172 },
  { x: 100, z: 60, rx: 112, rz: 92 },
  { x: 105, z: 232, rx: 128, rz: 72 },
  { x: -4, z: -158, rx: 36, rz: 36 },
];

export function forestDensity(x, z) {
  let open = 0;
  for (const area of openAreas) {
    const r = Math.hypot((x - area.x) / area.rx, (z - area.z) / area.rz) + 0.13 * valueNoise(x / 26, z / 26);
    open = Math.max(open, 1 - smoothstep(0.92, 1.06, r));
  }
  return 1 - open;
}

export const obstacles = [];
// Kept free of trees for what the village may build one day.
export const clearings = [];

export function isClearOfHouses(x, z, margin) {
  for (const house of houses) {
    const dx = x - house.x;
    const dz = z - house.z;
    const along = Math.abs(dx * house.right.x + dz * house.right.z);
    const across = Math.abs(dx * house.front.x + dz * house.front.z);
    if (along < house.length / 2 + margin && across < house.depth / 2 + margin) return false;
  }
  return true;
}

