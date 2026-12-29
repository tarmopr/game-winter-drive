import * as THREE from 'three';
import { Hen } from './cargo.js';
import { HATS } from './villager.js';
import { Figure } from './sculpt.js';
import { smoothstep } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

const PERCH = { y: 0.98, z: -1.14 };
const HAT_SCALE = 0.40;
const PUFFS = 7;
const FEATHERS = 30;
const FALLS_AT = 0.42;
const FLAPS_FOR = 0.9;
const PECKS_FOR = 0.7;
const PECKS_EVERY = [1.6, 4.5];

// Whoever they are, they stay a little like themselves.
const BREEDS = {
  kaja: { feathers: [0.30, 0.085, 0.030], hackles: [0.42, 0.17, 0.05], tail: [0.10, 0.030, 0.020], hat: { hat: [0.36, 0.34, 0.30], hatBand: [0.36, 0.035, 0.030] } },
  ants: { feathers: [0.19, 0.18, 0.165], hackles: [0.40, 0.38, 0.34], tail: [0.05, 0.05, 0.055], hat: { hat: [0.30, 0.25, 0.18], hatBand: [0.06, 0.15, 0.08] } },
  pekka: { feathers: [0.52, 0.47, 0.37], hackles: [0.60, 0.50, 0.28], tail: [0.10, 0.17, 0.34] },
};

const between = ([least, most]) => least + Math.random() * (most - least);

function hatFor(hen, { hat }, material) {
  const mesh = HATS.felt(new Figure(), hat).build(material);
  mesh.scale.setScalar(HAT_SCALE);
  mesh.position.set(0, 0.385, 0.137);
  mesh.rotation.x = -0.12;
  hen.body.add(mesh);
}

// The company of the sauna as hens: who they were can be told by the hats.
export class SaunaHens {
  constructor(room, guests) {
    Object.assign(this, { room, guests, sound: room.village.sound, steam: room.steam });
    const plumage = room.materials.figure;
    this.hens = Object.fromEntries(Object.entries(BREEDS).map(([id, breed]) => {
      const hen = new Hen(room.root, { plumage, breed });
      if (breed.hat) hatFor(hen, breed, plumage);
      room.castShadowsOf(hen.root);
      room.castShadowsOf(hen.egg);
      return [id, { hen, clock: Math.random() * 9, pecksAt: between(PECKS_EVERY), flapsFor: 0 }];
    }));
    const quill = new THREE.CircleGeometry(0.016, 7).scale(0.42, 1.7, 1);
    this.feathers = Object.values(BREEDS).flatMap(({ hackles }) => {
      const material = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...hackles), roughness: 0.9, side: THREE.DoubleSide });
      return Array.from({ length: FEATHERS / 3 }, () => ({ mesh: room.add(new THREE.Mesh(quill, material)), speed: v3(0, 0, 0), sway: Math.random() * 7 }));
    });
    this.putAway();
  }

  placeOf(id) {
    return v3(this.guests[id].root.position.x, PERCH.y, PERCH.z);
  }

  turn(id, isHen) {
    const place = this.placeOf(id);
    this.steam.burst(place.clone().add(v3(0, isHen ? 0.35 : 0.15, 0.10)), PUFFS);
    this.guests[id].root.visible = !isHen;
    this.hens[id].hen.root.visible = isHen;
    this.hens[id].flapsFor = FLAPS_FOR;
    this.shed(id, place);
    this.sound.squawk();
  }

  flap(id) {
    this.hens[id].flapsFor = FLAPS_FOR;
    this.sound.cluck();
  }

  shed(id, place) {
    const first = Object.keys(BREEDS).indexOf(id) * (FEATHERS / 3);
    for (const { mesh, speed } of this.feathers.slice(first, first + FEATHERS / 3)) {
      mesh.position.copy(place).add(v3((Math.random() - 0.5) * 0.3, 0.30 + Math.random() * 0.4, Math.random() * 0.2));
      speed.set((Math.random() - 0.5) * 1.1, 0.7 + Math.random() * 0.9, 0.2 + Math.random() * 0.7);
      mesh.visible = true;
    }
  }

  layEgg(id) {
    const { egg } = this.hens[id].hen;
    egg.position.copy(this.placeOf(id)).add(v3(0.30, 0, 0.14));
    egg.rotation.y = 0.8;
    egg.visible = true;
  }

  putAway() {
    for (const { hen } of Object.values(this.hens)) hen.root.visible = hen.egg.visible = false;
    for (const { mesh } of this.feathers) mesh.visible = false;
  }

  update(dt) {
    for (const [id, bird] of Object.entries(this.hens)) if (bird.hen.root.visible) this.potter(id, bird, dt);
    for (const { mesh, speed, sway } of this.feathers) {
      if (!mesh.visible) continue;
      speed.y = Math.max(-FALLS_AT, speed.y - 3.2 * dt);
      speed.x *= 1 - 1.5 * dt;
      speed.z *= 1 - 1.5 * dt;
      mesh.position.addScaledVector(speed, dt);
      const drift = mesh.position.y * 9 + sway;
      mesh.position.x += Math.sin(drift) * 0.25 * dt;
      mesh.rotation.set(Math.sin(drift) * 0.9 - 0.9, sway, Math.cos(drift) * 0.7);
      if (mesh.position.y < 0.03) mesh.visible = false;
    }
  }

  // Looks about in jerks, pecks at the bench, and flaps when it has something to say.
  potter(id, bird, dt) {
    bird.clock += dt;
    bird.flapsFor = Math.max(0, bird.flapsFor - dt);
    bird.pecksAt -= dt;
    if (bird.pecksAt < -PECKS_FOR) bird.pecksAt = between(PECKS_EVERY);
    const pecking = Math.max(0, Math.sin((Math.max(0, -bird.pecksAt) / PECKS_FOR) * Math.PI));
    const flapping = smoothstep(0, 0.25, bird.flapsFor);
    const looks = 0.55 * Math.sign(Math.sin(bird.clock * 1.3)) * smoothstep(0.1, 0.35, Math.abs(Math.sin(bird.clock * 1.3)));
    const { x, y, z } = this.placeOf(id);
    bird.hen.pose({ x, y: y + 0.05 * flapping * Math.abs(Math.sin(bird.clock * 9)), z, heading: -0.35 + looks, stride: bird.clock * 9, pace: 0, flapping, pecking });
  }
}
