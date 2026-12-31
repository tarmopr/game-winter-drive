import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';

// The slope of the ground round a place, as metres above or below it.
export function slopeAt(place) {
  const middle = groundHeight(place.x, place.z);
  return (x, z) => groundHeight(place.x + x, place.z + z) - middle;
}

// A round patch of snow on whatever slope there is. heightAt takes places from -1 to 1, and gives metres above the ground.
export function snowShape(radius, slope, heightAt) {
  const surface = new THREE.RingGeometry(0.001, 1, 96, 40);
  const { position } = surface.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y] = [position.getX(i), position.getY(i)];
    position.setXYZ(i, x * radius, slope(x * radius, -y * radius) + heightAt(x, y), -y * radius);
  }
  surface.computeVertexNormals();
  return surface;
}

// Fades out towards its rim, so that nobody sees where the patch ends and the ground begins.
export function snowShapeMaterial(radius, more) {
  const varying = 'varying vec2 vOnPatch;';
  return villageMaterial({ roughness: 0.95, transparent: true, ...more }, {
    wrap: 0.3, ambient: 1.6, vertexPars: varying, vertexPosition: 'vOnPatch = position.xz;', fragmentPars: varying,
    fragmentColor: `
float grain = texture2D(uNoise, vWorldPoint.xz * 0.9).g * 0.6 + texture2D(uNoise, vWorldPoint.xz * 2.7 + 0.4).r * 0.4;
diffuseColor.rgb *= 0.80 + 0.40 * grain;
diffuseColor.a *= 1.0 - smoothstep(0.62, 0.97, length(vOnPatch) / ${radius.toFixed(3)} + (grain - 0.5) * 0.30);`,
  });
}
