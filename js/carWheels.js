import * as THREE from 'three';
import { lerp, makeRandom } from './util.js';

const profile = (points) => new THREE.LatheGeometry(points.map(([r, w]) => new THREE.Vector2(r, w)), 44).rotateZ(-Math.PI / 2);
const facing = (angle, radius, x) => new THREE.Matrix4().makeRotationX(angle).multiply(new THREE.Matrix4().makeTranslation(x, radius, 0));
const TAU = Math.PI * 2;
const RIM = [[0.183, -0.05], [0.183, 0.066], [0.168, 0.062], [0.148, 0.045], [0.120, 0.018], [0.085, 0.022], [0.075, 0.040], [0, 0.040]];
const DEEP_RIM = [[0.183, -0.05], [0.186, 0.070], [0.176, 0.066], [0.170, 0.010], [0.060, 0.004], [0, 0.004]];

const hubcap = (parts) => parts.of('chrome').add(new THREE.SphereGeometry(0.078, 24, 10, 0, TAU, 0, 1.2).rotateZ(-Math.PI / 2), new THREE.Matrix4().makeScale(0.42, 1, 1).setPosition(0.033, 0, 0));

function holes(parts, count, radius, at) {
  for (let i = 0; i < count; i++) parts.of('dark').add(new THREE.CylinderGeometry(radius, radius, 0.01, 12).rotateZ(Math.PI / 2), facing((i / count) * TAU, at, 0.030));
}

function spokes(parts, material, count, width, twist = 0) {
  for (let i = 0; i < count; i++) parts.of(material).add(new THREE.BoxGeometry(0.030, 0.128, width), facing((i / count) * TAU, 0.110, 0.034).multiply(new THREE.Matrix4().makeRotationX(twist)));
  parts.of(material).add(new THREE.CylinderGeometry(0.050, 0.056, 0.055, 24).rotateZ(-Math.PI / 2), new THREE.Matrix4().setPosition(0.026, 0, 0));
}

const backOfWheel = (parts) => parts.of('wheelPaint').add(profile([[0, -0.045], [0.040, -0.045], [0.046, -0.020], [0.110, -0.012], [0.160, -0.004], [0.176, -0.040], [0.194, -0.062], [0.194, -0.050]]));

const racing = (depth, hub) => (parts) => {
  const [rim, dark, chrome] = ['rim', 'dark', 'chrome'].map((name) => parts.of(name));
  rim.add(profile([[0.187, -0.060], [0.190, 0.080], [0.184, 0.082], [0.176, 0.070], [0.166, 0.070 - depth], [0.060, 0.062 - depth], [0.052, hub], [0, hub]]));
  for (let i = 0; i < 4; i++) {
    dark.add(new THREE.CylinderGeometry(0.030, 0.030, 0.004, 22).rotateZ(Math.PI / 2), facing(((i + 0.5) / 4) * TAU, 0.112, 0.069 - depth));
    rim.add(new THREE.BoxGeometry(0.018, 0.112, 0.020), facing((i / 4) * TAU, 0.110, 0.072 - depth));
  }
  for (let i = 0; i < 16; i++) chrome.add(new THREE.CylinderGeometry(0.0036, 0.0036, 0.006, 6).rotateZ(Math.PI / 2), facing((i / 16) * TAU, 0.172, 0.074 - depth * 0.4));
  chrome.add(new THREE.CylinderGeometry(0.021, 0.023, 0.026, 6).rotateZ(-Math.PI / 2), new THREE.Matrix4().setPosition(hub + 0.012, 0, 0));
};

