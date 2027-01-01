import { SNOW } from './houseParts.js';
import { villageMaterial } from './lighting.js';
import { mix3, step01 } from './sculpt.js';
import { lerp, smoothstep, valueNoise } from './util.js';

const [RED, GREY, LICHEN] = [[0.34, 0.285, 0.26], [0.185, 0.17, 0.17], [0.30, 0.33, 0.22]];
export const SNOW_ON_GRANITE = SNOW.toArray().map((c) => c * 0.8);

// Grain and the edge of the snow are finer than the mesh.
const pars = 'varying vec3 vStone, vFacing;';
const grained = /* glsl */ `
{
  vec3 facing = pow(abs(normalize(vFacing)), vec3(4.0));
  float grain = dot(facing / (facing.x + facing.y + facing.z), vec3(texture2D(uNoise, vStone.zy * 3.1).b, texture2D(uNoise, vStone.xz * 3.1 + 0.3).b, texture2D(uNoise, vStone.xy * 3.1 + 0.6).b));
  grain += 0.55 * (texture2D(uNoise, vec2(vStone.x + vStone.z, vStone.y - vStone.z) * 0.37).r - 0.5);
  float whiteness = dot(diffuseColor.rgb, vec3(0.333));
  float snow = smoothstep(0.40, 0.52, whiteness + (grain - 0.5) * 0.30);
  vec3 rock = min(diffuseColor.rgb, vec3(0.30)) * mix(0.55, 1.35, smoothstep(0.30, 0.70, grain));
  diffuseColor.rgb = mix(rock, vec3(0.80), snow);
}
`;

export const graniteMaterial = () => villageMaterial({ vertexColors: true, roughness: 0.9 }, { wrap: 0.12, vertexPars: pars, vertexPosition: 'vStone = position; vFacing = normal;', fragmentPars: pars, fragmentColor: grained });

// The same in every direction, so that no side of a stone is streaked.
function patches(x, y, z) {
  const layer = Math.floor(z);
  const [below, above] = [layer, layer + 1].map((i) => valueNoise(x + 37.7 * i, y + 17.3 * i));
  return lerp(below, above, smoothstep(0, 1, z - layer));
}

// What shows where no snow lies, before the grain.
export function graniteAt(p) {
  const speckled = mix3(RED, GREY, 0.35 + 0.9 * patches(p.x * 7 + 9, p.y * 7 + 9, p.z * 7 + 9));
  return mix3(speckled, LICHEN, step01(0.15, 0.4, patches(p.x * 4 + 70, p.y * 4 + 70, p.z * 4 + 70)) * 0.8);
}
