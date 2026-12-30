import { setup } from '../helpers.mjs';

// Three doughnuts with somebody in the back: out, two minutes of fresh air, and in again.
export default async (page, shot) => {
  await setup(page, { hud: true });
  const say = (name, ok, extra = '') => console.log(`QUEASY ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await page.evaluate(async () => {
    globalThis.a = harmakyla;
    globalThis.Q = a.stories.queasy;
    globalThis.RINK = (await import('/js/layout.js')).RINK;
    document.querySelector('#title').style.display = 'none';
    a.nightSky.shootStar(1e9);
    a.nightSky.lightsIn = 1e9;
    a.wildlife.wait = 1e9;
    globalThis.STAY = { steer: 0, throttle: 0, get brake() { return a.physics.speed > 1 ? 1 : 0; }, handbrake: true, look: 0 };
    globalThis.until = (is, most, input = STAY) => {
      let t = 0;
      while (!is() && t < most) {
        adv(0.1, input);
        t += 0.1;
      }
      return is();
    };
    globalThis.spin = (turns) => {
      a.physics.placeAt(RINK.x, RINK.z, 0.5);
      a.chase.snap(a.physics, a.physics.snapshot());
      a.game.messageUntil = 0;
      return until(() => a.doughnuts.count >= turns, 25, { steer: 1, throttle: 1, brake: 0, handbrake: false, look: 0 });
    };
    globalThis.aboard = {
      santa: () => a.stories.santa.climbIn(),
      pastor: () => a.stories.pastor.sitDown(),
      arvo: () => a.stories.busStop.ride.sitDown(),
      singers: () => { a.evenings.start(a.evenings.named('singers')); ['kase', 'tamme', 'saare', 'oja', 'korterid', 'pihla'].forEach((id) => a.evenings.party.board(id)); },
    };
    globalThis.fresh = () => { a.newRound?.(); a.game.begin(); };
  });

  await page.evaluate(() => { aboard.pastor(); spin(2); until(() => Math.hypot(a.physics.vx, a.physics.vz) < 0.3, 9); adv(3, STAY); });
  say('two doughnuts are fine', await page.evaluate(() => Q.state === 'fine' && a.stories.pastor.isAboard));

  await page.evaluate(() => { spin(3); adv(0.3); });
  say('three are too many', await page.evaluate(() => Q.state === 'holdingOn'));
  await page.evaluate(() => until(() => Q.state === 'hurrying', 9) && adv(0.5, STAY));
  await page.evaluate(() => a.render());
  await shot('hurry');
  say('out as soon as the car stands', await page.evaluate(() => !a.stories.pastor.isAboard && !a.stories.pastor.seated.root.visible && a.stories.pastor.root.visible && a.isCarFull));
  await page.evaluate(() => { until(() => Q.state === 'sick', 9); adv(0.9, STAY); a.render(); });
  await shot('sick');
  await page.evaluate(() => { adv(1.2, STAY); a.render(); });
  await shot('sick2');
  await page.evaluate(() => { adv(2.3, STAY); a.render(); });
  await shot('wipe');
  await page.evaluate(() => { adv(0.9, STAY); a.render(); });
  await shot('kick');
  say('says what it was like, with a picture for the album', await page.evaluate(() => until(() => a.surprises.found.has('queasy'), 12) && document.getElementById('say').textContent.includes('Joona')));
  await page.evaluate(() => { adv(2, STAY); a.render(); });
  await shot('knees');
  await page.evaluate(() => { adv(30, STAY); a.render(); });
  await shot('offended');
  say('does not come back before two minutes are over', await page.evaluate(() => !until(() => Q.state !== 'recovering', 85) && Q.refusals > 2), await page.evaluate(() => `refused ${Q.refusals}`));
  say('a horn does not help', await page.evaluate(() => { a.game.messageUntil = 0; adv(0.1, STAY); const before = Q.refusals; a.honk(); return Q.refusals === before + 1; }));
  say('a kohuke does not help either', await page.evaluate(() => { a.purse.add('kohuke'); a.game.messageUntil = 0; adv(0.1, STAY); const has = Q.deed?.says[0]; Q.deed?.does(); return has === 'Paku kohukest' && a.purse.take('kohuke'); }));
  say('then gets in again', await page.evaluate(() => until(() => a.stories.pastor.isAboard, 45) && a.stories.pastor.seated.root.visible && Q.state === 'fine' && !Q.keepsSeat));

  say('a passenger left behind waits, and is saved in the car', await page.evaluate(() => {
    spin(3);
    until(() => Q.state === 'recovering', 30);
    const saved = a.stories.pastor.save().state;
    at(0, 10);
    adv(125);
    const waits = Q.state === 'ready';
    a.physics.placeAt(RINK.x, RINK.z, 1);
    return saved === 'aboard' && waits && until(() => a.stories.pastor.isAboard, 60);
  }));
  await page.evaluate(() => a.stories.pastor.leave());

  for (const [who, host] of [['santa', () => a.stories.santa], ['arvo', () => a.stories.busStop.ride], ['singers', () => a.evenings.party]]) {
    const ok = await page.evaluate(([who, host]) => {
      a.game.messageUntil = 0;
      globalThis.host = eval(host)();
      aboard[who]();
      globalThis.host = eval(host)();
      spin(3);
      until(() => Q.state === 'sick', 20);
      adv(1, STAY);
      a.render();
      return Q.host === globalThis.host && globalThis.host.isUnwell && !globalThis.host.isAboard;
    }, [who, host.toString()]);
    say(`${who} gets out too`, ok);
    await shot(who);
    if (who === 'singers') {
      say('nobody misses the concert', await page.evaluate(() => { const left = host.aboard.length; a.evenings.delivered(a.evenings.evening.lastStop); adv(0.1, STAY); return left === 5 && host.aboard.length === 6 && Q.state === 'fine'; }));
      continue;
    }
    say(`${who} gets in again`, await page.evaluate(() => until(() => globalThis.host.isAboard, 150)));
    await page.evaluate((who) => { if (who === 'santa') a.stories.santa.reset(); else a.stories.busStop.ride.reset(); }, who);
  }
  say('a new round starts without a patient', await page.evaluate(() => { a.toTitle?.(); Q.reset(); return !Q.keepsSeat && !Q.spill.visible; }));
};