const SPOKES = 36;
// Nothing but wire between the hub and the rim, so one sees through it and it is the same from both sides.
function wired(parts) {
  const [rim, casting] = ['chrome', 'casting'].map((name) => parts.of(name));
  rim.add(profile([[0.194, -0.052], [0.203, -0.056], [0.207, -0.046], [0.196, -0.030], [0.190, 0], [0.196, 0.030], [0.207, 0.046], [0.203, 0.056], [0.194, 0.052], [0.186, 0.026], [0.181, 0], [0.186, -0.026], [0.194, -0.052]]));
  casting.add(profile([[0, -0.110], [0.022, -0.110], [0.024, -0.082], [0.062, -0.076], [0.062, -0.060], [0.036, -0.050], [0.036, 0.050], [0.062, 0.060], [0.062, 0.076], [0.024, 0.082], [0.022, 0.110], [0, 0.110]]));
  for (let i = 0; i < SPOKES; i++) {
    const side = i % 2 ? 1 : -1;
    const [at, trails] = [(i / SPOKES) * TAU, (i % 4 < 2 ? 1 : -1) * 0.34];
    const [from, to] = [new THREE.Vector3(side * 0.068, Math.cos(at + trails) * 0.056, Math.sin(at + trails) * 0.056), new THREE.Vector3(side * 0.004, Math.cos(at) * 0.188, Math.sin(at) * 0.188)];
    const along = to.clone().sub(from);
    const turned = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize());
    rim.add(new THREE.CylinderGeometry(0.0019, 0.0019, along.length(), 4, 1, true), new THREE.Matrix4().makeRotationFromQuaternion(turned).setPosition(from.add(to).multiplyScalar(0.5)));
  }
}

