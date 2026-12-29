import * as THREE from 'three';

const NEAR_REACH = 24;
const MESH_REACH = 70;
const FADE_BAND = 5;

class InstancePool {
  constructor(source, material, capacity, renderOrder) {
    this.geometry = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(source.attributes)) this.geometry.setAttribute(name, attribute);
    this.geometry.setIndex(source.index);
    this.presence = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('presence', this.presence);
    this.mesh = new THREE.InstancedMesh(this.geometry, material, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.count = 0;
  }

  push(matrix, presence) {
    matrix.toArray(this.mesh.instanceMatrix.array, this.count * 16);
    this.presence.array[this.count] = presence;
    this.count++;
  }

  commit() {
    this.mesh.count = this.count;
    this.mesh.visible = this.count > 0;
    for (const [attribute, size] of [[this.mesh.instanceMatrix, 16], [this.presence, 1]]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.count * size);
      attribute.needsUpdate = true;
    }
  }
}

const weightWithin = (reach, distance) => Math.min(1, Math.max(0, (reach + FADE_BAND - distance) / FADE_BAND));
const fadingOut = (weight) => (weight < 1 ? weight : 0);
const fadingIn = (weight) => (weight > 0 ? -weight : 0);

// Each tree picks its own detail level, and neighbouring levels cross-fade through complementary dither patterns.
export class TreeDetail {
  constructor(impostorMaterial, impostorGeometry) {
    this.impostorMaterial = impostorMaterial;
    this.impostorGeometry = impostorGeometry;
    this.trees = [];
    this.kinds = new Map();
    this.frusta = [];
  }

  impostorSample() {
    const geometry = this.impostorGeometry.clone();
    geometry.setAttribute('tile', new THREE.InstancedBufferAttribute(new Float32Array(2), 2));
    return geometry;
  }

  add(geometry, material, matrix, impostor) {
    const kind = this.kinds.get(geometry) ?? { geometry, material, count: 0 };
    kind.count++;
    this.kinds.set(geometry, kind);
    const scale = matrix.getMaxScaleOnAxis();
    const sphere = new THREE.Sphere(geometry.boundingSphere.center.clone().applyMatrix4(matrix), geometry.boundingSphere.radius * scale);
    this.trees.push({ kind, matrix, sphere, impostor, nearReach: NEAR_REACH * Math.min(1, scale * scale), x: matrix.elements[12], z: matrix.elements[14], distance: 0 });
  }

  build(group) {
    this.pools = [];
    const pool = (...args) => {
      const made = new InstancePool(...args);
      this.pools.push(made);
      group.add(made.mesh);
      return made;
    };
    for (const kind of this.kinds.values()) {
      const { geometry, material, count } = kind;
      kind.near = pool(geometry, material, count, -3);
      if (geometry.userData.distant) kind.distant = pool(geometry.userData.distant, material, count, -2);
    }
    this.impostors = pool(this.impostorGeometry, this.impostorMaterial, this.trees.length, -1);
    this.tiles = new THREE.InstancedBufferAttribute(new Float32Array(this.trees.length * 2), 2).setUsage(THREE.DynamicDrawUsage);
    this.impostors.geometry.setAttribute('tile', this.tiles);
    for (const tree of this.trees) tree.kind.near.push(tree.matrix, 0);
    this.commit();
  }

  update(eye, cameras) {
    cameras.forEach((camera, i) => {
      this.frusta[i] ??= new THREE.Frustum();
      this.frusta[i].setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    });
    const visible = this.trees.filter((tree) => this.frusta.some((frustum) => frustum.intersectsSphere(tree.sphere)));
    for (const tree of visible) tree.distance = Math.hypot(tree.x - eye.x, tree.z - eye.z);
    visible.sort((a, b) => a.distance - b.distance);

    for (const pool of this.pools) pool.count = 0;
    for (const tree of visible) this.place(tree);
    this.tiles.needsUpdate = true;
    this.commit();
  }

  place({ kind, matrix, impostor, nearReach, distance }) {
    const nearWeight = kind.distant ? weightWithin(nearReach, distance) : 1;
    const meshWeight = impostor ? weightWithin(MESH_REACH, distance) : 1;
    if (meshWeight > 0) {
      if (!kind.distant) kind.near.push(matrix, fadingOut(meshWeight));
      else {
        if (nearWeight > 0) kind.near.push(matrix, fadingOut(nearWeight));
        if (nearWeight < 1) kind.distant.push(matrix, nearWeight > 0 ? fadingIn(nearWeight) : fadingOut(meshWeight));
      }
    }
    if (meshWeight < 1) {
      this.tiles.setXY(this.impostors.count, impostor.tile, impostor.view);
      this.impostors.push(impostor.matrix, fadingIn(meshWeight));
    }
  }

  commit() {
    for (const pool of this.pools) pool.commit();
  }

  withCoarseNearTrees(draw) {
    const kinds = [...this.kinds.values()].filter((kind) => kind.distant);
    for (const { near, geometry } of kinds) near.geometry.setIndex(geometry.userData.distant.index);
    draw();
    for (const { near, geometry } of kinds) near.geometry.setIndex(geometry.index);
  }
}

const viewProjection = new THREE.Matrix4();
