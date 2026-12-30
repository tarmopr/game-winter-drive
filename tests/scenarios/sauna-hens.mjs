import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  page.setDefaultTimeout(9000);
  await setup(page, { hud: true });
  const ev = (f, x) => page.evaluate(f, x);
  const say = (name, ok, extra = '') => console.log(`HENS ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  await ev(async () => {
    document.querySelector('#title').style.display = 'none';
    const a = harmakyla;
    globalThis.V = a.stories.saunaVisit;
    globalThis.U = a.stories.pub;
    U.memory.age = 'grown';
    const L = await import('/js/layout.js');
    globalThis.L = L;
    globalThis.until = (f, most = 60) => {
      for (let i = 0; i < most * 20; i++) {
        if (f()) return true;
        adv(0.05);
      }
      return f();
    };
    globalThis.takeAlong = (name) => { document.querySelector('#drinks-tankard').click(); [...document.querySelectorAll('#drinks section button')].find(({ innerText }) => innerText.includes(name)).click(); };
    globalThis.en = () => document.querySelector('#say-en').textContent;
    globalThis.pick = (t) => {
      const b = [...document.querySelectorAll('#choice button')].findIndex((x) => x.innerText.includes(t));
      if (b < 0) throw Error('no ' + t + ' in ' + document.querySelector('#choice').innerText);
      a.choice.pick(b);
    };
  });
  const enter = async (v) => {
    await ev((v) => {
      globalThis[v].goIn();
    }, v);
    await page.waitForFunction(() => harmakyla.indoors.room && !harmakyla.indoors.isMoving);
  };
  const out = async () => page.waitForFunction(() => !harmakyla.indoors.isAway && !harmakyla.indoors.isMoving);
  // the pub: a tankard to go, on the wall when poor
  await ev(() => {
    const a = harmakyla;
    a.purse.cents = 200;
    const g = U.house.gate;
    a.physics.placeAt(g.x, g.z, 0);
  });
  await enter('U');
  await ev(() => {
    until(() => harmakyla.choice.isOpen, 40);
    pick('Something to drink');
    adv(0.3);
  });
  await ev(() => harmakyla.render());
  await shot('taps');
  say(
    'a beer to go',
    await ev(() => {
      takeAlong('The Glance');
      until(() => harmakyla.choice.isOpen, 40);
      return harmakyla.purse.hasTankard && harmakyla.purse.cents === 60 && U.drunk === 0;
    }),
  );
  say(
    'one at a time',
    await ev(() => {
      pick('Something to drink');
      adv(0.2);
      takeAlong('The Night Watchman');
      adv(0.2);
      const t = en();
      until(() => harmakyla.choice.isOpen, 40);
      return /One tankard/.test(t) && harmakyla.purse.cents === 60;
    }),
  );
  await ev(() => {
    pick('Back to the road');
    adv(6);
  });
  await out();
  say(
    'may drive on',
    await ev(() => !harmakyla.chauffeur.isDriving && JSON.parse(localStorage.getItem('harmakyla-purse')).tankard === 'pilku'),
    await ev(() => {
      adv(6);
      return document.querySelector('#purse').textContent;
    }),
  );
  // the sauna
  await ev(() => {
    V.memory.isWelcome = true;
    V.memory.spells = 0;
    const g = V.house.gate;
    harmakyla.physics.placeAt(g.x, g.z, 0);
  });
  await enter('V');
  say(
    'Kaja notices',
    await ev(() => {
      const seen = [];
      until(() => {
        seen.push(en());
        return harmakyla.choice.isOpen;
      }, 60);
      return seen.some((t) => /tankard goes round/.test(t));
    }),
  );
  await ev(() => pick('Pass the tankard'));
  const snap = async (n, s) => {
    await ev((s) => {
      adv(s);
      harmakyla.render();
    }, s);
    await shot(n);
  };
  await snap('you', 1.6);
  const sips = await ev(() => {
    const r = [];
    const T = V.company.tankard;
    globalThis.trail = [];
    return r;
  });
  for (const id of ['ants', 'pekka', 'kaja']) {
    await ev((id) => until(() => new RegExp('^' + id, 'i').test(en()), 12), id);
    await snap('sip_' + id, 0.55);
  }
  await ev(() => until(() => /roost/.test(en()), 40));
  await snap('odd', 0.6);
  await ev(() => until(() => V.company.hens.hens.pekka.hen.root.visible, 20));
  await snap('turning', 0.3);
  say(
    'hens instead of people',
    await ev(
      () => until(() => V.hadHens, 20) && ['ants', 'pekka', 'kaja'].every((i) => !V.company.isPresent(i) && V.company.hens.hens[i].hen.root.visible),
    ),
  );
  await snap('hens1', 0.4);
  await ev(() => until(() => /eggs are bigger/.test(en()), 20));
  await snap('hens2', 0.35);
  await ev(() => until(() => /Horns/.test(en()), 30));
  await snap('peep', 3);
  await ev(() => until(() => /cock crows/.test(en()), 20));
  await snap('crow', 0.5);
  say(
    'people again',
    await ev(
      () =>
        until(() => /What the hell/.test(en()), 30) &&
        ['ants', 'pekka', 'kaja'].every((i) => V.company.isPresent(i) && !V.company.hens.hens[i].hen.root.visible),
    ),
  );
  await snap('back', 2.5);
  await ev(() => until(() => /Whose egg/.test(en()), 40));
  await snap('egg', 1.6);
  say(
    'back on the bench, no tankard',
    await ev(
      () =>
        until(() => harmakyla.choice.isOpen, 60) &&
        !harmakyla.purse.hasTankard &&
        V.drunk === 4.2 &&
        harmakyla.surprises.found.has('sauna hens') &&
        /Say something/.test(document.querySelector('#choice').innerText),
    ),
  );
  // the second time, the first sip is for the stones
  await ev(() => {
    const a = harmakyla;
    a.purse.addTankard('vaikus');
    a.choice.close();
    V.onBench();
    pick('Pass the tankard');
    adv(0.2);
  });
  await snap('ask2', 0.1);
  const cents = await ev(() => harmakyla.purse.cents);
  say(
    'the old ones say thanks',
    await ev((c) => {
      pick('first sip');
      until(() => /lifts his hat/.test(en()), 60);
      const seen = en();
      until(() => harmakyla.choice.isOpen, 30);
      return /lifts/.test(seen) && harmakyla.purse.cents === c + 50 && V.company.isPresent('ants');
    }, cents),
  );
  say('Kaja has her ladle again', await ev(() => V.company.guests.kaja.holding?.glass === V.company.ladle));
  await ev(() => {
    pick('Into the snow');
    adv(8);
  });
  await out();
  say('Muri drives home', await ev(() => harmakyla.chauffeur.isInCharge && /one hoof/.test(en()) && harmakyla.chauffeur.secondsToSober > 25));
};
