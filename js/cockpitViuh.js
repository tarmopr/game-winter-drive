import * as THREE from 'three';
import { paintScale, plate, words } from './instruments.js';
import { along, bezel, cylinder } from './cockpitTrim.js';
import { gauge, small } from './cockpitGauges.js';
import { v3 } from './partMesh.js';

const CREAM = '#efe7d2';
const PANEL = { x: 0, y: 0.862, z: 0.394, tilt: 0.12 };
const GATE = { x: -0.176, y: 0.712, z: 0.262 };
const onPanel = (u, v = 0) => ({ ...PANEL, x: PANEL.x - u, y: PANEL.y + v });

// A short lever by the right hand. The knob came off somebody's sledge.
function gearLever(trim) {
  const { x, y, z } = GATE;
  trim.of('chrome').tube([v3(x, y - 0.060, z), v3(x + 0.004, y, z), v3(x + 0.014, y + 0.050, z - 0.006)], 0.0060, 10);
  trim.of('redKnob').add(new THREE.SphereGeometry(0.019, 20, 14), along(x + 0.016, y + 0.066, z - 0.008));
  trim.of('dark').box(x - 0.012, y - 0.066, z, 0.030, 0.014, 0.110, 0.005);
}

// Nothing in here is for comfort. The tub, the seat and the mirrors are there already for whoever looks in.
export const VIUH = {
  furnish: (cabin, style) => style.fit(cabin),
  finishes: { tin: { on: 'satin', colour: 0x2a2c2f }, redKnob: { on: 'satin', colour: 0x9c1a12 } },
  wheel: { at: { x: 0, y: 0.850, z: 0.285, tilt: 0.24, radius: 0.128 }, spokes: [0, 180, 270], spoke: 'chrome', spokeWidth: 0.020, thickness: 0.0125, dished: 0.016, holes: 3, hub: { radius: 0.026, finish: 'dark', cap: 'redKnob' }, hands: { apart: 98, rises: 45, sinks: 40 }, turns: 1.5 },
  column: { finish: 'dark', stalks: [] },
  lampAt: { x: 0, y: 0.95, z: 0.36 },
  fit(cabin) {
    const { trim } = cabin;
    trim.of('tin').box(PANEL.x, PANEL.y - 0.020, PANEL.z + 0.012, 0.345, 0.150, 0.014, 0.012, [PANEL.tilt, 0, 0]);
    // The hub hides the foot of the dial, so nothing worth knowing stands there.
    gauge(cabin, onPanel(0, 0.004), { r: 47, max: 9000, step: 1000, minor: 2, red: 7500, marks: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], from: -112, to: 112, digits: 0.21, numbers: 0.62, ink: CREAM, reads: 'revs', needle: { width: 0.0026, colour: 0xe8641a } }, (ctx) => words(ctx, 'x1000', 0, -16, 7, CREAM));
    gauge(cabin, onPanel(-0.086, 0.004), { ...small('heat', 27), ink: CREAM });
    // From a bicycle. The children wanted to know, and it was free.
    cabin.print(onPanel(0.086, 0.004), {
      width: 0.056, height: 0.056, corner: 0.0278,
      paint(ctx) {
        paintScale(ctx, { x: 0, y: 0, r: 28, max: 120, step: 30, minor: 3, from: -120, to: 120, ink: '#20242a', digits: 0.27, numbers: 0.60, face: '#e4e0d2' });
        words(ctx, 'km/h', 0, -15, 6, '#20242a');
        plate(ctx, 0, -22, 14, 4.5, '#b01c14', 1);
      },
    });
    cabin.panel(onPanel(0.086, 0.004), (flat) => bezel(flat, 'chrome', 0, 0, 0.028, 0.0035));
    cabin.needle(onPanel(0.086, 0.004), { x: 0, y: 0, r: 28, max: 120, from: -120, to: 120, reads: 'speed', colour: 0xb01c14, width: 0.0016 });
    cabin.panel(PANEL, (flat) => {
      for (const u of [-0.150, 0.150]) flat.of('chrome').add(cylinder(0.0065, 0.005, 14), along(u, 0.030, 0.003));
      flat.of('redKnob').add(cylinder(0.011, 0.012, 18), along(0.058, -0.058, 0.008));
      for (const u of [-0.020, 0.012]) flat.of('chrome').add(cylinder(0.005, 0.004, 12), along(u, -0.064, 0.002)).box(u, -0.058, 0.012, 0.004, 0.018, 0.004, 0.001, [-0.5, 0, 0]);
    });
    gearLever(trim);
  },
};
