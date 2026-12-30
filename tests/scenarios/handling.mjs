import { setup } from '../helpers.mjs';

// Siguli on an endless ploughed road, as measured in version 1.26.0.
const KNOWN = {
  'seconds to 47 km/h': 5.28,
  'metres to stop from 47 km/h': 17.55,
  'degrees turned in a second': 25.06,
  'degrees turned with the handbrake': 34.14,
};
const TOLERANCE = 0.05;

export default async (page) => {
  await setup(page);
  const measured = await page.evaluate(async () => {
    const { CARS } = await import('/js/cars.js');
    const { CarPhysics } = await import('/js/carPhysics.js');
    const { LAKE } = await import('/js/layout.js');
    const STEP = 1 / 120;
    const degrees = (angle) => Math.abs((angle * 180) / Math.PI);
    const drive = (speed) => {
      const car = new CarPhysics(CARS.find(({ id }) => id === 'punane').dynamics);
      car.surface = () => ({ grip: 0.52, drag: 0.05, edge: -1, deep: 0, steadiness: 1 });
      car.collide = () => {};
      car.placeAt(LAKE.x, LAKE.z, 0);
      car.vz = speed;
      return Object.assign(car, { time: 0, metres: 0, turned: 0 });
    };
    const run = (car, input, isOver) => {
      const from = car.time;
      while (!isOver(car, car.time - from) && car.time - from < 20) {
        car.step({ throttle: 0, brake: 0, steer: 0, handbrake: false, ...input }, STEP);
        car.time += STEP;
        car.metres += Math.hypot(car.vx, car.vz) * STEP;
        car.turned += car.yawRate * STEP;
        Object.assign(car, { x: LAKE.x, z: LAKE.z });
      }
      return car;
    };
    const lasts = (seconds) => (_, time) => time >= seconds;
    const start = run(drive(0), { throttle: 1 }, ({ speed }) => speed >= 13);
    const stop = run(drive(13), { brake: 1 }, ({ speed }, time) => time > 0 && speed < 0.3);
    const bend = run(drive(8), { throttle: 0.4, steer: 1 }, lasts(1));
    const slide = run(drive(11), { throttle: 0.3, steer: 1, handbrake: true }, lasts(0.5));
    run(slide, { throttle: 0.3, steer: 1 }, lasts(0.5));
    return [start.time, stop.metres, degrees(bend.turned), degrees(slide.turned)];
  });
  Object.entries(KNOWN).forEach(([what, known], i) => {
    const isAsBefore = Math.abs(measured[i] / known - 1) <= TOLERANCE;
    console.log(`HANDLING ${isAsBefore ? 'ok' : 'BAD'} ${what}: ${measured[i].toFixed(2)}, was ${known}`);
  });
};
