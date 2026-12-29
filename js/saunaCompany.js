import * as THREE from 'three';
import { Company } from './company.js';
import { SAUNA_PEOPLE } from './saunaPeople.js';
import { Kit } from './kit.js';
import { SaunaHens } from './saunaHens.js';
import { Tankard } from './tankard.js';
import { bindWhisk } from './whisk.js';
import { makeRandom, smoothstep } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const ON_KNEES = [{ forward: 0.62, out: 0.13, bend: 0.62, inward: 0.12 }, { forward: 0.62, out: 0.13, bend: 0.62, inward: 0.12 }];
const HOLDS_LADLE = [{ forward: 0.50, out: 0.10, bend: 1.05, inward: 0.10 }, ON_KNEES[1]];
const ENDURES = { arms: [{ forward: 1.15, out: 0.05, bend: 1.95, inward: 0.55 }, { forward: 1.15, out: 0.05, bend: 1.95, inward: 0.55 }], lean: 0.42, nod: 0.40 };
const SITS = { sit: 1, lean: 0.10, knees: 1.22 };
const DROPS = 44;
const POURS_FOR = 0.55;
const GRIP = 0.075;
const LADLE_REACH = 0.50;
const STROKES = 6;
const ROUND = ['ants', 'pekka', 'kaja'];
const YOU_REACH_FOR_IT = v3(-1.16, 0.98, 0.30);
const BESIDE_GUEST = { x: -0.33, y: 0.981, z: -1.02 };
const EVERYBODY_DRINKS = 0.24;
const CHANGES_EVERY = 0.7;
const LEAVES = 24;
const WHISK_CATCHES_LIGHT = 6;

const wood = new THREE.MeshStandardMaterial({ color: 0x9a6a3c, roughness: 0.6 });
const water = new THREE.MeshStandardMaterial({ color: 0xa9c0cc, roughness: 0.05, transparent: true, opacity: 0.65 });
const birch = new THREE.MeshStandardMaterial({ color: 0x5b6d2a, roughness: 0.9, side: THREE.DoubleSide });

function ladle() {
  const root = new THREE.Group();
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.042, 0.062, 20, 1, false), wood);
  cup.position.set(0, GRIP - 0.02, LADLE_REACH);
  const inside = new THREE.Mesh(new THREE.CircleGeometry(0.044, 20).rotateX(-Math.PI / 2), water);
  inside.position.set(0, GRIP + 0.0115, LADLE_REACH);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.012, LADLE_REACH + 0.10, 10).rotateX(Math.PI / 2), wood);
  handle.position.set(0, GRIP, (LADLE_REACH - 0.10) / 2 + 0.01);
  root.add(cup, handle, inside);
  return { root, inside };
}

