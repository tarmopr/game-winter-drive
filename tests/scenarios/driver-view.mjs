import { setup } from '../helpers.mjs';

// The view from the driver's seat: it costs nothing until it is chosen, and every car has a cabin of its own.
export default async (page) => {
  await setup(page);
  const lines = await page.evaluate(async () => {
    const { CARS } = await import('/js/cars.js');
    const a = harmakyla;
    const out = [];
    const check = (name, isTrue, seen = '') => out.push(`${isTrue ? 'SEAT ok' : 'SEAT BAD'} ${name} ${seen}`);
    const input = { steer: 0, throttle: 0, brake: 0, handbrake: false, look: 0, lookBack: false };
    const cockpit = () => a.car.coach.cockpit;
    const view = () => {
      const seen = a.car.body.worldToLocal(a.camera.position.clone());
      const ahead = a.camera.getWorldDirection(a.camera.position.clone()).transformDirection(a.car.body.matrixWorld.clone().invert());
      return { seen, ahead };
    };
    const sitDown = () => {
      while (!a.chase.isInSeat) a.nextCamera();
    };
    a.wildlife.wait = 1e9;
    a.headlights = true;
    at(0, 300);
    const views = new Set();
    for (let i = 0; i < 3; i++, a.nextCamera()) {
      adv(0.1);
      a.render();
      views.add(a.chase.mode);
    }
    check('nothing is built for the other views', views.size === 3 && !cockpit());

    // How well the picture in the mirrors out on the sides follows the glass: 1 upright, 0 lying on its side, -1 upside down.
    const ON_THE_SIDE = 0.3;
    const follows = ({ attributes: { position, uv }, index }, axis, along) => {
      const sums = [0, 0, 0];
      for (let i = 0; i < index.count; i++) {
        const [p, q] = [index.getX(i), index.getX(i % 3 === 2 ? i - 2 : i + 1)];
        if (Math.abs(position.getX(p)) < ON_THE_SIDE) continue;
        const [place, picture] = [position[axis](q) - position[axis](p), uv[along](q) - uv[along](p)];
        [place * picture, place * place, picture * picture].forEach((value, k) => { sums[k] += value; });
      }
      return sums[0] / Math.sqrt(sums[1] * sums[2]);
    };
    const mirrorsOf = (car) => {
      const found = [];
      car.body.traverse(({ geometry, material }) => { if (material?.uniforms?.uIsLive && material.fragmentShader.includes('uIsLive')) found.push(geometry); });
      return found;
    };

    const drawings = new Set();
    const turnedMirrors = [];
    let mirrors = 0;
    for (const car of CARS) {
      a.car.change(car);
      at(0, 300);
      sitDown();
      adv(0.6, input);
      a.render();
      const { seen, ahead } = view();
      const wheelBefore = cockpit().turning.rotation.z;
      adv(0.6, { ...input, steer: 1 });
      const turned = cockpit().turning.rotation.z - wheelBefore;
      let vertices = 0;
      cockpit().root.traverse((mesh) => { vertices += mesh.geometry?.attributes.position.count ?? 0; });
      drawings.add(vertices);
      for (const mirror of mirrorsOf(a.car)) {
        mirrors++;
        const [upright, sideways] = [follows(mirror, 'getY', 'getY'), follows(mirror, 'getX', 'getX')];
        if (upright < 0.95 || sideways > -0.5) turnedMirrors.push(`${car.id} ${upright.toFixed(2)} ${sideways.toFixed(2)}`);
      }
      const hidden = [a.car.occupants.driverHead, a.car.occupants.driverBody, a.car.rack].every((part) => !part.visible);
      check(car.id, cockpit().root.visible && hidden && turned > 0.5 && ahead.z > 0.9 && Math.abs(seen.x - car.seats.driver) < 0.1, `wheel turned ${turned.toFixed(1)}, eye at ${seen.toArray().map((v) => v.toFixed(2))}`);
    }
    check('up is up in every mirror', mirrors >= CARS.length - 1 && !turnedMirrors.length, turnedMirrors.join() || `${mirrors} pairs`);
    check('no two cabins are the same', drawings.size === CARS.length);

    a.car.change(CARS[0]);
    at(0, 300);
    adv(1, { ...input, look: 1 });
    const right = view().ahead;
    adv(1, { ...input, look: -1 });
    const left = view().ahead;
    adv(1, { ...input, lookBack: true });
    const back = view().ahead;
    check('the head turns right, left and back', right.x < -0.8 && left.x > 0.8 && back.z < -0.9, [right.x, left.x, back.z].map((v) => v.toFixed(2)).join(' '));

    const { canvas } = a;
    a.override = null;
    const drag = (type, x) => canvas.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: x, clientY: 90, bubbles: true }));
    canvas.setPointerCapture = () => {};
    canvas.hasPointerCapture = () => true;
    drag('pointerdown', 200);
    drag('pointermove', 20);
    const dragged = a.readInput().look;
    drag('lostpointercapture', 20);
    check('dragging the scene turns the head as well', dragged > 0.5 && a.readInput().look === 0, dragged.toFixed(2));

    autopilot(5, 0, 12);
    const speed = Math.hypot(a.physics.vx, a.physics.vz) * 3.6;
    check('the dials show what the car does', Math.abs(cockpit().instruments.readings.speed - speed) < 2, `${speed.toFixed(0)} km/h`);

    const pictureBehind = () => {
      const { target } = a.driversSeat.rearView;
      a.driversSeat.framesInSeat = 0;
      a.render();
      const texels = new Uint16Array(target.width * target.height * 4);
      a.renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, texels);
      return { texels, width: target.width };
    };
    const changedOn = (before, after) => {
      const sides = { driver: 0, passenger: 0 };
      before.texels.forEach((value, i) => { if (Math.abs(value - after.texels[i]) > 200) sides[((i >> 2) % before.width) > before.width / 2 ? 'driver' : 'passenger']++; });
      return sides;
    };
    const { root: bus } = a.bus.model;
    const [stood, was] = [bus.position.clone(), bus.rotation.y];
    const empty = pictureBehind();
    bus.position.copy(a.car.root.localToWorld(bus.position.clone().set(-6, 0, -16)));
    bus.rotation.y = a.physics.yaw;
    bus.updateMatrixWorld(true);
    const { driver, passenger } = changedOn(empty, pictureBehind());
    check('the mirrors show a bus where it is', passenger > 4000 && driver < passenger / 20, `${passenger} numbers changed on its side, ${driver} on the other`);
    bus.position.copy(stood);
    bus.rotation.y = was;

    const { muri } = a.car.occupants;
    const { wishes } = a.passenger;
    const whereIs = (part) => muri.root.worldToLocal(part.getWorldPosition(a.camera.position.clone()));
    const settleIn = (wish) => {
      a.passenger.settle();
      a.passenger.wishes = () => wish;
      adv(4, { ...input, handbrake: true });
      a.car.root.updateMatrixWorld(true);
      return { head: whereIs(muri.head), paw: whereIs(muri.forelegs[1].end) };
    };
    const sitting = settleIn({});
    const lying = settleIn({ lie: 1 });
    const resting = settleIn({ rest: 1 });
    const asking = settleIn({ paw: 1, toDriver: 0.35 });
    a.passenger.wishes = wishes;
    a.passenger.settle();
    check('Muri lies down', sitting.head.y - lying.head.y > 0.2 && lying.head.z > sitting.head.z, `${(sitting.head.y - lying.head.y).toFixed(2)} m lower`);
    check('rests the chin on the sill', resting.head.distanceTo(muri.sill) < 0.13, `${resting.head.distanceTo(muri.sill).toFixed(2)} m`);
    check('and puts a paw on the driver', asking.paw.x > sitting.paw.x + 0.25, `${(asking.paw.x - sitting.paw.x).toFixed(2)} m over`);

    at(0, 300);
    a.passenger.isDriving = true;
    adv(0.6, input);
    a.render();
    check('while Muri drives, the player sits beside with the paper', Math.abs(view().seen.x - CARS[0].seats.dog) < 0.1 && cockpit().newspaper.mesh.visible && a.car.occupants.paws.every(({ pivot }) => pivot.visible));
    a.passenger.isDriving = false;

    a.nextCamera();
    adv(0.6, input);
    a.render();
    check('and outside everything is as before', !cockpit().root.visible && a.car.occupants.driverHead.visible && a.car.rack.visible && a.car.coach.seenFromStreet.every((mesh) => mesh.visible));
    return out;
  });
  for (const line of lines) console.log(line);
};
