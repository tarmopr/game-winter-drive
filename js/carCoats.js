import * as THREE from 'three';
import { makeRandom } from './util.js';
import { textureOf, canvasOf } from './coachwork.js';
import { knit } from './mittenPattern.js';

const CLOTH_LENGTH = 0.62;
const THREADS_ALONG = 32;
const RED = '#a3121b';
// Red leads, the way it does on the island of Kihnu for as long as life is good. Width in threads.
const STRIPES = [
  [RED, 74], ['#14203f', 10], [RED, 10], ['#e8dcc0', 5], [RED, 10], ['#14203f', 10],
  [RED, 62], ['#1f5a37', 14], ['#e3b13a', 5], ['#1f5a37', 14],
  [RED, 74], ['#0f0f14', 7], ['#c9532a', 16], ['#e8dcc0', 4], ['#c9532a', 16], ['#0f0f14', 7],
  [RED, 62], ['#27508f', 12], ['#e8dcc0', 4], ['#27508f', 12],
  [RED, 40], ['#6d2350', 16], ['#e3b13a', 4], ['#6d2350', 16], [RED, 116],
];
const THREADS = { across: STRIPES.reduce((sum, [, width]) => sum + width, 0), along: THREADS_ALONG };
const STITCH = 0.0185;
const MITTEN = { across: 156, along: 52, pixels: 8 };

export function skirtCloth() {
  const canvas = canvasOf(THREADS.across * 2, THREADS.along * 2);
  const ctx = canvas.getContext('2d');
  const random = makeRandom(19);
  let at = 0;
  for (const [colour, width] of STRIPES) {
    ctx.fillStyle = colour;
    ctx.fillRect(at * 2, 0, width * 2, canvas.height);
    at += width;
  }
  for (let y = 0; y < THREADS.along; y++) {
    for (let x = 0; x < THREADS.across; x++) {
      ctx.fillStyle = (x + y) % 2 ? `rgb(0 0 0 / ${random.range(0.10, 0.26)})` : `rgb(255 240 220 / ${random.range(0, 0.08)})`;
      ctx.fillRect(x * 2, y * 2, 2, 2);
    }
  }
  return canvas;
}

const repeating = (canvas) => Object.assign(textureOf(canvas), { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });

const ENAMEL = { metalness: 0, roughness: 0.42, clearcoat: 1 };
// No lacquer at all would be another shader, and compiling it takes a moment.
const WOVEN = { metalness: 0, roughness: 0.95, clearcoat: 0.001 };

// What a car can wear over its paint. cloth: a picture that repeats, and how many metres of the car it covers.
const COATS = {
  skirt: { cloth: () => skirtCloth(), covers: [CLOTH_LENGTH, 0.032], hem: 1, finish: WOVEN },
  mittens: { cloth: () => knit(MITTEN), covers: [MITTEN.across * STITCH, MITTEN.along * STITCH], hem: 0, finish: WOVEN },
  flag: { bands: 1, finish: ENAMEL },
  // Pure metal would only mirror the night and look brown.
  gold: { colour: 0xffb32e, finish: { metalness: 0.72, roughness: 0.30, clearcoat: 1 } },
};

export const coatPars = /* glsl */ `
uniform sampler2D uCloth;
uniform vec2 uClothCovers, uFlagBands;
uniform vec3 uCoat;
vec3 coated(vec3 paint, vec3 at) {
  vec3 dx = dFdx(at);
  vec3 dy = dFdy(at);
  if (uCoat.y > 0.5) {
    float soft = fwidth(at.y) + 0.001;
    vec3 lower = mix(vec3(0.74, 0.75, 0.76), vec3(0.012, 0.012, 0.014), smoothstep(uFlagBands.x - soft, uFlagBands.x + soft, at.y));
    return mix(lower, vec3(0.012, 0.125, 0.46), smoothstep(uFlagBands.y - soft, uFlagBands.y + soft, at.y));
  }
  if (uCoat.x < 0.5) return paint;
  vec3 facing = abs(normalize(cross(dx, dy)));
  vec2 place = at.zy;
  vec4 slope = vec4(dx.zy, dy.zy);
  if (facing.y > 0.72) { place = at.zx; slope = vec4(dx.zx, dy.zx); }
  else if (facing.z > 0.72) { place = at.xy; slope = vec4(dx.xy, dy.xy); }
  vec3 cloth = textureGrad(uCloth, place / uClothCovers, slope.xy / uClothCovers, slope.zw / uClothCovers).rgb;
  float hem = uCoat.z * (1.0 - smoothstep(uFlagBands.x - 0.105, uFlagBands.x - 0.10, at.y));
  return mix(cloth, vec3(0.36, 0.008, 0.012), hem);
}
`;
export const coatColor = 'diffuseColor.rgb = coated(diffuseColor.rgb, bodyAt);';

// The cloth is woven when somebody first wants to wear it.
export class Coats {
  constructor() {
    this.woven = new Map();
    this.uniforms = { uCloth: { value: null }, uClothCovers: { value: new THREE.Vector2(1, 1) }, uFlagBands: { value: new THREE.Vector2() }, uCoat: { value: new THREE.Vector3() } };
  }

  // Returns the finish and the colour that the metal underneath has to take on.
  putOn(worn, { shape: { flagBands }, finish: bare = ENAMEL }) {
    const name = Object.keys(COATS).find((coat) => worn.has(coat));
    const { cloth, covers = [1, 1], hem = 0, bands = 0, finish = bare, colour } = COATS[name] ?? {};
    if (cloth && !this.woven.has(name)) this.woven.set(name, repeating(cloth()));
    const { uCloth, uClothCovers, uFlagBands, uCoat } = this.uniforms;
    uCloth.value = this.woven.get(name) ?? null;
    uClothCovers.value.set(...covers);
    uFlagBands.value.set(...flagBands);
    uCoat.value.set(cloth ? 1 : 0, bands, hem);
    return { finish, colour };
  }
}
