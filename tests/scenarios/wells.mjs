import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  page.setDefaultTimeout(9000);
  await setup(page, { hud: true });
  const ev = (f, x) => page.evaluate(f, x);
  const say = (name, ok, extra = '') => console.log(`WELL ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await ev(async () => {
    document.querySelector('#title').style.display = 'none';
    const a = harmakyla;
    globalThis.W = a.stories.wells;
    globalThis.L = await import('/js/layout.js');
    globalThis.until = (f, most = 40) => {
      for (let i = 0; i < most * 20; i++) {
        if (f()) return true;
        adv(0.05);
      }
      return f();
    };
    globalThis.en = () => document.querySelector('#say-en').textContent;
    globalThis.pick = (t) => {
      const b = [...document.querySelectorAll('#choice button')].findIndex((x) => x.innerText.includes(t));
      if (b < 0) throw Error('no ' + t + ' in ' + document.querySelector('#choice').innerText);
      a.choice.pick(b);
    };
    globalThis.park = (i) => {
      const w = L.WELLS[i];
      let best = null;
      for (const r of L.roads)
        for (const s of r.samples) {
          const d = Math.hypot(s.x - w.x, s.z - w.z);
          if (!best || d < best.d) best = { d, s, r };
        }
      const { s } = best;
      a.placeCar?.(s.x, s.z, Math.atan2(w.x - s.x, w.z - s.z));
      a.chase.snap(a.physics, a.pose);
      return +best.d.toFixed(1);
    };
  });
  console.log(
    'gates',
    await ev(() => L.WELLS.map((w) => Math.min(...L.deliveries.map((d) => Math.hypot(d.gate.x - w.x, d.gate.z - w.z))).toFixed(1)).join(' ')),
  );
  for (const i of [0, 1, 2]) {
    const d = await ev((i) => park(i), i);
    const r = await ev(() => ({ asked: until(() => W.isAsking, 25), line: en() }));
    say(`well ${i} asks from the road`, r.asked && /sweep nods/.test(r.line), d + ' m');
    await ev(() => {
      adv(1.5);
      harmakyla.render();
    });
    await shot('ask' + i);
    if (i < 2)
      await ev(() => {
        pick('Leave it be');
        adv(1);
      });
  }
  await ev(() => {
    harmakyla.purse.cents = 100;
    harmakyla.purse.things = {};
    W.memory.coins = 0;
    W.memory.calls = 0;
    pick('Throw in a coin');
  });
  say('the näkk peeps out', await ev(() => until(() => /I am the/.test(en()), 12) && W.nakk.root.visible && harmakyla.surprises.found.has('nakk')));
  await ev(() => {
    adv(1);
    harmakyla.render();
  });
  await shot('nakk');
  await ev(() => {
    const w = W.near,
      f = Math.atan2(harmakyla.physics.x - w.x, harmakyla.physics.z - w.z);
    const y = w.root.position.y;
    look(w.x + Math.sin(f + 0.3) * 3.2, y + 1.9, w.z + Math.cos(f + 0.3) * 3.2, w.x, y + 0.95, w.z, 34);
    harmakyla.render();
  });
  await shot('close');
  say('a dry kohuke', await ev(() => until(() => /It is dry/.test(en()), 12) && harmakyla.purse.count('kohuke') === 1 && harmakyla.purse.cents === 90));
  await ev(() => {
    until(() => !W.doing, 20);
    adv(2);
    const w = W.near;
    w.sweep.wanted = 1;
    for (let i = 0; i < 120; i++) w.sweep.update(1 / 60);
    const y = w.root.position.y,
      r = w.root.rotation.y;
    look(w.x + Math.sin(r) * 9 - Math.cos(r) * 1, y + 3.2, w.z + Math.cos(r) * 9, w.x - 1.5 * Math.cos(r), y + 2, w.z + 1.5 * Math.sin(r), 50);
    harmakyla.render();
  });
  await shot('dip');
  say(
    'gone again',
    await ev(() => {
      adv(2);
      harmakyla.freeCamera = false;
      return !W.nakk.root.visible;
    }),
  );
  say(
    'does not nag',
    await ev(() => {
      adv(12);
      return !W.isAsking;
    }),
  );
  const again = () =>
    ev(() => {
      W.askedFrom = null;
      W.stoodFor = 0;
      return until(() => W.isAsking, 20);
    });
  for (let k = 0; k < 3; k++) {
    await again();
    const seen = await ev(() => {
      pick('Call down');
      const s = new Set();
      until(() => {
        s.add(en());
        return !W.doing;
      }, 20);
      return [...s];
    });
    say('call ' + k, seen.filter(Boolean).length >= 3, seen.slice(-1)[0]);
  }
  await again();
  say(
    'a button when poor',
    await ev(() => {
      harmakyla.purse.cents = 0;
      pick('Throw in a coin');
      return until(() => /A button!/.test(en()), 20);
    }),
  );
  await ev(() => until(() => !W.doing, 20));
  say(
    'honks back',
    await ev(() => {
      park(1);
      adv(0.5);
      W.askedFrom = { x: harmakyla.physics.x, z: harmakyla.physics.z };
      W.isAsking && W.stopAsking();
      harmakyla.horn.press(harmakyla.physics);
      globalThis.H = [
        !!W.doing,
        W.isAsking,
        W.honked.size,
        W.near === W.wells[1],
        W.distanceTo(W.near),
        en(),
        harmakyla.wildlife.active.map((a) => a.kind),
      ];
      return until(() => /octave lower/.test(en()), 6);
    }),
  );
  await ev(() => until(() => !W.doing, 20));
  say(
    'kvass at midnight',
    await ev(() => {
      park(1);
      W.isAsking && W.stopAsking();
      Object.assign(harmakyla.midnight, { clock: 20, said: 0, heard: new Map(), muriSpeaksAt: 999 });
      W.askedFrom = null;
      W.stoodFor = 0;
      until(() => W.isAsking, 30);
      pick('Taste the water');
      const ok = until(() => /Kvass! On Christmas/.test(en()), 20);
      harmakyla.midnight.clock = null;
      return ok;
    }),
  );
  say(
    'driving off closes the question',
    await ev(() => {
      until(() => !W.doing, 20);
      W.askedFrom = null;
      W.stoodFor = 0;
      until(() => W.isAsking, 30);
      for (let i = 0; i < 90; i++) adv(1 / 60, { steer: 0, throttle: 0, brake: 1, handbrake: false, look: 0 });
      return !harmakyla.choice.isOpen && !W.isAsking;
    }),
  );
  say(
    'a new round starts clean',
    await ev(() => {
      W.reset();
      return !W.attraction;
    }),
  );
};
