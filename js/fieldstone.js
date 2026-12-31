import * as THREE from 'three';

const signedPower = (value, exponent) => Math.sign(value) * Math.abs(value) ** exponent;

export function fieldstone(kit, random, x, y, z, rx, ry, rz, [around, down] = [14, 8]) {
  const squareness = random.range(0.62, 0.85);
  const phase = random.range(0, 20);
  const roll = random.range(-0.16, 0.16);
  const tint = new THREE.Color(random.pick([0xc9c2b6, 0xb9a498, 0xa9adb2, 0xc4aca0, 0x9a968e])).multiplyScalar(random.range(0.5, 0.95));
  kit.grid('plaster', around, down, (u, v) => {
    const theta = u * Math.PI * 2;
    const phi = v * Math.PI;
    const nx = signedPower(Math.sin(phi), squareness) * signedPower(Math.cos(theta), squareness);
    const ny = signedPower(Math.cos(phi), squareness);
    const nz = signedPower(Math.sin(phi), squareness) * signedPower(Math.sin(theta), squareness);
    const swell = 1 + 0.09 * Math.sin(nx * 2.6 + phase) * Math.cos(ny * 2.2 + phase * 1.7) + 0.05 * Math.sin(nz * 4.1 + nx * 3.3 + phase * 0.6);
    const px = nx * rx * swell;
    const py = ny * ry * swell;
    return new THREE.Vector3(x + px * Math.cos(roll) - py * Math.sin(roll), y + px * Math.sin(roll) + py * Math.cos(roll), z + nz * rz * swell);
  }, tint);
}
