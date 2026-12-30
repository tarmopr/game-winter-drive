import { setup } from '../helpers.mjs';
export default async (page, shot) => {
  await setup(page, { hud: true });
  console.log(
    await page.evaluate(async () => {
      const a = harmakyla,
        P = a.physics,
        out = [];
      const L = await import('/js/hints.js');
      const { iceRoad, sauna, houses, RINK } = await import('/js/layout.js');
      const church = houses.find((h) => h.type === 'church');
      const drive = (s) => {
        for (let j = 0; j < s * 20; j++) {
          P.vx = 2;
          P.vz = 0;
          a.game.clock += 0.05;
          a.hints.update(0.05);
        }
        P.vx = P.vz = 0;
      };
      const fresh = () => {
        a.hints.told.clear();
        a.hints.quiet = 0;
        a.game.clock += 20;
      };
      a.render = () => {};
      at(0, 300);
      adv(150);
      out.push(`NUDGE parked says ${a.hints.told.size}`);
      const by = (name, x, z, before = () => {}, after = () => {}) => {
        fresh();
        P.placeAt(x, z, 0);
        before();
        a.hints.discoveries = a.surprises.found.size + a.game.delivered.size;
        drive(100);
        const early = a.hints.told.size;
        drive(20);
        out.push(`NUDGE by ${name}: early ${early}, says ${[...a.hints.told]}`);
        after();
      };
      by('church', church.x + 40, church.z);
      by('sauna', sauna.x - 30, sauna.z);
      by('rink', RINK.x, RINK.z - 55);
      const m = iceRoad.samples[5];
      by('ice road', m.x - 8, m.z);
      by('village', -13, 3);
      by(
        'animal',
        -13,
        3,
        () => {
          a.wildlife.herd[0].active = true;
          a.wildlife.herd[0].seen = true;
        },
        () => {
          a.wildlife.herd[0].active = false;
        },
      );
      by(
        'serving helper',
        -13,
        3,
        () => {
          a.kratt.state = 'serving';
        },
        () => {
          a.kratt.state = 'lost';
        },
      );
      by(
        'midnight',
        -13,
        3,
        () => {
          a.midnight.clock = 5;
        },
        () => {
          a.midnight.clock = null;
        },
      );
      fresh();
      P.placeAt(-13, 3, 0);
      drive(230);
      const before = a.hints.told.size;
      drive(3000);
      out.push(
        `NUDGE anywhere: ${before} in 230 s, ${a.hints.told.size} in the end, missing ${a.todo.unfinished.map(({ id }) => id).filter((id) => !a.hints.told.has(id))}`,
      );
      fresh();
      drive(200);
      a.surprises.found.add('kirik');
      drive(100);
      out.push(`NUDGE after a discovery: ${a.hints.told.size}`);
      fresh();
      a.chauffeur.isDriving = true;
      drive(400);
      a.chauffeur.isDriving = false;
      out.push(`NUDGE Muri drives: ${a.hints.told.size}`);
      return out.join('\n');
    }),
  );
};
