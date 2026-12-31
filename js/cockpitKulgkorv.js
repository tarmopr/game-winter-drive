import * as THREE from 'three';
import { paintScale, plate, words } from './instruments.js';
import { along, facingDriver } from './cockpitTrim.js';
import { BarGrips } from './steeringGrips.js';
import { SEATED, STEM, barsAsWheel } from './sidecarShape.js';

const CREAM = '#e6dcc0';
const DIAL = { x: 0, y: STEM.y - SEATED.lift + 0.062, z: STEM.z - SEATED.ahead + 0.026, tilt: 0.80 };
const SPEED = { x: 0, y: 0, r: 40, max: 120, from: -125, to: 125 };
const BARS = barsAsWheel();
// As the bars see it, because it turns with them.
const DIAL_ON_BARS = facingDriver(BARS).invert().multiply(facingDriver(DIAL));

function dialShell(trim) {
  trim.fix(DIAL_ON_BARS, (flat) => {
    flat.of('dark').add(new THREE.CylinderGeometry(0.044, 0.034, 0.050, 32).rotateX(Math.PI / 2), along(0, 0, -0.026)).add(new THREE.CylinderGeometry(0.012, 0.012, 0.050, 14).rotateX(Math.PI / 2), along(0, 0, -0.070));
    flat.of('chrome').add(new THREE.TorusGeometry(0.0425, 0.0040, 10, 44), along(0, 0, 0.001));
  });
}

// The bars are out in the open and belong to the coach. What is missing is the only dial there is.
export const KYLGKORV = {
  furnish: (cabin, style) => style.fit(cabin),
  wheel: { at: { ...BARS, grips: new BarGrips(BARS) }, build: dialShell, turns: 1, follows: 1e4 },
  column: null,
  lampAt: { x: DIAL.x, y: DIAL.y + 0.05, z: DIAL.z - 0.05 },
  glow: 0xffc070,
  fit({ instruments, turning }) {
    instruments.print(turning, DIAL_ON_BARS, {
      width: 0.084, height: 0.084, corner: 0.0418,
      paint(ctx) {
        paintScale(ctx, { ...SPEED, step: 20, minor: 2, ink: CREAM, digits: 0.23, numbers: 0.62, face: '#141210' });
        words(ctx, 'km/h', 0, -14, 6, CREAM);
        plate(ctx, 0, -25, 26, 8, CREAM, 1);
        words(ctx, '71 902', 0, -25.3, 6.5, '#1b1510');
      },
    });
    instruments.needle(turning, DIAL_ON_BARS, { ...SPEED, reads: 'speed', colour: 0xc83418, width: 0.0022 });
  },
};
