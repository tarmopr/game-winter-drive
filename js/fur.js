import * as THREE from 'three';
import { distanceTo, heightOfPicture, levelFor, pixelsPerMetre } from './detail.js';
import { shared, villageMaterial } from './lighting.js';
import { keepUpWith } from './tailor.js';

const SHELLS = 22;
// The first few layers already span the coat, the later ones fill the gaps between them.
const LAYERS = [[0, 4], [2, 4], [1, 2]].flatMap(([from, step]) => Array.from({ length: Math.ceil((SHELLS - from) / step) }, (_, i) => 1 - (from + i * step) / SHELLS));
const LAYER_COUNTS = [6, 11, SHELLS];
const FULL_COAT_WITHIN = 11;
const BARE_BEYOND = 30;

// The nearer half of the coat is drawn in layers. Each strand ends at its own height and lies the way the coat is combed.
const coatVisibility = /* glsl */ `
float coatNearness(vec3 rootPoint) {
  float distance = -(modelViewMatrix * vec4(rootPoint, 1.0)).z / projectionMatrix[1][1] * 1.96;
  return 1.0 - smoothstep(${FULL_COAT_WITHIN.toFixed(1)}, ${BARE_BEYOND.toFixed(1)}, distance);
}
`;

const strandsGlsl = /* glsl */ `
varying vec3 vRoot; varying vec3 vLie; varying float vShell; varying float vPile; varying float vNearness;
float strandGrain() { return fract(texelFetch(uBlueNoise, ivec2(gl_FragCoord.xy) & 63, 0).r); }
vec3 strandHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
// Tufts are longer along the coat than across it.
float tufts(vec3 p) {
  vec3 along = vLie / max(length(vLie), 1e-5);
  p -= along * dot(p, along) * 0.62;
  return texture2D(uNoise, p.zy * 1.9 + p.x * 0.7).g * 0.5 + texture2D(uNoise, p.xz * 2.3 + p.y * 1.1).r * 0.5;
}
`;

const undercoatColor = /* glsl */ `
if (vPile > 0.0) {
  diffuseColor.rgb *= mix(0.94 + 0.12 * tufts(vRoot * 2.0), 0.42, vNearness * smoothstep(0.0, 0.006, vPile));
}
`;

const strandColor = /* glsl */ `
float strandTone;
{
  if (vPile < 0.0006 || vNearness < 0.01) discard;
  float fineness = mix(620.0, 210.0, smoothstep(0.006, 0.05, vPile));
  vec3 q = vRoot * fineness;
  vec3 cell = floor(q);
  vec3 h = strandHash(cell);
  float sharp = 1.0 - smoothstep(0.35, 1.1, length(fwidth(vRoot)) * fineness);
  float aside = length(fract(q) - 0.5 - (h - 0.5) * 0.5);
  float strand = mix(0.55, (0.45 + 0.75 * h.x) * smoothstep(0.80, 0.25, aside), sharp);
  float tuft = tufts(vRoot * mix(7.0, 3.0, smoothstep(0.01, 0.05, vPile)));
  float height = strand * mix(0.70, 1.30, smoothstep(0.32, 0.68, tuft));
  float cover = clamp((height - vShell) / mix(0.85, 0.16, sharp) + 0.5, 0.0, 1.0);
  cover = floor(cover * uCoverageSamples + strandGrain()) / uCoverageSamples;
  if (cover < 0.02) discard;
  diffuseColor.a = cover;
  strandTone = mix(0.55, h.y, sharp);
  diffuseColor.rgb *= mix(0.50, 1.28, smoothstep(0.0, 0.85, vShell)) * (0.78 + 0.44 * strandTone) * (0.92 + 0.16 * tuft);
}
`;

const strandSurface = /* glsl */ `
{
  vec3 ruffle = vec3(tufts(vRoot * 5.0 + 0.31), tufts(vRoot * 5.0 + 0.67), tufts(vRoot * 5.0 + 0.13)) - 0.5;
  normal = normalize(vNormal + mat3(viewMatrix) * ruffle * 1.1);
}
`;

// Frost sits in the pale hair and sends the beam straight back, the dark hair swallows it.
const frostFinish = /* glsl */ `
{
  vec3 beamDirection;
  float beam = headIrradiance(vWorldPoint, beamDirection).g;
  if (beam > 0.0002) outgoingLight += diffuseColor.rgb * diffuseColor.rgb * vec3(1.0, 0.94, 0.82) * 0.85 * (1.0 - exp(-beam * 250.0)) * headVisibility(vWorldPoint);
}
`;

