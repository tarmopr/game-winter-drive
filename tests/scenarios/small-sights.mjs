import { setup } from '../helpers.mjs';

// A stone that somebody else comes to lift, and a well that is a sauna.
const beginEvening = async (page) => {
  await setup(page, { hud: true, drive: false });
  await page.evaluate(async () => {
    const a = harmakyla;
    a.begin();
    a.wildlife.wait = 1e9;
    a.passenger.onHonk = () => {};
    const { sewn } = await import('/js/tailor.js');
    const { giant: G, boilingWell: W } = a.stories;
    sewn(G.giant.root);
    Object.assign(globalThis, { a, G, W, P: a.physics, stone: a.giantsStone, well: a.witchesWell, found: a.surprises.found });
    globalThis.said = () => document.querySelector('#say-en').textContent;
    globalThis.button = () => { const deed = document.getElementById('deed'); return deed.classList.contains('on') ? deed.querySelector('small').textContent : null; };
    globalThis.hush = () => { a.game.messageUntil = 0; };
    globalThis.waitFor = (isTrue, seconds = 40) => { for (let t = 0; t < seconds && !isTrue(); t += 0.1) adv(0.1); return Boolean(isTrue()); };
    globalThis.goFar = () => { at(0, 430); hush(); adv(0.5); };
    globalThis.stopAt = (place, x, z, y = 0) => { const from = place.at(x, 0, z), to = place.at(0, 0, 0); a.placeCar(from.x, from.z, Math.atan2(to.x - from.x, to.z - from.z) + y); hush(); };
    globalThis.press = (says) => waitFor(() => { hush(); return button() === says; }, 25) && (a.deeds.do(), adv(0.1), true);
    globalThis.atStone = () => { goFar(); G.reset(); for (const find of ['stone carrier', 'early cock']) { found.delete(find); a.album.found.delete(find); } stopAt(stone, 0, 13); };
    globalThis.untilHeld = () => press("I'll try anyway") && waitFor(() => G.isListening, 60);
    globalThis.atWell = () => { goFar(); W.reset(); for (const find of ['boiling well', 'car in the sauna']) { found.delete(find); a.album.found.delete(find); } stopAt(well, -3, 9); };
    globalThis.boil = () => { for (let i = 0; i < 3; i++) if (!press('Throw some water on')) return false; return waitFor(() => W.isOver, 30); };
  });
};

