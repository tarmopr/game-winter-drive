import * as THREE from 'three';

// What every coach that is not pressed from sheet metal is put together with.
export const placed = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
export const rod = (radius, length, sides = 16, top = radius) => new THREE.CylinderGeometry(top, radius, length, sides);
export const ACROSS = Math.PI / 2;

// Boards that have stood outside for some winters. The grain runs along them, and no two are equally grey.
export const woodGrain = (along, across, up) => /* glsl */ `
{
  float ring = bodyAt.${up} * 17.0 + bodyAt.${across} * 11.0;
  float grain = texture2D(uNoise, vec2(bodyAt.${along} * 0.55, ring)).r * 0.6 + texture2D(uNoise, vec2(bodyAt.${along} * 1.9, ring * 2.7)).r * 0.4;
  float weather = texture2D(uNoise, vec2(bodyAt.${along} * 0.35, bodyAt.${up} * 1.3 + bodyAt.${across})).g;
  float grey = dot(diffuseColor.rgb, vec3(0.33));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(grey * 1.05), smoothstep(0.35, 0.75, weather) * 0.6) * (0.50 + 0.85 * grain);
}
`;
