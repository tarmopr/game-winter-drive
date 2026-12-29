import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { breakables } from './colliders.js';
import { clamp, makeRandom } from './util.js';

const GRAVITY = 9.8;
const LIES_AFTER = 5;
const MOST_WRECKS = 26;
const SINKS_IN = 0.025;
const SHADOW_REACH = 4.5;
const LINE_STAYS = 5;
const QUIET_FOR = 14;

const OUTCRIES = {
  mailbox: [
    ['Postkast! See oli täiesti uus. Aastast 1984.', 'My mailbox! It was brand new. In 1984.'],
    ['Ajaleht jõudis kohale. Laiali, aga jõudis.', 'The newspaper has been delivered. All over the place, but delivered.'],
    ['Arved läksid lumme. Las nad olla.', 'The bills are in the snow. Let them lie.'],
  ],
  fence: [
    ['Aed oli ees? Ta on seal viiskümmend aastat ees olnud.', 'The fence was in your way? It has been in the way for fifty years.'],
    ['Nüüd on küttepuud ka tehtud.', 'Well, that is the firewood done.'],
    ['Naabriga saab nüüd lõpuks otse rääkida.', 'Now I can talk to the neighbour at last.'],
  ],
  bench: [
    ['Pink puhkas siin kakskümmend aastat. Nüüd puhkab ta pikali.', 'This bench has been resting here for twenty years. Now it rests lying down.'],
    ['Istekohti enam ei ole. Seisukohti on.', 'No seats left. Standing room only.'],
    ['Muri nuusutas lauajuppe. Ühe võttis kaasa.', 'Muri sniffed at the planks. One of them is coming with us.'],
  ],
};
const SIGN_LINES = [
  ['Muri arvates seisis märk vales kohas.', 'Muri says the sign was in the wrong place.'],
  ['Märk hoiatas. Keegi ei lugenud.', 'The sign did warn us. Nobody read it.'],
];
const COMPLAINTS = {
  mailbox: ['Pane siia. Postkasti mul enam ei ole.', 'Put it here. I no longer have a mailbox.'],
  fence: ['Aitäh! Aed on läinud, aga vaade on parem.', 'Thank you! The fence is gone, but the view is better.'],
};

const isSnow = ({ bucket }) => bucket.material === 'snow';

// One bit on its way through the air. It keeps its corners relative to its middle.
class Bit {
  constructor(ranges, signs, blow, random) {
    this.parts = ranges.filter((range) => !isSnow(range)).map(({ bucket, start, end }) => ({ bucket, index: bucket.index.slice(start, end) }));
    const corners = this.parts.flatMap(({ bucket, index }) => [...new Set(index)].map((i) => new THREE.Vector3().fromArray(bucket.position, i * 3)));
    this.centre = new THREE.Box3().setFromPoints(corners).getCenter(new THREE.Vector3());
    const farthest = corners.reduce((best, corner) => (corner.distanceTo(this.centre) > best.distanceTo(this.centre) ? corner : best), corners[0]);
    this.along = farthest.clone().sub(this.centre).normalize();
    this.corners = corners.map((corner) => corner.sub(this.centre));
    this.signs = signs.map((mesh) => ({ mesh, offset: mesh.position.clone().sub(this.centre), turn: mesh.quaternion.clone() }));
    this.place = this.centre.clone();
    this.turn = new THREE.Quaternion();

    const near = Math.exp(-Math.hypot(this.centre.x - blow.x, this.centre.z - blow.z) * 0.9);
    const speed = Math.hypot(blow.vx, blow.vz);
    const carried = near * random.range(0.55, 1.15);
    this.velocity = new THREE.Vector3(blow.vx * carried + random.range(-0.9, 0.9), near * random.range(0.25, 0.55) * speed + random.range(0.2, 1), blow.vz * carried + random.range(-0.9, 0.9)).clampLength(0, 13);
    this.axis = new THREE.Vector3(blow.vz, random.range(-1, 1) * speed * 0.6, -blow.vx).normalize();
    this.spin = (0.6 + near * random.range(0.3, 1)) * Math.min(speed, 10) * 0.9;
  }