export default async (page) => {
  await beginEvening(page);
  const check = async (name, test) => { const ok = await page.evaluate(test); console.log(`SIGHTS ${ok === true ? 'ok' : 'BAD'} ${name} ${ok === true ? '' : JSON.stringify(ok)}`); };

  await check('whoever stops reads the sign', () => { atStone(); return waitFor(() => said().startsWith('There is a stone'), 5); });
  await check('nobody has to lift it from the forest side', () => { stopAt(stone, 0, -8); adv(0.5); return button() === null || button(); });
  await check('the stone is solid', () => { const from = stone.at(0, 0, 11), to = stone.at(0, 0, 0); a.placeCar(from.x, from.z, Math.atan2(to.x - from.x, to.z - from.z)); let least = 99; for (let t = 0; t < 4; t += 0.1) { adv(0.1, { steer: 0, throttle: 1, brake: 0, look: 0 }); least = Math.min(least, G.distance); } return least > 1.5 || least; });
  await check('somebody comes, lifts it and holds it', () => { atStone(); return untilHeld() && found.has('stone carrier') && stone.carried.visible && stone.beneath.visible && !stone.lying.visible && G.giant.root.visible; });
  await check('the stone lies in the apron and not in the air', () => { adv(1); const up = stone.carried.position.y - stone.place.position.y; return (up > 6 && up < 11) || up; });
  await check('left alone a cock crows, and the stone falls where it was', () => waitFor(() => G.isOver, 60) && stone.isLying && !found.has('early cock') && !stone.carried.visible && !stone.beneath.visible);
  await check('he runs home', () => waitFor(() => !G.act, 20) && !G.giant.root.visible);
  await check('nobody comes twice in one evening', () => press("I'll try anyway") && !G.act && said().includes('nobody comes') && (adv(6), hush(), adv(0.2), button() === null));
  await check('a horn is as good as a cock', () => { atStone(); if (!untilHeld()) return 'not held'; a.honk(); return waitFor(() => found.has('early cock'), 8) && waitFor(() => !G.act, 30) && said().includes('taken for a cock'); });
  await check('whoever drives away leaves everything as it was', () => { atStone(); if (!untilHeld()) return 'not held'; goFar(); return stone.isLying && !G.act && !G.giant.root.visible && !G.isOver && !G.talk.isGoing; });
  await check('and may try again, and a horn before he holds it is only hushed', () => { stopAt(stone, 0, 13); if (!press("I'll try anyway") || !waitFor(() => G.giant.root.visible, 20)) return 'nobody came'; a.honk(); return waitFor(() => said().includes('Hush!'), 3) && waitFor(() => G.isListening, 60) && G.cock === null; });
  await check('his next visit has other words', () => { G.memory.visits = 1; atStone(); return press("I'll try anyway") && waitFor(() => said().includes('from the back again'), 40); });

  await check('the words of a broken sign stay away', () => { const { post, words } = stone; post.isBroken = true; post.body.beGone(); adv(0.2); const areGone = !words.visible; post.isBroken = false; post.body.standUp(); return areGone; });
  await check('every sign that breaks takes its words along', async () => { const { breakables } = await import('/js/colliders.js'); return breakables.every(({ kind, body }) => kind !== 'sign' || body.signs.length > 0); });

  await check('the well can be heard', () => { atWell(); return waitFor(() => said().startsWith('The well is steaming'), 6); });
  await check('a horn has to wait for its turn', () => { hush(); a.honk(); return waitFor(() => said().includes('Wait for your turn'), 3); });
  await check('it says so only as often as it has words for', () => { const isIts = () => { waitFor(() => !W.talk.isGoing, 20); return W.hearHorn(); }; return isIts() && !isIts(); });
  await check('three buckets, and it boils over', () => { atWell(); return boil() && found.has('boiling well'); });
  await check('the water comes as far as the lane', () => waitFor(() => well.depthAt(P) > 0.1, 12) || well.depthAt(P));
  await check('the car gets its sauna', () => waitFor(() => found.has('car in the sauna'), 20));
  await check('the water goes again, and nothing is offered any more', () => waitFor(() => !W.act, 100) && !well.wet.visible && well.hatch.rotation.x > -0.2 && !W.deed);
  await check('whoever drives off in the flood finds a meadow', () => { atWell(); boil(); adv(8); goFar(); return !well.wet.visible && !W.act; });
  await check('a new evening in the flood begins with a meadow', () => { atWell(); boil(); adv(8); W.reset(); return !well.wet.visible && well.hatch.rotation.x > -0.2; });
  await check('two buckets are remembered over a stop elsewhere', () => { atWell(); press('Throw some water on'); adv(1); waitFor(() => !W.act); goFar(); stopAt(well, -3, 9); return W.buckets === 1 && press('Throw some water on') && waitFor(() => said().includes('last century'), 10); });
  await check('a bucket that nobody waited for is none', () => { atWell(); press('Throw some water on'); adv(0.5); goFar(); return !W.act && W.buckets === 0 && well.open === 0; });
  await check('whoever leaves during the last bucket may throw it again', () => { atWell(); for (let i = 0; i < 3; i++) press('Throw some water on'); adv(1); goFar(); if (W.isOver) return 'too late'; stopAt(well, -3, 9); return press('Throw some water on') && waitFor(() => W.isOver, 30); });
  await check('a reload in the flood finds a meadow, and the well at rest', () => { W.restore(JSON.parse(JSON.stringify(W.save()))); W.dryUp(); return W.isOver && !well.wet.visible && !W.deed; });
};
