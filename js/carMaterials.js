import { doorMirrorMaterial } from './rearView.js';
import * as THREE from 'three';
import { villageMaterial, shared } from './lighting.js';
import { Coats, coatPars, coatColor } from './carCoats.js';

const paintColor = /* glsl */ `
vec3 bodyAt = (uBodyInverse * vec4(vWorldPoint, 1.0)).xyz;
float speckle = texture2D(uNoise, bodyAt.zy * vec2(6.0, 7.0) + bodyAt.x * 3.0).r;
float film = texture2D(uNoise, bodyAt.zy * vec2(0.9, 0.5) + bodyAt.x).g;
float salt = smoothstep(0.66, 0.16, bodyAt.y + (film - 0.5) * 0.18) * (0.42 + 0.30 * speckle);
float behindWheel = max(smoothstep(0.34, 0.0, abs(bodyAt.z - 0.62)), smoothstep(0.30, 0.0, abs(bodyAt.z + 1.62)));
salt += behindWheel * smoothstep(0.62, 0.25, bodyAt.y) * 0.22;
`;
const soiled = /* glsl */ `
salt = clamp(salt, 0.0, 0.78) * uSalt;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.285, 0.27), salt);
`;
export const lacquerWear = 'material.clearcoat *= 1.0 - min(salt * 1.35, 1.0);';
const paintSurface = /* glsl */ `
roughnessFactor = mix(roughnessFactor, 0.88, salt);
ambientVisibility *= smoothstep(0.02, 0.42, bodyAt.y) * 0.75 + 0.25;
`;

const partPars = 'varying vec2 vPart;';
const shutLinePars = /* glsl */ `
float shutLine(float offset, float along, float from, float to) {
  float soft = fwidth(offset) + 0.0008;
  return smoothstep(0.0035 + soft, 0.0035 - soft * 0.4, abs(offset)) * step(from, along) * step(along, to) * min(1.0, 0.0075 / soft);
}
`;
// below: how high up the car the ice from the lower edge reaches. rim: how much of the pane's width the ice round its edge takes.
const WINDOW_FROST = { below: 0.96, rim: 0.10 };
const glassColor = ({ below, rim }) => /* glsl */ `
vec2 rim = min(vPart, 1.0 - vPart);
vec3 paneFaces = abs(cross(dFdx(bodyAt), dFdy(bodyAt)));
vec2 paneAt = paneFaces.x > max(paneFaces.y, paneFaces.z) ? bodyAt.zy : bodyAt.xy;
float ferns = texture2D(uNoise, paneAt * 2.1).g * 0.6 + texture2D(uNoise, paneAt * 5.3).g * 0.4;
float frost = smoothstep(${rim.toFixed(3)}, 0.0, min(rim.x, rim.y) + (ferns - 0.5) * ${(rim * 2.4).toFixed(3)});
frost = max(frost, smoothstep(${below.toFixed(3)}, ${(below - 0.06).toFixed(3)}, bodyAt.y + (ferns - 0.5) * 0.16));
frost *= 0.45 + 0.55 * speckle;
diffuseColor = vec4(mix(vec3(0.004), vec3(0.50, 0.56, 0.62), frost), mix(0.34, 0.90, frost));
`;
const glassFinish = /* glsl */ `
float facing = abs(dot(normalize(vViewPosition), normal));
diffuseColor.a = max(diffuseColor.a, 0.75 * pow(max(1.0 - facing, 0.0), 4.0));
`;

