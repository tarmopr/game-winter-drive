// What a frame costs. A tool, not a check: the numbers depend on the computer, so compare two versions on the same one.
import { setup } from '../helpers.mjs';

export default async (page) => {
  await setup(page);
  const cost = await page.evaluate(() => {
    const { physics, wildlife, renderer } = harmakyla;
    wildlife.wait = 1e9;
    const median = (times) => times.sort((a, b) => a - b)[times.length >> 1];
    const timed = (work) => {
      const from = performance.now();
      work();
      return performance.now() - from;
    };
    const onTheRoad = () => {
      at(0, 40);
      autopilot(3, 0, 12);
    };
    const gl = renderer.getContext();
    const drawn = new Uint8Array(4);

    onTheRoad();
    const steps = Array.from({ length: 15 }, () => {
      at(0, 40);
      return timed(() => {
        for (let i = 0; i < 4000; i++) physics.step({ steer: Math.sin(i / 200) * 0.3, throttle: 0.4, brake: 0, handbrake: false }, 1 / 120);
      }) / 4;
    });

    onTheRoad();
    const [village, drawing] = [[], []];
    for (let frame = 0; frame < 240; frame++) {
      village.push(timed(() => harmakyla.advance(1 / 60)));
      // Reading a pixel back waits for the graphics chip.
      drawing.push(timed(() => {
        harmakyla.render();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, drawn);
      }));
    }
    return { step: median(steps), village: median(village), drawing: median(drawing), calls: renderer.info.render.calls };
  });
  console.log(`one physics step ${cost.step.toFixed(1)} µs, two of them a frame; the whole village ${cost.village.toFixed(2)} ms; drawing ${cost.drawing.toFixed(1)} ms with ${cost.calls} draw calls`);
};
