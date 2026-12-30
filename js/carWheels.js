import * as THREE from 'three';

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
  lorry(parts) {
    parts.of('cream').add(profile([[0.187, -0.05], [0.190, 0.070], [0.178, 0.072], [0.170, 0.040], [0.150, 0.006], [0.112, 0.000], [0.098, 0.022], [0.062, 0.026], [0, 0.026]]));
    parts.of('dark').add(new THREE.CylinderGeometry(0.044, 0.052, 0.050, 24).rotateZ(-Math.PI / 2), new THREE.Matrix4().setPosition(0.045, 0, 0));
    for (let i = 0; i < 8; i++) parts.of('chrome').add(new THREE.CylinderGeometry(0.0085, 0.0085, 0.022, 6).rotateZ(Math.PI / 2), facing((i / 8) * TAU, 0.080, 0.033));
    for (let i = 0; i < 6; i++) parts.of('dark').add(new THREE.CylinderGeometry(0.019, 0.019, 0.012, 14).rotateZ(Math.PI / 2), facing(((i + 0.5) / 6) * TAU, 0.131, 0.002));
  },
};

function tyre(rubber, slush) {
  rubber.add(profile([[0.175, -0.072], [0.215, -0.083], [0.262, -0.082], [0.284, -0.070], [0.292, -0.045], [0.292, 0.045], [0.284, 0.070], [0.262, 0.082], [0.215, 0.083], [0.175, 0.072]]));
  for (let i = 0; i < 40; i++) {
    for (const s of [-1, 1]) rubber.add(new THREE.BoxGeometry(0.055, 0.010, 0.026), new THREE.Matrix4().makeRotationX((i / 40) * TAU + s * 0.04).multiply(new THREE.Matrix4().makeTranslation(s * 0.042, 0.293, 0)).multiply(new THREE.Matrix4().makeRotationY(s * 0.4)));
  }
  slush.add(profile([[0.284, -0.058], [0.2945, -0.050], [0.2945, 0.050], [0.284, 0.058]]));
}

export function buildWheel(pattern, parts, materials) {
  const group = new THREE.Group();
  tyre(parts.of('rubber'), parts.of('slush'));
  WHEEL_PATTERNS[pattern](parts);
  parts.build(materials, group);
  return group;
}
