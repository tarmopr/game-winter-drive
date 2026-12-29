import * as THREE from 'three';
import { Figure, v3 } from './sculpt.js';
import { clamp, valueNoise } from './util.js';

const CREASE = Math.cos(0.7);
const BEVEL = 0.09;
const PAINTED_UP_TO = 2.5;

export const speckle = (x, y) => 0.5 + 0.5 * valueNoise(x, y);
export const canvasOf = (width, height) => Object.assign(document.createElement('canvas'), { width, height });

export function textureOf(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// Rounds the shading over gentle edges and keeps the sharp ones.
function smoothGentleEdges(geometry) {
  const { position } = geometry.attributes;
  const count = position.count;
  const faces = [];
  const around = new Map();
  const keyOf = (i) => [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 2000)).join();
  const corner = (i) => v3().fromBufferAttribute(position, i);
  for (let i = 0; i < count; i += 3) {
    const a = corner(i);
    const area = corner(i + 1).sub(a).cross(corner(i + 2).sub(a));
    const face = { area, direction: area.clone().normalize() };
    faces.push(face);
    for (let k = 0; k < 3; k++) {
      const key = keyOf(i + k);
      if (!around.has(key)) around.set(key, []);
      around.get(key).push(face);
    }
  }
  const normals = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const own = faces[Math.floor(i / 3)].direction;
    const sum = v3();
    for (const { area, direction } of around.get(keyOf(i))) if (direction.dot(own) > CREASE) sum.add(area);
    sum.normalize().toArray(normals, i * 3);
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return geometry;
}

// The livery holds the left side in its upper half and the right side in its lower half.
function paintUv(geometry, length, height) {
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i += 3) {
    const isLeft = position.getX(i) + position.getX(i + 1) + position.getX(i + 2) > 0;
    for (let k = i; k < i + 3; k++) {
      const along = 0.5 + ((isLeft ? -1 : 1) * position.getZ(k)) / length;
      uv.setXY(k, along, clamp(position.getY(k) / height, 0.002, 0.998) * 0.5 + (isLeft ? 0.5 : 0));
    }
  }
  return geometry;
}

// Shapes are drawn from the side with the nose to the left, so that extruding them builds towards the vehicle's left.
export function shell(shape, from, to, length, height = PAINTED_UP_TO) {
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: to - from - BEVEL * 2, bevelThickness: BEVEL, bevelSize: BEVEL, bevelOffset: -BEVEL, bevelSegments: 4, curveSegments: 10 });
  geometry.translate(0, 0, from + BEVEL).rotateY(Math.PI / 2);
  return paintUv(smoothGentleEdges(geometry), length, height);
}

export function snowCap({ halfWidth, roof, middle, halfLength }) {
  const geometry = new THREE.PlaneGeometry(1, 1, 26, 54).rotateX(-Math.PI / 2);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i) * 2;
    const v = position.getZ(i) * 2;
    const edge = Math.max(0, 1 - Math.max(Math.abs(u), Math.abs(v)) ** 7);
    const lumps = 0.8 + 0.45 * speckle(u * 3 + 11, v * 6 + 11);
    position.setXYZ(i, u * halfWidth, roof - 0.03 + 0.15 * Math.sqrt(edge) * lumps, middle + v * halfLength);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function wheel(material, radius) {
  const size = radius / 0.36;
  const outline = [[0, 0.02], [0.10, 0.035], [0.20, 0.02], [0.215, 0.05], [0.225, 0.075], [0.30, 0.095], [0.345, 0.075], [0.36, 0.03], [0.36, -0.09], [0.2, -0.10]];
  const geometry = new THREE.LatheGeometry(outline.map(([out, x]) => new THREE.Vector2(out * size, x * size)), 30).rotateZ(-Math.PI / 2);
  const colorAt = (p) => {
    const out = Math.hypot(p.y, p.z) / size;
    if (out > 0.212) return [0.016, 0.016, 0.017];
    return out < 0.06 ? [0.25, 0.26, 0.27] : [0.58, 0.52, 0.40];
  };
  return new Figure().add(geometry, colorAt).build(material);
}

// Meshes of one material that never move apart become one, to be drawn in one go.
export function joinStill(group) {
  const byMaterial = new Map();
  for (const mesh of group.children.filter(({ isMesh, layers }) => isMesh && layers.isEnabled(0))) byMaterial.set(mesh.material, [...(byMaterial.get(mesh.material) ?? []), mesh]);
  for (const [material, meshes] of byMaterial) {
    if (meshes.length < 2) continue;
    const parts = meshes.map((mesh) => {
      mesh.updateMatrix();
      return (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()).applyMatrix4(mesh.matrix);
    });
    const joined = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) joined.setAttribute(name, new THREE.Float32BufferAttribute(parts.flatMap((part) => [...part.attributes[name].array]), size));
    group.remove(...meshes);
    group.add(new THREE.Mesh(joined, material));
  }
}

export const glassAt = (geometry, material, position, turn) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(position);
  mesh.rotation.set(...turn);
  return mesh;
};

export const glowing = (color) => new THREE.MeshBasicMaterial({ color });

export function glowMesh(geometry, material, position) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(position);
  mesh.layers.set(1);
  return mesh;
}
