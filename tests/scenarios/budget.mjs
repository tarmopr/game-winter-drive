import { setup } from '../helpers.mjs';

// What a frame may cost on Low, on a phone's screen, with nobody else on the road. Set a little above what it cost when it was last measured.
const PLACES = {
  'the village': { sample: 100, triangles: 1640, orders: 950 },
  'the forest': { sample: 430, triangles: 1490, orders: 350 },
  'past the lake': { sample: 640, triangles: 1250, orders: 345 },
  'the forest past the beach': { sample: 860, triangles: 930, orders: 350 },
  'Leena at the beach': { stands: { x: 186.6, z: 67.4, yaw: 1.7 }, triangles: 1100, orders: 330 },
  'the snow fort': { stands: { x: -110.1, z: -80.5, yaw: 2.2 }, triangles: 1130, orders: 660 },
  'Õie at the barn': { stands: { x: -69.5, z: -110.5, yaw: 1.3 }, triangles: 1120, orders: 410 },
  'Asta and the lorry': { stands: { x: -112.4, z: 36.1, yaw: 0.46 }, triangles: 1170, orders: 810 },
  'the stone in the field': { stands: { x: 158.5, z: 196.6, yaw: 0.45 }, triangles: 420, orders: 200 },
  'the village beyond the witches\' well': { stands: { x: -143.1, z: -36.6, yaw: 2.0 }, triangles: 1400, orders: 750 },
  'where one pours into the well': { stands: { x: -141.7, z: -46.5, yaw: 0.84 }, triangles: 1640, orders: 1340 },
  'Leida and her guests beside the pot': { stands: { x: -21.8, z: 120.8, yaw: -0.88 }, triangles: 980, orders: 440 },
  'on the threshing floor': { stands: { x: 113.9, z: 225.2, yaw: -1.477 }, triangles: 1120, orders: 660 },
  'the postman beside the pot': { stands: { x: -21.8, z: 120.8, yaw: -0.88 }, sausages: { stage: 'inviting', lent: [], last: null, guests: ['oja', 'poldu'], isLaidDown: false, knowsBetter: true, errand: { stage: 'atThePot', answer: 1, outcome: 'straight' } }, triangles: 980, orders: 440 },
};
const CAR = { triangles: 230 };
const LITTER = { kilobytes: 1150 };
const FRAMES = 300;

const inThousands = (triangles) => Math.round(triangles / 1000);

