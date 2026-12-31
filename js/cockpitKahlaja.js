import { along, cylinder } from './cockpitTrim.js';
import { gauge, small } from './cockpitGauges.js';
import { v3 } from './partMesh.js';

const CREAM = '#e9e2cc';
const PANEL = { x: 0.225, y: 0.735, z: 0.560, tilt: 0.42 };
const onPanel = (u, v = 0) => ({ ...PANEL, x: PANEL.x - u, y: PANEL.y + v * Math.cos(PANEL.tilt), z: PANEL.z + v * Math.sin(PANEL.tilt) });

// A plank with what was left of a motorcycle on it. The boat around it is there already for whoever looks in.
export const KAHLAJA = {
  furnish: (cabin, style) => style.fit(cabin),
  finishes: { plank: { on: 'satin', colour: 0x7a5a36 }, tin: { on: 'satin', colour: 0x24272a }, redKnob: { on: 'satin', colour: 0x9c1a12 } },
  wheel: { at: { x: 0.225, y: 0.845, z: 0.335, tilt: 0.62, radius: 0.185 }, hands: { apart: 74 }, turns: 2.6, spokes: [90, 210, 330], spoke: 'chrome', spokeWidth: 0.014, thickness: 0.0120, dished: 0.024, hub: { radius: 0.030, finish: 'rubber', cap: 'chrome' } },
  column: { stalks: [] },
  lampAt: { x: 0.225, y: 0.90, z: 0.46 },
  fit(cabin) {
    const { trim } = cabin;
    trim.of('plank').box(0, PANEL.y - 0.012, PANEL.z + 0.018, 0.985, 0.135, 0.024, 0.008, [PANEL.tilt, 0, 0]);
    trim.of('tin').box(PANEL.x, PANEL.y, PANEL.z + 0.004, 0.300, 0.112, 0.012, 0.010, [PANEL.tilt, 0, 0]);
    gauge(cabin, onPanel(0, 0.004), { r: 42, max: 60, step: 10, minor: 2, digits: 0.24, numbers: 0.60, unit: 'km/h', ink: CREAM, reads: 'speed' });
    for (const [u, reads] of [[-0.098, 'fuel'], [0.098, 'heat']]) gauge(cabin, onPanel(u, 0.002), { ...small(reads, 28), ink: CREAM });
    cabin.panel({ ...PANEL, x: -0.16 }, (flat) => {
      for (const u of [-0.060, 0.010]) flat.of('chrome').add(cylinder(0.0075, 0.008, 14), along(u, 0.010, 0.012)).box(u, 0.018, 0.022, 0.005, 0.024, 0.005, 0.001, [-0.5, 0, 0]);
      flat.of('redKnob').add(cylinder(0.014, 0.018, 20), along(0.090, 0.008, 0.016));
    });
    trim.of('chrome').tube([v3(0.02, 0.26, 0.34), v3(0.01, 0.46, 0.31), v3(-0.01, 0.62, 0.25)], 0.008, 10);
    trim.of('redKnob').box(-0.012, 0.632, 0.246, 0.038, 0.040, 0.038, 0.017);
    for (const x of [0.305, 0.150]) trim.of('rubber').box(x, 0.215, 0.560, 0.066, 0.080, 0.016, 0.006, [-0.6, 0, 0]);
  },
};
