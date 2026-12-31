import { lerp } from './util.js';
import { PartMesh } from './partMesh.js';

// For vehicles with one skin all the way round. Such a shape has skin(along, y, side), where along is counted in metres from the
// middle of the front to halfRound in the middle of the back, and within(point), a spot inside from which the skin faces away.
// A pane goes from one place to another, between two heights. side: 1 for the left, -1 for the right, 0 for a pane across the middle of the back.

const CORNERS = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
const CORNER_SHARE = 0.6;
const [FEWEST_STEPS, STEP] = [18, 0.08];
const glsl = (value) => value.toFixed(4);

const onPane = (shape, { side }, along, y) => (side ? shape.skin(along, y, side) : shape.skin(shape.halfRound - Math.abs(along), y, Math.sign(along) || 1));

// A patch of anything that lies on the skin, facing outwards.
export function outward(shape, part, nu, nv, point, { offset = 0, inwards = false } = {}) {
  const [a, b, c] = [point(0.5, 0.5), point(0.502, 0.5), point(0.5, 0.502)];
  const normal = b.sub(a).cross(c.sub(a));
  const looksIn = normal.dot(a.clone().sub(shape.within(a))) < 0;
  return part.patch(nu, nv, point, { mirror: false, offset, flip: looksIn !== inwards });
}

// Once round a pane with round corners, seen from its middle.
function framePoint({ from, to, low, high, radius }, grow, turn) {
  const [halfWidth, halfHeight, r] = [(to - from) / 2 + grow, (high - low) / 2 + grow, Math.max(0.002, radius + grow)];
  const quarter = Math.floor((turn % 1) * 4);
  const share = ((turn % 1) * 4) % 1;
  const [corner, end] = [CORNERS[quarter], CORNERS[(quarter + 1) % 4]].map(([sx, sy]) => [sx * (halfWidth - r), sy * (halfHeight - r)]);
  const angle = (quarter + Math.min(1, share / CORNER_SHARE)) * (Math.PI / 2);
  const along = Math.max(0, (share - CORNER_SHARE) / (1 - CORNER_SHARE));
  return [lerp(corner[0], end[0], along) + r * Math.cos(angle), lerp(corner[1], end[1], along) + r * Math.sin(angle)];
}

export function frame(part, shape, pane, from, to, offset) {
  const middle = [(pane.from + pane.to) / 2, (pane.low + pane.high) / 2];
  const stepsOnEachSide = Math.max(FEWEST_STEPS, Math.ceil((pane.to - pane.from) / STEP / (1 - CORNER_SHARE)));
  outward(shape, part, stepsOnEachSide * 4, 1, (a, b) => {
    const [along, up] = framePoint(pane, lerp(from, to, b), a);
    return onPane(shape, pane, middle[0] + along, middle[1] + up);
  }, { offset });
}

export function glaze(part, shape, pane, offset = -0.012) {
  const { from, to, low, high } = pane;
  outward(shape, part, Math.max(6, Math.round((to - from) * 22)), 8, (a, b) => onPane(shape, pane, lerp(from, to, a), lerp(low, high, b)), { offset });
}

// Both halves of a sheet that follows the skin. section(along, share): from the sill at 0 to the middle of the roof at 1. Its material can read in vPart.x how far round it is.
export function skinSheet(shape, section, { across, up, offset = 0, from = 0, to = shape.halfRound, finerBy }, material) {
  return [1, -1].map((side) => {
    const part = new PartMesh();
    outward(shape, part, across, up, (a, b) => {
      const point = section(lerp(from, to, a), b);
      point.x *= side;
      return point;
    }, { offset, finerBy });
    part.stitch(() => { for (let i = 0; i < part.uv.length; i += 2) part.uv[i] = lerp(from, to, part.uv[i]); });
    return part.build(material);
  });
}

// One pane as a test in a shader. One that lies across the middle of the front counts for both sides.
function holeGlsl({ from, to, low, high, side, radius }) {
  const isOnOneSide = side && from >= 0;
  const at = `vec2(${side ? 'vPart.x' : 'behind'} - ${glsl((from + to) / 2)}, bodyAt.y - ${glsl((low + high) / 2)})`;
  return `if (${isOnOneSide ? `bodyAt.x * ${glsl(side)} > 0.0 && ` : ''}roundedBox(${at}, vec2(${glsl((to - from) / 2)}, ${glsl((high - low) / 2)}), ${glsl(radius)}) < 0.0) discard;`;
}

// Cuts the panes out of whatever wears it.
export const holesGlsl = ({ halfRound }, panes) => /* glsl */ `
float behind = (${glsl(halfRound)} - vPart.x) * sign(bodyAt.x);
${panes.map(holeGlsl).join('\n')}
`;

export const roundedBoxGlsl = /* glsl */ `
float roundedBox(vec2 p, vec2 half_, float radius) {
  vec2 q = abs(p) - half_ + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}
`;
