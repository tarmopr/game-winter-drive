import * as THREE from 'three';
import { lacquerOf, lacquerWear, lampMaterials } from './carMaterials.js';
import { BUS_BELT, roundedBoxGlsl } from './busShape.js';
import { canvasOf, speckle, textureOf } from './coachwork.js';

const CREAM = 0xdccfac;
const DARK_RED = 0x7c241c;
const FONT = '"Overpass", Arial, sans-serif';
const PANEL_JOINTS = [1.30, 0.42, -0.50, -0.94, -2.14, -2.74];

const linear = (hex) => `vec3(${new THREE.Color(hex).toArray().map((v) => v.toFixed(4)).join(', ')})`;

// The colour of the county below the windows, and cream above them, whatever the county.
const LIVERY = /* glsl */ `
{
  float soft = fwidth(bodyAt.y) + 0.0006;
  float upper = smoothstep(${BUS_BELT.toFixed(3)} - soft, ${BUS_BELT.toFixed(3)} + soft, bodyAt.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, ${linear(CREAM)}, upper);
  float band = max(smoothstep(0.022 + soft, 0.022 - soft, abs(bodyAt.y - ${(BUS_BELT - 0.045).toFixed(3)})), smoothstep(0.012 + soft, 0.012 - soft, abs(bodyAt.y - 0.700)));
  diffuseColor.rgb = mix(diffuseColor.rgb, ${linear(DARK_RED)}, band);
}
`;

const JOINTS = /* glsl */ `
{
  float side = step(1.0, abs(bodyAt.x)) * step(bodyAt.y, 1.24);
  float gap = 0.0;
  ${PANEL_JOINTS.map((z) => `gap = max(gap, shutLine(bodyAt.z - (${z.toFixed(3)}), bodyAt.y, 0.46, 1.23));`).join('\n  ')}
  gap *= side;
  float back = step(bodyAt.z, -3.0);
  gap = max(gap, back * max(shutLine(abs(bodyAt.x) - 0.52, bodyAt.y, 0.74, 1.22), max(shutLine(bodyAt.y - 0.74, abs(bodyAt.x), 0.0, 0.52), shutLine(bodyAt.y - 1.22, abs(bodyAt.x), 0.0, 0.52))));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.006), gap * 0.85);
}
`;

export function busSkin(car, environment, bodywork) {
  const { shape, paints } = car;
  const lacquer = lacquerOf(paints[0], environment);
  const { saltGlsl, openingsGlsl } = shape;
  const paint = bodywork.material(lacquer, { saltGlsl: LIVERY + saltGlsl, fragmentPars: roundedBoxGlsl, fragmentColor: openingsGlsl + JOINTS, fragmentMaterial: lacquerWear });
  return {
    paint,
    paintedTrim: bodywork.material({ ...lacquer, side: THREE.DoubleSide }, { saltGlsl: LIVERY + saltGlsl, fragmentMaterial: lacquerWear }),
    cream: bodywork.material(lacquerOf(CREAM, environment), { saltGlsl, fragmentMaterial: lacquerWear }),
    lining: bodywork.inside({ color: 0xb9ab90, roughness: 0.7, side: THREE.BackSide }, { ambient: 0.35, fragmentPars: roundedBoxGlsl, fragmentColor: openingsGlsl }),
    laminate: bodywork.inside({ color: 0x8d7450, roughness: 0.7 }, { ambient: 0.4 }),
    vinyl: bodywork.inside({ color: 0x5c1a16, roughness: 0.42 }, { ambient: 0.6 }),
    floor: bodywork.inside({ color: 0x3b2f26, roughness: 0.9 }, { ambient: 0.4 }),
    rail: bodywork.inside({ color: 0xb9b2a0, roughness: 0.3 }, { ambient: 0.5 }),
    ...lampMaterials(car, bodywork),
    tube: new THREE.MeshBasicMaterial(),
    marker: new THREE.MeshBasicMaterial(),
  };
}

function drawn(width, height, draw) {
  const canvas = canvasOf(width, height);
  draw(canvas.getContext('2d'));
  return canvas;
}

const centred = (ctx, size, color) => Object.assign(ctx, { textAlign: 'center', textBaseline: 'middle', fillStyle: color, font: `800 ${size}px ${FONT}` });

export const destination = () => drawn(1024, 200, (ctx) => {
  ctx.fillStyle = '#0c0b0a';
  ctx.fillRect(0, 0, 1024, 200);
  centred(ctx, 122, '#ffe9b8').fillText('94  HÄRMAKÜLA', 512, 108, 960);
});

export const routeAlongSide = () => drawn(1024, 141, (ctx) => {
  centred(ctx, 104, '#fff8e6').fillText('HÄRMAKÜLA – LINN', 512, 76, 1000);
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.3 * speckle(i, 3)})`;
    ctx.beginPath();
    ctx.arc((speckle(i * 3.1, 9) * 7.7 % 1) * 1024, (speckle(i * 1.7, 5) * 5.3 % 1) * 141, 0.6 + 1.8 * speckle(i, 7), 0, 7);
    ctx.fill();
  }
});

export const apology = () => drawn(768, 176, (ctx) => {
  ctx.fillStyle = '#efe6cf';
  ctx.fillRect(0, 0, 768, 176);
  ctx.strokeStyle = '#7c241c';
  ctx.lineWidth = 10;
  ctx.strokeRect(9, 9, 750, 158);
  centred(ctx, 62, '#231a12').fillText('VABANDAME VIIVITUSE', 384, 62, 700);
  ctx.fillText('PÄRAST', 384, 124, 700);
});

export const litSign = (canvas, bodywork) => {
  const map = textureOf(canvas);
  return bodywork.material({ map, emissiveMap: map, emissive: 0xffe0b0, roughness: 0.3 }, { salt: 0 });
};
