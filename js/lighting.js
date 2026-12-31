import * as THREE from 'three';
import { WORLD_HALF, houses, deliveries } from './layout.js';
import { carVolumeGlsl } from './carVolume.js';
import { clamp } from './util.js';

const GRID_CELL = 8;
const GRID_SIZE = (WORLD_HALF * 2) / GRID_CELL;
const LIGHTS_PER_CELL = 12;
const STREET_LAMP_WHITENING = 0.32;
const LAMP_TAN_HALF_FOV = 3.2;
const LAMP_NEAR = 0.45;
const LAMP_FAR = 40;
const MOON_REACH = 250;
// The middle of all the roads, as the moon sees them.
const MOON_LOOKS_AT = new THREE.Vector3(73, 0, -11);
export const HEAD_FAR = 70;
const HEAD_NEAR = 0.4;
export const SAUNA_DOOR_GROUP = houses.length + deliveries.length;
export const KEEPSAKE_GROUP = SAUNA_DOOR_GROUP + 1;
const KEEPSAKES = 8;
export const CHOIR_GROUP = KEEPSAKE_GROUP + KEEPSAKES;
export const GROVE_GROUP = CHOIR_GROUP + 1;
const WINDOW_GROUPS = GROVE_GROUP + 1;
export const MAX_GROUPS = WINDOW_GROUPS + houses.length;
houses.forEach((house, i) => { house.windowGroup = WINDOW_GROUPS + i; });

// How far apart two depths must be to be told from each other. The headlights look so far that they need the finer one.
const COARSE = THREE.UnsignedShortType;
const FINE = THREE.UnsignedIntType;

function makeShadowTarget(width, height, precision) {
  const depth = new THREE.DepthTexture(width, height, precision);
  depth.compareFunction = THREE.LessEqualCompare;
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  return new THREE.WebGLRenderTarget(width, height, { depthTexture: depth, format: THREE.RedFormat, type: THREE.UnsignedByteType });
}

const blankShadow = makeShadowTarget(4, 4, COARSE);

export function prepareShadows(renderer) {
  renderer.setRenderTarget(blankShadow);
  renderer.clear(true, true, false);
  renderer.setRenderTarget(null);
}

export const SUNRISE = new THREE.Vector3(0.64, 0, 0.77);

export const shared = {
  uTime: { value: 0 },
  // Extra snow in the air, as the share of light lost per metre.
  uHaze: { value: 0 },
  // The same for the fog that lies on the ground.
  uFog: { value: 0 },
  uOvercast: { value: 0 },
  uDawn: { value: 0 },
  uCapture: { value: 0 },
  uSightline: { value: new THREE.Vector4() },
  uBlueNoise: { value: null },
  uCoverageSamples: { value: 4 },
  uBillboardDirection: { value: new THREE.Vector4(0, 0, 0, 0) },
  uNoise: { value: null },
  uSkyUp: { value: new THREE.Color(0.040, 0.061, 0.108) },
  uSkySide: { value: new THREE.Color(0.036, 0.047, 0.076) },
  uGroundBounce: { value: new THREE.Color(0.034, 0.047, 0.078) },
  uSunrise: { value: SUNRISE },
  uSunriseGlow: { value: new THREE.Color(0, 0, 0) },
  uMoonDirection: { value: new THREE.Vector3(-0.52, 0.62, -0.42).normalize() },
  uMoonColor: { value: new THREE.Color(0.175, 0.235, 0.37) },
  uMoonMatrix: { value: new THREE.Matrix4() },
  uMoonShadow: { value: blankShadow.depthTexture },
  uLampGrid: { value: null },
  uLampData: { value: null },
  uLampShadow: { value: blankShadow.depthTexture },
  uLampTiles: { value: new THREE.Vector2(1, 1) },
  uGroupLevel: { value: new Float32Array(MAX_GROUPS).fill(1) },
  uHeadMatrix: { value: new THREE.Matrix4() },
  uHeadShadow: { value: blankShadow.depthTexture },
  uHeadPosition: { value: new THREE.Vector3() },
  uHeadForward: { value: new THREE.Vector3(0, 0, 1) },
  uHeadRight: { value: new THREE.Vector3(1, 0, 0) },
  uHeadUp: { value: new THREE.Vector3(0, 1, 0) },
  uHeadLevel: { value: new THREE.Vector2(1, 0) },
  uTailPosition: { value: new THREE.Vector3() },
  uTailBackward: { value: new THREE.Vector3(0, 0, -1) },
  uTailLight: { value: new THREE.Color(0.3, 0.008, 0.004) },
  uCarInverse: { value: new THREE.Matrix4() },
  uCarVolume: { value: null },
  uCarVolumeCentre: { value: new THREE.Vector3() },
  uCarVolumeHalf: { value: new THREE.Vector3(1, 1, 1) },
  // The shop van: a box that blocks light (no width means it is not here) and the lamp it carries.
  uVanInverse: { value: new THREE.Matrix4() },
  uVanHalf: { value: new THREE.Vector3() },
  uVanLampPosition: { value: new THREE.Vector3() },
  uVanLampColor: { value: new THREE.Color(0, 0, 0) },
};

