import { setup } from '../helpers.mjs';

// The one who carries things to Ants: how it flies, what makes it drop its load, and when it keeps away.
export default async (page) => {
  await setup(page);
  const lines = await page.evaluate(async () => {
    const { houses, roads } = await import('/js/layout.js');
    const { gableHole } = await import('/js/buildings.js');
    const a = harmakyla;
    const { pisuhand } = a.stories;
    const { found } = a.surprises;
    const out = [];
    const check = (name, isTrue, seen = '') => out.push(`${isTrue ? 'FIRE ok' : 'FIRE BAD'} ${name} ${seen}`);
    const homeOf = (id) => houses.find((house) => house.id === id);
    const [MAIN, UNDER_ITS_WAY] = [0, 248];
    const until = (isTrue, seconds = 40) => {
      for (let passed = 0; passed < seconds && !isTrue(); passed += 0.1) adv(0.1);
      return isTrue();
    };
    const wait = (from) => {
      at(MAIN, UNDER_ITS_WAY, 1.2, 1);
      adv(8);
      pisuhand.setOut(homeOf(from));
    };
    a.wildlife.wait = 1e9;

    const homes = houses.filter(({ type }) => type === 'farm' || type === 'cottage');
    const buried = homes.filter((house) => [1, -1].some((side) => gableHole(house, side).place.y < house.groundY + 3.5));
    check('every hole is under a ridge', !buried.length, buried.map(({ id }) => id).join(' '));

    wait('nurme');
    let fastest = 0;
    until(() => {
      fastest = Math.max(fastest, pisuhand.velocity.length());
      return pisuhand.showsFor > 0;
    });
    check('whoever stands still under its way gets the load', found.has('pisuhänd') && found.has('dropped load'));
    until(() => pisuhand.skyfall.pieces.every(({ lies }) => lies), 12);
    const { pieces } = pisuhand.skyfall;
    const nearest = Math.min(...pieces.map(({ place }) => Math.hypot(place.x - a.physics.x, place.z - a.physics.z)));
    check('the potatoes come to rest near the car', pieces.length > 20 && pieces.every(({ lies }) => lies) && nearest < 6, `${pieces.length}, ${nearest.toFixed(1)} m`);
    check('it is slower than a gull', fastest < 10, fastest.toFixed(1));
    a.placeCar(homeOf('poldu').gate.x, homeOf('poldu').gate.z, 0);
    until(() => !pisuhand.flight);
    check('Ants has only two', found.has('only two') && !found.has('third of everything'));

    pisuhand.setOut(homeOf('nurme'));
    until(() => !pisuhand.flight);
    check('left alone it brings the third', found.has('third of everything'));

    found.delete('dropped load');
    wait('nurme');
    a.choice.ask([['Jah', 'Yes']], () => {});
    const { isOpen } = a.choice;
    until(() => !pisuhand.flight || pisuhand.flight === 'inside');
    check('it does not interrupt a talk', isOpen && !found.has('dropped load'));
    a.choice.close();

    at(MAIN, UNDER_ITS_WAY, 1.2, 1);
    pisuhand.reset();
    const chosen = Array.from({ length: 60 }, () => pisuhand.chooseVictim());
    const { x, z, yaw } = a.physics;
    check('it rises ahead of the driver', chosen.every((house) => house && (house.x - x) * Math.sin(yaw) + (house.z - z) * Math.cos(yaw) > 0 && house.id !== 'poldu'), [...new Set(chosen.map((house) => house?.id))].join(' '));
    a.mode.brings = () => false;
    pisuhand.comesIn = 0;
    adv(10);
    check('it stays away from those who want no strangers', !pisuhand.flight);
    return out;
  });
  for (const line of lines) console.log(line);
};
