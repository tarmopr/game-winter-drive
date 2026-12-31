import * as THREE from 'three';
import { canvasOf, textureOf } from './coachwork.js';

const STRENGTH = 0.62;
const ABOVE_SNOW = 0.012;

const softSpot = textureOf((() => {
  const canvas = canvasOf(64, 64);
  const ctx = canvas.getContext('2d');
  const fade = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
  fade.addColorStop(0, `rgba(0, 0, 0, ${STRENGTH})`);
  fade.addColorStop(0.5, `rgba(0, 0, 0, ${STRENGTH * 0.45})`);
  fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  return canvas;
})());

// Where something stands on the snow no light gets in. Without this the whole thing floats.
export class ContactShadows {
  // spots: how wide and how long each of them is, and where it lies.
  constructor(spots) {
    const material = new THREE.MeshBasicMaterial({ map: softSpot, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, spots.length);
    this.pen = new THREE.Matrix4();
    spots.forEach(({ width, length, x, z }, i) => this.lay(i, width, length, x, z));
  }

  lay(i, width, length, x, z) {
    this.mesh.setMatrixAt(i, this.pen.makeScale(width, 1, length).setPosition(x, ABOVE_SNOW, z));
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
