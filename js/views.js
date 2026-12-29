import * as THREE from 'three';
import { roads, houses, groundHeight, besideIceHole, RINK } from './layout.js';
import { shared } from './lighting.js';

const main = roads[0].samples;
const houseOf = (id) => houses.find((house) => house.id === id);

// Counted in metres along the main road, with the right-hand side positive.
export function roadside(index, across = 0) {
  const here = main[index % main.length];
  const next = main[(index + 2) % main.length];
  const length = Math.hypot(next.x - here.x, next.z - here.z);
  const tx = (next.x - here.x) / length;
  const tz = (next.z - here.z) / length;
  return { x: here.x - tz * across, z: here.z + tx * across, heading: Math.atan2(tx, tz) };
}

const above = (height, x, z) => new THREE.Vector3(x, groundHeight(x, z) + height, z);
const overRoad = (height, index, across) => {
  const { x, z } = roadside(index, across);
  return above(height, x, z);
};
const inFrontOf = ({ x, z, right, front }, height, across, out) => above(height, x + right.x * across + front.x * out, z + right.z * across + front.z * out);
const overHole = (height, across, along) => above(height, ...besideIceHole(across, along));
const glide = (from, to) => (share) => from.clone().lerp(to, share);
const still = (point) => () => point;

export const fromCar = (pose, x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(pose.orientation).add(new THREE.Vector3(pose.x, pose.y, pose.z));

// Rides along without the car's own bouncing, so the background stays calm.
export function alongside(pose, x, y, z) {
  const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(pose.orientation).setY(0).normalize();
  const ground = [-6, -3, 0, 3, 6].reduce((sum, ahead) => sum + groundHeight(pose.x + forward.x * ahead, pose.z + forward.z * ahead), 0) / 5;
  return new THREE.Vector3(pose.x + forward.z * x + forward.x * z, ground + y, pose.z - forward.x * x + forward.z * z);
}

const SNOWMAN = { x: -9, z: -36 };
const church = houseOf('kirik');
const shop = houseOf('kauplus');
const litYard = houseOf('kivi');

function crossRoad(wildlife, kind, index, animals) {
  const side = Math.sign(animals[0].across);
  animals.forEach(({ across, along = 0, ...habits }, order) => {
    const { x, z, heading } = roadside(index + along, across);
    wildlife.enter(kind, order, { x, z, heading: heading + (side * Math.PI) / 2, ...habits });
  });
}

export const VIEWS = [
  { name: 'home', home: true },
  {
    name: 'church', fov: 56,
    eye: glide(inFrontOf(church, 1.6, -17, 34), inFrontOf(church, 3.0, -9, 32)),
    aim: still(inFrontOf(church, 8, 0, 0)),
    prepare: ({ nightSky }) => nightSky.shootStar(3.2),
  },
  {
    name: 'doughnuts on the ice', fov: 40, spin: RINK,
    eye: glide(above(1.7, 138, 58), above(2.6, 143, 61)),
    aim: (share, pose) => above(0.8, RINK.x, RINK.z).lerp(fromCar(pose, 0, 0.6, 0), 0.75),
  },
  {
    name: 'ice hole', fov: 44,
    eye: glide(overHole(1.2, 1.5, 6.2), overHole(1.7, 0.2, 5.6)),
    aim: glide(overHole(1.1, 0.4, -3), overHole(1.3, 0.4, -4)),
  },
  {
    name: 'roe deer', fov: 40, park: 474,
    eye: glide(overRoad(1.25, 479, -1.2), overRoad(1.35, 481, -0.8)),
    aim: still(overRoad(0.9, 488, 0.2)),
    prepare: ({ wildlife }) => crossRoad(wildlife, 'deer', 488, [
      { across: 9, delay: 0.3, pace: 6, pauseAt: 1.75, pauseFor: 3.4 },
      { across: 11, along: 3, delay: 2.6, pace: 6.5 },
      { across: 12, along: -1, delay: 5.6, pace: 8 },
    ]),
  },
  {
    name: 'fox', fov: 34,
    eye: glide(overRoad(0.75, 66, 1.8), overRoad(0.85, 67, 1.2)),
    aim: still(overRoad(0.55, 74, -0.3)),
    prepare: ({ wildlife }) => crossRoad(wildlife, 'fox', 74, [{ across: -9, delay: 0.6, pace: 3.4, pauseAt: 3.4, pauseFor: 3 }]),
  },
  {
    name: 'hare', fov: 34, park: 634,
    eye: glide(overRoad(0.75, 639, -0.9), overRoad(0.85, 640, -0.4)),
    aim: still(overRoad(0.4, 645, 0.2)),
    prepare: ({ wildlife }) => {
      const { x, z, heading } = roadside(672, 0.8);
      wildlife.enter('hare', 0, { x, z, heading: heading + Math.PI, delay: 0.3, pace: 9, pauseAt: 3.2, pauseFor: 3.2, alongRoad: true });
    },
  },
  {
    name: 'rooftops', fov: 50,
    eye: glide(overRoad(17, 104, 2), overRoad(12, 138, 1)),
    aim: glide(overRoad(3, 190, 0), overRoad(2, 214, 0)),
  },
  {
    name: 'snowman', fov: 36,
    eye: glide(above(0.95, SNOWMAN.x - 3.6, SNOWMAN.z - 0.6), above(1.25, SNOWMAN.x - 3.0, SNOWMAN.z + 2.4)),
    aim: still(above(1.1, SNOWMAN.x, SNOWMAN.z)),
  },
  {
    name: 'passing by', fov: 44, drive: { from: 122, speed: 11 },
    eye: glide(overRoad(0.8, 170, -3.6), overRoad(1.0, 171, -3.4)),
    aim: (share, pose) => fromCar(pose, 0, 0.8, 0),
  },
  {
    name: 'leading the car', fov: 46, drive: { from: 566, speed: 12 },
    eye: (share, pose) => alongside(pose, 2.6 - share * 0.9, 1.15 + share * 0.5, 7.6 - share * 1.2),
    aim: (share, pose) => alongside(pose, 0, 0.85, 0),
  },
  {
    name: 'Muri', fov: 30, park: 181,
    eye: (share, pose) => fromCar(pose, -2.7 + share * 0.3, 1.25, 3.0 - share * 0.9),
    aim: (share, pose) => fromCar(pose, -0.45, 1.05, 0.25),
    prepare: ({ passenger }) => passenger.perform('choir'),
  },
  {
    name: 'northern lights over the lake', fov: 58,
    eye: glide(above(2.4, 166, 93), above(3.4, 158, 91)),
    aim: glide(above(13, 132, 20), above(16, 124, 20)),
    prepare: ({ nightSky }) => nightSky.raiseLights(),
  },
  {
    name: 'northern lights over the fields', fov: 56,
    eye: glide(above(3.0, 34, 63), above(4.4, 28, 60)),
    aim: glide(above(11, 32, 0), above(13, 26, 0)),
    prepare: ({ nightSky }) => {
      nightSky.raiseLights();
      nightSky.shootStar(4.5);
    },
  },
  {
    name: 'shop', fov: 46,
    eye: glide(inFrontOf(shop, 1.4, 9, 14), inFrontOf(shop, 1.7, 5, 14.5)),
    aim: still(inFrontOf(shop, 2.0, 1.7, 2)),
  },
  {
    name: 'lit spruce', fov: 46,
    eye: (share) => above(1.9 + share * 0.6, litYard.tree.x + 6.5 - share * 1.6, litYard.tree.z + 6.0),
    aim: () => above(2.0, litYard.tree.x, litYard.tree.z),
    prepare: () => { shared.uGroupLevel.value[litYard.deliveryIndex] = 1; },
    tidy: () => { shared.uGroupLevel.value[litYard.deliveryIndex] = 0; },
  },
];