// The company on the bench: Kaja throws the water, everybody bears it as well as they can.
export class SaunaCompany extends Company {
  constructor(room, { stones, bucket }) {
    super(room, SAUNA_PEOPLE);
    Object.assign(this, { stones, bucket, sound: room.village.sound, steam: room.steam });
    for (const guest of Object.values(this.guests)) {
      guest.pose = SITS;
      guest.resting = ON_KNEES;
    }
    this.ladle = ladle();
    room.add(this.ladle.root);
    room.castShadowsOf(this.ladle.root);
    this.guests.kaja.resting = HOLDS_LADLE;
    this.guests.kaja.hold(this.ladle, 0);
    this.drops = Array.from({ length: DROPS }, () => ({ mesh: room.add(new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 5), water)), speed: v3(0, 0, 0) }));
    for (const { mesh } of this.drops) mesh.visible = false;
    this.buildWhisk(room);
    this.tankard = new Tankard(room.materials);
    room.add(this.tankard.root);
    room.castShadowsOf(this.tankard.root);
    this.hens = new SaunaHens(room, this.guests);
    this.tasks = [];
    this.tidyUp();
  }

  buildWhisk(room) {
    const inShade = (material) => Object.assign(material.clone(), { envMap: room.scene.environment, envMapIntensity: WHISK_CATCHES_LIGHT });
    const twigs = new Kit().setFrame(0, 0, 0, 0);
    bindWhisk(twigs, makeRandom(3), v3(0, 0, 0), 420);
    this.whisk = room.add(new THREE.Group());
    twigs.finish(this.whisk, { cloth: inShade(room.materials.cloth), log: inShade(room.materials.log) });
    this.whisk.visible = false;
    this.leaves = Array.from({ length: LEAVES }, () => ({ mesh: room.add(new THREE.Mesh(new THREE.CircleGeometry(0.011, 5).scale(0.7, 1.4, 1), birch)), speed: v3(0, 0, 0), spin: 0 }));
    for (const { mesh } of this.leaves) mesh.visible = false;
  }

  // As it was before anybody came.
  tidyUp() {
    this.tankard.root.visible = false;
    this.hens.putAway();
  }

  get present() {
    return ROUND.filter((id) => this.isPresent(id));
  }

  isPresent(id) {
    return this.guests[id].root.visible;
  }

  setAbsent(id, isAbsent) {
    this.guests[id].root.visible = !isAbsent;
  }

  throwWater(onHiss) {
    this.guests.kaja.do(this.pour(onHiss));
  }

  *pour(onHiss) {
    const { kaja } = this.guests;
    const { holding } = kaja;
    kaja.wantedHeading = 0.20;
    kaja.pose = { ...SITS, lean: 0.52 };
    kaja.put(0, this.bucket.clone().add(v3(-0.06, 0.38, -0.34)));
    yield* kaja.wait(0.55);
    holding.wantedTilt = -0.75;
    kaja.put(0, this.bucket.clone().add(v3(-0.05, 0.28, -0.32)));
    yield* kaja.wait(0.4);
    this.sound.ladle();
    this.ladle.inside.visible = true;
    holding.wantedTilt = 0.05;
    kaja.put(0, this.bucket.clone().add(v3(-0.04, 0.46, -0.30)));
    yield* kaja.wait(0.45);
    kaja.wantedHeading = 0.36;
    kaja.put(0, this.stones.clone().add(v3(-0.30, 0.34, -0.55)));
    yield* kaja.wait(0.65);
    holding.wantedTilt = -0.95;
    yield* kaja.wait(0.16);
    this.tasks.push(this.fall());
    yield* kaja.wait(0.18);
    this.sound.waterOnStones();
    this.steam.rise();
    onHiss();
    yield* kaja.wait(0.45);
    this.ladle.inside.visible = false;
    holding.wantedTilt = 0;
    kaja.put(0, null);
    kaja.wantedHeading = 0.10;
    kaja.pose = SITS;
    yield* kaja.wait(0.7);
  }

  // Water leaves the ladle in a small arc.
  *fall() {
    const cup = v3(0, 0, 0);
    for (let t = 0, next = 0; t < POURS_FOR + 0.5;) {
      while (next < DROPS && t > (next / DROPS) * POURS_FOR) {
        const { mesh, speed } = this.drops[next++];
        this.room.root.worldToLocal(this.ladle.root.localToWorld(cup.set(0, GRIP, LADLE_REACH + 0.05)));
        mesh.position.copy(cup).add(v3((Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.02, (Math.random() - 0.5) * 0.05));
        const seconds = 0.26;
        speed.copy(this.stones).sub(cup).add(v3((Math.random() - 0.5) * 0.22, 0, (Math.random() - 0.5) * 0.22)).divideScalar(seconds);
        speed.y += 4.9 * seconds;
        mesh.visible = true;
      }
      const dt = yield;
      t += dt;
      for (const { mesh, speed } of this.drops) {
        if (!mesh.visible) continue;
        speed.y -= 9.8 * dt;
        mesh.position.addScaledVector(speed, dt);
        if (mesh.position.y < this.stones.y) mesh.visible = false;
      }
    }
    for (const { mesh } of this.drops) mesh.visible = false;
  }

  // The tankard goes from you along the bench, and everybody has their share.
  passRound({ onSip, onDone }) {
    this.tasks.push(this.goRound(this.present, onSip, onDone));
  }

  placeBeside(id) {
    return v3(this.guests[id].root.position.x + BESIDE_GUEST.x, BESIDE_GUEST.y, BESIDE_GUEST.z);
  }

  *goRound(drinkers, onSip, onDone) {
    const { tankard } = this;
    tankard.level = 1;
    tankard.root.visible = true;
    tankard.open(1);
    yield* this.drinkYours(tankard, { share: EVERYBODY_DRINKS, onSwallow: () => onSip('you'), from: YOU_REACH_FOR_IT, to: this.placeBeside(drinkers[0]) });
    for (const [i, id] of drinkers.entries()) {
      const next = drinkers[i + 1];
      const guest = this.guests[id];
      let isDone = false;
      guest.do(this.haveSip(guest, next ? this.placeBeside(next) : this.placeBeside(id), () => onSip(id), () => { isDone = true; }));
      while (!isDone) yield;
    }
    tankard.open(0);
    onDone();
  }

  *haveSip(guest, passesTo, onSwallow, onDone) {
    const { tankard } = this;
    const isPouring = guest === this.guests.kaja;
    if (isPouring) yield* this.restLadle(guest);
    yield* guest.take(tankard);
    const { index } = guest.holding;
    guest.put(index, () => guest.mouth().add(v3(0, -0.075, 0.015)));
    yield* guest.wait(0.75);
    guest.holding.wantedTilt = 0.80;
    onSwallow();
    yield* guest.wait(1.2);
    guest.holding.wantedTilt = 0;
    tankard.level -= EVERYBODY_DRINKS;
    yield* guest.wait(0.3);
    yield* guest.give(tankard, passesTo);
    if (isPouring) yield* this.pickUpLadle(guest);
    onDone();
  }

  // The ladle stands in the bucket while its owner drinks.
  *restLadle(guest) {
    guest.put(0, this.bucket.clone().add(v3(-0.06, 0.46, -0.10)));
    yield* guest.wait(0.5);
    this.standLadleInBucket();
    guest.put(0, null);
  }

  standLadleInBucket() {
    this.guests.kaja.letGo();
    this.ladle.root.rotation.set(1.32, 0, 0);
    this.ladle.root.position.copy(this.bucket).add(v3(0, 0.60, -0.16));
  }

  *pickUpLadle(guest) {
    guest.put(0, this.bucket.clone().add(v3(-0.06, 0.46, -0.10)));
    yield* guest.wait(0.5);
    guest.hold(this.ladle, 0);
    guest.put(0, null);
  }

  // One after another they are hens, or themselves again.
  change(ids, isHen, onDone) {
    this.tasks.push(this.changeInTurn(ids, isHen, onDone));
  }

  *changeInTurn(ids, isHen, onDone) {
    for (const id of ids) {
      this.hens.turn(id, isHen);
      if (id === 'kaja' && isHen) this.standLadleInBucket();
      else if (id === 'kaja') this.guests.kaja.hold(this.ladle, 0);
      for (let left = CHANGES_EVERY; left > 0;) left -= yield;
    }
    onDone();
  }

  // Everybody bends under the first wave of heat, each for as long as they need.
  endure(seconds) {
    Object.values(this.guests).forEach((guest, i) => {
      if (guest !== this.guests.kaja) guest.do(this.bear(guest, 0.5 + i * 0.35, seconds));
    });
  }

  *bear(guest, delay, seconds) {
    yield* guest.wait(delay);
    guest.pose = { ...SITS, lean: ENDURES.lean, nod: ENDURES.nod };
    ENDURES.arms.forEach((pose, i) => guest.put(i, pose));
    yield* guest.wait(seconds);
    guest.pose = SITS;
    guest.put(0, null);
    guest.put(1, null);
  }

  whiskYou(onDone) {
    this.tasks.push(this.beat(onDone));
  }

  // The whisk comes over both your shoulders in turn, and sheds a leaf or two each time.
  *beat(onDone) {
    const { camera } = this.room.village;
    this.whisk.visible = true;
    for (let stroke = 0; stroke < STROKES; stroke++) {
      const side = stroke % 2 ? -1 : 1;
      let hasLanded = false;
      for (let t = 0; t < 1; t += (yield) / 0.52) {
        const swing = smoothstep(0, 0.45, t) - smoothstep(0.5, 1, t);
        this.whisk.position.copy(this.room.root.worldToLocal(camera.localToWorld(v3(side * (0.62 - 0.30 * swing), 0.36 - 0.18 * swing, -0.60))));
        this.whisk.quaternion.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5 - 0.7 * swing, 0, -side * (0.35 + 0.95 * swing))));
        if (hasLanded || t < 0.42) continue;
        hasLanded = true;
        this.sound.whisk();
        this.shed(side, camera);
      }
    }
    this.whisk.visible = false;
    onDone();
    for (let left = 1.5; left > 0;) left -= yield;
    for (const { mesh } of this.leaves) mesh.visible = false;
  }

  shed(side, camera) {
    for (let i = 0; i < 4; i++) {
      const leaf = this.leaves[this.nextLeaf = ((this.nextLeaf ?? -1) + 1) % LEAVES];
      leaf.mesh.position.copy(this.room.root.worldToLocal(camera.localToWorld(v3(side * (0.10 + Math.random() * 0.25), 0.12 + Math.random() * 0.15, -0.55 - Math.random() * 0.2))));
      leaf.speed.set((Math.random() - 0.5) * 0.7, 0.5 * Math.random(), -0.3 - Math.random() * 0.5);
      leaf.spin = 3 + Math.random() * 5;
      leaf.mesh.visible = true;
    }
  }

  update(dt) {
    super.update(dt);
    this.hens.update(dt);
    this.tasks = this.tasks.filter((task) => !task.next(dt).done);
    for (const { mesh, speed, spin } of this.leaves) {
      if (!mesh.visible) continue;
      speed.y = Math.max(-0.45, speed.y - 1.8 * dt);
      mesh.position.addScaledVector(speed, dt);
      mesh.rotation.x += spin * dt;
      mesh.rotation.y += spin * 0.7 * dt;
    }
  }
}
