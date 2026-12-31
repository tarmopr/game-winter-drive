import { setup } from '../helpers.mjs';

export default async (page) => {
  const say = (name, ok, extra = '') => console.log(`PACE ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await setup(page, { traffic: true });

  const paces = await page.evaluate(async () => {
    const { Pacer } = await import('/js/pacing.js');
    // Calls come up to a millisecond early or late. The first second is there to get to know the screen.
    const gapsOn = (perSecond, battery) => {
      const pacer = new Pacer(battery);
      const drawn = Array.from({ length: perSecond * 11 }, (_, i) => (i * 1000) / perSecond + Math.sin(i * 7.3)).filter((now) => pacer.isDue(now) && now > 1000);
      const gaps = drawn.slice(1).map((now, i) => now - drawn[i]);
      return { perSecond: Math.round(gaps.length / 10), uneven: Math.max(...gaps) - Math.min(...gaps), expects: Math.round(1000 / pacer.smoothGap) };
    };
    const slowsDown = () => {
      const pacer = new Pacer('normal');
      for (let i = 0; i < 200; i++) pacer.isDue((i * 1000) / 90);
      return Array.from({ length: 600 }, (_, i) => 2300 + (i * 1000) / 60 + Math.sin(i * 7.3) / 2).filter((now) => pacer.isDue(now)).length / 10;
    };
    return { dropsToSixty: slowsDown(), sixty: gapsOn(60, 'normal'), fast: gapsOn(120, 'normal'), ninety: gapsOn(90, 'normal'), seventyFive: gapsOn(75, 'normal'), veryFast: gapsOn(144, 'normal'), saving: gapsOn(120, 'save'), savingOnSixty: gapsOn(60, 'save') };
  });
  const isEven = ({ perSecond, uneven, expects }, wanted) => Math.abs(perSecond - wanted) <= 1 && Math.abs(expects - wanted) <= 3 && uneven < 4.1;
  say('a phone with 60 pictures a second gets them all', isEven(paces.sixty, 60), JSON.stringify(paces.sixty));
  say('a phone with 120 pictures a second gets 60, evenly', isEven(paces.fast, 60), JSON.stringify(paces.fast));
  say('a phone with 90 gets 45, evenly', isEven(paces.ninety, 45), JSON.stringify(paces.ninety));
  say('one with 75 gets them all, one with 144 every second one', isEven(paces.seventyFive, 75) && isEven(paces.veryFast, 72), JSON.stringify([paces.seventyFive, paces.veryFast]));
  say('a phone that drops from 90 to 60 on its own gets 60', paces.dropsToSixty > 59, paces.dropsToSixty);
  say('saving battery means 30, evenly, on any phone', isEven(paces.saving, 30) && isEven(paces.savingOnSixty, 30), JSON.stringify([paces.saving, paces.savingOnSixty]));

  const guided = await page.evaluate(async () => {
    const { ResolutionGuide } = await import('/js/resolution.js');
    const drive = (frameAt, minutes, smoothGap = 1000 / 60) => {
      const guide = new ResolutionGuide();
      let [scale, softest, clock, changes] = [1, 1, 0, 0];
      while (clock < minutes * 60000) {
        const frame = frameAt({ scale, trees: guide.treeDetail, minute: clock / 60000 });
        clock += frame.elapsed;
        const next = guide.scaleAfter({ ...frame, smoothGap }, scale);
        if (next !== scale) changes++;
        scale = next;
        softest = Math.min(softest, scale);
      }
      return { scale, softest, trees: guide.treeDetail, changes };
    };
    const drawn = (milliseconds) => ({ elapsed: Math.max(1000 / 60, milliseconds), thinking: 7 });
    return {
      smooth: drive(() => drawn(12), 5),
      treesAreEnough: drive(({ trees }) => drawn(trees < 1 ? 15 : 20), 5),
      busyProcessor: drive(() => ({ elapsed: 33.4, thinking: 20 }), 5),
      capped: drive(() => ({ elapsed: 33.4, thinking: 7 }), 30),
      hitches: drive(({ minute }) => ((minute * 60) % 2 < 1 / 60 ? { elapsed: 150, thinking: 140 } : drawn(12)), 5),
      oneBadSecond: drive(({ minute }) => (minute > 1 && minute < 1 + 1 / 60 ? { elapsed: 40, thinking: 30 } : drawn(12)), 5),
      badStart: drive(({ minute }) => (minute < 0.1 ? { elapsed: 40, thinking: 30 } : drawn(12)), 5),
      saving: drive(() => ({ elapsed: 33.4, thinking: 12 }), 5, 1000 / 30),
      weakChip: drive(({ scale }) => drawn(60 * scale * scale), 5),
      warmsUp: drive(({ scale, minute }) => drawn(minute < 4 ? 14 : 24 * scale * scale), 9),
    };
  });
  const isUntouched = ({ scale, softest, trees }) => scale === 1 && softest === 1 && trees === 1;
  say('a smooth drive stays sharp', isUntouched(guided.smooth), JSON.stringify(guided.smooth));
  say('a short pause now and then costs no sharpness', isUntouched(guided.hitches), JSON.stringify(guided.hitches));
  say('neither does one bad second', isUntouched(guided.oneBadSecond), JSON.stringify(guided.oneBadSecond));
  say('after a bad start the full trees come back', guided.badStart.scale === 1 && guided.badStart.trees === 1, JSON.stringify(guided.badStart));
  say('trees get simpler before the picture gets soft', guided.treesAreEnough.softest === 1 && guided.treesAreEnough.trees < 1, JSON.stringify(guided.treesAreEnough));
  say('no softer picture for a processor that is behind', guided.busyProcessor.softest === 1, JSON.stringify(guided.busyProcessor));
  say('a phone that never gives more than 30 stays sharp, and is hardly ever tried again', guided.capped.scale === 1 && guided.capped.changes <= 10, JSON.stringify(guided.capped));
  say('saving battery is not taken for being slow', isUntouched(guided.saving), JSON.stringify(guided.saving));
  say('even a weak chip keeps a readable picture', guided.weakChip.softest >= 0.7, JSON.stringify(guided.weakChip));
  say('a phone that gets warm on the way still gets help', guided.warmsUp.scale < 1, JSON.stringify(guided.warmsUp));

  const places = await page.evaluate(() => {
    const { scene } = harmakyla;
    const Matrix = scene.matrix.constructor;
    const wrongPlaces = () => {
      let wrong = 0;
      scene.traverseVisible((thing) => {
        if (thing === scene) return;
        const own = thing.matrixAutoUpdate ? new Matrix().compose(thing.position, thing.quaternion, thing.scale) : thing.matrix;
        const right = own.clone().premultiply(thing.parent.matrixWorld);
        if (right.elements.some((value, i) => Math.abs(value - thing.matrixWorld.elements[i]) > 1e-4)) wrong++;
      });
      return wrong;
    };
    const counts = [];
    for (const [road, index] of [[0, 40], [0, 200], [1, 20], [0, 440]]) {
      at(road, index);
      autopilot(2, road, 11);
      harmakyla.render();
      counts.push(wrongPlaces());
    }
    const { root } = harmakyla.car;
    const Group = root.constructor;
    const [outer, inner, still] = [new Group(), new Group(), new Group()];
    still.matrixAutoUpdate = false;
    scene.add(outer.add(inner.add(still)));
    harmakyla.render();
    inner.visible = false;
    outer.position.x = 5;
    harmakyla.render();
    inner.visible = true;
    harmakyla.render();
    outer.removeFromParent();
    return { counts, appearsAt: still.matrixWorld.elements[12] };
  });
  say('everything seen stands where it belongs', places.counts.every((wrong) => wrong === 0), places.counts.join());
  say('what was hidden while it moved appears in its new place', places.appearsAt === 5, places.appearsAt);
  say('the graphics chip has nothing to complain about', await page.evaluate(() => harmakyla.renderer.getContext().getError()) === 0);
};