export default async (page, shot) => {
  await setup(page, { travellers: true });
  const verdict = (what, cost, limit, unit, more = '') => console.log('BUDGET', cost <= limit ? 'ok' : 'WRONG', what, `${Math.round(cost)} of ${limit} ${unit}`, more);

  const views = await page.evaluate((places) => {
    const { renderer, car, stories, bus, mode } = Object.assign(harmakyla, { paused: true });
    const { occupants } = car;
    const OWNERS = [
      ['Muri', occupants.muri.root], ...occupants.paws.map(({ pivot }) => ['Muri', pivot]), ['driver', occupants.driver], ['rack', car.rack], ['own car', car.root], ['bus', bus.model.root],
      ...stories.traffic.neighbours.map(({ car: { root } }) => ['neighbours', root]),
    ];
    const KINDS = [[/^ground/, 'ground'], [/tree|plants/, 'trees and plants'], [/^village/, 'village'], [/^bog/, 'bog']];
    const ownerOf = (thing) => {
      for (let at = thing; at; at = at.parent) {
        const owner = OWNERS.find(([, root]) => root === at);
        if (owner) return owner[0];
      }
      if (harmakyla.vegetation.detail.pools.some(({ mesh }) => mesh === thing)) return 'near trees';
      return KINDS.find(([name]) => name.test(thing.name))?.[1] ?? 'everything else';
    };

    const { info } = renderer;
    const plain = renderer.renderBufferDirect;
    const costOfFrame = () => {
      harmakyla.render();
      const bill = {};
      renderer.renderBufferDirect = function (...all) {
        const before = info.render.triangles;
        plain.apply(this, all);
        const owner = ownerOf(all[4]);
        bill[owner] ??= { triangles: 0, orders: 0 };
        bill[owner].triangles += info.render.triangles - before;
        bill[owner].orders++;
      };
      harmakyla.render();
      renderer.renderBufferDirect = plain;
      const items = Object.entries(bill).sort(([, a], [, b]) => b.triangles - a.triangles);
      const sum = (of) => items.reduce((total, [, item]) => total + item[of], 0);
      return { triangles: sum('triangles'), orders: sum('orders'), items };
    };

    mode.choose('delivery');
    // Muri leans out of the window at whoever comes by, and the dice decide when.
    const passersBy = [stories.postman, stories.kaljusRide, stories.lynx, stories.greyOne, stories.moose];
    stories.sausages.restore({ stage: 'gathered', lent: ['nurme', 'poldu', 'metsa'], last: null, guests: ['nurme', 'poldu', 'metsa'], isLaidDown: true, knowsBetter: false });
    for (const story of passersBy) Object.defineProperty(story, 'spectacle', { value: [] });
    return Object.entries(places).map(([name, { sample, stands, sausages }]) => {
      if (sausages) stories.sausages.restore(sausages);
      if (stands) harmakyla.placeCar(stands.x, stands.z, stands.yaw);
      else at(0, sample, 1.6, 1);
      adv(1, { steer: 0, throttle: stands ? 0 : 0.3, brake: 0, look: 0 });
      // They are on the road every evening, and the dice decide where.
      for (const { root } of [...(sausages ? [] : [stories.postman]), stories.kaljusRide, ...stories.traffic.neighbours.map(({ car }) => car)]) root.visible = false;
      return { name, ...costOfFrame() };
    });
  }, PLACES);
  for (const { name, triangles, orders, items } of views) {
    const heaviest = items.slice(0, 8).map(([owner, item]) => `${owner} ${inThousands(item.triangles)}k in ${item.orders}`).join(', ');
    verdict(`${name}, triangles:`, triangles / 1000, PLACES[name].triangles, 'thousand', `(${heaviest})`);
    verdict(`${name}, drawing orders:`, orders, PLACES[name].orders, 'orders');
  }

  const cars = await page.evaluate(async () => {
    const { CARS } = await import('/js/cars.js');
    const { car, renderer } = harmakyla;
    const plain = renderer.renderBufferDirect;
    const isOnCar = (thing) => { for (let at = thing; at; at = at.parent) if (at === car.root) return true; return false; };
    const own = car.car;
    at(0, 430);
    const cars = CARS.map((other) => {
      car.change(other);
      adv(0.2);
      harmakyla.render();
      let triangles = 0;
      renderer.renderBufferDirect = function (...all) {
        const before = renderer.info.render.triangles;
        plain.apply(this, all);
        if (isOnCar(all[4])) triangles += renderer.info.render.triangles - before;
      };
      harmakyla.render();
      renderer.renderBufferDirect = plain;
      return { name: other.name, triangles };
    });
    car.change(own);
    return cars;
  });
  for (const { name, triangles } of cars) verdict(`${name} with everybody in it:`, triangles / 1000, CAR.triangles, 'thousand triangles');

  const browser = await page.context().newCDPSession(page);
  // Whoever is still being sewn costs some more for a while. Here it is about every frame of the evening.
  await page.evaluate(async () => (await import('/js/tailor.js')).sewn(harmakyla.scene));
  const drive = () => page.evaluate((frames) => {
    at(0, 100);
    for (let i = 0; i < frames; i++) {
      adv(1 / 60, { steer: 0, throttle: 0.4, brake: 0 });
      harmakyla.render();
    }
  }, FRAMES);
  const litterOfDrive = async () => {
    await browser.send('HeapProfiler.startSampling', { samplingInterval: 8192, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    await drive();
    const { profile } = await browser.send('HeapProfiler.stopSampling');
    const by = {};
    const sweep = ({ callFrame: { functionName, url, lineNumber }, selfSize, children }) => {
      const code = `${functionName || 'nameless'} ${url.split('/').pop()}:${lineNumber + 1}`;
      by[code] = (by[code] ?? 0) + selfSize / FRAMES / 1024;
      children.forEach(sweep);
    };
    sweep(profile.head);
    return { by, kilobytes: Object.values(by).reduce((sum, part) => sum + part, 0) };
  };
  // Until the browser has made the code fast, it throws away more.
  await drive();
  await browser.send('HeapProfiler.enable');
  const drives = [await litterOfDrive(), await litterOfDrive()];
  const { by, kilobytes } = drives.reduce((least, one) => (one.kilobytes < least.kilobytes ? one : least));
  const worst = Object.entries(by).sort(([, a], [, b]) => b - a).slice(0, 8).map(([code, part]) => `${code} ${Math.round(part)}`).join(', ');
  verdict('thrown away in every frame:', kilobytes, LITTER.kilobytes, 'kB', `(${worst})`);
  await shot('1-last');
};