// apart: how far two lamps stand on either side of that spot, for faces with four of them.
function lensMaterial({ x, y, halfWidth, halfHeight, isSquare = false, apart = 0 }, { inverse }) {
  return new THREE.ShaderMaterial({
    uniforms: { uLevel: { value: 1 }, uBodyInverse: inverse, uApart: { value: apart }, uLamp: { value: new THREE.Vector4(x, y, halfWidth, halfHeight) }, uCorners: { value: isSquare ? 6 : 2 } },
    vertexShader: /* glsl */ `
      varying vec3 vBody;
      varying vec3 vToEye;
      uniform mat4 uBodyInverse;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vBody = (uBodyInverse * world).xyz;
        vToEye = (uBodyInverse * vec4(cameraPosition, 1.0)).xyz - vBody;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uLevel, uCorners, uApart;
      uniform vec4 uLamp;
      varying vec3 vBody;
      varying vec3 vToEye;
      void main() {
        vec2 q = vec2(abs(vBody.x), vBody.y) - uLamp.xy;
        q.x = abs(q.x) - uApart;
        vec2 p = q / uLamp.zw;
        float r = pow(pow(abs(p.x), uCorners) + pow(abs(p.y), uCorners), 1.0 / uCorners);
        float forward = pow(clamp(normalize(vToEye).z, 0.0, 1.0), 3.0);
        float flutes = 0.72 + 0.28 * cos(q.x * 370.0);
        float toBulb = length(q) / uLamp.w;
        float bulb = exp(-toBulb * toBulb * 9.0);
        float bowl = (1.0 - smoothstep(0.55, 1.0, r)) * flutes;
        vec3 warm = vec3(1.0, 0.80, 0.52);
        vec3 lit = warm * uLevel * (0.10 + 0.90 * forward) * (bulb * 1.6 + bowl * 0.30 + 0.035);
        gl_FragColor = vec4(lit + vec3(0.010, 0.013, 0.018) * flutes, 1.0);
      }`,
  });
}

function tailLampMaterial({ x, y }, { inverse }) {
  return new THREE.ShaderMaterial({
    uniforms: { uLevel: { value: 0 }, uBodyInverse: inverse, uLamp: { value: new THREE.Vector2(x, y) } },
    vertexShader: /* glsl */ `
      varying vec3 vBody;
      uniform mat4 uBodyInverse;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vBody = (uBodyInverse * world).xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uLevel;
      uniform vec2 uLamp;
      varying vec3 vBody;
      void main() {
        vec2 p = vec2(abs(vBody.x), vBody.y) - uLamp;
        vec2 prism = abs(fract(p * 64.0) - 0.5) * 2.0;
        float relief = 0.72 + 0.34 * (1.0 - max(prism.x, prism.y));
        relief = mix(relief, 0.86, smoothstep(0.20, 0.55, length(fwidth(p * 64.0))));
        float bulb = exp(-dot(p, p) * 340.0);
        float glow = uLevel * (0.30 + 1.15 * bulb) * relief;
        gl_FragColor = vec4(vec3(1.0, 0.010 + 0.022 * bulb, 0.006) * glow + vec3(0.030, 0.002, 0.002) * relief, 1.0);
      }`,
  });
}

// The northern lights on the nose of the car that talks. They ripple while it speaks.
function auroraMaterial({ inverse }) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uVoice: { value: 0 }, uLevel: { value: 1 }, uBodyInverse: inverse },
    vertexShader: /* glsl */ `
      varying vec3 vBody;
      uniform mat4 uBodyInverse;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vBody = (uBodyInverse * world).xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uVoice, uLevel;
      varying vec3 vBody;
      void main() {
        float across = vBody.x;
        float drift = 0.5 + 0.5 * sin(across * 4.2 + uTime * 0.55 + 1.4 * sin(across * 2.1 - uTime * 0.31));
        float voice = uVoice * (0.5 + 0.5 * sin(across * 26.0 - uTime * 17.0 * sign(across)));
        vec3 color = mix(vec3(0.06, 1.0, 0.42), vec3(0.42, 0.16, 1.0), smoothstep(0.35, 0.95, drift));
        float bars = 0.75 + 0.25 * step(0.22, fract(across * 22.0));
        gl_FragColor = vec4(color * bars * uLevel * (0.55 + 1.1 * drift * drift + 4.5 * voice), 1.0);
      }`,
  });
}

const LACQUER = { roughness: 0.42, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 1.8 };
const REFLECTS = ['chrome', 'rim', 'amber'];

// Strip lights along the ceiling, which only a bus has.
const cabinLightPars = /* glsl */ `
uniform vec3 uCabinLight;
vec3 underCabinLight(vec3 at, vec3 facing) {
  vec3 toLamp = vec3(0.0, 2.55, clamp(at.z, -2.7, 1.9)) - at;
  float near = dot(toLamp, toLamp);
  return uCabinLight * (0.30 + 0.70 * max(dot(facing, toLamp) / sqrt(near), 0.0)) / (0.45 + near);
}
`;
const cabinLit = /* glsl */ `
vec3 inCabin = (uBodyInverse * vec4(vWorldPoint, 1.0)).xyz;
vec3 facingInCabin = mat3(uBodyInverse) * (vec4(normal, 0.0) * viewMatrix).xyz;
totalEmissiveRadiance += diffuseColor.rgb * (1.0 - 0.85 * metalnessFactor) * (underCabinLight(inCabin, facingInCabin) + byTheDashboard(inCabin, facingInCabin));
`;

