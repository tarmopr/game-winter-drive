import { setup } from '../helpers.mjs';

// The rack is on the car while there is something to carry, and at no other time.
export default async (page, shot) => {
  await setup(page);
  const seen = await page.evaluate(async () => {
    const { CARS } = await import('/js/cars.js');
    const { mode, game, car, stories: { errands }, evenings } = harmakyla;
    const wearsRack = () => {
      adv(0.2);
      const [floor, feet] = [car.rackFloor.visible, car.coach.rackFeet.visible];
      return floor === feet ? floor : 'only half of it';
    };
    const seen = {};
    at(0, 235);
    mode.choose('delivery');
    seen['deliveries: on'] = wearsRack();
    for (const kind of ['races', 'explorer', 'quiet']) {
      mode.choose(kind);
      seen[`${kind}: off`] = wearsRack();
    }
    errands.cargo.show('ladder');
    seen['a ladder to carry: on'] = wearsRack();
    errands.cargo.show(null);
    seen['the ladder is delivered: off'] = wearsRack();

    mode.choose('everything');
    seen['everything, with parcels left: on'] = wearsRack();
    const [last, ...others] = game.evening.stops;
    for (const { id } of others) game.delivered.add(id);
    seen['one parcel left: on'] = wearsRack();
    const own = car.car;
    for (const other of CARS) {
      car.change(other);
      if (wearsRack() !== true) seen[`${other.name}, loaded: on`] = false;
    }
    game.delivered.add(last.id);
    evenings.settle();
    seen['everything delivered: off'] = wearsRack();
    for (const other of CARS) {
      car.change(other);
      if (wearsRack() !== false) seen[`${other.name}, empty: off`] = true;
    }
    car.change(own);
    return seen;
  });
  for (const [what, isOn] of Object.entries(seen)) console.log('RACK', isOn === what.endsWith('on') ? 'ok' : 'WRONG', what, isOn);
  await shot('1-bare');
};
