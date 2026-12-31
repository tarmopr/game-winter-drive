import fs from 'node:fs';
import { setup } from '../helpers.mjs';

const RECORDED = JSON.parse(fs.readFileSync(new URL('../fingerprints.json', import.meta.url)));

const EVERY = 24;
const LOOKS = 60;
// Pixels of a whole picture: a lone twig between two trunks.
const UNNOTICED = 5;

// Drives along every road and draws each view twice: as the game does, and with nothing left out. No eye may tell the difference.
export default async (page, shot) => {
  await setup(page);
  const found = await page.evaluate(async ({ EVERY, LOOKS, UNNOTICED, RECORDED }) => {
    const { roads } = await import('/js/layout.js');
    const { fingerprints } = await import('/tests/fingerprints.js');
    const { renderer, scene, sightlines, canvas, canvas: { width, height } } = Object.assign(harmakyla, { paused: true });
    // Nobody may be finished between two pictures that are compared.
    (await import('/js/tailor.js')).sewn(scene);
    const copy = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d', { willReadFrequently: true });
    const picture = () => {
      harmakyla.render();
      copy.drawImage(canvas, 0, 0);
      return { pixels: copy.getImageData(0, 0, width, height).data, orders: renderer.info.render.calls };
    };
    const differences = (one, other) => {
      let differ = 0;
      for (let k = 0; k < one.pixels.length; k += 4) if ([0, 1, 2].some((c) => Math.abs(one.pixels[k + c] - other.pixels[k + c]) > 10)) differ++;
      return differ;
    };
    const look = sightlines.look;
    const everythingDrawn = () => look.call(sightlines, { x: 0, y: 1e4, z: 0 });

    const standing = fingerprints(scene);
    const outdated = [...new Set([...Object.keys(standing), ...Object.keys(RECORDED)])].filter((name) => standing[name] !== RECORDED[name]);

    const views = roads.flatMap(({ samples }, road) => Array.from({ length: Math.floor(samples.length / EVERY) }, (_, i) => ({ road, i: Math.round((i + 0.5) * EVERY), heading: i % 2 ? 1 : -1 })));
    const chosen = views.filter((_, i) => i % Math.ceil(views.length / LOOKS) === 0);
    const wrong = [];
    let [with_, without] = [0, 0];
    for (const [n, { road, i, heading }] of chosen.entries()) {
      harmakyla.nextCamera();
      at(road, i, n % 2 ? 1.2 : -2.4, heading);
      adv(0.4, { steer: 0, throttle: 0, brake: 1, handbrake: true, look: harmakyla.chase.isInSeat ? 0.8 : 0 });
      const drawn = (looking) => {
        sightlines.look = looking;
        harmakyla.render();
        return picture();
      };
      const [first, whole, leftOut] = [look, everythingDrawn, look].map(drawn);
      with_ += leftOut.orders;
      without += whole.orders;
      const differ = differences(whole, leftOut);
      if (differ > UNNOTICED) wrong.push({ road, i, heading, camera: harmakyla.chase.mode, differ, settling: differences(first, leftOut) });
    }
    sightlines.look = look;
    return { outdated, wrong, views: chosen.length, saved: 1 - with_ / without };
  }, { EVERY, LOOKS, UNNOTICED, RECORDED });
  const verdict = (isRight, what, more) => console.log('SIGHT', isRight ? 'ok' : 'WRONG', what, more);
  verdict(!found.outdated.length, 'the record was written for this village', JSON.stringify(found.outdated.slice(0, 5)));
  verdict(!found.wrong.length, `nothing is missing from ${found.views} views`, JSON.stringify(found.wrong));
  verdict(found.saved > 0.12, 'a good part of the drawing orders is saved', `${Math.round(100 * found.saved)} %`);
  await shot('1-last');
};
