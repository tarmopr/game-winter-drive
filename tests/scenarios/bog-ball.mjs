import { setup } from '../helpers.mjs';

// Those who live in the bog: the lights that lead the way, and the dance they lead to.
export default async (page) => {
  const say = (name, ok, extra = '') => console.log(`BALL ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await setup(page, { hud: true, drive: true, traffic: false });
  await page.evaluate(async () => {
    const { stories, game, deeds, surprises, radio, physics } = harmakyla;
    const { bogTrack, roads } = await import('/js/layout.js');
    const { quakeUniforms: { uQuake: { value: rings } } } = await import('/js/quake.js');
    const PARKED = { steer: 0, throttle: 0, brake: 0, handbrake: true };
    const track = roads.indexOf(bogTrack);
    const hush = () => { game.messageUntil = 0; };
    const wait = (isTrue, atMost = 30) => { for (let i = 0; i < atMost * 4 && !isTrue(); i++) adv(0.25, PARKED); return isTrue(); };
    const { ball } = stories;
    const lit = () => ball.lights.lights.filter(({ level }) => level > 0.3).length;
    const goTo = (index) => { at(track, index, 1, 1); hush(); adv(0.5, PARKED); hush(); };
    const meet = () => { harmakyla.headlights = false; goTo(131); return wait(() => ball.state === 'waits' && !ball.talk.isGoing, 60); };
    stories.moose.hasMet = true;
    globalThis.B = { ball, deeds, surprises, radio, rings, track, hush, wait, lit, goTo, meet, physics, PARKED, text: () => document.getElementById('say').innerText };
    adv(9);
  });
  const ev = (f, x) => page.evaluate(f, x);
  const isFound = (find) => ev((find) => B.surprises.found.has(find), find);

  say('nobody dances for headlights', await ev(() => { B.goTo(131); B.wait(() => false, 6); return !B.ball.isOn && !B.ball.bridge.root.visible; }));
  say('Muri has seen something blue', await ev(() => B.wait(() => /Blue lights/.test(B.text()))));
  say('in the dark the lights come closer', await ev(() => { harmakyla.headlights = false; B.goTo(104); B.wait(() => B.lit() === B.ball.lights.count, 8); return B.lit(); }) === 7);
  say('which is a find', await ev(() => B.wait(() => B.surprises.found.has('bog lights'), 6)));
  const ahead = await ev(() => { const { position } = B.ball.lights.leader.flare; const { x, z, yaw } = B.physics; return (position.x - x) * Math.sin(yaw) + (position.z - z) * Math.cos(yaw); });
  say('one of them goes ahead', ahead > 6 && ahead < 14, ahead.toFixed(1));
  say('it leads to a bridge with somebody on it', await ev(() => B.meet() && B.ball.bridge.root.visible && B.ball.forks.areInPlace));
  say('a honk makes all of them jump', await ev(() => { B.hush(); harmakyla.honk(); adv(0.15, B.PARKED); return B.ball.forks.dancers.every(({ lift }) => lift > 0.1); }));
  say('headlights put an end to it', await ev(() => { harmakyla.headlights = true; adv(0.2, B.PARKED); return !B.ball.isOn && !B.ball.king.root.visible && /All gone/.test(B.text()); }));
  say('and the dark brings everybody back', await ev(() => B.meet()));
  say('the radio plays although it was off', await ev(() => { const wasOff = !B.radio.isOn; B.deeds.do(); adv(2, B.PARKED); return wasOff && B.radio.channel.name === 'Raba polka' && B.ball.state === 'dances'; }));
  say('nobody leaves the bridge while dancing', await ev(() => { let far = 0; B.wait(() => { for (const { x, z } of B.ball.forks.dancers) far = Math.max(far, Math.abs(x) / 3.7, Math.abs(z) / 0.6); return B.ball.state !== 'dances'; }, 40); return far < 1; }));
  say('the dance is a find', await isFound('bog ball'));
  say('then the radio is off again', await ev(() => B.wait(() => !B.radio.isOn, 5)));
  say('the king rows, and the bog heaves', await ev(() => { B.wait(() => B.ball.state === 'rows', 40); let most = 0; B.wait(() => { most = Math.max(most, B.rings.w); return !B.ball.isOn; }, 12); return most > 0.05; }));
  say('which is a find too', await isFound('rowed bog'));
  say('one ball an evening', await ev(() => { const saved = JSON.parse(JSON.stringify(B.ball.save())); B.ball.reset(); B.ball.restore(saved); B.goTo(131); B.wait(() => false, 6); return !B.ball.isOn; }));
  say('whoever drives off is not followed', await ev(() => { B.ball.reset(); const met = B.meet(); at(B.track, 40, 1, 1); adv(1, B.PARKED); return met && !B.ball.isOn && !B.ball.king.root.visible; }));
};
