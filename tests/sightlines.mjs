// Drives every road and writes down what cannot be seen from there: js/sightlinesRecord.js. To be run after anything still has been added, moved or taken away.
import fs from 'node:fs';
import path from 'node:path';
import { GAME, isReady, launch, serve, needNoNetwork } from './browser.mjs';

const AT_ONCE = 3;
const STRETCH = 4;

const { url } = serve(GAME, { change: (body, file) => (file.endsWith('sightlinesRecord.js') ? 'export const PIECES = [], PLACES = [], SPOTS = [];' : body) });
const browser = await launch();
const started = Date.now();

const drive = async (part) => {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', ({ message }) => console.log('PAGEERR', message));
  await needNoNetwork(page);
  await page.addInitScript(() => localStorage.setItem('harmakyla-quality', 'low'));
  await page.goto(url);
  await isReady(page);
  return page.evaluate(async ({ part, AT_ONCE, STRETCH }) => {
    const THREE = await import('three');
    const { roads, groundHeight } = await import('/js/layout.js');
    const { updateTerrainDetail } = await import('/js/terrain.js');
    const { parkedAt } = await import('/js/roadNet.js');
    const { DRIVERS } = await import('/js/drivers.js');
    const { mayBeLeftOut } = await import('/js/sightlines.js');
    const { fingerprints } = await import('/tests/fingerprints.js');
    const { renderer, scene, vegetation, camera } = Object.assign(harmakyla, { paused: true });
    const gl = renderer.getContext();
    // The driver's seat, and the two cameras behind the car.
    const EYES = [1.25, 2.7, 4.4];
    const ASIDE = [-4, 0, 4];
    const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    // As high as the bus, and wide enough to cover the road and to overlap the next one.
    const STAND_IN = { radius: 4.8, height: 3.4 };

    const spots = roads.flatMap(({ samples }) => Array.from({ length: Math.ceil(samples.length / STRETCH) }, (_, n) => ({ samples, from: n * STRETCH })));
    const yards = [...new Set(DRIVERS.flatMap(({ home, errands }) => [home, ...errands]))].map(parkedAt);
    const { bus, stories: { tractor: { tractor }, kustasShop: { shop } } } = harmakyla;
    const along = ({ position, rotation }, by) => ({ x: position.x + Math.sin(rotation.y) * by, z: position.z + Math.cos(rotation.y) * by });
    const asleep = [along(tractor.root, 0), along(shop.root, 0), ...[-4, 0, 4].map((by) => along(bus.model.root, by))];
    const places = [...spots.map(({ samples, from }) => samples[from]), ...yards, ...asleep].map(({ x, z }) => [+x.toFixed(1), +z.toFixed(1)]);

    // Stand-ins for whoever may be there. They are asked for last and hide nothing, because the place may be empty.
    const standIns = new THREE.Group();
    places.forEach(([x, z], n) => {
      const standIn = new THREE.Mesh(new THREE.CylinderGeometry(STAND_IN.radius, STAND_IN.radius, STAND_IN.height, 12), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      standIn.renderOrder = 99;
      standIn.name = `place ${n}`;
      standIn.position.set(x, groundHeight(x, z) + STAND_IN.height / 2, z);
      standIns.add(standIn);
    });

    const pieces = [];
    for (const group of scene.children) for (const piece of group.children) if (mayBeLeftOut(piece)) pieces.push(piece);
    const ofTheVillage = new Set([...pieces.map(({ parent }) => parent)]);
    const names = [...new Set(pieces.map(({ name }) => name))].sort();
    const prints = fingerprints(scene);
    scene.add(standIns);
    const index = new Map([...names, ...standIns.children.map(({ name }) => name)].map((name, i) => [name, i]));
    // Whatever moves hides nothing.
    for (const thing of scene.children) if (!ofTheVillage.has(thing) && thing !== standIns) thing.visible = false;
    harmakyla.render();

    const eye = new THREE.PerspectiveCamera(92, 1, camera.near, camera.far);
    eye.layers.enable(1);
    const target = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType });
    const plain = renderer.renderBufferDirect;
    const idle = [];
    let asked = [];
    renderer.renderBufferDirect = function (...all) {
      const i = index.get(all[4].name);
      if (i === undefined) return plain.apply(this, all);
      const query = idle.pop() ?? gl.createQuery();
      gl.beginQuery(gl.ANY_SAMPLES_PASSED, query);
      plain.apply(this, all);
      gl.endQuery(gl.ANY_SAMPLES_PASSED);
      asked.push([query, i]);
      return undefined;
    };

    const answers = async () => {
      const seen = new Set();
      const waiting = asked;
      asked = [];
      if (waiting.length) while (!gl.getQueryParameter(waiting.at(-1)[0], gl.QUERY_RESULT_AVAILABLE)) await new Promise((resolve) => setTimeout(resolve));
      for (const [query, i] of waiting) {
        if (gl.getQueryParameter(query, gl.QUERY_RESULT)) seen.add(i);
        idle.push(query);
      }
      return seen;
    };

    const seenFrom = async ({ x, z }) => {
      for (const height of EYES) for (const [dx, dz] of SIDES) {
        eye.position.set(x, groundHeight(x, z) + height, z);
        eye.lookAt(x + dx, eye.position.y, z + dz);
        eye.updateMatrixWorld();
        updateTerrainDetail(x, z);
        vegetation.detail.update(eye.position, eye, eye, []);
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(scene, eye);
      }
      return answers();
    };

    const record = [];
    for (const [n, { samples, from }] of spots.entries()) {
      if (n % AT_ONCE !== part) continue;
      const seen = new Set();
      const at = samples[from];
      const [before, after] = [samples[Math.max(from - 1, 0)], samples[Math.min(from + 1, samples.length - 1)]];
      const length = Math.hypot(after.x - before.x, after.z - before.z) || 1;
      for (const aside of ASIDE) for (const i of await seenFrom({ x: at.x - ((after.z - before.z) / length) * aside, z: at.z + ((after.x - before.x) / length) * aside })) seen.add(i);
      record.push({ n, x: +at.x.toFixed(1), z: +at.z.toFixed(1), seen: [...seen] });
    }
    return { names, places, prints, record };
  }, { part, AT_ONCE, STRETCH });
};

