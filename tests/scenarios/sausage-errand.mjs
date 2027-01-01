import { setup } from '../helpers.mjs';

// The evening when the postman is sent for the sausage bender: what he carries about, his question, the long look, both ways out of it, and what he says beside the pot.
export default async (page, shot) => {
  const say = (name, ok) => console.log(`ERRAND ${ok === true ? 'ok' : 'BAD'} ${name} ${ok === true ? '' : JSON.stringify(ok)}`);
  await setup(page, { hud: true, drive: false, travellers: true });
  await page.evaluate(async () => {
    const a = harmakyla;
    const { houses } = await import('/js/layout.js');
    const { sausages: pot, postman } = a.stories;
    Object.assign(globalThis, { a, pot, postman, errand: pot.errand, found: a.surprises.found, heard: [] });
    a.begin();
    a.setHalted(false);
    a.wildlife.wait = 1e9;
    a.nightSky.shootStar(1e9);
    a.hints.update = () => {};
    a.stories.toomas.times = 9;
    a.stories.kaljusRide.update = () => {};
    a.evenings.evening.aboard = [];
    a.game.delivered.add('kase');
    const tell = a.game.say.bind(a.game);
    a.game.say = (estonian, english, ...rest) => { heard.push(english); tell(estonian, english, ...rest); };
    globalThis.hasHeard = (words) => heard.some((line) => line.includes(words));
    const keepHome = () => { for (const neighbour of a.stories.traffic.neighbours) neighbour.stayAt(neighbour.who.home, Infinity); };
    globalThis.until = (isDone, most = 60) => { for (let i = 0; i < most * 10 && !isDone(); i++) { keepHome(); adv(0.1); } return Boolean(isDone()); };
    globalThis.stopAtLeida = () => { const { yard, yaw } = houses.find(({ id }) => id === 'kuuse'); a.placeCar(yard.x, yard.z, yaw + Math.PI / 2); };
    globalThis.onTheRoad = () => { at(0, 300); while (!postman.waits && postman.distance < 125) { postman.metres += 20; postman.place(); } };
    globalThis.waitFor = (aside = -2.1) => { if (!postman.waits) postman.metres = 38; const { x, z, heading } = postman.spotAt(74, aside); a.placeCar(x, z, heading); };
    globalThis.hangs = (id) => { let parent = pot.tools.models[id].parent; while (parent && parent !== postman.root) parent = parent.parent; return Boolean(parent); };
    globalThis.newEvening = (...known) => {
      pot.reset();
      postman.reset();
      for (const find of ['vorstipaine', 'straight face', 'caught it too']) { found.delete(find); a.album.found.delete(find); }
      for (const find of ['vorstipaine', ...known]) a.album.found.add(find);
      a.purse.things = {};
      onTheRoad();
      pot.comesTonight = true;
      until(() => pot.isThere && errand.stage !== 'sent');
      heard.length = 0;
    };
    globalThis.isAsked = () => errand.question.isOpen && a.choice.isOpen;
    globalThis.beLookedAt = (index) => { waitFor(); until(isAsked); a.choice.pick(index); return until(() => errand.deed); };
    globalThis.atThePot = () => { onTheRoad(); until(() => errand.isBack && pot.guests); stopAtLeida(); return until(() => pot.stage === 'over'); };
  });

  say('whoever knows about the bender is not the one who is sent', await page.evaluate(() => { newEvening(); return (errand.isAsking && hangs('collar') && hangs('rim') && !hangs('brush')) || { stage: errand.stage }; }));
  say('Leida tells who it is this time', await page.evaluate(() => { stopAtLeida(); return (until(() => hasHeard('I have sent the postman')) && until(() => hasHeard('keep a straight face')) && !a.choice.isOpen) || { heard }; }));
  say('he calls from afar, once', await page.evaluate(() => {
    until(() => !pot.talk.isGoing);
    onTheRoad();
    heard.length = 0;
    a.game.messageUntil = 0;
    waitFor();
    return (until(() => hasHeard('official'), 10) && postman.distance > 5 && heard.filter((line) => line.startsWith('“Wait')).length <= 1) || { heard, distance: postman.distance };
  }));
  say('he asks what you have', await page.evaluate(() => (until(isAsked) && a.choice.answers.length === 3 && postman.isStopped) || { heard, answers: a.choice.answers }));
  await shot('asks');
  say('whoever drives off while he asks is asked again', await page.evaluate(() => { onTheRoad(); adv(1); const isQuiet = !a.choice.isOpen && errand.isAsking; waitFor(); return (isQuiet && until(isAsked)) || { isQuiet, stage: errand.stage }; }));
  say('he hangs the brush on his bicycle and looks at you, and there is a way to let it out', await page.evaluate(() => {
    heard.length = 0;
    a.choice.pick(0);
    return (until(() => errand.deed) && hangs('brush') && !hangs('rope') && hasHeard('looks you in the eye') && a.deeds.atHand.says[1] === 'Burst out laughing') || { heard, stage: errand.stage };
  }));
  say('the longer he looks, the nearer he seems, and nobody disturbs him', await page.evaluate(() => {
    const { size } = postman.attraction;
    const isJoking = until(() => hasHeard('Muri is looking out'), 15);
    adv(1);
    const nearer = postman.attraction.size;
    return (isJoking && nearer < size * 0.85 && postman.taker === null && postman.isStopped) || { size, nearer, heard };
  }));
  await shot('looks');
  say('whoever keeps a straight face is believed, and he rides on', await page.evaluate(() => (until(() => found.has('straight face')) && !found.has('caught it too') && until(() => postman.speed > 1) && errand.outcome === 'straight') || { heard, outcome: errand.outcome, speed: postman.speed }));
  say('he does not ask twice, but has other things to say', await page.evaluate(() => {
    postman.talksAgainAt = 0;
    const { x, z, heading } = postman.spotAt(postman.metres + 16, -2.1);
    a.placeCar(x, z, heading);
    heard.length = 0;
    const isTalking = until(() => postman.isTelling, 20);
    return (isTalking && postman.isStopped && postman.distance < 5 && !errand.isAsking && !errand.question.isOpen && errand.stage === 'lent') || { stage: errand.stage, distance: postman.distance, heard };
  }));
  say('the evening can be gone on with on another day', await page.evaluate(() => {
    onTheRoad();
    const before = JSON.parse(JSON.stringify(pot.save()));
    pot.reset();
    const isGone = !['collar', 'rim', 'brush'].some(hangs) && postman.errand === null;
    pot.restore(before);
    return (isGone && errand.outcome === 'straight' && ['collar', 'rim', 'brush'].every(hangs)) || { isGone, before, stage: errand.stage };
  }));
  say('when nobody looks he goes to Leida, and is nowhere else', await page.evaluate(() => {
    onTheRoad();
    until(() => errand.isBack && pot.guests);
    const { x, z } = postman.spot;
    adv(5);
    return (Math.hypot(x - pot.root.position.x, z - pot.root.position.z) < 4 && postman.spot.x === x && postman.spot.z === z && pot.guests.length === 2) || { stage: errand.stage, guests: pot.guests, spot: postman.spot };
  }));
  say('beside the pot he has known all along, and there is a ring for both', await page.evaluate(() => { heard.length = 0; stopAtLeida(); return (until(() => pot.stage === 'over') && hasHeard('So did I') && hasHeard('every year') && hasHeard('You too, postman') && a.purse.count('bloodSausage') === 1) || { heard, stage: pot.stage }; }));
  await shot('pot');
  say('when the fire is out he is on his round again, and carries nothing but the post', await page.evaluate(() => { onTheRoad(); const isOut = until(() => pot.stage === 'gone', 5); const { x } = postman.spot; adv(3); return (isOut && !postman.waits && postman.spot.x !== x && !['collar', 'rim', 'brush'].some(hangs)) || { stage: pot.stage, waits: postman.waits }; }));

  say('whoever lets it out is blessed, because it is catching', await page.evaluate(() => { newEvening('straight face'); const hasOther = beLookedAt(1) && hangs('rope'); errand.deed.does(); return (hasOther && found.has('caught it too') && !found.has('straight face') && until(() => hasHeard('Bless you')) && until(() => postman.speed > 1)) || { heard, stage: errand.stage }; }));
  say('he remembers that beside the pot', await page.evaluate(() => { heard.length = 0; return (atThePot() && hasHeard('the spruces')) || { heard }; }));
  say('a horn is a way of laughing, too', await page.evaluate(() => { newEvening(); beLookedAt(2); a.horn.ring(); return (found.has('caught it too') && errand.outcome === 'laughed') || { stage: errand.stage }; }));
  say('whoever drives off under his eyes has neither, and hears about it', await page.evaluate(() => { newEvening(); beLookedAt(2); onTheRoad(); adv(1); const { outcome } = errand; heard.length = 0; return (outcome === 'left' && !found.has('straight face') && atThePot() && hasHeard('You drove off')) || { outcome, heard }; }));
  say('a well postman has no trouble with his m', await page.evaluate(() => { newEvening(); postman.isWell = true; waitFor(); return (until(isAsked) && hasHeard('Leida has sent me for the sausage bender')) || { heard }; }));
  say('a sleeping parcel in the car does not get the laugh', await page.evaluate(() => {
    newEvening();
    beLookedAt(0);
    Object.defineProperty(a.errands, 'deed', { value: { says: ['Koputan pakile', 'Knock on the parcel'], does: () => {} }, configurable: true });
    const offered = a.deeds.atHand?.says[1];
    a.deeds.do();
    delete a.errands.deed;
    return (offered === 'Burst out laughing' && found.has('caught it too')) || { offered };
  }));
  say('a touch of the pedal is not driving off', await page.evaluate(() => { newEvening(); beLookedAt(0); adv(0.3, { steer: 0, throttle: 0.5, brake: 0, look: 0 }); adv(0.5, { steer: 0, throttle: 0, brake: 1, look: 0 }); return (errand.stage === 'staring' && until(() => found.has('straight face'))) || { stage: errand.stage, distance: postman.distance }; }));
  say('whoever takes the evening up again in the middle of the look is asked again', await page.evaluate(() => { newEvening(); beLookedAt(0); const before = JSON.parse(JSON.stringify(pot.save())); pot.reset(); pot.restore(before); return (errand.stage === 'asking' && hangs('rim') && !hangs('brush')) || { stage: errand.stage }; }));
  say('a honk does not wipe his question away', await page.evaluate(() => { newEvening(); waitFor(); until(isAsked); a.horn.ring(a.physics); until(() => false, 12); return (isAsked() && /horse collar/.test(document.getElementById('say-en').textContent)) || { said: document.getElementById('say-en').textContent }; }));
  say('he does not stand beside the pot for ever, because there is post', await page.evaluate(() => {
    newEvening();
    beLookedAt(0);
    until(() => errand.stage === 'lent');
    onTheRoad();
    const isBack = until(() => errand.isBack);
    const isGone = until(() => !postman.waits, 260);
    const { distance } = postman;
    heard.length = 0;
    stopAtLeida();
    return (isBack && isGone && distance > 120 && until(() => a.purse.count('bloodSausage') === 1)) || { isBack, isGone, distance, heard };
  }));
  say('with both pictures in the album nobody is sent any more', await page.evaluate(() => { newEvening('straight face', 'caught it too'); stopAtLeida(); return (errand.stage === 'none' && postman.errand === null && until(() => a.purse.count('bloodSausage') === 1)) || { stage: errand.stage, heard }; }));
  say('whoever wants no strangers meets a postman without a horse collar', await page.evaluate(() => { newEvening(); const wasSent = hangs('collar'); a.mode.choose('quiet'); adv(1); const isLeft = postman.errand !== null || hangs('collar') || pot.isThere; a.mode.choose('everything'); return (wasSent && !isLeft) || { wasSent, stage: errand.stage }; }));
};
