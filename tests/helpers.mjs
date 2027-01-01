// The neighbours stay at home unless a scenario asks for traffic, because they would hold up a lap that is being measured.
// The postman and Kalju begin anywhere on their round. Unless a scenario asks for travellers, they ride where the car is not, and answer no horn meant for somebody else.
export const setup = async (page, { hud = false, drive = true, traffic = false, travellers = traffic } = {}) => {
  await page.addStyleTag({
    content: '*{transition:none!important}#loading{display:none!important}' + (hud ? '' : '#hud,#title,#say,#end{display:none!important}'),
  });
  await page.evaluate(async ({ drive, traffic, travellers }) => {
    const a = harmakyla;
    if (!travellers) for (const one of [a.stories.postman, a.stories.kaljusRide]) Object.assign(one, { update: () => { one.rideOnUnseen(); one.root.visible = false; }, hearHorn: () => false });
    if (!traffic) {
      Object.assign(a.stories.traffic, { letOut() {}, letOneBeUnderWay() {} });
      a.stories.traffic.reset();
    }
    a.game_roads = (await import('/js/layout.js')).roads;
    // The first road of its kind: a new house brings a driveway, and all the roads after it move up.
    globalThis.roadOf = (kind) => a.game_roads.findIndex((road) => road.kind === kind);
    globalThis.adv = (s, input) => {
      a.override = input ?? { steer: 0, throttle: 0, brake: 0, handbrake: false, look: 0 };
      for (let i = 0; i < Math.round(s * 60); i++) {
        a.advance(1 / 60);
        a.tracks.flush(a.renderer, a.pose.x, a.pose.z);
      }
    };
    globalThis.at = (road, i, off = 1.2, dir = 1) => {
      const r = a.game_roads[road],
        s = r.samples[i % r.samples.length],
        n = r.samples[(i + 2) % r.samples.length];
      let tx = n.x - s.x,
        tz = n.z - s.z;
      const l = Math.hypot(tx, tz);
      tx *= dir / l;
      tz *= dir / l;
      a.physics.placeAt(s.x - tz * off, s.z + tx * off, Math.atan2(tx, tz));
      a.pose = a.physics.snapshot();
      a.car.pose(a.pose, a.passenger?.pose);
      a.chase.snap(a.physics, a.pose);
    };
    globalThis.look = (x, y, z, tx, ty, tz, fov = 54) => {
      a.freeCamera = true;
      a.camera.fov = fov;
      a.camera.updateProjectionMatrix();
      a.camera.up.set(0, 1, 0);
      a.camera.position.set(x, y, z);
      a.camera.lookAt(tx, ty, tz);
      a.camera.updateMatrixWorld();
    };
    globalThis.autopilot = (s, road, targetSpeed, off = 1.2, dir = 1, each) => {
      const P = a.physics;
      const S = a.game_roads[road].samples;
      for (let k = 0; k < Math.round(s * 60); k++) {
        let b = 0,
          bd = 1e9;
        S.forEach((p, i) => {
          const d = (p.x - P.x) ** 2 + (p.z - P.z) ** 2;
          if (d < bd) {
            bd = d;
            b = i;
          }
        });
        const v = Math.hypot(P.vx, P.vz);
        const la = Math.round(5 + v * 0.75);
        const n = S.length;
        const w = (i) => (a.game_roads[road].closed ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i)));
        const p = S[w(b + dir * la)],
          q = S[w(b + dir * (la + 2))];
        let tx = q.x - p.x,
          tz = q.z - p.z;
        const l = Math.hypot(tx, tz) || 1;
        tx /= l;
        tz /= l;
        const gx = p.x - tz * off,
          gz = p.z + tx * off;
        let e = Math.atan2(gx - P.x, gz - P.z) - P.yaw;
        e = Math.atan2(Math.sin(e), Math.cos(e));
        const input = {
          steer: Math.max(-1, Math.min(1, e * 2.6)),
          throttle: v < targetSpeed ? 0.8 : 0,
          brake: v > targetSpeed + 2 ? 0.6 : 0,
          handbrake: false,
          look: 0,
        };
        a.override = input;
        a.advance(1 / 60);
        a.tracks.flush(a.renderer, a.pose.x, a.pose.z);
        each && each(k, e, v);
      }
    };
    if (drive) {
      a.game.begin();
      document.body.classList.add('driving');
    }
  }, { drive, traffic, travellers });
};

// Where the car is and what light it stands in.
export const carOutside = (page) => page.evaluate(async () => {
  const { shared } = await import('/js/lighting.js');
  const { car, scene, indoors, post, renderer, garageVisit } = harmakyla;
  return {
    car: car.car.id,
    isSeen: car.root.visible && car.root.parent === scene && car.coach.root.parent === car.body,
    isIndoors: indoors.isAway || Boolean(garageVisit.room) || document.body.classList.contains('indoors'),
    light: [shared.uMoonColor.value.r.toFixed(4), car.environment.uuid, post.lamps.length, renderer.shadowMap.enabled].join(),
  };
});

// Into the garage and out again. The car has to stand in there, and then outside as it did before.
export const visitGarage = async (page) => {
  const curtain = () => page.waitForFunction(() => !harmakyla.indoors.isMoving);
  const before = await carOutside(page);
  await page.evaluate(() => { harmakyla.garageVisit.open(); });
  await curtain();
  const inside = await page.evaluate(() => {
    const { garageVisit, car, indoors } = harmakyla;
    return { shown: indoors.room && garageVisit.car.id, isSeen: car.root.visible && car.root.parent === garageVisit.room?.scene };
  });
  await page.evaluate(() => { harmakyla.garageVisit.goOut(); });
  await curtain();
  const after = await carOutside(page);
  const isRight = before.isSeen && inside.shown === before.car && inside.isSeen && JSON.stringify(after) === JSON.stringify(before);
  return { isRight, report: JSON.stringify({ before, inside, after }) };
};

export const choose = async (page, setting, value) => {
  const menu = (await page.evaluate(() => harmakyla.halted)) ? '#halt' : '#title';
  await page.locator(`${menu} .set`).click();
  await page.locator(`#settings section:has(h3:text-is("${setting}")) button:has(b:text-is("${value}"))`).click();
  await page.locator('#settings .done').click();
};