export const lightingPars = /* glsl */ `
precision highp sampler2DShadow;
uniform float uTime;
uniform float uCapture;
uniform vec4 uSightline;
uniform sampler2D uBlueNoise;
uniform float uCoverageSamples;
uniform sampler2D uNoise;
uniform vec3 uSkyUp, uSkySide, uGroundBounce, uSunrise, uSunriseGlow;
uniform vec3 uMoonDirection, uMoonColor;
uniform mat4 uMoonMatrix;
uniform sampler2DShadow uMoonShadow;
uniform sampler2D uLampGrid, uLampData;
uniform sampler2DShadow uLampShadow;
uniform vec2 uLampTiles;
uniform float uGroupLevel[${MAX_GROUPS}];
uniform mat4 uHeadMatrix;
uniform sampler2DShadow uHeadShadow;
uniform vec3 uHeadPosition, uHeadForward, uHeadRight, uHeadUp;
uniform vec2 uHeadLevel;
uniform vec3 uTailPosition, uTailBackward;
uniform vec3 uTailLight;
uniform mat4 uCarInverse;
uniform highp sampler3D uCarVolume;
uniform vec3 uCarVolumeCentre, uCarVolumeHalf;
uniform mat4 uVanInverse;
uniform float uIsVan;
uniform vec3 uVanHalf, uVanLampPosition, uVanLampColor;

float vanVisibility(vec3 worldPoint, vec3 toLight, float reach, float penumbra) {
  if (uIsVan > 0.5 || uVanHalf.x == 0.0) return 1.0;
  vec3 p = (uVanInverse * vec4(worldPoint, 1.0)).xyz;
  if (dot(p, p) > 300.0) return 1.0;
  vec3 inverseDirection = 1.0 / ((uVanInverse * vec4(toLight, 0.0)).xyz + vec3(1e-5));
  vec3 a = (-uVanHalf - p) * inverseDirection;
  vec3 b = (uVanHalf - p) * inverseDirection;
  vec3 enters = min(a, b);
  vec3 leaves = max(a, b);
  float inside = min(min(leaves.x, leaves.y), min(leaves.z, reach)) - max(max(enters.x, enters.y), max(enters.z, 0.0));
  return 1.0 - smoothstep(0.0, penumbra, inside);
}

float vanAmbient(vec3 worldPoint) {
  if (uIsVan > 0.5 || uVanHalf.x == 0.0) return 1.0;
  vec3 outside = max(abs((uVanInverse * vec4(worldPoint, 1.0)).xyz) - uVanHalf, 0.0);
  return mix(0.22, 1.0, smoothstep(0.1, min(1.9, 1.6 * uVanHalf.y), length(outside)));
}

// Night vision loses colour in dim light; without this, faint sodium light turns snow brown.
vec3 dimAdapted(vec3 energy) {
  float level = dot(energy, vec3(0.30, 0.59, 0.11));
  float moonLevel = dot(uMoonColor, vec3(0.30, 0.59, 0.11)) * 3.1416;
  return mix(level * vec3(0.90, 0.98, 1.20), energy, smoothstep(0.0, 1.6, level / moonLevel));
}

const vec2 SHADOW_TAPS[8] = vec2[8](
  vec2(-0.840, -0.074), vec2(0.962, -0.195), vec2(0.519, 0.767), vec2(0.185, -0.893),
  vec2(-0.696, 0.457), vec2(-0.203, 0.621), vec2(0.473, -0.480), vec2(-0.326, -0.406));

${carVolumeGlsl}
float moonVisibility(vec3 worldPoint, vec3 worldNormal) {
  vec4 p = uMoonMatrix * vec4(worldPoint + worldNormal * 0.10, 1.0);
  if (abs(p.x - 0.5) > 0.495 || abs(p.y - 0.5) > 0.495) return 1.0;
  float lit = 0.0;
  for (int i = 0; i < 4; i++) lit += texture(uMoonShadow, vec3(p.xy + SHADOW_TAPS[i] * 0.00042, p.z - 0.00035));
  if (lit == 0.0 || lit == 4.0) return lit * 0.25;
  for (int i = 4; i < 8; i++) lit += texture(uMoonShadow, vec3(p.xy + SHADOW_TAPS[i] * 0.00042, p.z - 0.00035));
  return lit * 0.125;
}

float lampVisibility(vec3 worldPoint, vec3 worldNormal, vec3 lampPosition, float tile) {
  vec3 rel = worldPoint + worldNormal * 0.09 - lampPosition;
  float depth = -rel.y;
  if (depth < ${LAMP_NEAR.toFixed(2)}) return 1.0;
  vec2 uv = vec2(rel.x, -rel.z) / (depth * ${LAMP_TAN_HALF_FOV.toFixed(2)});
  if (max(abs(uv.x), abs(uv.y)) > 0.985) return 1.0;
  uv = uv * 0.5 + 0.5;
  float z = (${(LAMP_FAR / (LAMP_FAR - LAMP_NEAR)).toFixed(6)}) - ${((LAMP_FAR * LAMP_NEAR) / (LAMP_FAR - LAMP_NEAR)).toFixed(6)} / (depth - 0.05);
  vec2 cell = vec2(mod(tile, uLampTiles.x), floor(tile / uLampTiles.x));
  float lit = 0.0;
  for (int i = 0; i < 8; i++) {
    if (i == 4 && (lit == 0.0 || lit == 4.0)) return lit * 0.25;
    vec2 q = clamp(uv + SHADOW_TAPS[i] * 0.0022, 0.002, 0.998);
    lit += texture(uLampShadow, vec3((cell + q) / uLampTiles, z));
  }
  return lit * 0.125;
}

float squared(float x) { return x * x; }

float beamPattern(vec3 local) {
  if (local.z < 0.2) return 0.0;
  vec2 a = local.xy / local.z;
  float kink = 0.16 * clamp(a.x - 0.01, 0.0, 0.22);
  float cut = smoothstep(0.012, -0.022, a.y - kink + 0.012);
  float hot = 1.0 * exp(-squared((a.x - 0.03) / 0.17) - squared((a.y + 0.045) / 0.050));
  float mid = 0.26 * exp(-squared(a.x / 0.36) - squared((a.y + 0.09) / 0.115));
  float wide = 0.034 * exp(-squared(a.x / 0.72) - squared((a.y + 0.20) / 0.24));
  float stray = 0.0012 * exp(-squared(a.x / 0.8) - squared(a.y / 0.6));
  float ring = 0.93 + 0.07 * sin(a.x * 46.0 + a.y * 19.0);
  float low = (hot + mid + wide) * cut * ring + stray;
  float high = 1.15 * exp(-squared(a.x / 0.15) - squared((a.y - 0.005) / 0.065)) + 0.16 * exp(-squared(a.x / 0.42) - squared((a.y + 0.02) / 0.17));
  return low * uHeadLevel.x + high * uHeadLevel.y;
}

float headVisibility(vec3 worldPoint) {
  vec4 p = uHeadMatrix * vec4(worldPoint, 1.0);
  if (p.w <= 0.0) return 0.0;
  p.xyz /= p.w;
  if (abs(p.x - 0.5) > 0.5 || abs(p.y - 0.5) > 0.5 || p.z > 1.0) return 1.0;
  float lit = 0.0;
  for (int i = 0; i < 4; i++) lit += texture(uHeadShadow, vec3(p.xy + SHADOW_TAPS[i] * 0.0013, p.z - 0.0006));
  if (lit == 0.0 || lit == 4.0) return lit * 0.25;
  for (int i = 4; i < 8; i++) lit += texture(uHeadShadow, vec3(p.xy + SHADOW_TAPS[i] * 0.0013, p.z - 0.0006));
  return lit * 0.125;
}

vec3 headIrradiance(vec3 worldPoint, out vec3 toLight) {
  vec3 rel = worldPoint - uHeadPosition;
  vec3 local = vec3(dot(rel, uHeadRight), dot(rel, uHeadUp), dot(rel, uHeadForward));
  toLight = -normalize(rel);
  if (local.z < 0.1 || local.z > ${HEAD_FAR.toFixed(1)}) return vec3(0.0);
  vec3 left = local + vec3(0.52, 0.0, 0.0);
  vec3 right = local - vec3(0.52, 0.0, 0.0);
  float e = beamPattern(left) / dot(left, left) + beamPattern(right) / dot(right, right);
  float reach = 1.0 - smoothstep(${(HEAD_FAR * 0.7).toFixed(1)}, ${HEAD_FAR.toFixed(1)}, local.z);
  return vec3(1.0, 0.84, 0.60) * 900.0 * e * reach;
}

vec3 tailIrradiance(vec3 worldPoint, out vec3 toLight) {
  vec3 rel = uTailPosition - worldPoint;
  float d2 = dot(rel, rel);
  toLight = rel / sqrt(d2);
  float facing = smoothstep(-0.15, 0.6, dot(-toLight, uTailBackward));
  float window = clamp(1.0 - d2 / 200.0, 0.0, 1.0);
  return uTailLight * facing * window * window / (d2 + 0.35);
}

struct GridLight { vec3 position; vec3 color; vec3 direction; float radius; float tile; float cosOuter; float cosInner; float group; float softness; };

GridLight fetchLight(int index) {
  vec4 a = texelFetch(uLampData, ivec2(index, 0), 0);
  vec4 b = texelFetch(uLampData, ivec2(index, 1), 0);
  vec4 c = texelFetch(uLampData, ivec2(index, 2), 0);
  vec4 d = texelFetch(uLampData, ivec2(index, 3), 0);
  return GridLight(a.xyz, b.rgb, c.xyz, a.w, b.w, c.w, d.x, d.y, d.z);
}

vec3 gridIrradiance(GridLight light, vec3 worldPoint, out vec3 toLight) {
  vec3 rel = light.position - worldPoint;
  float d2 = dot(rel, rel);
  toLight = rel / sqrt(d2);
  float q = d2 / (light.radius * light.radius);
  float window = clamp(1.0 - q * q, 0.0, 1.0);
  float cone = smoothstep(light.cosOuter, light.cosInner, dot(-toLight, light.direction));
  float level = light.group < 0.0 ? 1.0 : uGroupLevel[int(light.group)];
  return light.color * level * window * window * cone / (d2 + light.softness);
}

ivec4 gridCell(vec3 worldPoint, int slot) {
  ivec2 cell = ivec2(floor((worldPoint.xz + ${WORLD_HALF.toFixed(1)}) / ${GRID_CELL.toFixed(1)}));
  if (cell.x < 0 || cell.y < 0 || cell.x >= ${GRID_SIZE} || cell.y >= ${GRID_SIZE}) return ivec4(0);
  return ivec4(texelFetch(uLampGrid, ivec2(cell.x * 3 + slot, cell.y), 0) + 0.5);
}
`;

