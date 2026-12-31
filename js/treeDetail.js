import * as THREE from 'three';

const NEAR_REACH = 24;
const MIDDLE_DEPTH = 22;
const MESH_REACH = 70;
const FADE_BAND = 5;
const COARSE_ENOUGH_FOR_A_MIRROR = NEAR_REACH + MIDDLE_DEPTH + FADE_BAND;

class InstancePool {
  constructor(source, material, capacity, renderOrder) {
    this.source = source;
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

  show(count) {
    this.mesh.count = count;
    this.mesh.visible = count > 0;
  }

  commit() {
    this.show(this.count);
    for (const [attribute, size] of [[this.mesh.instanceMatrix, 16], [this.presence, 1]]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.count * size);
      attribute.needsUpdate = true;
    }
  }
}

const weightWithin = (reach, distance) => Math.min(1, Math.max(0, (reach + FADE_BAND - distance) / FADE_BAND));
const reachesOf = ({ middle, distant }, near, last) => [...(distant ? [near] : []), ...(middle ? [near + MIDDLE_DEPTH] : []), last];
const fadingOut = (weight) => (weight < 1 ? weight : 0);
const byDistance = (a, b) => a.distance - b.distance;
const fadingIn = (weight) => (weight > 0 ? -weight : 0);

// Each tree picks its own detail level, and neighbouring levels cross-fade through complementary dither patterns.
export class TreeDetail {
  constructor(impostorMaterial, impostorGeometry) {
    this.impostorMaterial = impostorMaterial;
    this.impostorGeometry = impostorGeometry;
    this.trees = [];
    this.kinds = new Map();
    this.frusta = [];
    this.visible = [];
    this.others = [];
    this.share = 1;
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
    const tree = { kind, matrix, sphere, impostor, reaches: reachesOf(geometry.userData, NEAR_REACH * Math.min(1, scale * scale), impostor ? MESH_REACH : Infinity), x: matrix.elements[12], z: matrix.elements[14], distance: 0 };
    this.trees.push(tree);
    return tree;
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
      const { middle, distant } = geometry.userData;
      kind.pools = [geometry, middle, distant].filter(Boolean).map((detail, i) => pool(detail, material, count, i - 4));
    }
    this.impostors = pool(this.impostorGeometry, this.impostorMaterial, this.trees.length, -1);
    this.tiles = new THREE.InstancedBufferAttribute(new Float32Array(this.trees.length * 2), 2).setUsage(THREE.DynamicDrawUsage);
    this.impostors.geometry.setAttribute('tile', this.tiles);
    for (const tree of this.trees) tree.kind.pools[0].push(tree.matrix, 0);
    this.commit();
  }

  // All the trees around one spot, whether anybody looks at them or not.
  gather({ x, z }, reach) {
    for (const pool of this.pools) pool.count = 0;
    for (const { kind, matrix, ...tree } of this.trees) if (Math.hypot(tree.x - x, tree.z - z) < reach) kind.pools[0].push(matrix, 0);
    this.commit();
  }

  // Good until the next question: the frusta are used again. Asked for every tree in every frame, so the answer makes nothing new.
  isIn(cameras) {
    const { frusta } = this;
    cameras.forEach((camera, i) => (frusta[i] ??= new THREE.Frustum()).setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)));
    return (tree) => {
      for (let i = 0; i < cameras.length; i++) if (frusta[i].intersectsSphere(tree.sphere)) return true;
      return false;
    };
  }

  sortByDistance(eye, isAhead) {
    const { visible, others } = this;
    visible.length = others.length = 0;
    for (const tree of this.trees) {
      const dx = tree.x - eye.x;
      const dz = tree.z - eye.z;
      tree.distance = Math.sqrt(dx * dx + dz * dz);
      (isAhead(tree) ? visible : others).push(tree);
    }
    visible.sort(byDistance);
  }

  // The trees in the beam of the headlights stand first in the pools, because only they are drawn for its shadow.
  // Those that only a mirror shows stand last, none of them in detail, and are drawn for the mirror alone.
  update(eye, camera, beam, mirrors) {
    this.sortByDistance(eye, this.isIn([camera, beam]));
    const { visible, others } = this;
    const isLit = this.isIn([beam]);

    for (const pool of this.pools) pool.count = 0;
    for (const tree of visible) if (isLit(tree)) this.place(tree, tree.distance / this.share);
    for (const pool of this.pools) pool.countInBeam = pool.count;
    for (const tree of visible) if (!isLit(tree)) this.place(tree, tree.distance / this.share);
    for (const pool of this.pools) pool.countAhead = pool.count;
    if (mirrors.length) {
      const isMirrored = this.isIn(mirrors);
      for (const tree of others) if (isMirrored(tree)) this.place(tree, Math.max(COARSE_ENOUGH_FOR_A_MIRROR, tree.distance));
    }
    this.tiles.needsUpdate = true;
    this.commit();
    for (const pool of this.pools) pool.show(pool.countAhead);
  }

  place({ kind, matrix, impostor, reaches }, distance) {
    let finerWeight = 0;
    for (let i = 0; i < reaches.length; i++) {
      const weight = weightWithin(reaches[i], distance);
      if (weight > 0) kind.pools[i].push(matrix, finerWeight > 0 ? fadingIn(finerWeight) : fadingOut(weight));
      if (weight === 1) return;
      finerWeight = weight;
    }
    this.tiles.setXY(this.impostors.count, impostor.tile, impostor.view);
    this.impostors.push(impostor.matrix, fadingIn(finerWeight));
  }

  commit() {
    for (const pool of this.pools) pool.commit();
  }

  withTreesInBeam(draw) {
    this.withSome('countInBeam', draw);
  }

  withMirroredTrees(draw) {
    this.withSome('count', draw);
  }

  withSome(count, draw) {
    for (const pool of this.pools) pool.show(pool[count]);
    this.withCoarseTrees(draw);
    for (const pool of this.pools) pool.show(pool.countAhead);
  }

  withCoarseTrees(draw) {
    const kinds = [...this.kinds.values()].filter(({ geometry }) => geometry.userData.distant);
    for (const { pools } of kinds) for (const { geometry } of pools) geometry.setIndex(pools.at(-1).source.index);
    draw();
    for (const { pools } of kinds) for (const { geometry, source } of pools) geometry.setIndex(source.index);
  }
}

const viewProjection = new THREE.Matrix4();
