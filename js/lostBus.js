import { houses, obstacles, clearings, roadEdge } from './layout.js';
import { distanceToObstacle } from './colliders.js';
import { busStop } from './props.js';
import { poseAt } from './traffic.js';

export const LOST_OFF_CENTRE = 5.1;
export const DRIFT = { left: 2.35, right: 3.4, halfLength: 5.9 };

// Down the road from where every evening starts, because the title screen looks back over the village and a drift would hide it.
const LOOKS_FROM = 56;
const SEARCHES_WITHIN = 90;
const FAR_FROM_GATES = 16;
const FAR_FROM_LANES = 3.5;
const SWEEPS = [-1, -0.5, 0, 0.5, 1];

// Where the last bus was left in 1994: beside the main road in the south, on the same side as the bus stop.
export const lostBus = {};

function isRoomAt(along, direction) {
  const { x, z, yaw } = poseAt(along, direction, LOST_OFF_CENTRE);
  if (houses.some(({ gate }) => Math.hypot(gate.x - x, gate.z - z) < FAR_FROM_GATES)) return false;
  const local = (right, ahead) => ({ x: x - Math.cos(yaw) * right + Math.sin(yaw) * ahead, z: z + Math.sin(yaw) * right + Math.cos(yaw) * ahead });
  if (SWEEPS.some((part) => { const beyond = local(3, part * 8); return roadEdge(beyond.x, beyond.z) < FAR_FROM_LANES; })) return false;
  return SWEEPS.every((across) => SWEEPS.every((ahead) => {
    const point = local(across > 0 ? across * DRIFT.right : across * DRIFT.left, ahead * DRIFT.halfLength);
    return obstacles.every((o) => distanceToObstacle(o, point.x, point.z) > 0.5);
  }));
}

// Has to happen before the forest is planted, which then leaves the place open.
export function reserveBusPlace() {
  const { direction } = busStop;
  const steps = Array.from({ length: SEARCHES_WITHIN }, (_, i) => [i, -i]).flat();
  const along = LOOKS_FROM + steps.find((step) => isRoomAt(LOOKS_FROM + step, direction));
  const { x, z, yaw } = poseAt(along, direction, LOST_OFF_CENTRE);
  Object.assign(lostBus, { along, direction, x, z });
  clearings.push({ box: true, x, z, yaw, hx: DRIFT.right, hz: DRIFT.halfLength + 2, kind: 'house' });
}
