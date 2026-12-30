// What drinks stand in, for the bar and for the pictures on the menu. Profiles run from the foot to the rim as [radius, height] in metres.
const CLEAR = { isClear: true };
const STEPS = 7;

// Runs a curve through the points that never bulges past them.
function turned(points) {
  const slope = points.slice(1).map(([r, y], i) => (r - points[i][0]) / (y - points[i][1] || 1e-6));
  const tangent = points.map((_, i) => (i === 0 ? slope[0] : i === slope.length ? slope.at(-1) : slope[i - 1] * slope[i] <= 0 ? 0 : (2 * slope[i - 1] * slope[i]) / (slope[i - 1] + slope[i])));
  const curve = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [[r0, y0], [r1, y1]] = [points[i - 1], points[i]];
    const tall = y1 - y0;
    for (let step = 1; step <= STEPS; step++) {
      const t = step / STEPS;
      const [t2, t3] = [t * t, t * t * t];
      curve.push([(2 * t3 - 3 * t2 + 1) * r0 + (t3 - 2 * t2 + t) * tall * tangent[i - 1] + (3 * t2 - 2 * t3) * r1 + (t3 - t2) * tall * tangent[i], y0 + tall * t]);
    }
  }
  return curve;
}

const DRAWN = {
  pint: { ...CLEAR, outer: [[0.034, 0], [0.036, 0.010], [0.039, 0.070], [0.0435, 0.155]], inner: [[0.031, 0.007], [0.0345, 0.012], [0.0375, 0.070], [0.0415, 0.155]] },
  tall: { ...CLEAR, outer: [[0.031, 0], [0.032, 0.010], [0.028, 0.045], [0.032, 0.095], [0.041, 0.140], [0.041, 0.186]], inner: [[0.026, 0.012], [0.0265, 0.045], [0.0305, 0.095], [0.0392, 0.140], [0.0392, 0.186]] },
  goblet: { ...CLEAR, outer: [[0.034, 0], [0.034, 0.004], [0.007, 0.010], [0.0055, 0.034], [0.014, 0.044], [0.037, 0.064], [0.044, 0.092], [0.041, 0.125], [0.0355, 0.150]], inner: [[0.008, 0.046], [0.034, 0.065], [0.0422, 0.092], [0.0392, 0.125], [0.034, 0.150]] },
  seidel: { ...CLEAR, outer: [[0.044, 0], [0.047, 0.006], [0.045, 0.024], [0.046, 0.120], [0.047, 0.140]], inner: [[0.036, 0.016], [0.0395, 0.022], [0.0405, 0.120], [0.0420, 0.140]], handle: { from: 0.030, to: 0.115, reach: 0.034, thick: 0.0072 } },
  small: { ...CLEAR, outer: [[0.029, 0], [0.030, 0.006], [0.0345, 0.105]], inner: [[0.026, 0.008], [0.028, 0.012], [0.0325, 0.105]] },
  mug: { outer: [[0.038, 0], [0.041, 0.004], [0.042, 0.010], [0.042, 0.086]], inner: [[0.038, 0.004], [0.0405, 0.012], [0.0405, 0.086]], handle: { from: 0.018, to: 0.070, reach: 0.028, thick: 0.0042 }, body: '#f1ede0', trim: '#25477c', decor: 'flowers' },
  clay: { outer: [[0.028, 0], [0.033, 0.006], [0.041, 0.036], [0.039, 0.064], [0.0335, 0.080], [0.036, 0.092]], inner: [[0.026, 0.008], [0.037, 0.036], [0.035, 0.064], [0.0300, 0.080], [0.0330, 0.092]], body: '#8a4b2c', trim: '#c79a62', decor: 'waves' },
};

export const VESSELS = Object.fromEntries(Object.entries(DRAWN).map(([name, vessel]) => [name, { ...vessel, outer: turned(vessel.outer), inner: turned(vessel.inner) }]));

export const rimOf = ({ outer }) => outer.at(-1);

export function radiusAt(profile, height) {
  const above = profile.findIndex(([, y]) => y >= height);
  if (above <= 0) return above < 0 ? profile.at(-1)[0] : profile[0][0];
  const [[r0, y0], [r1, y1]] = [profile[above - 1], profile[above]];
  return r0 + (r1 - r0) * ((height - y0) / (y1 - y0));
}
