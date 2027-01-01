import { setup } from '../helpers.mjs';

// Every shape together, in the memory of the graphics chip and that of the phone.
const SHAPES_AT_START = { megabytes: 140 };
const SECONDS_TILL_SOMEBODY_STANDS_THERE = 3;
const SECONDS_TILL_THE_GROVE = 7;

export default async (page, shot) => {
  await setup(page);
  const verdict = (what, isRight, more = '') => console.log('TAILOR', isRight ? 'ok' : 'WRONG', what, more);

  const start = await page.evaluate(() => {
    harmakyla.paused = true;
    globalThis.partsOf = (root) => {
      const parts = [];
      root.traverse(({ geometry }) => { if (geometry) parts.push(geometry); });
      return parts;
    };
    globalThis.isWaiting = (root) => partsOf(root).some(({ userData }) => userData.order);
    const attributes = new Set(partsOf(harmakyla.scene).flatMap(({ index, attributes }) => [index, ...Object.values(attributes)]).filter(Boolean));
    const bytes = [...attributes].reduce((sum, { count, itemSize }) => sum + count * itemSize * 4, 0);
    const { stories, bakedShadows: { standing, movers } } = harmakyla;
    let withoutShadow = 0;
    for (const root of standing) if (!movers.includes(root)) root.traverseVisible(({ geometry }) => { if (geometry?.userData.order) withoutShadow++; });
    return { megabytes: bytes / 1e6, withoutShadow, santa: isWaiting(stories.santa.person.root), moose: isWaiting(stories.moose.animal.root) };
  });
  verdict('few shapes are kept before the evening begins:', start.megabytes < SHAPES_AT_START.megabytes, `${Math.round(start.megabytes)} of ${SHAPES_AT_START.megabytes} MB`);
  verdict('nobody has seen Santa and the moose yet, so they are only ordered', start.santa && start.moose);

  verdict('everything that stands still was there when its shadow was baked', start.withoutShadow === 0);

  const met = await page.evaluate((seconds) => {
    const { stories, camera } = harmakyla;
    const meet = ({ root }, distance) => {
      const place = root.parent.worldToLocal(camera.getWorldDirection(camera.position.clone()).setY(0).normalize().multiplyScalar(distance).add(camera.position));
      root.position.copy(place).setY(place.y - 1);
      root.visible = true;
    };
    const { person } = stories.santa;
    const { animal } = stories.moose;
    const lynx = stories.lynx.animal;
    harmakyla.render();
    const [farAway, near] = [90, 6];

    meet(animal, farAway);
    harmakyla.render();
    const isSewnInOneGo = !isWaiting(animal.root);
    let frames = 0;
    while (isWaiting(animal.root) && frames < seconds * 60) {
      harmakyla.render();
      frames++;
    }
    const isThereInTime = !isWaiting(animal.root);
    animal.root.visible = false;

    meet(lynx, farAway);
    harmakyla.renderStill();
    const isInPhoto = !isWaiting(lynx.root);
    lynx.root.visible = false;

    meet(person, near);
    harmakyla.render();
    return { isSewnInOneGo, frames, isThereInTime, isInPhoto, isSantaWhole: !isWaiting(person.root), triangles: partsOf(person.root).reduce((sum, { drawRange }) => sum + drawRange.count / 3, 0) };
  }, SECONDS_TILL_SOMEBODY_STANDS_THERE);
  verdict('who is seen far down the road is sewn a little in every frame', !met.isSewnInOneGo && met.isThereInTime, `in ${met.frames} frames`);
  verdict('who suddenly stands before the car is whole in the same picture', met.isSantaWhole && met.triangles > 1000, `${Math.round(met.triangles)} triangles`);
  verdict('a photograph leaves nobody out, however far away', met.isInPhoto);
  await shot('santa');

  const later = await page.evaluate(() => {
    const { stories } = harmakyla;
    stories.santa.person.root.visible = false;
    const { neighbours } = stories.traffic;
    const doors = neighbours.filter(({ car }) => isWaiting(car.root)).map(({ car: { root, model } }) => {
      model.openDoor(0.6);
      const sheets = model.door.metal?.sheets;
      model.openDoor(0);
      return { name: model.car.id, sheets: sheets?.length, isWaiting: isWaiting(root) };
    });
    let frames = 0;
    while (neighbours.some(({ car }) => isWaiting(car.root)) && frames < 5000) {
      harmakyla.render();
      frames++;
    }
    return { cut: doors.filter(({ sheets }) => sheets !== undefined), frames, areNeighboursReady: neighbours.every(({ car }) => !isWaiting(car.root)) };
  });
  verdict('a door can be cut out of a car that was not ready yet', later.cut.length > 0 && later.cut.every(({ sheets, isWaiting }) => sheets > 3 && !isWaiting), JSON.stringify(later.cut));
  verdict('the cars of the neighbours are finished while the evening goes on', later.areNeighboursReady, `after ${later.frames} frames`);

  const places = await page.evaluate(async (seconds) => {
    const { GROVE } = await import('/js/layout.js');
    const { stories: { grove: { old } }, camera } = harmakyla;
    const wasWaiting = isWaiting(old.root);
    placeCamera(GROVE.x + 120, GROVE.z);
    let frames = 0;
    while (isWaiting(old.root) && frames < seconds * 60) {
      harmakyla.render();
      frames++;
    }
    return { wasWaiting, isReady: !isWaiting(old.root), frames };

    function placeCamera(x, z) {
      camera.position.set(x, 12, z);
      camera.updateMatrixWorld();
    }
  }, SECONDS_TILL_THE_GROVE);
  verdict('whoever only lives in one place is sewn when the car comes that way, before he shows himself', places.wasWaiting && places.isReady, `in ${places.frames} frames`);

  const corners = await page.evaluate(async () => {
    const [{ Passengers }, { soon }, { Group }] = await Promise.all([import('/js/busPeople.js'), import('/js/tailor.js'), import('three')]);
    const root = new Group();
    soon(() => new Passengers(harmakyla.car.materials.figure, root, ['lepa']).admitNext());
    return partsOf(root).reduce((sum, { index }) => sum + index.count, 0);
  });
  verdict('a figure that is baked into one piece is sewn first', corners > 10000, `${corners} corners`);

  const takenOver = await page.evaluate(async () => {
    const [{ sew, soon, sewn, keepUpWith }, { BufferAttribute, Mesh }] = await Promise.all([import('/js/tailor.js'), import('three')]);
    const patch = () => new Mesh(sew({ stitches: [], fillings: (ready) => [() => ready.setAttribute('position', new BufferAttribute(new Float32Array(9), 3))] }));
    let times = 0;
    soon(() => {
      const early = patch();
      keepUpWith(early.geometry, () => times++);
      sewn(early);
      sewn(patch());
    });
    return times;
  });
  verdict('what is needed at once, in the middle of an order, is handed over only once', takenOver === 2, `taken over ${takenOver} times, the first from the blank`);
};
