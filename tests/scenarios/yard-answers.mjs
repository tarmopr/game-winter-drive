import { setup } from '../helpers.mjs';

// What answers in the yards, and what it does when somebody drives off, breaks it or begins anew in the middle.
export default async (page) => {
  await setup(page, { hud: true });
  const lines = await page.evaluate(() => {
    const out = [];
    const a = harmakyla;
    const { yards } = a.stories;
    const { outhouse, hive, washing, kennel } = yards.answerers;
    const check = (name, isTrue, seen = '') => out.push(`${isTrue ? 'ANSWERS ok' : 'ANSWERS BAD'} ${name} ${isTrue ? '' : seen}`);
    const REST = { throttle: 0, brake: 0, steer: 0, handbrake: true };
    const english = () => document.getElementById('say-en').textContent;
    const spotOf = (kind, id) => yards.spots.find((spot) => spot.kind === kind && spot.house.id === id);
    const park = ({ x, z, yaw }, away = 3.5) => a.placeCar(x + Math.sin(yaw) * away, z + Math.cos(yaw) * away, yaw + Math.PI);
    const anew = () => {
      a.newRound();
      a.wildlife.wait = 1e9;
    };
    const stopAt = (kind, id) => {
      anew();
      const spot = spotOf(kind, id);
      park(spot.things[Math.floor(spot.things.length / 2)]);
      adv(1, REST);
      a.game.messageUntil = 0;
      return spot;
    };
    const honk = (wait) => {
      a.game.messageUntil = 0;
      a.honk();
      adv(wait, REST);
    };
    const until = (isTrue, atMost = 60) => {
      for (let t = 0; t < atMost && !isTrue(); t += 0.2) adv(0.2, REST);
      return isTrue();
    };
    const silent = yards.spots.filter(({ kind, house }) => {
      stopAt(kind, house.id);
      const before = english();
      honk(0.3);
      return english() === before;
    });
    check('everything in the yards answers a horn', !silent.length, silent.map(({ kind, house }) => `${kind} at ${house.id}`).join(', '));

    const told = yards.spots.map(({ kind, house }) => {
      stopAt(kind, house.id);
      honk(0.3);
      return `${kind}: ${english()}`;
    });
    const ownWords = told.filter((line) => /^(outhouse|washing|kennel|cellar)/.test(line));
    check('and no two say the same', new Set(ownWords).size === ownWords.length, ownWords.join(' | '));

    stopAt('hive', 'kase');
    yards.deed.does();
    adv(1, REST);
    const joined = spotOf('hive', 'kase').joined;
    honk(0.3);
    check('a horn offends the bees, and they begin again', joined === 1 && spotOf('hive', 'kase').joined === 0, joined);
    yards.deed.does();
    check('until somebody says sorry', !spotOf('hive', 'kase').isOffended);

    stopAt('hive', 'metsa');
    adv(30, REST);
    check('Muri does not honk at the bees out of boredom', !spotOf('hive', 'metsa').isOffended);

    stopAt('kennel', 'lepa');
    const { awaits } = a.game;
    a.game.awaits = ({ id }) => id === 'lepa';
    honk(0.3);
    a.game.awaits = awaits;
    check('the kennel answers also while the house waits for a delivery', english() === '“Woof.”', english());

    stopAt('washing', 'oja');
    adv(12, REST);
    check('the pub invites nobody who stands at the washing', !a.choice.isOpen && !a.stories.pub.deed);

    stopAt('washing', 'oja');
    for (let i = 0; i < 3; i++) honk(1);
    a.placeCar(0, 0, 0);
    adv(1, REST);
    const isStillDancing = Boolean(washing.dance);
    const afterwards = english();
    check('and nobody claps for somebody who has left', !isStillDancing && !/dancing with my/.test(afterwards), afterwards);

    stopAt('washing', 'oja');
    for (let i = 0; i < 3; i++) honk(1);
    const wasDancing = Boolean(washing.dance);
    a.breakables.bringDown(spotOf('washing', 'oja').things[0].piece, { x: 0, z: 0, vx: 5, vz: 0 });
    adv(0.5, REST);
    check('the dance ends when the line comes down', wasDancing && !washing.dance, wasDancing);

    stopAt('washing', 'soo');
    for (let i = 0; i < 3; i++) honk(3.5);
    check('slow honks are no rhythm', !washing.dance);

    stopAt('outhouse', 'poldu');
    yards.deed.does();
    const sat = until(() => outhouse.visit.isSitting);
    a.newRound();
    adv(0.5, REST);
    check('a new round gets everybody out of the outhouse', sat && !outhouse.visit.isSitting && !a.stroll.isGoing && !a.choice.isOpen, sat);

    const sitAndBeAsked = () => {
      stopAt('outhouse', 'poldu');
      yards.deed.does();
      return until(() => a.choice.isOpen);
    };
    const askedOnce = sitAndBeAsked();
    const pressed = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: true, value: 1 })) };
    Object.defineProperty(a, 'pad', { configurable: true, get: () => pressed });
    adv(0.1, REST);
    delete a.pad;
    check('a gamepad can answer the next door', askedOnce && !a.choice.isOpen, askedOnce);

    const askedAgain = sitAndBeAsked();
    a.stroll.stop();
    check('whoever is called away leaves no question behind', askedAgain && !a.choice.isOpen && !outhouse.visit.isSitting, askedAgain);

    const row = stopAt('outhouse', 'poldu');
    a.breakables.bringDown(row.things[1].piece, { x: 0, z: 0, vx: 5, vz: 0 });
    adv(1, REST);
    check('nobody is asked in when a door is down', !yards.deed);
    honk(0.3);
    check('and only the doors that stand answer the roll call', /^Two doors/.test(english()), english());

    stopAt('kennel', 'lepa');
    a.breakables.bringDown(spotOf('kennel', 'lepa').things[0].piece, { x: 0, z: 0, vx: 5, vz: 0 });
    adv(0.5, REST);
    check('no boots stay behind when the kennel is gone', !kennel.boots.visible);

    anew();
    outhouse.leaveFree(2);
    const kept = JSON.parse(JSON.stringify(yards.save()));
    outhouse.leaveFree(0);
    yards.restore(kept);
    check('a saved evening keeps the same door free', outhouse.free === 2, outhouse.free);
    check('nothing sings on its own', !hive.singing);
    return out;
  });
  for (const line of lines) console.log(line);
};
