import { roads, houses, sauna } from './layout.js';

const church = houses.find((house) => house.type === 'church');

// Where the village has put up a bench, and what there is to look at.
const PLACES = [
  {
    find: 'tea by the fields', road: 1, index: 150, view: { x: -20, z: -20, height: 5 }, fov: 34,
    sounds: ['farDog', 'farBell', 'hoot'], star: 9,
    lines: [
      ['Tee on kuum. Muri sai küpsise.', 'The tea is hot. Muri got the biscuit.'],
      ['Terve küla korraga. Mahub ühte aknasse.', 'The whole village at once. It would fit in one window.'],
    ],
  },
  {
    find: 'tea by the church', road: 0, index: 392, view: { x: church.x, z: church.z, height: 9 }, fov: 48,
    sounds: ['farBell', 'hoot', 'farDog'], lights: 6,
    lines: [
      ['Tee on kuum. Kell on palju, aga kiiret ei ole.', 'The tea is hot. It is late, and there is no hurry.'],
      ['Kellamees harjutab. Tasakesi.', 'The bell-ringer is practising. Quietly.'],
    ],
  },
  {
    find: 'tea by the lake', road: 0, index: 795, view: { x: sauna.x, z: sauna.z - 6, height: 4 }, fov: 42,
    sounds: ['hoot', 'iceGroan', 'farDog'], star: 12,
    lines: [
      ['Tee on kuum. Saun ka.', 'The tea is hot. So is the sauna.'],
      ['Muri loeb tulesid üle järve. Kolme juures läks sassi.', 'Muri is counting the lights across the lake. He got lost at three.'],
    ],
  },
];

export const restPlaces = PLACES.map((place) => {
  const road = roads[place.road];
  const here = road.samples[place.index];
  const next = road.samples[place.index + 2];
  const length = Math.hypot(next.x - here.x, next.z - here.z);
  const along = { x: (next.x - here.x) / length, z: (next.z - here.z) / length };
  const side = Math.sign((place.view.x - here.x) * -along.z + (place.view.z - here.z) * along.x);
  const outward = { x: -along.z * side, z: along.x * side };
  const beside = (out, ahead) => ({ x: here.x + outward.x * (road.halfWidth + out) + along.x * ahead, z: here.z + outward.z * (road.halfWidth + out) + along.z * ahead });
  return { ...place, x: here.x, z: here.z, along, outward, bench: beside(2.4, -1), sign: beside(1.5, 7.5) };
});
