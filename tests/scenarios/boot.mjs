import { setup } from '../helpers.mjs';

// The boot of the car: what lies in it, and everything that can be done with it.
export default async (page, shot) => {
  await setup(page, { hud: true, drive: false });
  const say = (name, ok, extra = '') => console.log(`BOOT ${ok ? 'ok' : 'BAD'} ${name} ${extra}`);
  const check = async (name, isTrue) => say(name, await page.evaluate(isTrue));
  const settled = () => page.waitForFunction(() => !harmakyla.indoors.isMoving, null, { timeout: 20000 });
  const inside = async () => {
    await page.waitForFunction(() => harmakyla.indoors.room && !harmakyla.indoors.isMoving, null, { timeout: 20000 });
    await page.evaluate(() => until(() => harmakyla.thingsCard.host));
  };
  const outside = () => page.waitForFunction(() => !harmakyla.indoors.isAway && !harmakyla.indoors.isMoving, null, { timeout: 20000 });
  const press = async (...keys) => { for (const key of keys) await page.keyboard.press(key); };
  const openBoot = async (things) => {
    await page.evaluate((things) => { harmakyla.purse.things = things; harmakyla.game.messageUntil = 0; harmakyla.bootVisit.open(); }, things);
    await inside();
  };
  const choose = (id, estonian) => page.evaluate(([id, estonian]) => { harmakyla.bootVisit.about(id).deeds.find(({ says }) => says[0] === estonian).does(); }, [id, estonian]);

  await page.evaluate(async () => {
    const a = harmakyla;
    a.begin();
    a.wildlife.wait = 1e9;
    globalThis.until = (isTrue, most = 60) => {
      for (let i = 0; i < most * 10 && !isTrue(); i++) adv(0.1);
      return isTrue();
    };
    globalThis.said = () => document.querySelector('#say-en').textContent;
    globalThis.houseOf = ((houses) => (id) => houses.find((house) => house.id === id))((await import('/js/layout.js')).houses);
    globalThis.inYardOf = (id) => {
      const { yard, x, z } = houseOf(id);
      a.placeCar(yard.x, yard.z, Math.atan2(x - yard.x, z - yard.z));
      until(() => a.surprises.host);
    };
    a.purse.cents = 200;
    a.purse.things = {};
    at(0, 300);
    adv(1, { steer: 0, throttle: 1, brake: 0, handbrake: false, look: 0 });
  });

  const thingsAndPeople = async () => {
    await press('i');
    await check('stays shut while driving', () => !harmakyla.indoors.isAway && !harmakyla.indoors.isMoving && /stays shut/.test(said()));

    await page.evaluate(() => { at(0, 300); adv(0.2); });
    await press('i');
    await inside();
    await check('an empty one says so, and shows what always lies there', () => /neighbour/.test(said()) && document.querySelector('#things-et').textContent === 'Varuratas');
    await press('ArrowRight');
    await check('arrows go to the next thing', () => document.querySelector('#things-et').textContent === 'Puksiirköis');
    await press('Escape');
    await outside();
    await check('Escape shuts it', () => !harmakyla.thingsCard.host && !document.body.classList.contains('at-things'));

    await openBoot({ kohuke: 2, cone: 1, kroon: 1 });
    await shot('boot');
    await press('ArrowDown', 'Enter');
    await check('Enter eats a kohuke', () => harmakyla.purse.count('kohuke') === 1 && harmakyla.surprises.found.has('kohuke'));
    await choose('kohuke', 'Pool Murile');
    await check('the last one gone, the next thing is shown', () => !harmakyla.purse.count('kohuke') && harmakyla.surprises.found.has('shared kohuke') && document.querySelector('#things-et').textContent === 'Männikäbi');
    await choose('cone', 'Viskan Murile');
    await check('Muri brings back three cones for one', () => harmakyla.purse.count('cone') === 3);
    await choose('kroon', 'Kull või kiri?');
    await check('a coin is still there after a toss', () => harmakyla.purse.count('kroon') === 1);
    await press('i');
    await outside();

    await page.evaluate(() => { const { yard, x, z } = houseOf('kauplus'); harmakyla.placeCar(yard.x, yard.z, Math.atan2(x - yard.x, z - yard.z)); adv(4); });
    await check('Maire does not serve through a wall', () => !harmakyla.stories.nightShop.isServing && !harmakyla.choice.isOpen);
    await page.evaluate(() => { const shop = harmakyla.stories.nightShop; harmakyla.placeCar(shop.x + 7, shop.z - 3, 0); harmakyla.game.messageUntil = 0; until(() => harmakyla.choice.isOpen); harmakyla.choice.pick(0); });
    await inside();
    await shot('shop');
    const buys = async (id) => page.evaluate((id) => { harmakyla.shopVisit.lookAt(id); document.querySelector('#things-deeds button').click(); return [harmakyla.purse.count(id), harmakyla.purse.cents]; }, id);
    say('sells a candle', String(await buys('candle')) === '1,80');
    say('not without the money', String(await buys('sparkler')) === '0,80' && await page.evaluate(() => /look at it/.test(said())));
    say('the news about the price fits the shop', await page.evaluate(() => /0\.80 €/.test(document.querySelector('#things-deeds').innerText)));
    await press('Escape');
    await outside();

    await page.evaluate(() => { harmakyla.stories.gifts.reset(); inYardOf('mae'); });
    await openBoot({ kohuke: 3 });
    await choose('kohuke', 'Evile');
    await outside();
    await check('a neighbour gives something back', () => harmakyla.purse.count('kohuke') === 2 && harmakyla.purse.count('egg') === 1 && /hens/.test(said()));
    await openBoot({ kohuke: 2 });
    await choose('kohuke', 'Evile');
    await outside();
    await check('but only once', () => !harmakyla.purse.count('egg') && /moving out/.test(said()));

    await page.evaluate(() => { const { x, z } = harmakyla.snowman.place; harmakyla.placeCar(x + 5, z - 3, 0); adv(1); });
    await openBoot({ carrot: 1 });
    await choose('carrot', 'Lumememmele');
    await outside();
    await check('the snowman holds what he got, also after a reload of the round', () => {
      const { gifts } = harmakyla.stories;
      const saved = JSON.parse(JSON.stringify(gifts.save()));
      gifts.reset();
      const isGone = !gifts.onTwig;
      gifts.restore(saved);
      return isGone && gifts.onTwig.parent === harmakyla.snowman.root;
    });

  };

  const outInTheSnow = async () => {
    await page.evaluate(() => { at(0, 300); harmakyla.headlights = true; });
    await openBoot({ carrot: 1 });
    await choose('carrot', 'Panen lumele');
    await outside();
    await check('nobody comes to a table in the headlights', () => { adv(14); return harmakyla.stories.supper.state === 'waiting' && /too bright/.test(said()); });
    await check('in the dark a hare comes', () => { harmakyla.headlights = false; return until(() => harmakyla.stories.supper.state === 'coming', 20); });
    await check('the horn scares it, and the food stays', () => { harmakyla.honk(); until(() => harmakyla.stories.supper.state === 'waiting', 5); return harmakyla.stories.supper.food.visible; });
    await check('it comes again and eats', () => { harmakyla.game.messageUntil = 0; return until(() => harmakyla.surprises.found.has('hare supper'), 120); });
    await check('the table is cleared', () => until(() => !harmakyla.stories.supper.isLaid, 30));

    await check('a second table, or a new round, sends the guest of the first one off', () => {
      const { supper } = harmakyla.stories;
      const invite = () => { harmakyla.purse.add('carrot'); supper.begin('carrot'); return until(() => supper.state === 'coming', 40); };
      const hasCome = invite();
      supper.begin('carrot');
      const isLaidAnew = supper.state === 'waiting' && !supper.guest;
      adv(1);
      const comesAgain = invite();
      supper.reset();
      adv(1);
      return hasCome && isLaidAnew && comesAgain && !supper.isLaid;
    });

    await page.evaluate(() => { at(0, 330); harmakyla.headlights = true; });
    await openBoot({ candle: 1, sparkler: 1 });
    await choose('candle', 'Ehitan lumelaterna');
    await outside();
    await check('a snow lantern gets built and lit', () => until(() => harmakyla.surprises.found.has('own lantern'), 20) && !harmakyla.purse.count('candle'));
    await page.evaluate(() => { adv(2); harmakyla.render(); });
    await shot('lantern');
    await openBoot({ sparkler: 1 });
    await choose('sparkler', 'Panen põlema');
    await outside();
    await check('a sparkler burns while driving, and burns out', () => {
      adv(2);
      const { sparkler } = harmakyla.stories;
      const isBurning = sparkler.isBurning && sparkler.isInHand;
      autopilot(3, 0, 9);
      sparkler.left = 2;
      until(() => !sparkler.isInHand, 40);
      return isBurning && !sparkler.isInHand && harmakyla.surprises.found.has('sparkler');
    });

    await check('every car of the garage opens somewhere', async () => {
      const { CARS } = await import('/js/cars.js');
      return CARS.every((car) => harmakyla.bootVisit.roomOf(car).fittings.size === 3);
    });

    await page.evaluate(() => { at(0, 300); harmakyla.purse.add('mandarin', 2); });
    await settled();
    await page.reload();
    await page.waitForFunction(() => globalThis.harmakyla?.stories?.lanterns);
    await check('the lantern and the things are still there another day', () => harmakyla.stories.lanterns.standing.length === 1 && harmakyla.purse.count('mandarin') === 2);
  };

  await { thingsAndPeople, outInTheSnow }[process.env.PART]();
};