const coatPars = 'attribute float pile; attribute vec3 lie; varying vec3 vRoot; varying vec3 vLie; varying float vShell; varying float vPile; varying float vNearness;';
const strandPars = `attribute float shell; ${coatPars}`;
const liesFlat = 'vRoot = position; vLie = lie; vShell = 0.0; vPile = pile; vNearness = coatNearness(position);';
const standsUp = `vRoot = position; vLie = lie; vShell = shell; vPile = pile; vNearness = coatNearness(position);
      transformed += (normalize(objectNormal) * pile * shell + lie * shell * shell) * vNearness;`;

let materials;
export function furMaterials() {
  materials ??= {
    undercoat: villageMaterial({ vertexColors: true, roughness: 0.96 }, {
      wrap: 0.3, ambient: 1.25,
      vertexPars: `${coatPars} ${coatVisibility}`,
      vertexPosition: liesFlat,
      fragmentPars: strandsGlsl, fragmentColor: undercoatColor, fragmentFinish: frostFinish,
    }),
    strands: makeStrands(),
  };
  return materials;
}

export function makeStrands({ fragmentPars = '', ...options } = {}) {
  return Object.assign(villageMaterial({ vertexColors: true, roughness: 0.82 }, {
    wrap: 0.42, headWrap: 0.36, ambient: 1.3, ...options,
    vertexPars: strandPars + coatVisibility,
    vertexPosition: standsUp,
    fragmentPars: strandsGlsl + fragmentPars, fragmentColor: strandColor, fragmentSurface: strandSurface, fragmentFinish: frostFinish,
  }), { alphaToCoverage: true });
}

// The same coat for a room, whose lamps are ordinary ones.
function lampLit(roughness, { vertexPars, vertexPosition, fragmentColor, fragmentSurface = '' }) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness });
  material.customProgramCacheKey = () => vertexPosition + fragmentColor;
  material.onBeforeCompile = (shader) => {
    const { uNoise, uBlueNoise, uCoverageSamples } = shared;
    Object.assign(shader.uniforms, { uNoise, uBlueNoise, uCoverageSamples });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertexPars}${coatVisibility}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertexPosition}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D uNoise, uBlueNoise; uniform float uCoverageSamples;\n${strandsGlsl}`)
      .replace('#include <alphatest_fragment>', `${fragmentColor}\n#include <alphatest_fragment>`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${fragmentSurface}`);
  };
  return material;
}

export const lampLitFur = () => ({
  undercoat: lampLit(0.96, { vertexPars: coatPars, vertexPosition: liesFlat, fragmentColor: undercoatColor }),
  strands: Object.assign(lampLit(0.82, { vertexPars: strandPars, vertexPosition: standsUp, fragmentColor: strandColor, fragmentSurface: strandSurface }), { alphaToCoverage: true }),
});

const layerHeights = new Float32Array(LAYERS);

function layersFor(longestPile, distance, camera, height) {
  if ((distance * 1.96) / camera.projectionMatrix.elements[5] > BARE_BEYOND) return 0;
  const longest = longestPile * pixelsPerMetre(distance, camera, height);
  return LAYER_COUNTS.find((count) => count >= longest) ?? SHELLS;
}

export function growCoat(mesh, strands = furMaterials().strands) {
  const { geometry } = mesh;
  const layered = new THREE.InstancedBufferGeometry();
  layered.setAttribute('shell', new THREE.InstancedBufferAttribute(layerHeights, 1));
  layered.instanceCount = SHELLS;
  let longestPile = 0;
  const coverAll = () => {
    Object.assign(layered, { index: geometry.index, boundingSphere: geometry.boundingSphere });
    for (const [name, attribute] of Object.entries(geometry.attributes)) layered.setAttribute(name, attribute);
    layered.setDrawRange(0, geometry.drawRange.count);
    longestPile = geometry.attributes.pile.array.reduce((longest, pile) => Math.max(longest, pile), 0);
  };
  keepUpWith(geometry, coverAll);
  const coat = new THREE.Mesh(layered, strands);
  // The second layer stays out of the shadow maps.
  coat.layers.set(1);
  coat.onBeforeRender = (renderer, scene, camera) => {
    const distance = distanceTo(geometry, mesh, camera);
    const height = heightOfPicture(renderer);
    const { start, count } = levelFor(geometry, geometry.boundingSphere.radius, distance, camera, height);
    layered.setDrawRange(start, count);
    layered.instanceCount = layersFor(longestPile, distance, camera, height);
  };
  mesh.add(coat);
  return mesh;
}
