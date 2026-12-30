import { v3 } from './partMesh.js';
import { PAASIK } from './carPaasik.js';
import { Driver, Passengers } from './busPeople.js';
import { liftOf, VehicleModel } from './vehicleModel.js';

const { shape, dynamics, lamps: LAMPS } = PAASIK;
const REGULARS = ['lepa', 'saare', 'korterid', 'oja'];

export const AXLES = dynamics.stance.axles;
export const BUS_BOX = { centre: v3(0, 1.62, 0), half: v3(1.04, 1.16, 3.30) };
export const BUS_BODY = { hx: 1.14, hz: shape.nose + 0.08 };
export const DOORSTEP = v3(-1.55, 0, 0.89);
export const HEADLAMPS_AT = v3(0, LAMPS.y + liftOf(PAASIK), shape.nose + 1.1);

// The county bus of 1994 with Arvo at the wheel.
export class BusModel extends VehicleModel {
  constructor(environment) {
    super(environment, PAASIK);
    this.passengers = new Passengers(this.materials.figure, this.coachRoot, REGULARS);
    this.driver = new Driver(this.materials.figure);
    this.coachRoot.add(this.driver.root);
    this.show({ lamps: 0, brakes: 0, openness: 0, elsewhere: [] });
  }

  // openness of the door from 0 to 1. elsewhere: passengers who are not on the bus.
  show({ lamps, brakes, openness, elsewhere, isFull = false, isDriven = false }) {
    this.lightUp({ lamps, brakes });
    this.coach.openDoor(openness);
    this.passengers.show(isFull ? elsewhere : [...this.passengers.aboard.keys()]);
    this.driver.root.visible = isDriven;
    this.follow();
  }

  // Everything on board that moves by itself. car: where the player is, as seen from the bus.
  live(dt, { isGreeting, car }) {
    this.driver.update(dt, { isGreeting, steer: this.steer });
    this.passengers.follow(dt, car);
  }
}
