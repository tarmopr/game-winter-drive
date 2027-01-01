import { setup } from '../helpers.mjs';

// The evening when Leida boils her blood sausages: being sent for the bender, what the neighbours lend, a note on the last door, and what is said beside the pot.
export default async (page, shot) => {
  const say = (name, ok) => console.log(`SAUSAGES ${ok === true ? 'ok' : 'BAD'} ${name} ${ok === true ? '' : JSON.stringify(ok)}`);
  await setup(page, { hud: true, drive: false });
  await page.evaluate(async () => {
    const a = harmakyla;
    const { houses } = await import('/js/layout.js');
    Object.assign(globalThis, { a, pot: a.stories.sausages, found: a.surprises.found, heard: [] });
    a.begin();
    a.setHalted(false);
    a.wildlife.wait = 1e9;
    a.nightSky.shootStar(1e9);
    a.hints.update = () => {};
    a.stories.toomas.times = 9;
    a.evenings.evening.aboard = [];
    const tell = a.game.say.bind(a.game);
    a.game.say = (estonian, english, ...rest) => { heard.push(english); tell(estonian, english, ...rest); };
    globalThis.hasHeard = (words) => heard.some((line) => line.includes(words));
    globalThis.homeOf = (id) => houses.find((house) => house.id === id);
    globalThis.sendOff = () => { for (const neighbour of a.stories.traffic.neighbours) if (neighbour.isAtHome) neighbour.startsAt = null; };
    globalThis.until = (isDone, most = 60) => { for (let i = 0; i < most * 10 && !isDone(); i++) { if (!pot.talk.isGoing && !pot.question.isOpen) a.game.messageUntil = Math.min(a.game.messageUntil, a.time + 1.5); sendOff(); adv(0.1); } return Boolean(isDone()); };
    globalThis.stopAt = (id) => { const { yard, yaw } = homeOf(id); a.placeCar(yard.x, yard.z, yaw + Math.PI / 2); };
    globalThis.onTheRoad = () => at(0, 300);
    globalThis.isAsked = () => pot.question.isOpen && a.choice.isOpen;
    globalThis.answer = (index) => { const isOpen = until(isAsked); a.choice.pick(index); adv(0.1); until(() => !pot.talk.isGoing); return isOpen; };
    globalThis.newEvening = () => { pot.reset(); found.delete('vorstipaine'); found.delete('no such thing'); a.album.found.delete('vorstipaine'); a.purse.things = {}; heard.length = 0; onTheRoad(); return until(() => pot.isThere); };
    globalThis.borrowAt = (id) => { const { length } = pot.lent; stopAt(id); until(() => { pot.deed?.does(); return pot.lent.length > length; }); until(() => !pot.talk.isGoing); return pot.lent.includes(id); };
  });

  say('on the very first evening nobody is sent for anything', await page.evaluate(() => { onTheRoad(); return a.game.progress === 0 && !until(() => pot.isThere, 5); }));
  say('after the first delivery Leida stands beside her fire, and not in her kitchen', await page.evaluate(() => {
    a.game.delivered.add('kase');
    return (until(() => pot.isThere) && Boolean(a.surprises.noteOnDoorOf(homeOf('kuuse')))) || { stage: pot.stage };
  }));
  say('she calls whoever stops in the yard, and asks', await page.evaluate(() => { stopAt('kuuse'); return (until(isAsked) && hasHeard('Look at these sausages') && hasHeard('last seen at') && a.choice.answers.length === 2) || { heard, distance: pot.distance }; }));
  await shot('straight');
  say('whoever drives off while she asks is asked again', await page.evaluate(() => { onTheRoad(); adv(1); const isQuiet = !isAsked(); stopAt('kuuse'); return (isQuiet && until(isAsked)) || { isQuiet }; }));
  say('once one has agreed there is no room for errands', await page.evaluate(() => answer(0) && pot.stage === 'seeking' && a.errands.village.stories.sausages.isUnderWay));

  say('whoever does not have one passes the question on', await page.evaluate(() => { heard.length = 0; stopAt('lepa'); until(() => pot.deed); pot.deed?.does(); const isPassedOn = until(() => hasHeard('I have just given mine away')); until(() => !pot.talk.isGoing); return (isPassedOn && !pot.lent.length) || { heard }; }));
  say('a neighbour lends what there is, and it lies on the car', await page.evaluate(() => (borrowAt('poldu') && pot.tools.root.visible && pot.tools.root.parent === a.car.body && pot.tools.ids.join() === 'rim') || { lent: pot.lent, heard }));
  say('nobody is asked twice while one stands at the door', await page.evaluate(() => { adv(1); return pot.deed === null; }));
  say('Leida is not content with one', await page.evaluate(() => { stopAt('kuuse'); const isAgain = until(isAsked) && hasHeard('bends the one end'); answer(0); return (isAgain && pot.stage === 'seeking') || { heard }; }));
  say('with the second one somebody has left already, and the third leans beside a door', await page.evaluate(() => {
    const isLent = borrowAt('lounatalu');
    return (isLent && pot.last !== null && pot.tools.atDoor.children.length === 1 && a.surprises.noteOnDoorOf(homeOf(pot.last))[1].includes('beside the door')) || { last: pot.last, lent: pot.lent };
  }));
  say('from then on nobody else lends one', await page.evaluate(() => {
    const other = pot.lenders.find((id) => id !== pot.last && pot.isAtHome(id));
    if (!other) return true;
    heard.length = 0;
    stopAt(other);
    until(() => pot.deed);
    pot.deed?.does();
    until(() => !pot.talk.isGoing);
    onTheRoad();
    adv(1);
    return (pot.lent.length === 2 && hasHeard(pot.last === 'metsa' ? 'Uno' : homeOf(pot.last).person)) || { other, last: pot.last, heard };
  }));
  say('whoever stands beside the pot is not at the village hall', await page.evaluate(() => pot.out.includes('kuuse') && a.stories.hall.isElsewhere('kuuse') && a.stories.hall.isElsewhere(pot.last)));
  say('the errand can be taken up again on another day', await page.evaluate(() => {
    const before = JSON.parse(JSON.stringify(pot.save()));
    pot.reset();
    const isGone = !pot.tools.root.visible && !pot.tools.atDoor.children.length;
    pot.restore(before);
    return (isGone && pot.stage === 'seeking' && pot.tools.ids.length === 2 && pot.tools.atDoor.children.length === 1 && pot.last === before.last) || before;
  }));
  say('another car takes the load over', await page.evaluate(() => { a.garage.handOver('simman'); adv(0.2); const isThere = pot.tools.root.visible && pot.tools.root.parent === a.car.body; a.garage.handOver('punane'); return isThere; }));
  say('a bump rattles the load, and it stays', await page.evaluate(() => { pot.hit(3); adv(0.1); const { shaken } = pot.tools; adv(4); return (shaken > 0.2 && pot.tools.shaken < 0.05 && pot.tools.ids.length === 2) || { shaken }; }));
  say('the third one is there to be taken along', await page.evaluate(() => { stopAt(pot.last); until(() => pot.deed); const says = pot.deed?.says[1]; pot.deed?.does(); return (says === 'Take it along' && pot.stage === 'gathered' && pot.tools.ids.length === 3 && !pot.tools.atDoor.children.length) || { says, stage: pot.stage, last: pot.last }; }));
  say('everybody who lent one is beside the pot, and nowhere else', await page.evaluate(() => {
    const { kaljusRide, traffic } = a.stories;
    delete kaljusRide.update;
    onTheRoad();
    until(() => pot.guests);
    adv(1);
    const isTwice = (pot.guests.includes('nurme') && kaljusRide.isOut) || traffic.neighbours.some(({ who, isAtHome }) => !isAtHome && pot.guests.includes(who.home));
    return (pot.guests.length > 0 && pot.guests.every((id) => a.surprises.noteOnDoorOf(homeOf(id))) && !isTwice) || { guests: pot.guests, isRiding: kaljusRide.isOut };
  }));
  say('they were all sent for it once', await page.evaluate(() => { heard.length = 0; stopAt('kuuse'); return (until(isAsked) && hasHeard('All three of them') && hasHeard('before they go straight again') && pot.isLaidDown && pot.tools.root.parent === pot.root) || { heard }; }));
  await shot('gathered');
  say('whoever keeps quiet gets a ring of sausage and one picture', await page.evaluate(() => { answer(0); adv(1); return (found.has('vorstipaine') && !found.has('no such thing') && a.purse.count('bloodSausage') === 1 && pot.stage === 'over') || { heard, found: [...found] }; }));
  say('the fire goes out when nobody looks', await page.evaluate(() => { onTheRoad(); return until(() => pot.stage === 'gone', 5) && !pot.out.length && !pot.guests; }));

  say('whoever does not believe it gets a ring as well, and another picture', await page.evaluate(() => { newEvening(); stopAt('kuuse'); answer(1); const isExplained = hasHeard('It bends sausages'); answer(1); adv(1); return (isExplained && hasHeard('Who told you?') && found.has('no such thing') && !found.has('vorstipaine') && a.purse.count('bloodSausage') === 1) || { heard }; }));
  say('whoever drives off in the middle of her last words has the ring and the picture all the same', await page.evaluate(() => {
    newEvening();
    stopAt('kuuse');
    answer(1);
    const isOpen = until(isAsked);
    a.choice.pick(1);
    adv(0.3);
    const isStillTalking = pot.talk.isGoing && !found.has('no such thing');
    onTheRoad();
    adv(0.5);
    return (isOpen && isStillTalking && found.has('no such thing') && a.purse.count('bloodSausage') === 1) || { isOpen, isStillTalking, things: a.purse.things };
  }));
  say('nobody goes on talking into the next evening', await page.evaluate(() => {
    newEvening(); stopAt('kuuse'); answer(0); stopAt('poldu');
    until(() => pot.deed);
    pot.deed.does();
    const wasTalking = pot.talk.isGoing;
    pot.reset();
    heard.length = 0;
    for (let i = 0; i < 200; i++) { pot.talk.update(); adv(0.05); }
    return (wasTalking && !pot.talk.isGoing && !hasHeard('ten at a time')) || { heard };
  }));
  say('whoever sees through it half way has been fooled all the same', await page.evaluate(() => { newEvening(); stopAt('kuuse'); answer(0); borrowAt('poldu'); stopAt('kuuse'); answer(1); adv(1); return (hasHeard('Then what is that on your car?') && found.has('no such thing') && found.has('vorstipaine') && pot.isLaidDown) || { heard }; }));
  say('on later evenings nobody is sent again, and there is a ring all the same', await page.evaluate(() => {
    newEvening();
    pot.reset();
    for (const find of ['vorstipaine', 'straight face', 'caught it too']) a.album.found.add(find);
    pot.comesTonight = false;
    onTheRoad();
    const comesAnyway = until(() => pot.isThere, 5);
    pot.comesTonight = true;
    until(() => pot.isThere);
    heard.length = 0;
    stopAt('kuuse');
    const hasRing = until(() => a.purse.count('bloodSausage') === 1);
    return (!comesAnyway && hasRing && !pot.question.isOpen && pot.stage === 'over') || { comesAnyway, heard };
  }));
  say('with something for somebody else aboard one is told to deliver that first', await page.evaluate(() => {
    newEvening();
    Object.defineProperty(a.errands, 'isBusy', { value: true, configurable: true });
    stopAt('kuuse');
    const isTold = until(() => hasHeard('Deliver that first'));
    until(() => !pot.talk.isGoing);
    delete a.errands.isBusy;
    return (isTold && !pot.question.isOpen && pot.stage === 'inviting') || { heard };
  }));
  say('do not honk beside the pot', await page.evaluate(() => { heard.length = 0; a.horn.ring(); return until(() => hasHeard('frightens the sausages straight'), 5) || { heard }; }));
  say('whoever wants no strangers is not sent for anything', await page.evaluate(() => { pot.reset(); a.mode.choose('quiet'); onTheRoad(); const isThere = until(() => pot.isThere, 5); a.mode.choose('everything'); return !isThere; }));
  say('switching strangers off in the middle of it leaves nothing behind', await page.evaluate(() => {
    newEvening(); stopAt('kuuse'); answer(0); borrowAt('poldu');
    a.mode.choose('quiet');
    adv(1);
    const isGone = !pot.isThere && !pot.tools.root.visible && !pot.out.length && !a.surprises.noteOnDoorOf(homeOf('kuuse'));
    a.mode.choose('everything');
    return isGone || { stage: pot.stage };
  }));
};