// Each pattern fills the rim of a wheel that looks towards +x.
export const WHEEL_PATTERNS = {
  steel(parts) {
    parts.of('rim').add(profile(RIM));
    hubcap(parts);
    holes(parts, 10, 0.0125, 0.118);
  },
  whiteWall(parts) {
    parts.of('rim').add(profile(RIM));
    parts.of('snow').add(profile([[0.228, 0.0845], [0.224, 0.0868], [0.186, 0.0760]]));
    hubcap(parts);
    holes(parts, 6, 0.017, 0.122);
  },
  // More plate than wheel, polished once a week for forty years.
  fullDisc(parts) {
    parts.of('rim').add(profile(RIM));
    parts.of('snow').add(profile([[0.236, 0.0842], [0.230, 0.0868], [0.186, 0.0760]]));
    parts.of('chrome').add(profile([[0.180, 0.052], [0.172, 0.070], [0.150, 0.060], [0.120, 0.052], [0.086, 0.058], [0.074, 0.074], [0.040, 0.083], [0, 0.086]]));
    for (let i = 0; i < 16; i++) parts.of('dark').add(new THREE.BoxGeometry(0.004, 0.026, 0.010), facing((i / 16) * TAU, 0.135, 0.056));
  },
  slotted(parts) {
    parts.of('dark').add(profile(DEEP_RIM));
    parts.of('chrome').add(profile([[0.187, 0.072], [0.174, 0.074], [0.166, 0.050]]));
    spokes(parts, 'rim', 5, 0.056);
  },
  alloy(parts) {
    parts.of('dark').add(profile(DEEP_RIM));
    parts.of('rim').add(profile([[0.187, 0.072], [0.172, 0.074], [0.160, 0.056]]));
    spokes(parts, 'rim', 7, 0.032);
  },
  turbine(parts) {
    parts.of('dark').add(profile(DEEP_RIM));
    parts.of('chrome').add(profile([[0.187, 0.072], [0.176, 0.076], [0.166, 0.060]]));
    spokes(parts, 'chrome', 14, 0.016, 0.5);
  },
  // Thin blades from the hub to the rim, as grey as the rest of the car.
  finned(parts) {
    parts.of('dark').add(profile(DEEP_RIM));
    parts.of('rim').add(profile([[0.187, 0.070], [0.170, 0.074], [0.158, 0.052]]));
    for (let i = 0; i < 12; i++) for (const k of [-1, 1]) parts.of('rim').add(new THREE.BoxGeometry(0.026, 0.106, 0.007), facing(((i + k * 0.13) / 12) * TAU, 0.113, 0.046));
    parts.of('rim').add(new THREE.CylinderGeometry(0.058, 0.064, 0.052, 28).rotateZ(-Math.PI / 2), new THREE.Matrix4().setPosition(0.030, 0, 0));
    parts.of('dark').add(new THREE.CylinderGeometry(0.030, 0.030, 0.006, 24).rotateZ(-Math.PI / 2), new THREE.Matrix4().setPosition(0.058, 0, 0));
  },
  // A dished disc held to the rim by lugs, and a hub that sticks out. Nothing hides the back of it.
  tractorRear(parts) {
    backOfWheel(parts);
    parts.of('wheelPaint').add(profile([[0.190, -0.05], [0.192, 0.062], [0.182, 0.064], [0.176, 0.030], [0.160, 0.012], [0.120, -0.004], [0.070, -0.010], [0.064, 0.010], [0.044, 0.014], [0.040, 0.046], [0, 0.046]]));
    for (let i = 0; i < 6; i++) {
      parts.of('wheelPaint').add(new THREE.BoxGeometry(0.030, 0.030, 0.022), facing((i / 6) * TAU, 0.168, 0.024));
      parts.of('chrome').add(new THREE.CylinderGeometry(0.006, 0.006, 0.018, 6).rotateZ(Math.PI / 2), facing((i / 6) * TAU, 0.168, 0.042));
      parts.of('chrome').add(new THREE.CylinderGeometry(0.0065, 0.0065, 0.020, 6).rotateZ(Math.PI / 2), facing(((i + 0.5) / 6) * TAU, 0.054, 0.016));
    }
  },
  tractorFront(parts) {
    backOfWheel(parts);
    parts.of('wheelPaint').add(profile([[0.190, -0.05], [0.193, 0.064], [0.180, 0.066], [0.172, 0.030], [0.140, 0.010], [0.095, 0.022], [0.085, 0.050], [0.060, 0.056], [0.056, 0.088], [0, 0.090]]));
    for (let i = 0; i < 5; i++) parts.of('chrome').add(new THREE.CylinderGeometry(0.010, 0.010, 0.018, 6).rotateZ(Math.PI / 2), facing((i / 5) * TAU, 0.110, 0.022));
  },
  // Dished so deep that a child could hide a biscuit in it, and held by a single nut.
  racingRear: racing(0.075, 0.020),
  racingFront: racing(0.050, 0.034),
  // A steel rim welded at home, and the straps that keep the tube on it.
  balloon(parts) {
    backOfWheel(parts);
    parts.of('wheelPaint').add(profile([[0.150, -0.066], [0.156, 0.040], [0.174, 0.075], [0.168, 0.080], [0.150, 0.058], [0.142, 0.050], [0.134, 0.020], [0.110, 0.004], [0.060, 0.004], [0.052, 0.030], [0, 0.030]]));
    for (let i = 0; i < 5; i++) {
      parts.of('dark').add(new THREE.CylinderGeometry(0.017, 0.017, 0.006, 18).rotateZ(Math.PI / 2), facing((i / 5) * TAU, 0.088, 0.004));
      parts.of('chrome').add(new THREE.CylinderGeometry(0.0055, 0.0055, 0.012, 6).rotateZ(Math.PI / 2), facing(((i + 0.5) / 5) * TAU, 0.036, 0.030));
    }
  },
  wired,
  wiredInChains: wired,
  // The same plate the other way round, because its neighbour needs the room.
  twin(parts) {
    parts.of('cream').add(profile([[0.187, 0.006], [0.190, 0.078], [0.178, 0.080], [0.172, 0.060], [0.160, -0.010], [0.128, -0.034], [0.100, -0.036], [0.094, -0.020], [0.060, -0.018], [0, -0.018]]));
    parts.of('dark').add(new THREE.CylinderGeometry(0.046, 0.058, 0.062, 24).rotateZ(-Math.PI / 2), new THREE.Matrix4().setPosition(0.014, 0, 0));
    for (let i = 0; i < 8; i++) parts.of('chrome').add(new THREE.CylinderGeometry(0.0085, 0.0085, 0.022, 6).rotateZ(Math.PI / 2), facing((i / 8) * TAU, 0.078, -0.010));
    for (let i = 0; i < 6; i++) parts.of('dark').add(new THREE.CylinderGeometry(0.019, 0.019, 0.012, 14).rotateZ(Math.PI / 2), facing(((i + 0.5) / 6) * TAU, 0.140, -0.024));
  },
  lorry(parts) {
    parts.of('cream').add(profile([[0.187, -0.05], [0.190, 0.070], [0.178, 0.072], [0.170, 0.040], [0.150, 0.006], [0.112, 0.000], [0.098, 0.022], [0.062, 0.026], [0, 0.026]]));
    parts.of('dark').add(new THREE.CylinderGeometry(0.044, 0.052, 0.050, 24).rotateZ(-Math.PI / 2), new THREE.Matrix4().setPosition(0.045, 0, 0));
    for (let i = 0; i < 8; i++) parts.of('chrome').add(new THREE.CylinderGeometry(0.0085, 0.0085, 0.022, 6).rotateZ(Math.PI / 2), facing((i / 8) * TAU, 0.080, 0.033));
    for (let i = 0; i < 6; i++) parts.of('dark').add(new THREE.CylinderGeometry(0.019, 0.019, 0.012, 14).rotateZ(Math.PI / 2), facing(((i + 0.5) / 6) * TAU, 0.131, 0.002));
  },
};