export const grainPars = 'float screenGrain() { return texelFetch(uBlueNoise, ivec2(gl_FragCoord.xy) & 63, 0).r; }';

const vertexPars = /* glsl */ `
varying vec3 vWorldPoint;
uniform vec4 uBillboardDirection;
`;

const vertexWorldPoint = /* glsl */ `
{
  vec4 worldPoint4 = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    worldPoint4 = instanceMatrix * worldPoint4;
  #endif
  vWorldPoint = (modelMatrix * worldPoint4).xyz;
}
`;

const SNOW_BOUNCE = 0.18;
const lightingBody = /* glsl */ `
{
  vec3 worldNormal = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  IncidentLight villageLight;
  villageLight.visible = true;
  vec3 toLight;

  float up = worldNormal.y;
  ambientVisibility *= vanAmbient(vWorldPoint);
  vec3 ambient = mix(uSkySide, up > 0.0 ? uSkyUp : uGroundBounce, abs(up));
  float sunward = max(0.35 + 0.65 * dot(worldNormal, uSunrise), 0.0);
  ambient += uSunriseGlow * sunward * sunward;
  irradiance += ambient * PI * uAmbientGain * ambientVisibility;

  float moonFacing = dot(worldNormal, uMoonDirection);
  if (moonFacing > -uWrap) {
    float shade = moonVisibility(vWorldPoint, worldNormal) * vanVisibility(vWorldPoint, uMoonDirection, 99.0, 0.45);
    #ifndef IS_CAR
      shade *= mix(0.17, 1.0, carShadow(vWorldPoint, uMoonDirection, 99.0, 9.0));
    #endif
    villageLight.color = uMoonColor * PI * shade;
    villageLight.direction = (viewMatrix * vec4(uMoonDirection, 0.0)).xyz;
    RE_Direct(villageLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    reflectedLight.directDiffuse += villageLight.color * BRDF_Lambert(material.diffuseColor) * (max(moonFacing + uWrap, 0.0) / (1.0 + uWrap) - max(moonFacing, 0.0)) * uWrap;
  }

  #ifndef IS_CAR
  // Snow in the beam throws light back up at whatever stands over it.
  vec3 litSnow = vec3(vWorldPoint.x, min(vWorldPoint.y, uHeadPosition.y - 0.6), vWorldPoint.z);
  float over = vWorldPoint.y - litSnow.y;
  irradiance += headIrradiance(litSnow, toLight) * ${SNOW_BOUNCE} * (0.55 - 0.45 * up) / (1.0 + over * over * 0.35) * ambientVisibility;

  vec3 beam = headIrradiance(vWorldPoint, toLight);
  if (max(beam.r, beam.g) > 0.0006) {
    float headFacing = dot(worldNormal, toLight);
    beam *= headVisibility(vWorldPoint + worldNormal * 0.05);
    villageLight.color = beam;
    villageLight.direction = (viewMatrix * vec4(toLight, 0.0)).xyz;
    RE_Direct(villageLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    reflectedLight.directDiffuse += beam * BRDF_Lambert(material.diffuseColor) * (max(headFacing + uHeadWrap, 0.0) / (1.0 + uHeadWrap) - max(headFacing, 0.0));
  }
  vec3 tail = tailIrradiance(vWorldPoint, toLight);
  if (tail.r > 0.0008) {
    villageLight.color = tail;
    villageLight.direction = (viewMatrix * vec4(toLight, 0.0)).xyz;
    RE_Direct(villageLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }
  #endif

  if (uVanLampColor.r > 0.0) {
    vec3 rel = uVanLampPosition - vWorldPoint;
    float d2 = dot(rel, rel);
    float window = clamp(1.0 - d2 / 220.0, 0.0, 1.0);
    toLight = rel / sqrt(d2);
    float facing = dot(worldNormal, toLight);
    if (window > 0.0 && facing > -uWrap) {
      vec3 energy = uVanLampColor * window * window / (d2 + 1.1) * vanVisibility(vWorldPoint, toLight, sqrt(d2), 1.3);
      #ifndef IS_CAR
        energy *= carShadow(vWorldPoint, toLight, sqrt(d2), 7.0);
      #endif
      villageLight.color = energy;
      villageLight.direction = (viewMatrix * vec4(toLight, 0.0)).xyz;
      RE_Direct(villageLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
      reflectedLight.directDiffuse += energy * BRDF_Lambert(material.diffuseColor) * (max(facing + uWrap, 0.0) / (1.0 + uWrap) - max(facing, 0.0));
    }
  }

  for (int slot = 0; slot < 3; slot++) {
    ivec4 members = gridCell(vWorldPoint, slot);
    for (int k = 0; k < 4; k++) {
      int id = members[k];
      if (id == 0) break;
      GridLight light = fetchLight(id - 1);
      vec3 energy = dimAdapted(gridIrradiance(light, vWorldPoint, toLight));
      if (max(energy.r, energy.b) < 0.0008) continue;
      float facing = dot(worldNormal, toLight);
      if (light.tile >= 0.0) {
        vec2 flat2 = vWorldPoint.xz - light.position.xz;
        float bounce = 0.055 * (0.75 - 0.45 * worldNormal.y) / (1.0 + dot(flat2, flat2) * 0.012);
        irradiance += energy * bounce * ambientVisibility * 3.0;
      }
      if (facing > -uWrap) {
        float lampDistance = distance(vWorldPoint, light.position);
        if (light.tile >= 0.0) energy *= lampVisibility(vWorldPoint, worldNormal, light.position, light.tile);
        #ifndef IS_CAR
          energy *= carShadow(vWorldPoint, toLight, lampDistance, 7.0);
        #endif
        energy *= vanVisibility(vWorldPoint, toLight, lampDistance, 0.45);
        villageLight.color = energy;
        villageLight.direction = (viewMatrix * vec4(toLight, 0.0)).xyz;
        RE_Direct(villageLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
        reflectedLight.directDiffuse += energy * BRDF_Lambert(material.diffuseColor) * (max(facing + uWrap, 0.0) / (1.0 + uWrap) - max(facing, 0.0));
      }
    }
  }
}
`;