  move(dt, corner = new THREE.Vector3()) {
    this.velocity.y -= GRAVITY * dt;
    this.place.addScaledVector(this.velocity, dt);
    this.turn.premultiply(new THREE.Quaternion().setFromAxisAngle(this.axis, this.spin * dt));
    let depth = 0;
    for (const at of this.corners) {
      corner.copy(at).applyQuaternion(this.turn).add(this.place);
      depth = Math.max(depth, groundHeight(corner.x, corner.z) - SINKS_IN - corner.y);
    }
    if (!depth) return;
    this.place.y += depth;
    if (this.velocity.y < 0) this.velocity.y *= -0.22;
    const grip = Math.exp(-7 * dt);
    this.velocity.x *= grip;
    this.velocity.z *= grip;
    this.spin *= Math.exp(-9 * dt);
    this.lieDown(dt);
  }

  lieDown(dt) {
    const along = this.along.clone().applyQuaternion(this.turn);
    const flat = along.clone().setY(0);
    if (flat.lengthSq() < 1e-4) flat.set(this.velocity.x || 1, 0, this.velocity.z);
    const level = new THREE.Quaternion().setFromUnitVectors(along, flat.normalize());
    this.turn.premultiply(new THREE.Quaternion().slerp(level, 1 - Math.exp(-7 * dt)));
  }
}

// The bits of one thing, drawn together.
class Wreck {
  constructor(piece, blow, materials, random) {
    this.root = new THREE.Group();
    this.age = 0;
    this.bits = piece.bits.filter((ranges) => !ranges.every(isSnow)).map((ranges) => new Bit(ranges, piece.signs, blow, random));
    this.drawn = ['paint', 'metal'].map((material) => this.draw(material, materials[material])).filter(Boolean);
  }

  draw(name, material) {
    const points = this.bits.flatMap((bit) => bit.parts.filter(({ bucket }) => bucket.material === name).flatMap(({ bucket, index }) => index.map((i) => ({ bit, bucket, i }))));
    if (!points.length) return null;
    const read = (list, size) => new THREE.Float32BufferAttribute(points.flatMap(({ bucket, i }) => bucket[list].slice(i * size, i * size + size)), size);
    const geometry = new THREE.BufferGeometry();
    for (const [attribute, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) geometry.setAttribute(attribute, read(attribute, size));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    this.root.add(mesh);
    const standing = points.map(({ bit, bucket, i }) => ({ bit, at: new THREE.Vector3().fromArray(bucket.position, i * 3).sub(bit.centre), normal: new THREE.Vector3().fromArray(bucket.normal, i * 3) }));
    return { geometry, standing };
  }

  get isResting() {
    return this.age > LIES_AFTER;
  }

  update(dt) {
    if (this.isResting) return;
    this.age += dt;
    for (const bit of this.bits) bit.move(dt);
    const point = new THREE.Vector3();
    for (const { geometry, standing } of this.drawn) {
      const { position, normal } = geometry.attributes;
      standing.forEach(({ bit, at, normal: facing }, i) => {
        point.copy(at).applyQuaternion(bit.turn).add(bit.place);
        position.setXYZ(i, point.x, point.y, point.z);
        point.copy(facing).applyQuaternion(bit.turn);
        normal.setXYZ(i, point.x, point.y, point.z);
      });
      position.needsUpdate = true;
      normal.needsUpdate = true;
    }
    for (const { signs, turn, place } of this.bits) {
      for (const { mesh, offset, turn: upright } of signs) {
        mesh.position.copy(offset).applyQuaternion(turn).add(place);
        mesh.quaternion.copy(turn).multiply(upright);
        mesh.updateMatrix();
      }
    }
    if (this.isResting) for (const { geometry } of this.drawn) geometry.computeBoundingSphere();
    for (const mesh of this.root.children) mesh.frustumCulled = this.isResting;
  }

  dispose() {
    this.root.removeFromParent();
    for (const { geometry } of this.drawn) geometry.dispose();
  }
}

// Mailboxes, wooden fences and road signs give way to a car. By the next evening somebody has mended them.
export class Breakables {
  constructor(scene, materials, { physics, game, sound, puffs, news, bakedShadows }) {
    Object.assign(this, { scene, materials, car: physics, game, sound, puffs, news, bakedShadows });
    this.random = makeRandom(77);
    this.wrecks = [];
    this.quietUntil = 0;
    this.outcries = 0;
    this.upset = new Map();
  }

  get broken() {
    return breakables.filter(({ isBroken }) => isBroken);
  }

