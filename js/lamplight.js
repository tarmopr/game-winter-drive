import { shared } from './lighting.js';

// Black would divide by zero in the shader, so this is a moon nobody can see.
const NO_MOON = 1e-5;
const LAMPLIGHT = { uMoonColor: [NO_MOON, NO_MOON, NO_MOON], uSkyUp: [0.10, 0.092, 0.080], uSkySide: [0.075, 0.068, 0.058], uGroundBounce: [0.045, 0.038, 0.030], uSunriseGlow: [0, 0, 0], uVanLampColor: [0, 0, 0] };

// Whatever is painted for outdoors is lit by the village. A room borrows the village's lights and returns a way to give them back.
export function borrowLamplight() {
  const borrowed = Object.keys(LAMPLIGHT).map((name) => [shared[name].value, shared[name].value.clone()]);
  for (const [name, color] of Object.entries(LAMPLIGHT)) shared[name].value.setRGB(...color);
  return () => {
    for (const [lent, own] of borrowed) lent.copy(own);
  };
}