const snowCoverBody = /* glsl */ `
{
  vec3 worldN = normalize((vec4(mix(nonPerturbedNormal, normal, 0.35), 0.0) * viewMatrix).xyz);
  float grain = texture2D(uNoise, vWorldPoint.xz * 0.9 + vWorldPoint.y * 0.37).r + 0.5 * texture2D(uNoise, vWorldPoint.xz * 4.7 + vWorldPoint.yy * 2.1).g - 0.75;
  float cover = smoothstep(0.52, 0.74, worldN.y + grain * 0.35) * uSnowCover;
  float rime = smoothstep(0.25, 0.95, grain + 0.35) * 0.16 * uSnowCover;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.84, 0.90), max(cover, rime));
  roughnessFactor = mix(roughnessFactor, 0.82, cover);
  metalnessFactor *= 1.0 - max(cover, rime);
}
`;

const programIds = new Map();

// Materials with the same source share one shader program, however much they wrap or glow.
function sharedProgramKey({ uniforms, wrap, headWrap, ambient, snowCover, isVan, silhouette, ...source }) {
  const text = JSON.stringify([Boolean(snowCover), Object.entries(source).filter(([, value]) => value).sort()]);
  if (!programIds.has(text)) programIds.set(text, `village-${programIds.size}`);
  return programIds.get(text);
}