  middleOf({ solids: [{ x, z }] }) {
    return new THREE.Vector3(x, groundHeight(x, z) + 0.6, z);
  }

  update(dt) {
    for (const { piece, ...blow } of this.car.smashed.splice(0)) this.shatter(piece, blow);
    for (const wreck of this.wrecks) wreck.update(dt);
  }

  shatter(piece, blow) {
    if (piece.isBroken) return;
    const { signs } = piece;
    for (const mesh of signs) piece.upright ??= { place: mesh.position.clone(), turn: mesh.quaternion.clone() };
    const wreck = new Wreck(piece, blow, this.materials, this.random);
    this.scene.add(wreck.root);
    this.wrecks.push(wreck);
    if (this.wrecks.length > MOST_WRECKS) this.wrecks.shift().dispose();
    this.vanish(piece);
    this.shakeSnowOff(piece, blow);
    this.sound.splinter(clamp(Math.hypot(blow.vx, blow.vz) / 12, 0.3, 1), piece.kind);
    this.news.count('breakages');
    if (piece.house) this.upset.set(piece.house, piece.kind);
    this.cryOut(piece);
  }

  vanish(piece) {
    piece.isBroken = true;
    for (const { bucket, start, end } of piece.bits.flat()) this.redraw(bucket, start, end, () => bucket.index[start]);
    this.bakedShadows.changedAt(this.middleOf(piece), SHADOW_REACH);
  }

  // Triangles that begin and end in the same corner are never drawn.
  redraw(bucket, start, end, cornerAt) {
    const { index } = bucket.mesh.geometry;
    for (let i = start; i < end; i++) index.setX(i, cornerAt(i));
    index.addUpdateRange(start, end - start);
    index.needsUpdate = true;
  }

  shakeSnowOff(piece, { vx, vz }) {
    const { random } = this;
    for (const [{ bucket, start }] of piece.bits) {
      const at = new THREE.Vector3().fromArray(bucket.position, bucket.index[start] * 3);
      this.puffs.emit(at, { x: vx * 0.25 + random.range(-0.6, 0.6), y: random.range(0.3, 1.4), z: vz * 0.25 + random.range(-0.6, 0.6) }, { size: 0.14, growth: 0.55, life: 0.9, alpha: 0.42, gravity: 1.6 });
    }
  }

  cryOut({ kind, house }) {
    if (this.game.isTalking || this.game.clock < this.quietUntil) return;
    this.quietUntil = this.game.clock + QUIET_FOR;
    const lines = OUTCRIES[kind] ?? SIGN_LINES;
    const [estonian, english] = lines[this.outcries++ % lines.length];
    this.game.say(house ? `${house.person}: „${estonian}“` : estonian, english, LINE_STAYS);
  }

  // What the owner has to say about it when the car is back with a delivery.
  complaintOf(house) {
    return COMPLAINTS[this.upset.get(house)] ?? null;
  }

  // What was broken there, if anything. It is not brought up again.
  forgiveAt(id) {
    const house = [...this.upset.keys()].find((owner) => owner.id === id);
    const kind = this.upset.get(house);
    this.upset.delete(house);
    return kind ?? null;
  }

  mend(piece) {
    piece.isBroken = false;
    for (const { bucket, start, end } of piece.bits.flat()) this.redraw(bucket, start, end, (i) => bucket.index[i]);
    for (const mesh of piece.signs) {
      mesh.visible = true;
      if (!piece.upright) continue;
      mesh.position.copy(piece.upright.place);
      mesh.quaternion.copy(piece.upright.turn);
      mesh.updateMatrix();
    }
    for (const solid of piece.solids) this.car.grid.add(solid);
    this.bakedShadows.changedAt(this.middleOf(piece), SHADOW_REACH);
  }

  reset() {
    for (const piece of this.broken) this.mend(piece);
    for (const wreck of this.wrecks.splice(0)) wreck.dispose();
    this.upset.clear();
  }

  save() {
    return breakables.flatMap(({ isBroken }, i) => (isBroken ? [i] : []));
  }

  // The bits have been swept up by the time the round goes on.
  restore(broken) {
    for (const piece of broken.map((i) => breakables[i]).filter((found) => found && !found.isBroken)) {
      for (const solid of piece.solids) this.car.grid.remove(solid);
      for (const mesh of piece.signs) mesh.visible = false;
      this.vanish(piece);
    }
  }
}