// Two narrow tyres on one hub. Between them is a gap for stones.
const TWIN = { scale: 0.44, apart: 0.047 };
const inTwin = (parts, side) => ({ add: (geometry, matrix = new THREE.Matrix4()) => parts.add(geometry, new THREE.Matrix4().makeScale(TWIN.scale, 1, 1).setPosition(side * TWIN.apart, 0, 0).multiply(matrix)) });
function twinTyre(rubber, slush) {
  for (const side of [1, -1]) tyre(inTwin(rubber, side), inTwin(slush, side));
}

const spun = (angle, radius, x, slant) => facing(angle, radius, x).multiply(new THREE.Matrix4().makeRotationY(slant));

// Bars that meet in the middle like the ribs of a herring, and pack themselves with snow.
function luggedTyre(rubber, slush) {
  rubber.add(profile([[0.180, -0.066], [0.215, -0.080], [0.258, -0.083], [0.275, -0.074], [0.279, -0.045], [0.279, 0.045], [0.275, 0.074], [0.258, 0.083], [0.215, 0.080], [0.180, 0.066]]));
  for (let i = 0; i < 40; i++) {
    const s = i % 2 ? 1 : -1;
    rubber.add(new THREE.BoxGeometry(0.104, 0.024, 0.0125), spun((i / 40) * TAU, 0.282, s * 0.040, s * 0.62));
    rubber.add(new THREE.BoxGeometry(0.012, 0.042, 0.0125), spun((i / 40) * TAU + 0.115, 0.268, s * 0.080, 0));
  }
  for (let i = 0; i < 40; i++) {
    if (i % 5 === 3) continue;
    slush.add(new THREE.BoxGeometry(0.050 + 0.012 * (i % 3), 0.012, 0.020 + 0.004 * (i % 4)), spun(((i + 0.5) / 40) * TAU, 0.2765, 0.012 * ((i % 7) - 3), (i % 2 ? 1 : -1) * 0.5));
  }
}

// Three ribs all the way round, so that it goes where it is pointed.
function ribbedTyre(rubber, slush) {
  rubber.add(profile([[0.180, -0.066], [0.222, -0.082], [0.262, -0.080], [0.279, -0.066], [0.282, -0.040], [0.274, -0.034], [0.274, -0.018], [0.292, -0.013], [0.292, 0.013], [0.274, 0.018], [0.274, 0.034], [0.282, 0.040], [0.279, 0.066], [0.262, 0.080], [0.222, 0.082], [0.180, 0.066]]));
  slush.add(profile([[0.272, -0.036], [0.277, -0.026], [0.272, -0.016]])).add(profile([[0.272, 0.016], [0.277, 0.026], [0.272, 0.036]]));
}

