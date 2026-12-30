import { setup } from '../helpers.mjs';

// The walk from the car to the door, and Santa going into the pub.
export default async (page, shot) => {
  await setup(page, { hud: true });
  const say = (name, ok, extra = '') => console.log(`FOOT ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await page.evaluate(() => {
    globalThis.a = harmakyla;
    globalThis.until = (isTrue, most = 30) => {
      for (let i = 0; i < most * 20 && !isTrue(); i++) adv(0.05);
      return isTrue();
    };
    globalThis.stopAt = ({ x, z }, yaw = 0.4) => {
      a.physics.placeAt(x, z, yaw);
      adv(0.2);
    };
  });
  for (const name of ['pub', 'saunaVisit']) {
    const walk = await page.evaluate((name) => {
      const venue = a.stories[name];
      venue.entered = 0;
      venue.goIn = () => venue.entered++;
      stopAt(venue.house.gate);
      const cab = a.car.occupants.cab;
      venue.walkIn();
      const starts = a.stroll.isGoing && !cab.visible && a.stroll.muri.root.visible;
      const from = a.clock ?? a.time;
      adv(1.6);
      a.render();
      const { x, z } = a.physics;
      const isLeftAlone = a.deeds.atHand === null;
      until(() => !a.stroll.isGoing, 8);
      return { starts, isLeftAlone, seconds: a.time - from, entered: venue.entered, isBack: cab.visible && !a.stroll.hero.root.visible, stayed: Math.hypot(a.physics.x - x, a.physics.z - z) < 0.05 };
    }, name);
    say(`${name}: walks in`, walk.starts && walk.entered === 1 && walk.isBack && walk.seconds < 4.5, JSON.stringify(walk));
    say(`${name}: the car waits and nothing else is offered`, walk.stayed && walk.isLeftAlone);
  }
  await page.evaluate(() => a.stories.pub.walkIn());
  await page.keyboard.press('KeyH');
  const honks = await page.evaluate(() => a.stroll.isGoing);
  await page.keyboard.press('Enter');
  say('Enter skips the walk', honks && (await page.evaluate(() => !a.stroll.isGoing && a.stories.pub.entered === 2)));
  say('a new evening ends a walk', await page.evaluate(() => { a.stories.pub.walkIn(); a.stroll.stop(); return !a.stroll.isGoing && a.car.occupants.cab.visible && a.stories.pub.entered === 2; }));

  const interrupted = await page.evaluate(() => {
    const { pub } = a.stories;
    pub.walkIn();
    adv(0.5);
    document.querySelector('#muri-drives').click();
    const muriOnly = a.chauffeur.isDriving && !a.stroll.isGoing;
    a.chauffeur.handBack();
    stopAt(pub.house.gate);
    pub.walkIn();
    adv(0.5);
    a.openGarage();
    a.canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1 }));
    return { muriOnly, atHome: !a.stroll.isGoing, entered: pub.entered };
  });
  await page.waitForFunction(() => harmakyla.indoors.room && !harmakyla.indoors.isMoving, null, { timeout: 60000 });
  await page.evaluate(() => harmakyla.garageVisit.goOut());
  await page.waitForFunction(() => !harmakyla.indoors.isAway && !harmakyla.indoors.isMoving, null, { timeout: 30000 });
  say('Muri at the wheel or a look into the garage ends the walk', interrupted.muriOnly && interrupted.atHome && interrupted.entered === 2 && (await page.evaluate(() => !document.body.classList.contains('in-garage'))), JSON.stringify(interrupted));

  say('Santa leaves for the pub', await page.evaluate(() => {
    const { santa } = a.stories;
    a.choice.close();
    a.game.messageUntil = 0;
    a.physics.placeAt(150, 0, 0);
    santa.climbIn();
    until(() => !a.game.isTalking);
    stopAt(a.stories.pub.house.gate);
    return until(() => santa.state === 'enteringPub', 15) && a.surprises.found.has('santa at the pub') && santa.hasBells;
  }));
  await page.evaluate(() => { adv(1); a.render(); });
  await shot('thanks');
  const isIn = await page.evaluate(() => { until(() => a.stories.santa.isOnRoad && a.stories.pastor.pubDoor.wanted > 0, 20); adv(0.5); a.render(); return true; });
  await shot('door');
  say('and through the door', isIn && (await page.evaluate(() => until(() => a.stories.santa.isAtPub, 20) && !a.stories.santa.isOnRoad)));
};