const parts = await Promise.all(Array.from({ length: AT_ONCE }, (_, part) => drive(part)));
const { names, places, prints } = parts[0];
const count = names.length + places.length;
const spots = parts.flatMap(({ record }) => record).sort((a, b) => a.n - b.n);
const hidden = spots.map((spot) => {
  const seen = new Set(spots.filter(({ x, z }) => Math.hypot(x - spot.x, z - spot.z) < STRETCH * 2.2).flatMap((near) => near.seen));
  const bits = new Uint8Array(Math.ceil(count / 8));
  for (let i = 0; i < count; i++) if (!seen.has(i)) bits[i >> 3] |= 1 << (i & 7);
  return { ...spot, share: 1 - seen.size / count, bits };
});
const changes = hidden.map(({ x, z, bits }, n) => ({ x, z, changed: Buffer.from(bits.map((byte, i) => byte ^ (hidden[n - 1]?.bits[i] ?? 0))).toString('base64') }));
fs.writeFileSync(path.join(GAME, 'js/sightlinesRecord.js'), `// Written by \`npm run sightlines\` in tests/. Each spot: where it is, and what changes in what nobody sees from there since the spot before, a bit for each of the pieces and then of the places.
export const PIECES = ${JSON.stringify(names.join('\n')).replaceAll('\\n', ';')}.split(';');
export const PLACES = ${JSON.stringify(places)};
export const SPOTS = [
${changes.map(({ x, z, changed }) => `  [${x}, ${z}, '${changed}'],`).join('\n')}
];
`);
fs.writeFileSync(path.join(GAME, 'tests/fingerprints.json'), `${JSON.stringify(prints, null, 1)}\n`);
console.log(`${names.length} pieces, ${spots.length} spots, ${Math.round(100 * hidden.reduce((sum, { share }) => sum + share, 0) / hidden.length)} % hidden on average, ${Math.round((Date.now() - started) / 1000)} s`);
await browser.close();
process.exit(0);
