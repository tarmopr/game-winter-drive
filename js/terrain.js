import * as THREE from 'three';
import { WORLD_HALF, FIELD_SIZE, ICE_LEVEL, ICE_ROAD_HALF_WIDTH, RINK, groundHeight, roadEdge, packRoadField } from './layout.js';
import { bogDistance } from './bogLand.js';
import { keepOnce } from './keptOnce.js';
import { villageMaterial } from './lighting.js';
import { quakeLifts, quakePars, quakeTurns, quakeUniforms } from './quake.js';
import { smoothstep, valueNoise } from './util.js';
import { makeSnowDetailTexture, makeCrackTexture } from './textures.js';

export const TRACK_WINDOW = 64;
const NORMAL_STEP = 0.16;
const LOD_STRIDES = [1, 2, 4];
const LOD_DISTANCES = [65, 130];
const LOD_HYSTERESIS = 5;
export const MAX_CRACKS = 6;
export const CRACK_RADIUS = 3.4;

function roadFieldTexture() {
  const packed = packRoadField();
  const half = new Uint16Array(packed.length);
  for (let i = 0; i < packed.length; i++) half[i] = THREE.DataUtils.toHalfFloat(packed[i]);
  const texture = new THREE.DataTexture(half, FIELD_SIZE, FIELD_SIZE, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export const terrainUniforms = {
  uRoadField: { value: null },
  uTracks: { value: null },
  uSnowDetail: { value: null },
  uTrackCentre: { value: new THREE.Vector2() },
  uCrackMap: { value: null },
  // Where the ice has cracked: x, z, how far the crack has run, how visible it still is.
  uCracks: { value: Array.from({ length: MAX_CRACKS }, () => new THREE.Vector4()) },
  ...quakeUniforms,
};

const snowPars = /* glsl */ `
uniform sampler2D uRoadField, uTracks, uSnowDetail;
uniform vec2 uTrackCentre;
uniform sampler2D uCrackMap;
uniform vec4 uCracks[${MAX_CRACKS}];
float snowSwell(vec2 p) {
  return texture2D(uNoise, p * 0.11).g;
}
float snowClods(vec2 p) {
  return texture2D(uNoise, p * 0.23 + 0.37).g * 0.6 + texture2D(uNoise, p * 0.19 + 0.11).b * 0.4;
}
float tyreMark(float lateral, float centre, float wander, float ribs) {
  float d = abs(lateral - centre - (wander - 0.5) * 0.62);
  return smoothstep(0.112, 0.062, d) * (0.87 + 0.13 * mix(1.0, cos(d * 95.0), ribs));
}
float trackDepth(vec2 p) {
  return texture2D(uTracks, p / ${TRACK_WINDOW.toFixed(1)}).r;
}
vec3 hash32(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yzz) * q.zyx);
}
float snowPacked = 0.0;
float bareIce = 0.0;
float cracksAt(vec2 p) {
  float crack = 0.0;
  for (int i = 0; i < ${MAX_CRACKS}; i++) {
    vec2 q = (p - uCracks[i].xy) / ${CRACK_RADIUS.toFixed(1)};
    float turn = uCracks[i].x * 7.0;
    vec2 at = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * q * 0.5 + 0.5;
    crack = max(crack, texture2D(uCrackMap, at).r * uCracks[i].w * step(length(q), uCracks[i].z));
  }
  return crack;
}
`;

const snowColor = /* glsl */ `
vec2 ground = vWorldPoint.xz;
vec4 road = texture2D(uRoadField, (ground + ${WORLD_HALF.toFixed(1)}) / ${(WORLD_HALF * 2).toFixed(1)});
float viewDistance = length(vViewPosition);
float patchy = texture2D(uNoise, ground * 0.043).r;
float patchFine = texture2D(uNoise, ground * 0.31 + 0.2).g;
snowPacked = 1.0 - smoothstep(-0.42, 0.26, road.r + (patchFine - 0.5) * 0.9);
float major = smoothstep(2.3, 2.8, road.a);
float wanderA = texture2D(uNoise, ground * 0.021).r;
float wanderB = texture2D(uNoise, ground * 0.017 + 0.43).r;
float ribs = 1.0 - smoothstep(4.0, 16.0, viewDistance);
float broad = exp(-squared((road.g - 0.76 - (wanderA - 0.5) * 0.3) / 0.27)) + exp(-squared((road.g - 2.16 - (wanderB - 0.5) * 0.3) / 0.29)) * major * 0.85;
float marks = max(tyreMark(road.g, 0.68, wanderA, ribs), tyreMark(road.g, 0.84, wanderB, ribs) * 0.8);
marks = max(marks, max(tyreMark(road.g, 2.08, wanderB, ribs) * 0.9, tyreMark(road.g, 2.30, wanderA, ribs) * 0.7) * major);
marks *= (0.45 + 0.55 * smoothstep(0.30, 0.62, patchy)) * (0.62 + 0.38 * smoothstep(0.34, 0.56, texture2D(uNoise, ground * 0.55).g));
float rut = clamp(broad * 0.52 + marks * 0.55, 0.0, 1.0) * road.b * snowPacked;
float iceRoad = smoothstep(${(ICE_ROAD_HALF_WIDTH - 0.3).toFixed(1)}, ${(ICE_ROAD_HALF_WIDTH - 0.1).toFixed(1)}, road.a);
float dirt = snowPacked * smoothstep(0.30, 0.78, patchFine * 0.55 + patchy * 0.65) * mix(0.35, 1.0, major) * (1.0 - iceRoad);
float drift = snowPacked * smoothstep(0.50, 0.70, texture2D(uNoise, ground * vec2(0.093, 0.071)).r);
vec3 fresh = vec3(0.80, 0.835, 0.89);
vec3 packedTone = mix(vec3(0.55, 0.565, 0.60), vec3(0.38, 0.36, 0.34), dirt * 0.70);
vec3 polished = mix(vec3(0.27, 0.285, 0.315), vec3(0.155, 0.155, 0.165), patchFine);
vec3 roadTone = mix(packedTone, polished, clamp(rut * (0.95 - drift * 0.7), 0.0, 1.0));
roadTone = mix(roadTone, fresh * 0.93, drift * (1.0 - rut) * 0.55);
if (iceRoad > 0.0) {
  float swept = texture2D(uNoise, ground * 0.052 + 0.7).r * 0.62 + patchFine * 0.38 + rut * 0.10;
  bareIce = iceRoad * snowPacked * smoothstep(0.47, 0.58, swept) * (1.0 - drift * 0.6);
  float veins = smoothstep(0.012, 0.0, abs(texture2D(uNoise, ground * 0.055).r + 0.5 * texture2D(uNoise, ground * 0.15 + 0.3).g - 0.75));
  float bubbles = smoothstep(0.62, 0.72, texture2D(uNoise, ground * 0.9).a) * 0.25;
  vec3 lakeIce = mix(vec3(0.045, 0.080, 0.100), vec3(0.34, 0.41, 0.46), clamp(veins * 0.7 + bubbles, 0.0, 1.0));
  roadTone = mix(mix(roadTone, vec3(0.56, 0.61, 0.67), iceRoad * 0.45), lakeIce, bareIce * 0.88);
}
float bankSoil = (1.0 - iceRoad) * smoothstep(0.62, 0.80, patchFine) * smoothstep(-0.1, 0.4, road.r) * (1.0 - smoothstep(0.5, 1.6, road.r));
diffuseColor.rgb = mix(mix(fresh, vec3(0.55, 0.54, 0.53), bankSoil * 0.45), roadTone, snowPacked);
if (uCracks[0].w > 0.0) {
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.70, 0.79, 0.85), smoothstep(0.12, 0.60, cracksAt(ground)) * mix(0.45, 0.9, bareIce));
}
vec2 trackOffset = abs(ground - uTrackCentre);
float trackFade = 1.0 - smoothstep(25.0, 30.0, max(trackOffset.x, trackOffset.y));
float track = trackDepth(ground) * trackFade;
diffuseColor.rgb *= 1.0 - track * mix(0.22, 0.20, snowPacked);
float crumbs = texture2D(uNoise, ground * 2.3).a;
diffuseColor.rgb *= 1.0 + (crumbs - 0.5) * 0.16 * (1.0 - smoothstep(3.0, 14.0, viewDistance));
float bankZone = smoothstep(-0.25, 0.35, road.r) * (1.0 - smoothstep(1.1, 2.6, road.r));
diffuseColor.rgb *= 1.0 - bankZone * 0.24 * smoothstep(0.58, 0.36, snowClods(ground));
`;

const snowSurface = /* glsl */ `
{
  float rough = mix(0.80, 0.62, snowPacked);
  rough = mix(rough, 0.30 + 0.2 * patchFine, clamp(rut * (1.0 - drift), 0.0, 1.0));
  rough = mix(rough, 0.13 + 0.12 * patchFine, bareIce);
  roughnessFactor = mix(rough, rough * 0.86, track);
  float middle = 1.0 - smoothstep(18.0, 75.0, viewDistance);
  float near = 1.0 - smoothstep(9.0, 34.0, viewDistance);
  float veryNear = 1.0 - smoothstep(3.0, 11.0, viewDistance);
  vec2 stepX = vec2(1.0, 0.0);
  vec2 stepY = vec2(0.0, 1.0);
  float open = 1.0 - snowPacked;
  vec2 slope = vec2(0.0);
  if (middle > 0.0) {
    float s0 = snowSwell(ground);
    slope += vec2(snowSwell(ground + stepX * 0.10) - s0, snowSwell(ground + stepY * 0.10) - s0) / 0.10 * 0.085 * middle * mix(1.0, 0.35, snowPacked);
  }
  if (near > 0.0) {
    vec4 close = texture2D(uSnowDetail, ground * 0.71) * 2.0 - 1.0;
    vec4 wide = texture2D(uSnowDetail, (mat2(0.8, 0.6, -0.6, 0.8) * ground) * 0.23) * 2.0 - 1.0;
    float loose = 0.045 * open + 0.022 * snowPacked * (1.0 - clamp(rut, 0.0, 1.0)) + 0.42 * bankZone * mix(1.0, 0.12, snowPacked);
    slope += (close.zw * 0.9 + wide.zw) * loose * near;
    slope += (close.xy * 0.30 * veryNear + wide.xy * 0.26) * near * mix(0.62, 0.20, snowPacked);
  }
  slope *= mix(1.0, 0.3, clamp(rut, 0.0, 1.0)) * (1.0 - 0.82 * bareIce);
  float step3 = 0.045;
  float t0 = trackDepth(ground);
  slope -= vec2(trackDepth(ground + vec2(step3, 0.0)) - t0, trackDepth(ground + vec2(0.0, step3)) - t0) / step3 * 0.040 * trackFade;
  vec3 bumped = normalize(vec3(-slope.x, 1.0, -slope.y));
  vec3 baseN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  vec3 worldN = normalize(vec3(baseN.xz + bumped.xz, baseN.y).xzy);
  normal = normalize((viewMatrix * vec4(worldN, 0.0)).xyz);
  ambientVisibility *= carOcclusion(vWorldPoint);
  ambientVisibility *= 1.0 - 0.3 * track;
}
`;

const snowFinish = /* glsl */ `
{
  float reach = 1.0 - smoothstep(5.0, 17.0, viewDistance);
  if (reach > 0.0) {
    vec2 cell = floor(ground * 34.0);
    vec3 h = hash32(cell);
    vec2 inside = fract(ground * 34.0) - 0.5 - (h.xy - 0.5) * 0.5;
    vec3 facet = normalize(vec3(h.x - 0.5, 0.42, h.y - 0.5));
    vec3 toEye = normalize(cameraPosition - vWorldPoint);
    float flash = smoothstep(0.988, 1.0, dot(facet, toEye));
    float spot = smoothstep(0.26, 0.05, length(inside));
    outgoingLight += outgoingLight * flash * spot * reach * 9.0 * (1.0 - snowPacked * 0.75);
  }
}
`;

const bordersOf = (n) => [
  Array.from({ length: n }, (_, i) => i),
  Array.from({ length: n }, (_, i) => (n - 1) * n + (n - 1 - i)),
  Array.from({ length: n }, (_, i) => (n - 1 - i) * n),
  Array.from({ length: n }, (_, i) => i * n + n - 1),
];

function gridGeometry(originX, originZ, size, segments) {
  const n = segments + 1;
  const vertexCount = n * n + n * 4;
  const position = new Float32Array(vertexCount * 3);
  const normal = new Float32Array(vertexCount * 3);
  const step = size / segments;
  const eps = Math.max(NORMAL_STEP, step * 0.45);
  let cursor = 0;
  const put = (x, y, z, nx, ny, nz) => {
    position.set([x, y, z], cursor * 3);
    normal.set([nx, ny, nz], cursor * 3);
    cursor++;
  };
  const surface = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = originX + i * step;
      const z = originZ + j * step;
      const y = groundHeight(x, z);
      const nx = groundHeight(x - eps, z) - groundHeight(x + eps, z);
      const nz = groundHeight(x, z - eps) - groundHeight(x, z + eps);
      const inv = 1 / Math.hypot(nx, 2 * eps, nz);
      surface.push([x, y, z, nx * inv, 2 * eps * inv, nz * inv]);
      put(...surface[surface.length - 1]);
    }
  }
  for (const v of bordersOf(n).flat()) {
    const [x, y, z, nx, ny, nz] = surface[v];
    put(x, y - 0.5 - size * 0.01, z, nx, ny, nz);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  const levels = levelsOf(segments);
  geometry.setIndex(levels[0]);
  keepOnce(geometry);
  return { geometry, levels };
}

const sharedLevels = new Map();

// Tiles with the same grid share one list of triangles for each level of detail.
function levelsOf(segments) {
  if (sharedLevels.has(segments)) return sharedLevels.get(segments);
  const n = segments + 1;
  const levels = LOD_STRIDES.filter((stride) => segments % stride === 0).map((stride) => {
    const index = [];
    for (let j = 0; j < segments; j += stride) {
      for (let i = 0; i < segments; i += stride) {
        const a = j * n + i;
        const below = a + n * stride;
        index.push(a, below, a + stride, a + stride, below, below + stride);
      }
    }
    bordersOf(n).forEach((border, k) => {
      const start = n * n + n * k;
      for (let i = 0; i < segments; i += stride) index.push(border[i], border[i + stride], start + i, border[i + stride], start + i + stride, start + i);
    });
    return new THREE.Uint16BufferAttribute(index, 1);
  });
  sharedLevels.set(segments, levels);
  return levels;
}

function nearestEdgeInTile(x, z, size) {
  let nearest = Infinity;
  const steps = Math.max(4, Math.ceil(size / 6));
  for (let j = 0; j <= steps; j++) for (let i = 0; i <= steps; i++) nearest = Math.min(nearest, roadEdge(x + (size * i) / steps, z + (size * j) / steps));
  return nearest;
}

const detailTiles = [];

export function updateTerrainDetail(x, z) {
  for (const tile of detailTiles) {
    const distance = Math.hypot(tile.x - x, tile.z - z) - tile.reach;
    let level = tile.level;
    while (level < tile.levels.length - 1 && distance > LOD_DISTANCES[level] + LOD_HYSTERESIS) level++;
    while (level > 0 && distance < LOD_DISTANCES[level - 1]) level--;
    if (level === tile.level) continue;
    tile.level = level;
    tile.geometry.setIndex(tile.levels[level]);
  }
}

export function terrainMaterials(environment) {
  terrainUniforms.uRoadField.value = roadFieldTexture();
  terrainUniforms.uSnowDetail.value = makeSnowDetailTexture();
  terrainUniforms.uCrackMap.value = makeCrackTexture();
  const snow = villageMaterial({ color: 0xffffff }, {
    wrap: 0.22, headWrap: 0.05, uniforms: terrainUniforms, vertexPars: quakePars, vertexNormal: quakeTurns, vertexPosition: quakeLifts, fragmentPars: snowPars, fragmentColor: snowColor, fragmentSurface: snowSurface, fragmentFinish: snowFinish,
  });
  const ice = villageMaterial({ color: 0xffffff, roughness: 0.15, envMap: environment }, { fragmentPars: icePars, fragmentColor: iceColor, fragmentSurface: iceSurface, wrap: 0 });
  return { snow, ice };
}

export async function buildTerrain(scene, { snow, ice }, onProgress) {
  const group = new THREE.Group();
  const tiles = [];
  const split = (x, z, size) => {
    const nearest = nearestEdgeInTile(x, z, size);
    const lakeside = Math.hypot(x + size / 2 - RINK.x, z + size / 2 - RINK.z) < size * 0.7 + 14;
    const onBog = bogDistance(x + size / 2, z + size / 2) < size * 0.7;
    if (size > 20 && (nearest < (size > 40 ? 14.5 : 9) || lakeside || onBog)) {
      const half = size / 2;
      split(x, z, half);
      split(x + half, z, half);
      split(x, z + half, half);
      split(x + half, z + half, half);
      return;
    }
    tiles.push({ x, z, size, segments: size > 40 ? 20 : size > 20 ? 26 : 52 });
  };
  for (let z = -WORLD_HALF; z < WORLD_HALF; z += 80) for (let x = -WORLD_HALF; x < WORLD_HALF; x += 80) split(x, z, 80);

  let done = 0;
  for (const tile of tiles) {
    const { geometry, levels } = gridGeometry(tile.x, tile.z, tile.size, tile.segments);
    const mesh = new THREE.Mesh(geometry, snow);
    mesh.name = `ground ${tile.x}:${tile.z}`;
    mesh.matrixAutoUpdate = false;
    detailTiles.push({ x: tile.x + tile.size / 2, z: tile.z + tile.size / 2, reach: tile.size * 0.7, levels, geometry, level: 0 });
    group.add(mesh);
    if (++done % 24 === 0) {
      onProgress(done / tiles.length);
      await new Promise((resolve) => setTimeout(resolve));
    }
  }
  group.add(buildOuterGround(snow));
  scene.add(group);
  scene.add(buildIce(ice));
}

function buildOuterGround(material) {
  const rings = 14;
  const spokes = 64;
  const position = [];
  const normal = [];
  const index = [];
  for (let r = 0; r <= rings; r++) {
    for (let s = 0; s <= spokes; s++) {
      const angle = (s / spokes) * Math.PI * 2;
      const c = Math.cos(angle);
      const k = Math.sin(angle);
      const square = WORLD_HALF / Math.max(Math.abs(c), Math.abs(k));
      const radius = square - 1 + (r / rings) ** 1.6 * 700;
      const x = c * radius;
      const z = k * radius;
      const inside = 1 - smoothstep(0, 60, radius - square);
      const y = groundHeight(Math.max(-WORLD_HALF, Math.min(WORLD_HALF, x)), Math.max(-WORLD_HALF, Math.min(WORLD_HALF, z)));
      position.push(x, y * inside + (6 + 4 * valueNoise(x / 130, z / 130)) * (1 - inside) - (r === 0 ? 0.3 : 0), z);
      normal.push(0, 1, 0);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < spokes; s++) {
      const a = r * (spokes + 1) + s;
      index.push(a, a + 1, a + spokes + 1, a + 1, a + spokes + 2, a + spokes + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return new THREE.Mesh(geometry, material);
}

const icePars = /* glsl */ `
float iceLine(vec2 p, float scale, float width) {
  float n = texture2D(uNoise, p * scale).r + 0.5 * texture2D(uNoise, p * scale * 2.7 + 0.3).g;
  return smoothstep(width, 0.0, abs(n - 0.75));
}
`;
const iceColor = /* glsl */ `
vec2 icePoint = vWorldPoint.xz;
float crack = iceLine(icePoint, 0.035, 0.006) + 0.6 * iceLine(icePoint + 40.0, 0.09, 0.006);
float skate = 0.0;
for (int i = 0; i < 4; i++) {
  float a = float(i) * 0.83 + 0.3;
  vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * icePoint;
  q.y += sin(q.x * 0.35 + float(i)) * 0.9;
  float line = texture2D(uNoise, vec2(q.x * 0.012 + float(i) * 0.13, q.y * 1.7)).b;
  skate += smoothstep(0.71, 0.77, line);
}
vec2 rinkAt = icePoint - vec2(${RINK.x.toFixed(1)}, ${RINK.z.toFixed(1)});
rinkAt = abs(mat2(${Math.cos(RINK.yaw).toFixed(5)}, ${(-Math.sin(RINK.yaw)).toFixed(5)}, ${Math.sin(RINK.yaw).toFixed(5)}, ${Math.cos(RINK.yaw).toFixed(5)}) * rinkAt) / vec2(${RINK.rx.toFixed(1)}, ${RINK.rz.toFixed(1)});
float shore = (pow(dot(pow(rinkAt, vec2(4.0)), vec2(1.0)), 0.25) - 1.0) * ${RINK.rz.toFixed(1)};
float scraped = smoothstep(-0.95, -0.05, shore + (texture2D(uNoise, icePoint * 0.17).g - 0.5) * 1.5);
float dust = smoothstep(0.52, 0.78, texture2D(uNoise, icePoint * 0.06).r + 0.25 * texture2D(uNoise, icePoint * 0.5).g - 0.1);
diffuseColor.rgb = mix(vec3(0.028, 0.045, 0.056), vec3(0.30, 0.36, 0.40), clamp(crack * 0.5 + skate * 0.22, 0.0, 1.0));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.79, 0.86), dust * 0.8);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.835, 0.89), scraped);
dust = max(dust, scraped);
`;
const iceSurface = /* glsl */ `
roughnessFactor = mix(0.07 + 0.16 * texture2D(uNoise, icePoint * 0.23).g + skate * 0.1, 0.75, dust);
{
  vec3 worldN = normalize(vec3((texture2D(uNoise, icePoint * 0.11).r - 0.5) * 0.02, 1.0, (texture2D(uNoise, icePoint * 0.11 + 0.5).r - 0.5) * 0.02));
  normal = normalize((viewMatrix * vec4(worldN, 0.0)).xyz);
}
`;

function buildIce(material) {
  const geometry = new THREE.PlaneGeometry(RINK.rx * 2 + 6, RINK.rz * 2 + 6).rotateX(-Math.PI / 2);
  const ice = new THREE.Mesh(geometry, material);
  ice.position.set(RINK.x, ICE_LEVEL, RINK.z);
  ice.rotation.y = -RINK.yaw;
  return ice;
}

// Tyres have lugs, and soles and paws have none.
const BETWEEN_LUGS = 0.4 / 48;

export class TrackPainter {
  constructor(resolution = 2048) {
    this.target = new THREE.WebGLRenderTarget(resolution, resolution, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.target.texture.wrapS = this.target.texture.wrapT = THREE.RepeatWrapping;
    this.target.texture.anisotropy = 8;
    this.resolution = resolution;
    terrainUniforms.uTracks.value = this.target.texture;
    this.capacity = 96;
    this.positions = new Float32Array(this.capacity * 4 * 3);
    this.stamps = new Float32Array(this.capacity * 4 * 3);
    const index = [];
    for (let i = 0; i < this.capacity; i++) index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('stamp', new THREE.BufferAttribute(this.stamps, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setIndex(index);
    this.material = new THREE.ShaderMaterial({
      vertexShader: 'attribute vec3 stamp; varying vec3 vStamp; void main(){ vStamp = stamp; gl_Position = vec4(position.xy * 2.0 - 1.0, 0.0, 1.0); }',
      fragmentShader: `varying vec3 vStamp;
        void main(){
          float side = abs(vStamp.x);
          float bed = smoothstep(1.0, 0.72, side);
          float lug = 0.80 + 0.20 * smoothstep(-0.2, 0.3, sin(vStamp.y * 48.0 + side * 3.5));
          gl_FragColor = vec4(bed * lug * vStamp.z, 0.0, 0.0, 1.0);
        }`,
      blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene().add(this.mesh);
    this.camera = new THREE.Camera();
    this.wheels = [];
    this.arc = 0;
    this.count = 0;
    this.origin = null;
  }

  stampPrint(x, z, heading, length, width) {
    const [alongX, alongZ] = [Math.sin(heading), Math.cos(heading)];
    const [dx, dz] = [alongX * length * 0.5, alongZ * length * 0.5];
    const edge = { nx: -alongZ * width * 0.5, nz: alongX * width * 0.5 };
    this.press({ x: x - dx, z: z - dz, edge, arc: BETWEEN_LUGS }, { x: x + dx, z: z + dz, edge, arc: BETWEEN_LUGS }, 1);
  }

  stampWheel(wheel, x, z, width, strength) {
    const previous = this.wheels[wheel];
    if (!previous || strength <= 0) {
      this.wheels[wheel] = strength > 0 ? { x, z, px: null, arc: 0 } : null;
      return;
    }
    const dx = x - previous.x;
    const dz = z - previous.z;
    const length = Math.hypot(dx, dz);
    if (length < 0.1) return;
    if (length > 4) {
      this.wheels[wheel] = null;
      return;
    }
    const edge = { nx: (-dz / length) * width * 0.5, nz: (dx / length) * width * 0.5 };
    const now = { x, z, arc: previous.arc + length, edge };
    this.press({ ...previous, edge: previous.edge ?? edge }, now, strength);
    this.wheels[wheel] = now;
  }

  press(from, to, strength) {
    const { x, z } = to;
    const tileX = Math.floor(x / TRACK_WINDOW);
    const tileZ = Math.floor(z / TRACK_WINDOW);
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const u = x / TRACK_WINDOW - tileX + ox;
        const v = z / TRACK_WINDOW - tileZ + oz;
        if (u < -0.05 || u > 1.05 || v < -0.05 || v > 1.05 || this.count >= this.capacity) continue;
        for (let k = 0; k < 4; k++) {
          const end = k < 2 ? from : to;
          const side = k % 2 ? 1 : -1;
          const o = (this.count * 4 + k) * 3;
          this.positions[o] = (end.x - side * end.edge.nx) / TRACK_WINDOW - tileX + ox;
          this.positions[o + 1] = (end.z - side * end.edge.nz) / TRACK_WINDOW - tileZ + oz;
          this.stamps[o] = side;
          this.stamps[o + 1] = end.arc % 64;
          this.stamps[o + 2] = strength;
        }
        this.count++;
      }
    }
  }

  clearEntered(renderer, x, z) {
    const cell = 4;
    const cx = Math.round(x / cell);
    const cz = Math.round(z / cell);
    const cells = TRACK_WINDOW / cell;
    const clearStrip = (column, vertical) => {
      const px = (((column % cells) + cells) % cells) * (this.resolution / cells);
      const w = this.resolution / cells;
      this.target.scissorTest = true;
      this.target.scissor.set(vertical ? px : 0, vertical ? 0 : px, vertical ? w : this.resolution, vertical ? this.resolution : w);
      renderer.setRenderTarget(this.target);
      renderer.clear(true, false, false);
    };
    renderer.setClearColor(0x000000, 0);
    if (!this.origin || Math.abs(cx - this.origin.x) >= cells || Math.abs(cz - this.origin.z) >= cells) {
      for (let i = 0; i < cells; i++) clearStrip(i, true);
    } else {
      while (this.origin.x < cx) clearStrip(++this.origin.x + cells / 2 - 1, true);
      while (this.origin.x > cx) clearStrip(--this.origin.x - cells / 2, true);
      while (this.origin.z < cz) clearStrip(++this.origin.z + cells / 2 - 1, false);
      while (this.origin.z > cz) clearStrip(--this.origin.z - cells / 2, false);
    }
    this.origin = { x: cx, z: cz };
    this.target.scissorTest = false;
    this.target.scissor.set(0, 0, this.resolution, this.resolution);
    terrainUniforms.uTrackCentre.value.set(cx * cell, cz * cell);
  }

  flush(renderer, x, z) {
    this.clearEntered(renderer, x, z);
    if (this.count > 0) {
      this.geometry.setDrawRange(0, this.count * 6);
      this.geometry.attributes.position.needsUpdate = true;
      this.geometry.attributes.stamp.needsUpdate = true;
      renderer.setRenderTarget(this.target);
      renderer.render(this.scene, this.camera);
      this.count = 0;
    }
    renderer.setRenderTarget(null);
  }
}