// What the driver sees by: the lamps behind the dials, and the snow ahead that throws the beam back in through the windscreen.
const dashboardLightPars = /* glsl */ `
uniform vec3 uDashLamp, uDashGlow, uSnowGlow;
vec3 byTheDashboard(vec3 at, vec3 facing) {
  vec3 toLamp = uDashLamp - at;
  float near = dot(toLamp, toLamp);
  float lit = (0.25 + 0.75 * max(dot(facing, toLamp) / sqrt(near), 0.0)) / (0.03 + near);
  float inView = 0.72 + 0.28 * smoothstep(0.45, 1.00, at.y);
  return uDashGlow * lit + uSnowGlow * (0.45 + 0.55 * facing.z * facing.z * step(0.0, facing.z) + 0.25 * abs(facing.x)) * inView;
}
`;

// What a body is lit as, how to get from the world into its coordinates, and the light inside it.
export class Bodywork {
  constructor(lighting, inverse) {
    Object.assign(this, { lighting, inverse, cabinLight: { value: new THREE.Color(0, 0, 0) }, dashLamp: { value: new THREE.Vector3() }, dashGlow: { value: new THREE.Color(0, 0, 0) }, snowGlow: { value: new THREE.Color(0, 0, 0) }, coats: new Coats() });
  }

  // The same metal in the same light, for a part that swings: it carries its own coordinates along.
  hungAt(inverse) {
    return Object.assign(Object.create(Bodywork.prototype), this, { inverse });
  }

  // For anything that is lit by the lamps in the cabin, whatever it is made of.
  get cabinLighting() {
    const { cabinLight, dashLamp, dashGlow, snowGlow, inverse } = this;
    return { fragmentPars: `${cabinLightPars}\n${dashboardLightPars}`, fragmentEmissive: cabinLit, uniforms: { uCabinLight: cabinLight, uDashLamp: dashLamp, uDashGlow: dashGlow, uSnowGlow: snowGlow, uBodyInverse: inverse } };
  }

  material(parameters, { salt = 1, saltGlsl = '', fragmentPars = '', fragmentColor = '', uniforms = {}, ...options } = {}) {
    return villageMaterial(parameters, {
      ...this.lighting, wrap: 0, ...options,
      vertexPars: partPars, vertexAfter: 'vPart = uv;',
      fragmentPars: `${partPars}\n${shutLinePars}\n${fragmentPars}\nuniform float uSalt;\nuniform mat4 uBodyInverse;`,
      uniforms: { ...uniforms, uSalt: { value: salt }, uBodyInverse: this.inverse, ...this.cabinLighting.uniforms },
      fragmentColor: paintColor + saltGlsl + soiled + fragmentColor, fragmentSurface: paintSurface,
    });
  }

  // The metal that takes paint: first its own livery, then whatever is worn over it, and the salt on top.
  painted(parameters, { livery = '', saltGlsl = '', fragmentPars = '', ...options }) {
    return this.material(parameters, { ...options, saltGlsl: livery + coatColor + saltGlsl, fragmentPars: coatPars + fragmentPars, fragmentMaterial: lacquerWear, uniforms: this.coats.uniforms });
  }

  // A sign painted on the metal.
  picture(map) {
    return villageMaterial({ map, transparent: true, roughness: 0.5 }, { ...this.lighting, wrap: 0 });
  }

  // What lies on a window and is seen from both sides of it.
  onGlass({ uniforms, ...options }) {
    return villageMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.95 }, { ...this.lighting, wrap: 0.8, ...options, uniforms: { ...uniforms, uBodyInverse: this.inverse } });
  }

  // For what the passengers see: seats, linings and the passengers.
  inside(parameters, { fragmentPars = '', ...options } = {}) {
    return this.material(parameters, { salt: 0, ...options, fragmentPars: `${this.cabinLighting.fragmentPars}\n${fragmentPars}`, fragmentEmissive: cabinLit });
  }
}

export const lacquerOf = (color, environment) => ({ color, ...LACQUER, envMap: environment });

