import { groundHeight, lakeDistance, roadEdge } from './layout.js';

const TRIES_ALONG = [0, 1, -1, 2, 3, 4];
const TRIES_ASIDE = [0, 0.7, 1.4, 2.1, 2.8];
const OFF_THE_ROAD = 0.7;
const OFF_THE_ICE = 1;

// The first free patch of snow beside the road, seen from the car: so many metres ahead, so many aside.
export function snowySpot({ x, z, yaw }, { ahead, aside, radius }, isOpen) {
  for (const more of TRIES_ALONG) {
    for (const further of TRIES_ASIDE) {
      for (const side of [-1, 1]) {
        const along = ahead + more;
        const across = side * (aside + further);
        const spot = { x: x + Math.sin(yaw) * along + Math.cos(yaw) * across, z: z + Math.cos(yaw) * along - Math.sin(yaw) * across, side };
        if (roadEdge(spot.x, spot.z) < OFF_THE_ROAD || lakeDistance(spot.x, spot.z) < OFF_THE_ICE || !isOpen(spot.x, spot.z, radius)) continue;
        return { ...spot, y: groundHeight(spot.x, spot.z) };
      }
    }
  }
  return null;
}