export function villageMaterial(parameters, options = {}) {
  const Material = parameters.clearcoat ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const material = new Material({ roughness: 0.9, metalness: 0, envMapIntensity: 1, ...parameters });
  return applyVillageLighting(material, options);
}

const silhouettes = new WeakMap();
const solidSilhouettes = new Map();

// What a material leaves in a shadow map: its outline alone, from a shader a hundred times shorter.
function makeSilhouette({ map, alphaTest, side }, { uniforms, silhouette }) {
  const isCutOut = alphaTest > 0 || silhouette;
  if (!isCutOut && solidSilhouettes.has(side)) return solidSilhouettes.get(side);
  const { vertexPars = '', vertexPosition = '', fragmentPars = '', fragmentColor = '', ...parameters } = silhouette ?? {};
  const material = new THREE.MeshBasicMaterial({ side, colorWrite: false, ...(isCutOut && { map, alphaTest }), ...parameters });
  if (!isCutOut) solidSilhouettes.set(side, material);
  const key = vertexPars + vertexPosition + fragmentPars + fragmentColor;
  if (!key) return material;
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertexPars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertexPosition}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${fragmentPars}`)
      .replace('#include <alphatest_fragment>', `${fragmentColor}\n#include <alphatest_fragment>`);
  };
  return material;
}

