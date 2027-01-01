import { BOG } from './bogLand.js';
import { DEN, GIANTS_STONE, GROVE, LAKE, THRESHING_BARN, WELLS, WITCHES_WELL, houses } from './layout.js';
import { PAGES } from './albumPages.js';
import { busStop } from './props.js';
import { restPlaces } from './restPlaces.js';

const neighbours = new Set(Object.keys(PAGES.find(({ title: [, english] }) => english === 'Neighbours').pictures));
const memories = PAGES.find(({ title: [, english] }) => english === 'The village remembers').pictures;

// What turns up at a house besides the person who lives there.
const ALSO_AT = {
  tamme: ['tractor', 'milk lorry', 'milk delivered'],
  nurme: ['one more jar'],
  kase: ['hive choir'],
  poldu: ['third of everything', 'only two', 'vacant'],
  lepa: ['man in the kennel', 'hot water', 'potatoes'],
  oja: ['long johns'],
  soo: ['long johns'],
  kivi: ['long johns'],
  vana: ['letter from 1987', 'yesterday'],
  metsa: ['answer', 'hive choir'],
  kirik: ['kirik', 'pastor', 'hymn'],
  korterid: ['snowman'],
  korts: ['pastor ride', 'urmo', 'beer', 'koera karv', 'round', 'turakas', 'must notsu', 'usun ei usu', 'santa at the pub'],
  rahvamaja: ['rahvamaja', 'raffle', 'grand prize', 'own present', 'play', 'prompter did it', 'every ending', 'folk dance', 'solo clap', 'encore', 'twelfth voice', 'held note', 'quiz', 'protest', 'know-all'],
  sepikoda: ['sepikoda', 'raudi shod', 'white heat'],
  mae: ['rooster'],
  ranna: ['one ski', 'sauna', 'sauna bench', 'sauna hens', 'last on the bench', 'santa in the sauna'],
};

const homes = houses.map(({ id, name, person, type, tint, x, z }) => ({
  id, kind: type, tint, x, z, name: [name, person], finds: [...(neighbours.has(id) ? [id] : []), ...(ALSO_AT[id] ?? [])],
}));

// What stands so close to a road or a house that its sign needs room of its own on the map: metres to the east and the south.
const DRAWN_ASIDE = { bog: [-14, 4], den: [34, -8], 'threshing barn': [0, 7], 'bus stop': [24, 7], 'well 0': [-34, 2], 'well 1': [-2, -9], 'well 2': [-18, 0], 'tea by the fields': [-12, 16], 'tea by the church': [22, 4], 'tea by the lake': [22, 0], 'tea by the bog': [4, -14] };

// The bus stop finds its place while the village is being built.
const corners = () => [
  { id: 'bus stop', kind: 'stop', x: busStop.queue.x, z: busStop.queue.z, name: ['Bussipeatus', 'Bus stop'], finds: ['nod', 'hello', 'bus', 'spare key', 'walking trees'] },
  { id: 'lake', kind: 'lake', x: LAKE.x, z: LAKE.z + 14, name: ['Järv', 'The lake'], finds: ['ice road', 'pike', 'burbot', 'doughnut', 'echo'] },
  { id: 'grove', kind: 'grove', x: GROVE.x, z: GROVE.z, name: ['Hiis', 'The grove'], finds: ['hiievana', 'ribbon'] },
  { id: 'bog', kind: 'bog', x: BOG.x, z: BOG.z, name: ['Raba', 'The bog'], finds: ['bog berries', 'bog gives back', 'bog ball'] },
  { id: 'den', kind: 'den', x: DEN.x, z: DEN.z, name: ['Auk lume sees', 'A hole in the snow'], finds: ['bear'] },
  { id: 'threshing barn', kind: 'threshing', x: THRESHING_BARN.x, z: THRESHING_BARN.z, name: ['Rehi', 'The threshing barn'], finds: ['hat of gold', 'both legs'] },
  { id: 'giants stone', kind: 'stone', x: GIANTS_STONE.x, z: GIANTS_STONE.z, name: ['Hiiu kivi', "The giant's stone"], finds: ['stone carrier'] },
  { id: 'witches well', kind: 'well', x: WITCHES_WELL.x, z: WITCHES_WELL.z, name: ['Nõiakaev', "The witches' well"], finds: ['boiling well'] },
  ...WELLS.map(({ x, z }, i) => ({ id: `well ${i}`, kind: 'well', x, z, name: ['Kaev', 'A well'], finds: ['nakk'] })),
  ...restPlaces.map(({ find, bench }) => ({ id: find, kind: 'bench', x: bench.x, z: bench.z, name: ['Pink', 'A bench'], finds: [find] })),
];

// Everywhere that has an address. What the village has built after a finished round joins in once it stands there.
export function placesIn({ keepsakes }) {
  const built = keepsakes.standing.map(({ find, at: { x, z } }) => ({ id: find, kind: 'memory', x, z, name: memories[find].caption ?? memories[find], finds: [find] }));
  return [...homes, ...corners(), ...built].map((place) => {
    const [east, south] = DRAWN_ASIDE[place.id] ?? [0, 0];
    return { ...place, drawnAt: { x: place.x + east, z: place.z + south } };
  });
}

export const visitedHouses = (found) => new Set(homes.filter(({ finds }) => finds.some((find) => found.has(find))).map(({ id }) => id));