function tyre(rubber, slush) {
  rubber.add(profile([[0.175, -0.072], [0.215, -0.083], [0.262, -0.082], [0.284, -0.070], [0.292, -0.045], [0.292, 0.045], [0.284, 0.070], [0.262, 0.082], [0.215, 0.083], [0.175, 0.072]]));
  for (let i = 0; i < 40; i++) {
    for (const s of [-1, 1]) rubber.add(new THREE.BoxGeometry(0.055, 0.010, 0.026), new THREE.Matrix4().makeRotationX((i / 40) * TAU + s * 0.04).multiply(new THREE.Matrix4().makeTranslation(s * 0.042, 0.293, 0)).multiply(new THREE.Matrix4().makeRotationY(s * 0.4)));
  }
  slush.add(profile([[0.284, -0.058], [0.2945, -0.050], [0.2945, 0.050], [0.284, 0.058]]));
}

// Smooth and wide for the summer. For the winter somebody has knocked in four hundred nails.
function studdedSlick(rubber, slush, studs) {
  rubber.add(profile([[0.180, -0.072], [0.215, -0.083], [0.268, -0.083], [0.287, -0.076], [0.292, -0.060], [0.292, 0.060], [0.287, 0.076], [0.268, 0.083], [0.215, 0.083], [0.180, 0.072]]));
  for (let i = 0; i < 48; i++) {
    for (let k = 0; k < 4; k++) studs.add(new THREE.CylinderGeometry(0.0022, 0.0034, 0.006, 5), facing(((i + (k % 2) * 0.5 + (k > 1 ? 0.25 : 0)) / 48) * TAU, 0.2945, (k - 1.5) * 0.034));
  }
  slush.add(profile([[0.2700, 0.0838], [0.2600, 0.0842], [0.2500, 0.0836]]));
}

const STRAPS = 16;
const STRAP_WIDTH = 0.17;
// The round of a tube, from the rim on one side over the top to the rim on the other.
function tubeAt(share, out) {
  const angle = lerp(-1.15, Math.PI + 1.15, share);
  return { r: 0.2110 + (0.0745 + out) * Math.sin(angle), x: (0.0735 + out) * Math.cos(angle) };
}

// The inner tube of a lorry, with nothing over it but straps cut from an old tyre. A screw in each keeps it off its back on the ice.
function strappedTube(rubber, slush, screws, strap) {
  const round = (share, turn, out) => {
    const { r, x } = tubeAt(share, out);
    return new THREE.Vector3(x, Math.cos(turn) * r, Math.sin(turn) * r);
  };
  rubber.patch(84, 26, (a, b) => round(b, a * TAU, -0.0055 * Math.cos(a * TAU * STRAPS)), { mirror: false, flip: true });
  const half = (TAU / STRAPS) * STRAP_WIDTH;
  for (let i = 0; i < STRAPS; i++) {
    const middle = ((i + 0.5) / STRAPS) * TAU;
    strap.patch(3, 24, (a, b) => round(b, middle + lerp(-half, half, a), 0.0065), { mirror: false, flip: true });
    for (const side of [-1, 1]) strap.patch(1, 24, (a, b) => round(b, middle + side * half, lerp(-0.006, 0.0065, a)), { mirror: false, flip: side < 0 });
    for (const share of [0.40, 0.60]) {
      const { r, x } = tubeAt(share, 0.008);
      screws.add(new THREE.CylinderGeometry(0.0030, 0.0042, 0.004, 6), facing(middle, r, x));
    }
    const [from, to] = [0.30 + 0.12 * Math.abs(Math.sin(i * 2.3)), 0.58 + 0.12 * Math.abs(Math.sin(i * 3.7))];
    slush.patch(3, 18, (a, b) => {
      const packed = Math.sin(b * Math.PI) ** 0.5 * (0.6 + 0.4 * Math.abs(Math.sin(b * 7 + i * 1.9)));
      return round(lerp(from, to, b), middle + half * (1 + 0.42 * packed * a), lerp(0.0060, -0.0035, a) * packed - 0.003 * (1 - packed));
    }, { mirror: false, flip: true });
  }
  for (const share of [0.21, 0.79]) strap.patch(84, 3, (a, b) => round(share + (b - 0.5) * 0.045, a * TAU, 0.0095), { mirror: false, flip: true });
}

