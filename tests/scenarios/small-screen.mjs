import { setup } from '../helpers.mjs';

const ON_ITS_SIDE = [[915, 412], [844, 390], [740, 360], [667, 375], [667, 331], [568, 320]];
const UPRIGHT = [[390, 844], [360, 640]];
const LEAST_BUTTON = 40;

// As long as a line gets in this village, with the most answers there are.
const LONG_LINE = [
  'Leida: „Võta aga kaasa, ära siis öelda ei saa. Ja sõida tasa, tee on klaas ja Rein jälle poolel teel.“',
  '“Take it along, you cannot say no now. And go slowly, the road is glass and Rein is halfway down it again.”',
];
const ANSWERS = [
  ['Võtan peale', 'Hop in, there is room beside the dog'],
  ['Teinekord', 'Some other time, I am in a hurry'],
  ['Kas sul raha on?', 'Do you have any money on you?'],
  ['Küsi Murilt', 'Ask Muri, he decides who sits where'],
];

export default async (page, shot) => {
  const say = (what, problems) => console.log(`SMALL ${problems ? 'WRONG' : 'ok'} ${what} ${problems}`);
  await setup(page, { hud: true });
  await page.evaluate(({ LONG_LINE, ANSWERS }) => {
    const a = harmakyla;
    const $ = (id) => document.getElementById(id);
    a.playsUpright = true;
    a.askToTurn();
    a.paused = true;
    const speaks = () => {
      [$('say-et').textContent, $('say-en').textContent] = LONG_LINE;
      $('say').classList.add('on');
    };
    const asks = (count) => () => {
      speaks();
      a.choice.ask(ANSWERS.slice(0, count), () => {});
    };
    const shows = (id, isSpeaking = true) => () => {
      if (isSpeaking) speaks();
      $(id).classList.add('on');
    };
    globalThis.MOMENTS = {
      line: speaks, two: asks(2), three: asks(3), four: asks(4), deed: shows('deed'), slip: shows('slip'), photo: () => {
        $('slip').querySelector('img').hidden = false;
        shows('slip')();
      }, radio: shows('radio-caption', false),
      tipsy: () => {
        document.body.classList.add('tipsy');
        shows('tipsy')();
      },
    };
    $('deed').querySelector('b').textContent = 'Koputa uksele';
    $('deed').querySelector('small').textContent = 'Knock on the door';
    $('slip').querySelector('img').src = 'icons/icon.svg';
    $('slip').querySelector('b').textContent = 'Hoia koduõu korras';
    $('slip').querySelector('span').textContent = 'Muri has crossed it out';
    $('radio-caption').querySelector('b').textContent = 'Kadunud suusakepi valss';
    $('radio-caption').querySelector('span').textContent = 'The Waltz of the Lost Ski Pole, a cassette from Aadu';
    globalThis.beQuiet = () => {
      a.choice.close();
      $('slip').querySelector('img').hidden = true;
      document.body.classList.remove('tipsy');
      for (const id of ['say', 'deed', 'slip', 'radio-caption', 'tipsy']) $(id).classList.remove('on');
    };
    globalThis.isSeen = (one) => one.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && one.getBoundingClientRect().width > 1;
    globalThis.inTheWay = (selector) => {
      const shown = [...document.querySelectorAll(selector)].filter(isSeen).map((one) => [one.id || one.parentElement.id, one.getBoundingClientRect()]);
      return shown.flatMap(([name, box], i) => [
        ...(box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1 ? [`${name} sticks out`] : []),
        ...shown.slice(i + 1).filter(([other, { left, right, top, bottom }]) => other !== name && Math.min(box.right, right) - Math.max(box.left, left) > 1 && Math.min(box.bottom, bottom) - Math.max(box.top, top) > 1).map(([other]) => `${name} on ${other}`),
      ]);
    };
  }, { LONG_LINE, ANSWERS });

  for (const thumb of ['right', 'left']) {
    await page.evaluate((thumb) => document.body.classList.toggle('left-handed', thumb === 'left'), thumb);
    for (const [width, height] of [...ON_ITS_SIDE, ...UPRIGHT]) {
      await page.setViewportSize({ width, height });
      const problems = await page.evaluate(() => {
        const found = Object.entries(MOMENTS).flatMap(([moment, begins]) => {
          beQuiet();
          begins();
          return inTheWay('#dest, #gauge, #chart button, #chart p, #tools button, #touch button, #t-slide, #say, #choice, #deed, #slip, #radio-caption, #tipsy').map((problem) => `${moment}: ${problem}`);
        });
        beQuiet();
        MOMENTS.four();
        return found.join(', ');
      });
      say(`${width}x${height}, ${thumb} thumb: nothing on the road covers anything else`, problems);
      if (thumb === 'right') await shot(`${width}x${height}`);
    }
  }

  await page.evaluate(() => {
    document.body.classList.remove('left-handed');
    beQuiet();
    harmakyla.paused = false;
    harmakyla.setHalted(true);
  });
  const outOfReach = (root) => page.evaluate(({ root, LEAST_BUTTON }) => {
    const buttons = [...document.querySelectorAll(`${root} button`)].filter(isSeen).map((button) => [button.id, button.getBoundingClientRect()]);
    return [...inTheWay(`${root} button`), ...buttons.filter(([, { width, height }]) => Math.min(width, height) < LEAST_BUTTON).map(([name]) => `${name} is too small`)].join(', ');
  }, { root, LEAST_BUTTON });
  for (const [width, height] of [...ON_ITS_SIDE, ...UPRIGHT]) {
    await page.setViewportSize({ width, height });
    const covered = await page.evaluate(() => [...document.querySelectorAll('#halt-extras button')].filter((button) => {
      const { left, top, width, height } = button.getBoundingClientRect();
      return !button.contains(document.elementFromPoint(left + width - 4, top + height / 2));
    }).map(({ id }) => id || 'settings').join(', '));
    say(`${width}x${height}: every button of the pause can be pressed`, [await outOfReach('#halt-extras'), covered].filter(Boolean).join(', '));
  }

  await page.evaluate(() => harmakyla.openMap());
  await page.setViewportSize({ width: 568, height: 320 });
  const misses = await page.evaluate(() => [...harmakyla.map.marks].filter(([id, mark]) => {
    const { left, top, width, height } = mark.getBoundingClientRect();
    document.elementFromPoint(left + width / 2, top + height / 2).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, clientX: left + width / 2 + 2, clientY: top + height / 2 }));
    return harmakyla.map.chosen !== id;
  }).map(([id]) => id).join(', '));
  say('a finger on a crowded map finds the house it points at', misses);
  await shot('map');
  await page.evaluate(() => {
    harmakyla.map.close();
    harmakyla.setHalted(false);
    harmakyla.garageVisit.open();
  });
  await page.waitForFunction(() => harmakyla.indoors.room && !harmakyla.indoors.isMoving);
  for (const [width, height] of [...ON_ITS_SIDE, ...UPRIGHT]) {
    await page.setViewportSize({ width, height });
    say(`${width}x${height}: the garage keeps its card and buttons on the screen`, await outOfReach('#garage'));
  }
  const isSeenAnew = page.waitForFunction(() => harmakyla.indoors.view === harmakyla.indoors.place.upright, null, { timeout: 3000 });
  say('a room is seen anew when the phone is turned', await isSeenAnew.then(() => '', () => 'still the view of a phone on its side'));
  await shot('garage');
};
