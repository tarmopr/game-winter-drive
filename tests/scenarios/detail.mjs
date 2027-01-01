import { setup } from '../helpers.mjs';

// How many pixels of a phone's picture may look different from the same picture with every shape in full detail.
const MOST_PIXELS = 200;
const VISIBLE = 16;

export default async (page, shot) => {
  await setup(page, { traffic: true });
  const report = await page.evaluate(async ([most, visible]) => {
    const { shared } = await import('/js/lighting.js');
    const { CARS } = await import('/js/cars.js');
    const { canvas, scene, car, chase, camera, stories } = harmakyla;
    // Nobody may be finished between two pictures that are compared.
    (await import('/js/tailor.js')).sewn(scene);
    const { width, height } = canvas;
    const sketch = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d', { willReadFrequently: true });
    const picture = () => {
      shared.uTime.value = 5;
      harmakyla.render();
      sketch.drawImage(canvas, 0, 0);
      return sketch.getImageData(0, 0, width, height).data;
    };
    const inFullDetail = (take) => {
      const shapes = [];
      scene.traverse((mesh) => { if (mesh.geometry?.userData.levels && mesh.onBeforeRender.length) shapes.push([mesh, mesh.onBeforeRender, mesh.onBeforeShadow]); });
      for (const [mesh] of shapes) {
        const { start, count } = mesh.geometry.userData.levels[0];
        mesh.onBeforeRender = mesh.onBeforeShadow = () => mesh.geometry.setDrawRange(start, count);
      }
      const taken = take();
      for (const [mesh, onBeforeRender, onBeforeShadow] of shapes) Object.assign(mesh, { onBeforeRender, onBeforeShadow });
      return taken;
    };
    const compare = (what) => {
      picture();
      const [chosen, full] = [picture(), inFullDetail(picture)];
      let differing = 0;
      for (let i = 0; i < full.length; i += 4) if ([0, 1, 2].some((c) => Math.abs(chosen[i + c] - full[i + c]) > visible)) differing++;
      return `${differing <= most ? 'ok' : 'WRONG'} ${what}: ${differing} of ${most} pixels differ`;
    };
    const stand = () => {
      at(0, 239, 0, 1);
      adv(0.6, { steer: 0, throttle: 0, brake: 1, handbrake: true, look: 0 });
      // The dice decide who comes by, and each of them would add pixels of their own.
      for (const root of [...stories.traffic.neighbours.map((other) => other.car.root), stories.postman.root, stories.kaljusRide.root]) root.visible = false;
    };
    while (chase.mode !== 0) harmakyla.nextCamera();

    const own = car.car;
    const report = CARS.map((other) => {
      car.change(other);
      stand();
      return compare(`${other.name} from behind`);
    });
    car.change(own);
    stand();

    const [neighbour] = stories.traffic.neighbours;
    const { x, y, z } = harmakyla.pose;
    for (const metres of [8, 20, 45]) {
      neighbour.car.place({ ...neighbour.traveller.body, x: x + 12, z });
      neighbour.car.root.visible = true;
      look(x + 12 + metres * 0.4, y + 1.6, z + metres * 0.9, x + 12, y + 0.8, z, 45);
      report.push(compare(`a neighbour ${metres} m away`));
    }

    const sizes = new Set();
    car.root.traverse(({ geometry }) => {
      const levels = geometry?.userData.levels;
      if (levels) sizes.add(levels.every(({ count }, i) => !i || count <= levels[i - 1].count));
    });
    report.push(`${sizes.size === 1 && sizes.has(true) ? 'ok' : 'WRONG'} no level has more triangles than the one before`);
    return report;
  }, [MOST_PIXELS, VISIBLE]);
  for (const line of report) console.log('DETAIL', line);
  await shot('1-neighbour');
};
