import { setup } from '../helpers.mjs';

// Tiiu by the road at New Year: when she comes, the tin, the shadows and what they mean, and every way to leave in the middle of it.
export default async (page, shot) => {
  const say = (name, ok, extra = '') => console.log(`LUCK ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await setup(page, { hud: true, drive: false });
  await page.evaluate(async () => {
    const a = harmakyla;
    a.begin();
    a.wildlife.wait = 1e9;
    const { houses } = await import('/js/layout.js');
    globalThis.FORTUNES = (await import('/js/fortunes.js')).FORTUNES;
    globalThis.oja = houses.find(({ id }) => id === 'oja');
    globalThis.said = () => document.querySelector('#say-en').textContent;
    globalThis.hush = () => { a.game.messageUntil = 0; };
    globalThis.waitFor = (isTrue, seconds = 40) => { for (let t = 0; t < seconds && !isTrue(); t += 0.1) adv(0.1); return isTrue(); };
    globalThis.celebrate = () => { a.stories.calendar.celebrate('naarid'); globalThis.L = a.stories.calendar.visitors.get('pouring-luck'); globalThis.goat = a.stories.calendar.visitors.get('naarid'); };
    globalThis.stopThere = () => { const { position: { x, z }, rotation: { y } } = L.root; a.placeCar(x + Math.sin(y) * 3.9, z + Math.cos(y) * 3.9, y + Math.PI / 2); hush(); };
    globalThis.driveOff = () => adv(4, { steer: 0, throttle: 1, brake: 0, handbrake: false, look: 0 });
    globalThis.answers = () => [...document.querySelectorAll('#choice small')].map(({ textContent }) => textContent);
    globalThis.pick = (index) => { a.choice.pick(index); return waitFor(() => a.choice.isOpen || L.state === 'content'); };
    globalThis.isSolid = () => a.physics.grid.near(L.body.x, L.body.z).includes(L.body);
    celebrate();
    a.game.delivered.add('kase');
    at(0, 300);
  });

  say('she stays at home as long as she is waiting for a delivery', await page.evaluate(() => { adv(1.5); return !L.root.visible && goat.root.visible; }));
  say('then she stands by the road, away from the goat', await page.evaluate(() => {
    harmakyla.game.delivered.add('oja');
    at(0, 300);
    adv(1);
    return L.state === 'waiting' && L.root.position.distanceTo(goat.root.position) > 45;
  }));
  say('a note hangs on her door', await page.evaluate(() => /teeth with me/.test(harmakyla.surprises.noteOnDoorOf(oja)?.[1])));
  say('she is solid', await page.evaluate(() => isSolid()));
  say('she takes a horn for a knock', await page.evaluate(() => {
    const { position: { x, z }, rotation: { y } } = L.root;
    harmakyla.placeCar(x + Math.sin(y) * 3.9 + Math.cos(y) * 18, z + Math.cos(y) * 3.9 - Math.sin(y) * 18, y + Math.PI / 2);
    adv(0.1);
    hush();
    harmakyla.honk();
    return /somebody knock/.test(said());
  }), await page.evaluate(() => said()));
  say('she asks for whom', await page.evaluate(() => { stopThere(); return waitFor(() => harmakyla.choice.isOpen) && answers().join() === 'For me,For Muri,For the car'; }));
  await shot('asks');

  say('whoever drives off in the middle of it is not held up', await page.evaluate(() => {
    harmakyla.choice.pick(0);
    waitFor(() => L.since > 2);
    driveOff();
    return L.state === 'waiting' && L.since === null && !L.corner.lump && !harmakyla.choice.isOpen && L.attraction === null;
  }));
  say('however often that happens', await page.evaluate(() => {
    for (let i = 0; i < 8; i++) {
      stopThere();
      if (!waitFor(() => harmakyla.choice.isOpen) || answers().length !== 3) return false;
      harmakyla.choice.pick(0);
      waitFor(() => L.since > 1);
      driveOff();
    }
    return L.state === 'waiting' && L.fortunes.length === FORTUNES.length;
  }));
  say('and may come back', await page.evaluate(() => { stopThere(); return waitFor(() => harmakyla.choice.isOpen) && answers().length === 3; }));

  say('a look into the boot does not end the question', await page.evaluate(() => {
    harmakyla.choice.close();
    adv(0.2);
    return answers().length === 3 && /Who shall we pour for/.test(said());
  }));
  say('she is not on the bus meanwhile', await page.evaluate(() => harmakyla.stories.calendar.out.includes('oja')));
  say('her hand goes into the water, and the lump comes out of it', await page.evaluate(() => {
    harmakyla.choice.pick(0);
    waitFor(() => L.since > 4.5);
    const { tiiu } = L.corner;
    const palm = tiiu.arms[0].elbow.localToWorld(tiiu.palmPoint(L.root.position.clone().set(0, 0, 0)));
    const water = L.corner.waterAt;
    const isIn = Math.hypot(palm.x - water.x, palm.z - water.z) < 0.12 && Math.abs(palm.y - water.y) < 0.05;
    const isHidden = !L.corner.lump.visible;
    L.question.withdraw();
    L.talk.stop();
    L.startOver();
    L.corner.forget();
    L.state = 'waiting';
    return isIn && isHidden;
  }));

  for (const [i, name] of ['ship', 'antlers', 'piglet', 'pike', 'key', 'bell'].entries()) {
    const report = await page.evaluate(async (i) => {
      if (!harmakyla.choice.isOpen) {
        L.startOver();
        L.state = 'waiting';
        stopThere();
        waitFor(() => harmakyla.choice.isOpen);
      }
      L.fortunes.push(FORTUNES[i]);
      harmakyla.choice.pick(0);
      waitFor(() => harmakyla.choice.isOpen);
      const { position } = L.corner.shadow.geometry.attributes;
      const p = L.root.position.clone();
      const range = { left: 9, right: -9, bottom: 9, top: -9 };
      for (let k = 0; k < position.count; k++) {
        p.fromBufferAttribute(position, k).applyMatrix4(L.corner.shadow.matrix);
        Object.assign(range, { left: Math.min(range.left, p.x), right: Math.max(range.right, p.x), bottom: Math.min(range.bottom, p.y), top: Math.max(range.top, p.y) });
      }
      const sheet = Object.assign(document.createElement('canvas'), { width: 160, height: 160 }).getContext('2d', { willReadFrequently: true });
      const { array } = L.corner.shadow.geometry.index;
      const { count } = L.corner.shadow.geometry.userData.levels[0];
      const onSheet = (k) => { p.fromBufferAttribute(position, array[k]); return [(p.x + 1.4) * 57, (p.y + 1.4) * 57]; };
      for (let k = 0; k < count; k += 3) {
        sheet.beginPath();
        for (let c = 0; c < 3; c++) sheet.lineTo(...onSheet(k + c));
        sheet.closePath();
        sheet.fill();
        sheet.stroke();
      }
      const isDark = sheet.getImageData(0, 0, 160, 160).data.filter((_, k) => k % 4 === 3).map((alpha) => (alpha > 128 ? 1 : 0));
      const all = isDark.reduce((sum, dark) => sum + dark);
      const pile = [isDark.indexOf(1)];
      let together = 0;
      while (pile.length) {
        const k = pile.pop();
        if (!isDark[k]) continue;
        isDark[k] = 0;
        together++;
        pile.push(k + 1, k - 1, k + 160, k - 160);
      }
      harmakyla.render();
      return { isOnePiece: together > all * 0.995, range: Object.values(range).map((v) => +v.toFixed(2)), asks: answers().join() === FORTUNES[i].seen.map(({ as }) => as[1]).join() };
    }, i);
    const [left, right, bottom, top] = report.range;
    say(`the shadow of the ${name} is large, in one piece and stays on the sheet`, report.asks && report.isOnePiece && left > 0.02 && right < 1.40 && bottom > 0.98 && top < 1.95 && Math.max(right - left, top - bottom) > 0.45, report.range.join(' '));
    await shot(name);
    if (i === 0) say('what one sees in it decides the year', await page.evaluate(() => { harmakyla.choice.pick(1); adv(0.2); return /Leida is waiting/.test(said()) && harmakyla.surprises.found.has('poured luck'); }));
    await page.evaluate(() => { if (harmakyla.choice.isOpen) harmakyla.choice.pick(0); L.question.withdraw(); L.talk.stop(); });
  }

  say('she does not take every answer', await page.evaluate(() => {
    L.startOver();
    L.state = 'waiting';
    stopThere();
    waitFor(() => harmakyla.choice.isOpen);
    L.fortunes.push(FORTUNES[4]);
    pick(0);
    pick(2);
    const isAskedAgain = answers().join() === 'A key,A bottle opener' && !L.served.size;
    pick(0);
    L.question.withdraw();
    return isAskedAgain && L.served.size === 1;
  }));

  say('there is tin for three, and then no more', await page.evaluate(() => {
    L.startOver();
    L.state = 'waiting';
    stopThere();
    waitFor(() => harmakyla.choice.isOpen);
    L.fortunes.push(FORTUNES[0], FORTUNES[1], FORTUNES[2]);
    pick(0);
    pick(2);
    const left = answers().join();
    pick(1);
    pick(0);
    pick(0);
    pick(1);
    return left === 'For Muri,For the car,That will do' && L.state === 'content' && !L.corner.moltenInLadle.visible && /tin is gone/.test(said()) && harmakyla.surprises.found.has('luck for three');
  }));
  say('she packs up when nobody looks', await page.evaluate(() => { at(0, 800); adv(1); return L.state === 'done' && !L.root.visible && !isSolid() && harmakyla.surprises.noteOnDoorOf(oja) === null; }));
  say('a saved evening remembers that', await page.evaluate(() => {
    const { calendar } = harmakyla.stories;
    const saved = JSON.parse(JSON.stringify(calendar.save()));
    calendar.reset();
    const isFresh = L.state === 'away';
    calendar.restore(saved);
    return isFresh && L.state === 'done' && !L.out.length && 'isDone' in saved.naarid;
  }));
  say('the same holiday picked again is not built twice', await page.evaluate(() => {
    const { lamps } = harmakyla.post;
    const [before, first] = [lamps.length, L];
    celebrate();
    return lamps.length === before && L === first && L.state === 'away';
  }));
  say('a new evening in the middle of a question', await page.evaluate(() => {
    harmakyla.stories.calendar.reset();
    at(0, 300);
    adv(1);
    stopThere();
    waitFor(() => harmakyla.choice.isOpen);
    harmakyla.stories.calendar.reset();
    adv(0.2);
    return !harmakyla.choice.isOpen && L.attraction === null && (!L.root.visible || L.distance > 90);
  }));
};
