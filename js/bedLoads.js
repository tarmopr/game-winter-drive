import * as THREE from 'three';
import { ASTA } from './astasWords.js';
import { LOAD } from './lorryShape.js';
import { milkCan } from './milkCan.js';
import { Figure, mix3 } from './sculpt.js';
import { valueNoise } from './util.js';

const CANS = [[-0.46, -1.48, 0.3], [0.04, -1.56, 1.9], [0.50, -1.46, -0.5]];
const ONE_CAN = 50;

const JUTE = [0.44, 0.335, 0.205];
const DIRTY = [0.24, 0.170, 0.105];
const SACK = { half: [0.325, 0.105, 0.215], squareness: 0.62, apart: [0.665, 0.172, 0.45], weighs: 40 };
// How many lie on top of each other in each row, from the cab to the tailgate.
const LAYERS = [5, 3, 2];
const ACROSS = 3;

const towards = (share, power) => Math.sign(share) * Math.abs(share) ** power;

// Lies flat, a little sunk in. Its mouth is tied at one end and stands up, or it would stick out between the boards.
function sackOfPotatoes() {
  const { half: [long, high, wide], squareness } = SACK;
  const geometry = new THREE.SphereGeometry(1, 22, 14).rotateZ(Math.PI / 2);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const lump = 1 + 0.10 * valueNoise(x * 3.1 + 20, y * 3.1 + z * 4.3 + 20);
    position.setXYZ(i, towards(x, squareness) * long, towards(y, squareness) * high * lump + high, towards(z, squareness) * wide * lump);
  }
  geometry.computeVertexNormals();
  const weave = (p) => mix3(JUTE, DIRTY, 0.5 + 0.9 * valueNoise(p.x * 9 + 30, p.z * 9 + p.y * 14 + 30));
  const mouth = new THREE.Matrix4().makeRotationZ(-0.45).setPosition(long - 0.055, high * 1.70, 0);
  return new Figure()
    .add(geometry, weave)
    .add(new THREE.ConeGeometry(0.050, 0.085, 9).rotateX(Math.PI).translate(0, 0.045, 0), JUTE, mouth)
    .add(new THREE.TorusGeometry(0.024, 0.008, 5, 12).rotateX(Math.PI / 2).translate(0, 0.022, 0), [0.40, 0.09, 0.05], mouth);
}

const SACKS = LAYERS.flatMap((layers, row) => Array.from({ length: layers * ACROSS }, (_, i) => {
  const [across, layer] = [i % ACROSS, Math.floor(i / ACROSS)];
  const [wide, high, deep] = SACK.apart;
  const shifted = (n) => 0.022 * Math.sin(n * 12.9 + row * 7.1);
  return [(across - 1) * wide + shifted(i), layer * high, LOAD.front - 0.25 - row * deep + shifted(i * 3 + 1), Math.PI * (i % 2) + 0.07 * Math.sin(i * 5.3 + row)];
}));

// What a lorry was made for. from: which thing in whose yard it lies at. to: the house where somebody waits for it.
// things: its shape, and the places where it stands on the bed, as x, height above the boards, z and heading. rattles: whether it is heard whenever the bed comes down. honked: what its owner says to the horn of this lorry, as long as it waits there and when it is gone. mass, at and height: see Dynamics.carrying.
export const LOADS = {
  milk: {
    from: { kind: 'milkStand', house: 'tamme' },
    to: 'kauplus',
    find: 'milk delivered',
    mass: ONE_CAN * CANS.length, at: -1.50, height: 1.50,
    shape: milkCan, things: CANS.map(([x, z, heading]) => [x, 0, z, heading]),
    sounds: (sound) => sound.clank(), rattles: true,
    pays: [300, 'for milk. Thirty years late'],
    takes: ['Tõstan kannud peale', 'Load the milk cans'],
    gives: ['Annan kannud maha', 'Unload the cans'],
    loaded: [
      ['Lõpuks ometi! Kolmkümmend aastat ja neli minutit. Ma juba hakkasin muretsema.', 'At last! Thirty years and four minutes. I was beginning to worry.'],
      ['Ühes on betoon. Ära küsi.', 'One of them is full of concrete. Do not ask.'],
      ['Poodi, Mairele! Ja tasa, muidu tuleb või.', 'To Maire at the shop! And gently, or it turns to butter.'],
    ],
    loadedAgain: [['Panin kolm uut välja. Kiiret ei ole.', 'I have put out the next three. No hurry.']],
    nobodyThere: ['Kannu küljes on silt: „Mairele. Kiire! 1992“', 'There is a label on a can: “For Maire. Urgent! 1992”'],
    honked: {
      waiting: [
        ['Piimaauto! … Päris piimaauto! Kannud, püsti!', 'The milk lorry! … The real milk lorry! Cans, on your feet!'],
        ['Aitab tuututamisest! Kolmas kann läks hapuks.', 'That is enough honking! The third can has gone sour.'],
      ],
      gone: ['Kannud on juba teel. Mine järele, nad ei oota enam.', 'The cans have left already. Go after them, they are done with waiting.'],
    },
    owner: { name: 'Jaan', pitch: 112 },
    keeper: { name: 'Poe-Maire', pitch: 205 },
    calm: [['Piim! Aastast 1992! Seal on nüüd juust sees. Hea juust.', 'Milk! From 1992! It is cheese by now. Good cheese.']],
    shaken: [['Sa oled selle piima võiks raputanud! Hapukoort ikka ei ole.', 'You have shaken this milk into butter! I am still out of sour cream.']],
    firstTime: [['Kolmas kann on väga raske. Panen selle ust hoidma.', 'The third can is very heavy. It can hold the door.']],
    shakenAfter: 9,
  },
  potatoes: {
    from: { kind: 'cellar', house: 'lepa' },
    to: 'korts',
    find: 'potatoes',
    mass: SACK.weighs * SACKS.length, at: SACKS.reduce((sum, [, , z]) => sum + z, 0) / SACKS.length, height: 1.50,
    shape: sackOfPotatoes, things: SACKS,
    sounds: (sound) => sound.thump(0.8),
    pays: [600, 'for thirty sacks'],
    takes: ['Laon kartulid peale', 'Load the potatoes'],
    gives: ['Laon kartulid maha', 'Unload the potatoes'],
    loaded: [
      ['Kolmkümmend kotti Urmole! Heino lubas tassida. See oli sügisel.', 'Thirty sacks for Urmo! Heino promised to carry them. That was in autumn.'],
      ['Nüüd sõida rahulikult. Koormaga ta ei hüppa, koormaga ta mõtleb.', 'Now take your time. With a load it does not jump. It thinks.'],
    ],
    loadedAgain: [['Veel kolmkümmend kotti! Kelder ei saa otsa. Ma olen proovinud.', 'Another thirty sacks! The cellar has no end. I have looked for it.']],
    nobodyThere: null,
    owner: ASTA,
    keeper: { name: 'Urmo', pitch: 104 },
    calm: [['Kolmkümmend kotti! See on nädal otsa friikaid. Või üks laupäev.', 'Thirty sacks! That is a week of chips. Or one Saturday.']],
    shaken: [['Kolmkümmend kotti! Ja osa on juba puder. Hoiab aega kokku.', 'Thirty sacks! And some of it is mash already. That saves time.']],
    firstTime: [],
    shakenAfter: 2,
  },
};

