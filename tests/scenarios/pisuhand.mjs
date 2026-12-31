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
    const comesOver = () => {
      fastest = Math.max(fastest, pisuhand.velocity.length());
      return pisuhand.deed;
    };
    check('it comes over to whoever stands still under its way', until(comesOver));
    until(() => pisuhand.flight === 'loaded');
    check('it keeps its load as long as the buttons are done up', found.has('pisuhänd') && !found.has('dropped load'));
    until(() => !pisuhand.flight);
    wait('nurme');
    until(comesOver);
    pisuhand.deed.does();
    until(() => pisuhand.showsFor > 0);
    check('undone buttons make it drop the load', found.has('dropped load') && !pisuhand.deed);
    until(() => pisuhand.skyfall.pieces.every(({ lies }) => lies), 12);
    const { pieces } = pisuhand.skyfall;
    const nearest = Math.min(...pieces.map(({ place }) => Math.hypot(place.x - a.physics.x, place.z - a.physics.z)));
    check('the potatoes come to rest near the car', pieces.length > 20 && pieces.every(({ lies }) => lies) && nearest < 6, `${pieces.length}, ${nearest.toFixed(1)} m`);
    check('it is slower than a gull', fastest < 10, fastest.toFixed(1));
    const lookAtHole = (away) => {
      const { place, outwards } = pisuhand.door;
      a.placeCar(place.x + outwards.x * away, place.z + outwards.z * away, Math.atan2(-outwards.x, -outwards.z));
    };
    lookAtHole(24);
    let farthestStep = 0;
    const last = pisuhand.position.clone();
    until(() => {
      farthestStep = Math.max(farthestStep, last.distanceTo(pisuhand.position));
      last.copy(pisuhand.position);
      return pisuhand.flight === 'inside';
    });
    check('Ants has only two', found.has('only two') && !found.has('third of everything'));
    check('it slips into the hole without a jump', farthestStep < 2.4, `${farthestStep.toFixed(2)} m in a tenth of a second`);
    until(() => !pisuhand.flight);

    pisuhand.setOut(homeOf('nurme'));
    at(MAIN, UNDER_ITS_WAY, 1.2, 1);
    a.physics.vx = 0;
    a.choice.ask([['Jah', 'Yes']], () => {});
    until(() => !pisuhand.flight);
    a.choice.close();
    check('whoever did not see it come home hears nothing of it', !found.has('third of everything'));
    pisuhand.setOut(homeOf('nurme'));
    lookAtHole(24);
    until(() => !pisuhand.flight);
    check('left alone it brings the third', found.has('third of everything'));

    const { isBehindHouse } = await import('/js/buildings.js');
    const barn = homeOf('nurme');
    const beside = (away, height) => ({ x: barn.x + barn.right.x * away, y: barn.groundY + height, z: barn.z + barn.right.z * away });
    check('a house hides what is behind it, and not what is above', isBehindHouse(beside(-25, 2), beside(25, 2)) && !isBehindHouse(beside(-25, 9), beside(25, 9)));

    found.delete('dropped load');
    wait('nurme');
    a.choice.ask([['Jah', 'Yes']], () => {});
    const { isOpen } = a.choice;
    until(() => !pisuhand.flight || pisuhand.flight === 'inside');
    check('it does not interrupt a talk', isOpen && !found.has('dropped load'));
    a.choice.close();
    until(() => !pisuhand.flight);
    wait('nurme');
    until(() => pisuhand.flight === 'curious');
    a.choice.ask([['Jah', 'Yes']], () => {});
    adv(0.2);
    check('it flies on when somebody asks something', pisuhand.flight === 'loaded' && !pisuhand.deed);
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
