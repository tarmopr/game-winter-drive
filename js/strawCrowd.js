import * as THREE from 'three';
import { ContactShadows } from './contactShadows.js';
import { drawByApparentSize } from './detail.js';
import { STRAW_MANS_SHADE, STRAW_MEN, strawManInTheRow } from './strawMan.js';

// As large as one of them looks small: a crowd gets fewer triangles each.
const LOOKS_AS_LARGE_AS = 0.16;
const TINTS = [0xffffff, 0xe4dccb, 0xd3dbe4, 0xf2e2d2, 0xcfc9bf].map((tint) => new THREE.Color(tint));
const NOBODY = new THREE.Matrix4().makeScale(0, 0, 0);

// Many men of straw as a handful of meshes. Each stands where he is put, and only his head turns.
export class StrawCrowd {
  // places: where each may stand in the world. origin: where the crowd hangs, and how far it reaches from there.
  constructor(material, places, origin, reach) {
    this.root = new THREE.Group();
    this.fromWorld = new THREE.Matrix4().makeTranslation(-origin.x, -origin.y, -origin.z);
    this.places = places.map((matrix) => ({ standing: matrix, matrix: matrix.clone().premultiply(this.fromWorld), lies: new THREE.Matrix4(), isLying: false, looks: null, head: 0 }));
    this.pen = new THREE.Matrix4();
    const room = new THREE.Sphere(new THREE.Vector3(0, 1, 0), reach);
    const models = STRAW_MEN.map((looks) => {
      const { body, head } = strawManInTheRow(looks);
      return [body, head].map((figure) => this.meshOf(figure.build(material), places.length, room));
    });
    this.models = new Map(STRAW_MEN.map((looks, i) => [looks, models[i]]));
    const { width, length } = STRAW_MANS_SHADE;
    this.shades = new ContactShadows(places.map(() => ({ width, length, x: 0, z: 0 }))).mesh;
    this.shades.boundingSphere = room;
    this.root.add(this.shades);
  }

  meshOf({ geometry, material }, count, room) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.boundingSphere = room;
    drawByApparentSize(mesh, LOOKS_AS_LARGE_AS);
    mesh.setColorAt(0, TINTS[0]);
    mesh.count = 0;
    this.root.add(mesh);
    return mesh;
  }

  // looks: one of STRAW_MEN, or null for an empty place.
  put(index, looks) {
    this.places[index].looks = looks;
    for (const meshes of this.models.values()) for (const mesh of meshes) mesh.count = 0;
    this.places.forEach((place, i) => this.lineUp(place, i));
  }

  // Each kind has a list of its own, without gaps, because an empty place in it would be drawn as well.
  lineUp(place, index) {
    if (place.looks) {
      for (const mesh of this.models.get(place.looks)) {
        place.inList = mesh.count++;
        mesh.setColorAt(place.inList, TINTS[index % TINTS.length]);
        mesh.instanceColor.needsUpdate = true;
      }
    }
    this.draw(index);
  }

  // topple: what has become of his place in the world, or null once he stands in it again.
  lay(index, topple) {
    const place = this.places[index];
    place.isLying = Boolean(topple);
    if (topple) place.lies.copy(this.fromWorld).multiply(topple).multiply(place.standing);
    this.draw(index);
  }

  turnHead(index, head) {
    this.places[index].head = head;
    this.draw(index);
  }

  draw(index) {
    const { matrix, lies, isLying, looks, inList, head } = this.places[index];
    const at = isLying ? lies : matrix;
    this.shade(index, looks && !isLying ? matrix : NOBODY);
    if (!looks) return;
    const [body, top] = this.models.get(looks);
    this.write(body, inList, at);
    this.write(top, inList, this.pen.makeRotationY(head).premultiply(at));
  }

  shade(index, matrix) {
    const { width, length } = STRAW_MANS_SHADE;
    this.write(this.shades, index, this.pen.makeScale(width, 1, length).setPosition(0, 0.02, 0).premultiply(matrix));
  }

  write(mesh, index, matrix) {
    mesh.setMatrixAt(index, matrix);
    mesh.instanceMatrix.needsUpdate = true;
  }
}
