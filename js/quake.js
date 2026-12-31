import * as THREE from 'three';

// Where moss a few metres thick floats on water, the ground runs away in rings from whatever drives over it: x, z, how far the rings have run, and how high they are in metres.
export const quakeUniforms = { uQuake: { value: new THREE.Vector4() } };

export const quakePars = /* glsl */ `
uniform vec4 uQuake;
float quakeAt(vec2 p) {
  float d = distance(p, uQuake.xy);
  return uQuake.w * sin(d * 1.05 - uQuake.z) * exp(-d * 0.085) * smoothstep(1.4, 4.5, d);
}
vec2 quakeTilt(vec2 p) {
  float here = quakeAt(p);
  return vec2(quakeAt(p + vec2(0.4, 0.0)) - here, quakeAt(p + vec2(0.0, 0.4)) - here) / 0.4;
}
`;
export const quakeLifts = 'if (uQuake.w > 0.0005) transformed.y += quakeAt(position.xz);';
export const quakeTurns = 'if (uQuake.w > 0.0005) { vec2 tilt = quakeTilt(position.xz); objectNormal = normalize(objectNormal - vec3(tilt.x, 0.0, tilt.y)); }';
