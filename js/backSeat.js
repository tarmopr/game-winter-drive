import { AT_EASE, Villager } from './villager.js';

const STEPS_OUT = { side: 1.8, ahead: 2.6 };

const sideOf = ({ x, z, yaw }, person) => Math.sign((person.x - x) * Math.cos(yaw) - (person.z - z) * Math.sin(yaw)) || 1;

const besideCar = ({ x, z, yaw }, side, ahead) => ({ x: x + Math.cos(yaw) * side + Math.sin(yaw) * ahead, z: z - Math.sin(yaw) * side + Math.cos(yaw) * ahead });

// The door that is nearer to somebody on foot.
export const rearDoor = (car, person) => {
  const side = sideOf(car, person);
  const { x, z } = car.dynamics.stance.doors.find((door) => door.x * side > 0);
  return besideCar(car, x, z);
};

// Each rear door, with a goal so far out from it and so far ahead.
export const waysOut = (car, { out, ahead }) => [1, -1].map((side) => {
  const { x, z } = car.dynamics.stance.doors.find((door) => door.x * side > 0);
  return { door: besideCar(car, x, z), goal: besideCar(car, x + out * side, z + ahead) };
});

// Where a passenger stands after getting out, on the side where they are going.
export const steppingOut = (car, goal) => besideCar(car, sideOf(car, goal) * STEPS_OUT.side, STEPS_OUT.ahead);

export function seatInCar(car, outfit) {
  const seated = new Villager(car.materials.figure, { ...outfit, length: -0.05, isSeated: true });
  seated.root.visible = false;
  car.body.add(seated.root);
  car.whenChanged(({ seats: { guest, guestKnees } }) => {
    seated.root.position.set(...guest);
    const isInOpenAir = guestKnees !== undefined;
    seated.ride = isInOpenAir ? { ...AT_EASE, sit: 1, knees: guestKnees } : AT_EASE;
    if (isInOpenAir) seated.growLegs();
    for (const { hip } of seated.legs) hip.visible = isInOpenAir;
  });
  return seated;
}