const [BLOCKS, CLODS] = [34, 26];
// Round across, as on everything that leans.
function motorcycleTyre(rubber, slush) {
  const random = makeRandom(41);
  rubber.add(profile([[0.200, -0.050], [0.212, -0.070], [0.236, -0.083], [0.258, -0.080], [0.276, -0.062], [0.286, -0.030], [0.287, 0], [0.286, 0.030], [0.276, 0.062], [0.258, 0.080], [0.236, 0.083], [0.212, 0.070], [0.200, 0.050]]));
  for (let i = 0; i < BLOCKS; i++) {
    const at = (i / BLOCKS) * TAU;
    rubber.add(new THREE.BoxGeometry(0.036, 0.012, 0.026), facing(at, 0.287, 0));
    for (const side of [-1, 1]) rubber.add(new THREE.BoxGeometry(0.036, 0.012, 0.026), facing(at + 0.092, 0.2795, side * 0.047).multiply(new THREE.Matrix4().makeRotationZ(side * -0.58)));
  }
  for (let i = 0; i < CLODS; i++) slush.add(new THREE.SphereGeometry(1, 6, 4).scale(random.range(0.006, 0.014), 0.0035, random.range(0.005, 0.013)), facing(random.range(0, TAU), 0.284, random.range(-0.034, 0.034)));
}

const [LADDERS, LINKS] = [12, 9];
// A ladder of links laid round the tyre, as the islanders do it for the ice.
function chainedTyre(rubber, slush, chain) {
  motorcycleTyre(rubber, slush);
  const link = new THREE.TorusGeometry(0.0115, 0.0036, 5, 10).scale(1, 0.62, 1);
  const over = (share) => {
    const angle = lerp(-0.15, Math.PI + 0.15, share);
    return { r: 0.232 + 0.064 * Math.sin(angle), x: 0.092 * Math.cos(angle), lean: angle - Math.PI / 2 };
  };
  for (let i = 0; i < LADDERS; i++) for (let k = 0; k < LINKS; k++) {
    const { r, x, lean } = over(k / (LINKS - 1));
    const sags = 0.022 * Math.sin((k / (LINKS - 1)) * Math.PI) * (i % 2 ? 1 : -1);
    chain.add(link, facing((i / LADDERS) * TAU + sags, r, x).multiply(new THREE.Matrix4().makeRotationZ(-lean)).multiply(new THREE.Matrix4().makeRotationX(k % 2 ? 0 : Math.PI / 2)));
  }
  for (const side of [-1, 1]) chain.add(new THREE.TorusGeometry(0.224, 0.0046, 5, 60).rotateY(Math.PI / 2), new THREE.Matrix4().setPosition(side * 0.088, 0, 0));
}

const TREADS = { twin: twinTyre, wired: motorcycleTyre, wiredInChains: chainedTyre, balloon: strappedTube, racingRear: studdedSlick, racingFront: studdedSlick, tractorRear: luggedTyre, tractorFront: ribbedTyre };

export function buildWheel(pattern, parts, materials) {
  const group = new THREE.Group();
  (TREADS[pattern] ?? tyre)(parts.of('rubber'), parts.of('slush'), parts.of('chrome'), parts.of('dark'));
  WHEEL_PATTERNS[pattern](parts);
  parts.build(materials, group);
  return group;
}