export function applyVillageLighting(material, options = {}) {
  const key = sharedProgramKey(options);
  const { wrap = 0.08, headWrap = wrap, ambient = 1, snowCover = 0, isVan = false } = options;
  const strengths = { uWrap: { value: wrap }, uHeadWrap: { value: headWrap }, uAmbientGain: { value: ambient }, uSnowCover: { value: snowCover }, uIsVan: { value: isVan ? 1 : 0 } };
  silhouettes.set(material, makeSilhouette(material, options));
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, strengths, options.uniforms);
    const defines = `
uniform float uWrap, uHeadWrap, uAmbientGain, uSnowCover;
${options.isCar ? '#define IS_CAR' : ''}
`;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertexPars}\n${options.vertexPars ?? ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${options.vertexNormal ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${options.vertexPosition ?? ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${vertexWorldPoint}\n${options.vertexAfter ?? ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `${defines}\n#include <common>\nvarying vec3 vWorldPoint;\n${lightingPars}\n${options.fragmentPars ?? ''}`)
      .replace('#include <alphatest_fragment>', `${options.fragmentColor ?? ''}\n#include <alphatest_fragment>\nfloat ambientVisibility = 1.0;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${snowCover ? snowCoverBody : ''}\n${options.fragmentSurface ?? ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${options.fragmentEmissive ?? ''}
        if (uCapture > 0.5) {
          vec3 captureNormal = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
          float captureAlpha = ${options.captureAlpha ?? '1.0'};
          gl_FragColor = vec4(uCapture < 1.5 ? sqrt(diffuseColor.rgb) : captureNormal * 0.5 + 0.5, captureAlpha);
          return;
        }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${options.fragmentMaterial ?? ''}`)
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>\n${lightingBody}`)
      .replace('#include <opaque_fragment>', `${options.fragmentFinish ?? ''}\n#include <opaque_fragment>`);
  };
  return material;
}

export class LightRegistry {
  constructor() {
    this.lights = [];
    this.streetLamps = [];
  }

  add({ position, color, radius, direction = [0, -1, 0], cosOuter = -2, cosInner = -1.5, castsShadow = false, group = -1, softness = 0.25 }) {
    const light = { position: new THREE.Vector3(...position), color: new THREE.Color(...color), radius, direction: new THREE.Vector3(...direction).normalize(), cosOuter, cosInner, group, softness, tile: -1 };
    if (castsShadow) {
      light.tile = this.streetLamps.length;
      this.streetLamps.push(light);
    }
    this.lights.push(light);
    return light;
  }

  buildTextures() {
    const count = this.lights.length;
    const data = new Float32Array(count * 4 * 4);
    this.lights.forEach((light, index) => {
      const { r, g, b } = light.tile < 0 ? light.color : light.color.clone().lerp(new THREE.Color().setScalar(light.color.r * 0.21 + light.color.g * 0.72 + light.color.b * 0.07), STREET_LAMP_WHITENING);
      const rows = [
        [...light.position.toArray(), light.radius],
        [r, g, b, light.tile],
        [...light.direction.toArray(), light.cosOuter],
        [light.cosInner, light.group, light.softness, 0],
      ];
      rows.forEach((row, r) => data.set(row, (r * count + index) * 4));
    });
    shared.uLampGrid.value = dataTexture(this.sortIntoCells(), GRID_SIZE * 3, GRID_SIZE);
    shared.uLampData.value = dataTexture(data, count, 4);
    this.tones = data.slice(count * 4, count * 8);
  }

  // Which lamps reach each square of the village.
  sortIntoCells() {
    const cells = Array.from({ length: GRID_SIZE * GRID_SIZE }, () => []);
    this.lights.forEach((light, index) => {
      const lo = (v) => Math.max(0, Math.floor((v - light.radius + WORLD_HALF) / GRID_CELL));
      const hi = (v) => Math.min(GRID_SIZE - 1, Math.floor((v + light.radius + WORLD_HALF) / GRID_CELL));
      for (let cz = lo(light.position.z); cz <= hi(light.position.z); cz++) {
        for (let cx = lo(light.position.x); cx <= hi(light.position.x); cx++) {
          const nearX = Math.max(Math.abs((cx + 0.5) * GRID_CELL - WORLD_HALF - light.position.x) - GRID_CELL / 2, 0);
          const nearZ = Math.max(Math.abs((cz + 0.5) * GRID_CELL - WORLD_HALF - light.position.z) - GRID_CELL / 2, 0);
          const distance = Math.hypot(nearX, nearZ);
          if (distance >= light.radius) continue;
          const strength = (light.color.r + light.color.g + light.color.b) / (distance * distance + 4);
          cells[cz * GRID_SIZE + cx].push({ index, strength });
        }
      }
    });
    const grid = new Float32Array(GRID_SIZE * GRID_SIZE * LIGHTS_PER_CELL);
    this.overflow = 0;
    cells.forEach((members, cell) => {
      members.sort((a, b) => b.strength - a.strength);
      this.overflow = Math.max(this.overflow, members.length - LIGHTS_PER_CELL);
      members.slice(0, LIGHTS_PER_CELL).forEach((m, k) => { grid[cell * LIGHTS_PER_CELL + k] = m.index + 1; });
    });
    return grid;
  }

  moveTo(light, position) {
    light.position.set(...position);
    const { uLampGrid, uLampData } = shared;
    uLampData.value.image.data.set(position, this.lights.indexOf(light) * 4);
    uLampData.value.needsUpdate = true;
    uLampGrid.value.image.data.set(this.sortIntoCells());
    uLampGrid.value.needsUpdate = true;
  }

  // From 0, out, to 1, as bright as it was built.
  setLevel(light, level) {
    const count = this.lights.length;
    const at = this.lights.indexOf(light) * 4;
    const { image: { data } } = shared.uLampData.value;
    for (let c = 0; c < 3; c++) data[count * 4 + at + c] = this.tones[at + c] * level;
    shared.uLampData.value.needsUpdate = true;
  }
}

function dataTexture(array, width, height) {
  const texture = new THREE.DataTexture(array, width, height, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  return texture;
}

const [dressed, clothes] = [[], []];

// Draws with every village material replaced by its silhouette.
export function asSilhouettes(scene, draw) {
  dressed.length = clothes.length = 0;
  scene.traverseVisible(undress);
  draw();
  for (let i = 0; i < dressed.length; i++) dressed[i].material = clothes[i];
}

function undress(object) {
  const silhouette = object.material && silhouettes.get(object.material);
  if (!silhouette) return;
  dressed.push(object);
  clothes.push(object.material);
  object.material = silhouette;
}

// What nobody can see from the road lies on this layer. The shadows of the moon and the lamps are drawn once for all, so they need it.
export const UNSEEN = 5;

function renderDepth(renderer, scene, camera, target, viewport) {
  renderer.setRenderTarget(target);
  if (viewport) {
    target.viewport.set(...viewport);
    target.scissor.set(...viewport);
    target.scissorTest = true;
  }
  renderer.setRenderTarget(target);
  renderer.clear(true, true, false);
  asSilhouettes(scene, () => renderer.render(scene, camera));
  renderer.setRenderTarget(null);
}

const clipToUnit = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

// Returns a function that draws the shadow afresh around one point.
export function bakeMoonShadow(renderer, scene, resolution) {
  const target = makeShadowTarget(resolution, resolution, COARSE);
  const direction = shared.uMoonDirection.value;
  const camera = new THREE.OrthographicCamera(-MOON_REACH, MOON_REACH, MOON_REACH, -MOON_REACH, 1, 900);
  camera.layers.enable(UNSEEN);
  camera.position.copy(MOON_LOOKS_AT).addScaledVector(direction, 450);
  camera.lookAt(MOON_LOOKS_AT);
  camera.updateMatrixWorld();
  const draw = (viewport) => {
    shared.uMoonShadow.value = blankShadow.depthTexture;
    shared.uBillboardDirection.value.set(direction.x, 0, direction.z, 1);
    renderDepth(renderer, scene, camera, target, viewport);
    shared.uBillboardDirection.value.set(0, 0, 0, 0);
    shared.uMoonShadow.value = target.depthTexture;
  };
  draw();
  shared.uMoonMatrix.value.multiplyMatrices(clipToUnit, camera.projectionMatrix).multiply(camera.matrixWorldInverse);

  return (point, reach) => {
    const at = point.clone().applyMatrix4(shared.uMoonMatrix.value).multiplyScalar(resolution);
    const half = Math.ceil((reach / MOON_REACH / 2) * resolution);
    const left = clamp(Math.round(at.x) - half, 0, resolution - half * 2);
    const bottom = clamp(Math.round(at.y) - half, 0, resolution - half * 2);
    camera.setViewOffset(resolution, resolution, left, resolution - bottom - half * 2, half * 2, half * 2);
    draw([left, bottom, half * 2, half * 2]);
    camera.clearViewOffset();
  };
}

// Returns a function that draws the shadows of one lamp afresh.
export function bakeLampShadows(renderer, scene, registry, tileSize) {
  const count = registry.streetLamps.length;
  const columns = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / columns);
  const target = makeShadowTarget(columns * tileSize, rows * tileSize, COARSE);
  const camera = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2 * Math.atan(LAMP_TAN_HALF_FOV)), 1, LAMP_NEAR, LAMP_FAR);
  camera.layers.enable(UNSEEN);
  camera.up.set(0, 0, -1);
  const draw = ({ position, tile }) => {
    shared.uLampShadow.value = blankShadow.depthTexture;
    camera.position.copy(position);
    camera.lookAt(position.x, position.y - 1, position.z);
    camera.updateMatrixWorld();
    renderDepth(renderer, scene, camera, target, [(tile % columns) * tileSize, Math.floor(tile / columns) * tileSize, tileSize, tileSize]);
    shared.uLampShadow.value = target.depthTexture;
  };
  registry.streetLamps.forEach(draw);
  shared.uLampTiles.value.set(columns, rows);
  return draw;
}

export class HeadlightShadow {
  constructor(resolution) {
    this.target = makeShadowTarget(resolution, Math.round(resolution / 2), FINE);
    this.camera = new THREE.PerspectiveCamera(42, 2, HEAD_NEAR, HEAD_FAR);
    this.aim = new THREE.Vector3();
  }

  render(renderer, scene) {
    const camera = this.camera;
    camera.position.copy(shared.uHeadPosition.value);
    camera.up.copy(shared.uHeadUp.value);
    camera.lookAt(this.aim.copy(camera.position).add(shared.uHeadForward.value));
    camera.updateMatrixWorld();
    shared.uHeadMatrix.value.multiplyMatrices(clipToUnit, camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    shared.uHeadShadow.value = blankShadow.depthTexture;
    renderDepth(renderer, scene, camera, this.target);
    shared.uHeadShadow.value = this.target.depthTexture;
  }
}