// A window freezes from its lower edge up, wherever that is on the car.
export function windowGlass(environment, bodywork, frost = WINDOW_FROST) {
  const glass = bodywork.material({ color: 0x06090c, roughness: 0.05, metalness: 0, envMap: environment, envMapIntensity: 2.1, transparent: true }, { salt: 0, fragmentColor: glassColor(frost), fragmentFinish: glassFinish });
  glass.blending = THREE.CustomBlending;
  glass.blendSrc = THREE.OneFactor;
  glass.blendDst = THREE.OneMinusSrcAlphaFactor;
  return glass;
}

// What every car is made of, whatever its shape.
export function commonMaterials(environment, bodywork) {
  const carMaterial = (...parts) => bodywork.material(...parts);
  const materials = {
    dark: carMaterial({ color: 0x0b0c0d, roughness: 0.7 }, { salt: 0.7 }),
    plastic: carMaterial({ color: 0x2a2d31, roughness: 0.6 }, { salt: 0.6 }),
    rubber: carMaterial({ color: 0x0e0e0f, roughness: 0.86 }, { salt: 0.6 }),
    chrome: carMaterial({ color: 0xc9ccd0, roughness: 0.16, metalness: 1, envMapIntensity: 2.2 }, { salt: 0.6 }),
    glass: windowGlass(environment, bodywork),
    mirror: doorMirrorMaterial(),
    underside: carMaterial({ color: 0x030303, roughness: 1 }, { salt: 0, ambient: 0.3 }),
    dashboard: bodywork.inside({ color: 0x100e0d, roughness: 0.9 }, { ambient: 0.3 }),
    seat: bodywork.inside({ color: 0x5a4030, roughness: 0.9, emissive: 0x0a0503 }, { ambient: 1.0 }),
    figure: bodywork.inside({ vertexColors: true, roughness: 0.92, emissive: 0x040302 }, { wrap: 0.25, ambient: 1.3 }),
    snow: carMaterial({ color: new THREE.Color(0.80, 0.84, 0.90), roughness: 0.86 }, { salt: 0, wrap: 0.3 }),
    slush: carMaterial({ color: new THREE.Color(0.30, 0.33, 0.38), roughness: 0.9 }, { salt: 0, wrap: 0.3 }),
    rim: carMaterial({ color: 0xa9acae, roughness: 0.45, metalness: 0.1, envMapIntensity: 1.2 }, { salt: 0.35 }),
    wood: carMaterial({ color: 0x99764a, roughness: 0.8 }, { salt: 0 }),
    paper: carMaterial({ color: 0xa57c4c, roughness: 0.85 }, { salt: 0 }),
    ribbon: carMaterial({ color: 0xa31818, roughness: 0.5 }, { salt: 0 }),
    silk: carMaterial({ color: 0xe6dfd2, roughness: 0.45, side: THREE.DoubleSide }, { salt: 0.2 }),
    amber: carMaterial({ color: 0xc46a10, roughness: 0.25, emissive: 0x3a1a02 }, { salt: 0.3 }),
    reverse: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.1, 0.1) }),
    aurora: auroraMaterial(bodywork),
  };
  for (const key of REFLECTS) materials[key].envMap = environment;
  return materials;
}

export const lampMaterials = ({ lamps, tailLamps }, bodywork) => ({ lens: lensMaterial(lamps, bodywork), tail: tailLampMaterial(tailLamps, bodywork) });

// The skin of one car: its paint, its windows and its lamps.
export function skinMaterials({ shape, paints, finish, livery = '', lamps, tailLamps }, environment, bodywork) {
  const carMaterial = (...parts) => bodywork.material(...parts);
  const lacquer = { ...lacquerOf(paints[0], environment), ...finish };
  const { saltGlsl } = shape;
  return {
    paint: bodywork.painted(lacquer, { livery, saltGlsl, fragmentColor: shape.shutLinesGlsl }),
    cabin: bodywork.painted(lacquer, { livery, saltGlsl, fragmentColor: shape.windowsGlsl }),
    paintedTrim: bodywork.painted({ ...lacquer, side: THREE.DoubleSide }, {}),
    lining: bodywork.inside({ color: 0x38332c, roughness: 0.95, side: THREE.BackSide, alphaToCoverage: true }, { ambient: 0.12, fragmentColor: shape.liningGlsl }),
    ...lampMaterials({ lamps, tailLamps }, bodywork),
  };
}
