import { along, cylinder, knob } from './cockpitTrim.js';
import { v3 } from './partMesh.js';
import { gauge, small } from './cockpitGauges.js';

const CREAM = '#e9dcb4';

// Nearly everything is there already for whoever walks past. Only what faces the driver is missing.
export const JONNIPUNN = {
  furnish(cabin, style) {
    cabin.hangMirror(v3(0.40, 1.335, 0.585), 0.160, 0.070);
    cabin.trim.of('dark').box(0.40, 1.335, 0.596, 0.172, 0.082, 0.014, 0.008).box(0.47, 1.36, 0.615, 0.050, 0.012, 0.012, 0.003);
    style.fit(cabin);
  },
  finishes: { tin: { on: 'enamel', colour: 0x9a9a92 }, face: { on: 'satin', colour: 0x2b2c28 }, redKnob: { on: 'satin', colour: 0x8c1c12 } },
  wheel: { at: { x: 0, y: 0.880, z: 0.310, tilt: 0.95, radius: 0.200 }, hands: { apart: 70 }, turns: 3.4, spokes: [30, 150, 270], spokeWidth: 0.018, thickness: 0.0125, dished: 0.030, hub: { radius: 0.034, finish: 'rubber', cap: 'chrome' } },
  column: { stalks: [] },
  lampAt: { x: 0, y: 0.93, z: 0.46 },
  fit(cabin) {
    const { trim } = cabin;
    const panel = { x: 0, y: 0.775, z: 0.545, tilt: 0.50 };
    trim.of('tin').box(0, 0.755, 0.585, 0.50, 0.150, 0.060, 0.016, [0.50, 0, 0]);
    const onPanel = (u, v) => ({ ...panel, x: panel.x - u, y: panel.y + v * Math.cos(panel.tilt), z: panel.z + v * Math.sin(panel.tilt) });
    gauge(cabin, onPanel(0, 0.005), { r: 40, max: 40, step: 10, minor: 2, digits: 0.24, numbers: 0.58, unit: 'km/h', ink: CREAM, reads: 'speed' });
    for (const [u, reads] of [[-0.115, 'fuel'], [0.115, 'heat']]) gauge(cabin, onPanel(u, 0.005), { ...small(reads, 30), ink: CREAM });
    cabin.panel(onPanel(0, 0), (flat) => {
      for (const u of [-0.205, 0.205]) knob(flat, u < 0 ? 'redKnob' : 'chrome', u, 0.022, 0.011, 0.022);
      for (const u of [-0.205, 0.205]) flat.of('chrome').add(cylinder(0.007, 0.006, 14), along(u, -0.030, 0.003));
    });
    for (const [x, height, top] of [[0.055, 0.30, 'knob'], [-0.055, 0.26, 'redKnob']]) {
      trim.of('chrome').tube([v3(x, 0.26, 0.30), v3(x * 1.1, 0.26 + height * 0.6, 0.27), v3(x * 1.3, 0.26 + height, 0.22)], 0.008, 10);
      trim.of(top).box(x * 1.3, 0.265 + height, 0.217, 0.036, 0.040, 0.036, 0.016);
    }
    for (const [x, w] of [[0.19, 0.07], [-0.19, 0.07]]) trim.of('rubber').box(x, 0.235, 0.52, w, 0.075, 0.018, 0.006, [-0.6, 0, 0]);
  },
};
