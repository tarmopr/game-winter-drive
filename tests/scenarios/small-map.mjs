import { setup } from '../helpers.mjs';

const PHONES = [[915, 412], [844, 390], [667, 375], [640, 330], [568, 320], [390, 844], [360, 640]];
const NEIGHBOURS = ['tools', 'dest', 'gauge', 'touch button', 'say'];
const FINGER = 44;
const SMALLEST_CAR = 14;

export default async (page, shot) => {
  await setup(page, { hud: true });
  const say = (what, isRight, more = '') => console.log(`CHART ${isRight ? 'ok' : 'WRONG'} ${what} ${more}`);
  for (const [width, height] of PHONES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(250);
    const found = await page.evaluate((neighbours) => {
      const { chart } = harmakyla.game;
      const map = document.getElementById('map').getBoundingClientRect();
      const boxes = neighbours.flatMap((id) => [...document.querySelectorAll(`#${id}`)]).filter((it) => it.offsetParent !== null).map((it) => [it.id, it.getBoundingClientRect()]);
      const touching = boxes.filter(([, box]) => box.left < map.right && box.right > map.left && box.top < map.bottom && box.bottom > map.top).map(([id]) => id);
      return { width: map.width, inside: map.right <= innerWidth && map.bottom <= innerHeight, touching, metres: chart.metres, car: (26 * 1.9 * chart.mark * map.width) / 460 };
    }, NEIGHBOURS);
    say(`${width}x${height}: large enough and in nobody's way`, found.inside && !found.touching.length && found.width >= FINGER && found.car >= SMALLEST_CAR && found.metres < 500, JSON.stringify(found));
  }

  await page.setViewportSize({ width: 915, height: 412 });
  await page.waitForTimeout(250);
  const seen = await page.evaluate(() => {
    const { chart, car } = harmakyla.game;
    const pointed = (yaw, ahead) => {
      Object.assign(car, { yaw });
      chart.lookFrom(car);
      const { x, y } = chart.pointOf({ x: car.x + Math.sin(yaw) * ahead, z: car.z + Math.cos(yaw) * ahead });
      return { x: Math.round(x), y: Math.round(y) };
    };
    const own = pointed(0, 0);
    const ahead = [0, 1.1, 2.9, -2].map((yaw) => pointed(yaw, 40));
    const near = { x: car.x, z: car.z };
    const far = { x: car.x + 230, z: car.z };
    const isOff = [near, far].map((place) => chart.isOffTheMap(place));
    chart.drawAtRim(far, '#fff');
    const pin = Math.hypot(chart.point.x - 230, chart.point.y - 230);
    return { own, ahead, isOff, pin, rim: 230 - 27 * chart.mark };
  });
  say('whatever lies ahead is above the car', seen.ahead.every(({ x, y }) => x === seen.own.x && y < seen.own.y - 60), JSON.stringify(seen.ahead));
  say('a goal further away waits at the rim', !seen.isOff[0] && seen.isOff[1] && Math.abs(seen.pin - seen.rim) < 1, JSON.stringify(seen));
  await shot('phone');

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(250);
  say('a tablet shows more', await page.evaluate(() => harmakyla.game.chart.metres === 260 && document.getElementById('map').clientWidth === 188));
};
