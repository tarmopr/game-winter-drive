export default async (page, shot) => {
  const st = () =>
    page.evaluate(() => {
      const a = harmakyla,
        p = a.physics;
      return {
        st: a.game.state,
        x: +p.x.toFixed(1),
        z: +p.z.toFixed(1),
        yaw: +p.yaw.toFixed(2),
        v: +p.speed.toFixed(1),
        snd: a.sound.context?.state ?? a.sound.ctx?.state,
        scale: a.scale,
        hl: [a.headlights, a.highBeam],
        w: a.renderer.domElement.width,
        active: document.activeElement?.id,
      };
    });
  const w = (ms) => page.waitForTimeout(ms);
  const k = page.keyboard;
  await page.evaluate(() => {
    harmakyla.paused = false;
  });
  await w(1500);
  await shot('0title');
  await page.click('#start');
  await w(400);
  console.log('a start', JSON.stringify(await st()));
  await k.down('KeyW');
  await w(1200);
  await shot('1blend');
  await w(1800);
  console.log('b throttle 3s', JSON.stringify(await st()));
  await k.down('ArrowLeft');
  await w(500);
  await k.up('ArrowLeft');
  console.log('c left .5s', JSON.stringify(await st()));
  await k.press('KeyL');
  await w(300);
  await shot('2high');
  await k.press('KeyC');
  await w(900);
  await shot('3cam2');
  await k.press('KeyC');
  await w(900);
  await shot('4hood');
  await k.press('KeyL');
  await w(300);
  await shot('5off');
  console.log('d lights off', JSON.stringify(await st()));
  await k.press('KeyL');
  await k.press('KeyC');
  await k.down('KeyE');
  await w(1200);
  await shot('6look');
  await k.up('KeyE');
  await w(4000);
  await k.up('KeyW');
  await shot('7crash');
  console.log('e ran on', JSON.stringify(await st()));
  await k.press('KeyR');
  await w(500);
  await shot('8rescue');
  console.log('f rescue', JSON.stringify(await st()));
  await page.setViewportSize({ width: 1000, height: 700 });
  await w(400);
  await shot('9resize');
  console.log('g resize', JSON.stringify(await st()));
  await k.down('KeyS');
  await w(2500);
  await k.up('KeyS');
  console.log('h reverse', JSON.stringify(await st()));
  await k.press('KeyM');
  console.log('i mute', await page.textContent('#sound'));
};
