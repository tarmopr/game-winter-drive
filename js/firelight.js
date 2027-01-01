import * as THREE from 'three';

// What a fire makes of the things around it. Nobody walks in there with a lamp, so its light can be painted on.
export function firelight({ fire, glow, lantern }) {
  const litBy = (tint, shade = 1) => (at, normal) => {
    const toFire = fire.clone().sub(at);
    const away = toFire.length();
    const faces = Math.max(0, toFire.normalize().dot(normal));
    const light = shade * (0.045 + (0.25 + 0.75 * faces) * 1.5 / (0.35 + away * away));
    const [r, g, b] = glow.map((part, i) => part * light + shade * lantern[i]);
    return new THREE.Color(tint.r * r, tint.g * g, tint.b * b);
  };

  const plane = (kit, tint, [nu, nv], corner, across, up, shade) => {
    kit.grid('glow', nu, nv, (u, v) => corner.clone().addScaledVector(across, u).addScaledVector(up, v), litBy(tint, shade));
  };

  const block = (kit, tint, x, y, z, w, h, d, shade) => {
    const [l, b, n] = [x - w / 2, y - h / 2, z - d / 2];
    const [wide, high, deep] = [new THREE.Vector3(w, 0, 0), new THREE.Vector3(0, h, 0), new THREE.Vector3(0, 0, d)];
    plane(kit, tint, [2, 2], new THREE.Vector3(l, b, n + d), wide, high, shade);
    plane(kit, tint, [2, 2], new THREE.Vector3(l + w, b, n + d), deep.clone().negate(), high, shade);
    plane(kit, tint, [2, 2], new THREE.Vector3(l, b, n), deep, high, shade);
    plane(kit, tint, [2, 2], new THREE.Vector3(l, b + h, n + d), wide, deep.clone().negate(), shade);
  };

  return { litBy, plane, block };
}
