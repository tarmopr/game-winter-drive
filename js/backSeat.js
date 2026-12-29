import { Villager } from './villager.js';
import { v3 } from './sculpt.js';

const SEAT = v3(0, -0.60, -0.64);
const DOOR = { side: 1.1, back: 0.3 };
const STEPS_OUT = { side: 1.8, ahead: 2.6 };

const sideOf = ({ x, z, yaw }, person) => Math.sign((person.x - x) * Math.cos(yaw) - (person.z - z) * Math.sin(yaw)) || 1;

const besideCar = ({ x, z, yaw }, side, ahead) => ({ x: x + Math.cos(yaw) * side + Math.sin(yaw) * ahead, z: z - Math.sin(yaw) * side + Math.cos(yaw) * ahead });

// The door that is nearer to somebody on foot.
export const rearDoor = (car, person) => besideCar(car, sideOf(car, person) * DOOR.side, -DOOR.back);

// Where a passenger stands after getting out, on the side where they are going.
export const steppingOut = (car, goal) => besideCar(car, sideOf(car, goal) * STEPS_OUT.side, STEPS_OUT.ahead);

export function seatInCar(car, outfit) {
  const seated = new Villager(car.materials.figure, { ...outfit, length: -0.05, isSeated: true });
  seated.root.position.copy(SEAT);
  seated.root.visible = false;
  car.body.add(seated.root);
  return seated;
}
