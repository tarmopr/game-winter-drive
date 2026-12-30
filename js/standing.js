import { driveHeight } from './layout.js';

// Puts something with two axles on the ground as it is there: nose up, tail down, one side higher. aside: from the middle to a wheel.
export function standOnGround(root, { x, z, yaw, axles: [front, rear], aside }) {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  const heightAt = (ahead, left) => driveHeight(x + sin * ahead + cos * left, z + cos * ahead - sin * left);
  const [ahead, behind] = [front, rear].map((axle) => (heightAt(axle, aside) + heightAt(axle, -aside)) / 2);
  const [left, right] = [aside, -aside].map((side) => (heightAt(front, side) + heightAt(rear, side)) / 2);
  const slope = (ahead - behind) / (front - rear);
  root.position.set(x, behind - slope * rear, z);
  root.rotation.set(-Math.atan(slope), yaw, Math.atan2(left - right, aside * 2), 'YXZ');
  root.updateMatrixWorld(true);
}
