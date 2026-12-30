import { setup } from '../helpers.mjs';

// Beside a well that stands in a yard with a slipper on the sill, the näkk comes first.
const PLACES = [['soo', 1, 0], ['soo', 1, 0.7], ['tamme', 0, 0.6]];

export default async (page, shot) => {
  await setup(page, { hud: true });
  for (const [id, well, along] of PLACES) {
    const seen = await page.evaluate(([id, wellIndex, along]) => {
      const a = harmakyla;
      const { slippers, wells } = a.stories;
      const place = slippers.places.find(({ house }) => house.id === id);
      const well = wells.wells[wellIndex];
      if (wells.isAsking) wells.stopAsking();
      wells.reset();
      slippers.reset();
      a.game.messageUntil = 0;
      slippers.layOut([id], []);
      const { yard } = place.house;
      a.placeCar(yard.x, yard.z, 0);
      a.headlights = false;
      for (let i = 0; i < 40 && !slippers.filled.has(id); i++) adv(0.25);
      a.headlights = true;
      adv(1);
      const from = { x: yard.x + (well.x - yard.x) * along - well.x, z: yard.z + (well.z - yard.z) * along - well.z };
      const apart = Math.hypot(from.x, from.z);
      const reach = Math.max(5.5, apart) / apart;
      a.placeCar(well.x + from.x * reach, well.z + from.z * reach, Math.atan2(-from.x, -from.z));
      const looksAt = [];
      for (let i = 0; i < 30 && !wells.isAsking; i++) {
        adv(1);
        const at = a.attraction;
        if (at) looksAt.push(Math.hypot(at.x - well.x, at.z - well.z) < 1 ? 'well' : 'elsewhere');
      }
      adv(1.5);
      a.render();
      return { isAsked: wells.isAsking, last: looksAt.at(-1), looksAt: looksAt.join(' ') };
    }, [id, well, along]);
    await shot(`${id}-${along}`);
    console.log(`WELL ${seen.isAsked && seen.last === 'well' ? 'ok' : 'BAD'} the camera turns to the well at ${id} ${along} ${JSON.stringify(seen)}`);
  }
};
