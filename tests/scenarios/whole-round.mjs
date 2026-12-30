import { setup } from '../helpers.mjs';
const SEED = +(process.env.SEED || 1),
  PACE = +(process.env.PACE || 16),
  LIMIT = +(process.env.LIMIT || 420),
  EVERY = +(process.env.EVERY || 20);
export default async (page, shot) => {
  await setup(page, { hud: true, traffic: true });
  await page.evaluate(
    async ({ SEED, PACE }) => {
      const L = await import('/js/layout.js'),
        C = await import('/js/colliders.js');
      const a = harmakyla,
        P = a.physics,
        G = a.game;
      a.override = null;
      a.titleBlend = 0;
      a.paused = true;
      const nodes = [],
        adj = [];
      L.roads.forEach((r) => {
        if (r.kind === 'drive') return;
        const base = nodes.length;
        r.samples.forEach((s, i) => {
          nodes.push(s);
          adj.push([]);
          if (i) {
            adj[base + i].push(base + i - 1);
            adj[base + i - 1].push(base + i);
          }
        });
        if (r.closed) {
          adj[base].push(nodes.length - 1);
          adj[nodes.length - 1].push(base);
        }
      });
      for (let i = 0; i < nodes.length; i++)
        for (let j = i + 1; j < nodes.length; j++)
          if (Math.hypot(nodes[i].x - nodes[j].x, nodes[i].z - nodes[j].z) < 1.6 && !adj[i].includes(j)) {
            adj[i].push(j);
            adj[j].push(i);
          }
      const near = (x, z) => {
        let b = 0,
          d = 1e9;
        nodes.forEach((n, i) => {
          const q = (n.x - x) ** 2 + (n.z - z) ** 2;
          if (q < d) {
            d = q;
            b = i;
          }
        });
        return b;
      };
      const route = (f, t) => {
        const prev = new Int32Array(nodes.length).fill(-1),
          q = [f];
        prev[f] = f;
        for (let h = 0; h < q.length; h++) {
          const c = q[h];
          if (c === t) break;
          for (const n of adj[c])
            if (prev[n] < 0) {
              prev[n] = c;
              q.push(n);
            }
        }
        const p = [];
        for (let c = t; c !== f; c = prev[c]) {
          p.push(c);
          if (prev[c] < 0) return null;
        }
        return p.reverse();
      };
      let seed = SEED;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const S = (globalThis.S = { t: 0, hits: [], stuck: [], rescues: 0, cam: [], delivered: [], off: 0, spin: 0, maxV: 0, jump: 0 });
      const down = new Set();
      const key = (code, on) => {
        if (on === down.has(code)) return;
        on ? down.add(code) : down.delete(code);
        dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true }));
      };
      const step = P.step.bind(P);
      P.step = (i, d) => {
        step(i, d);
        if (P.impact > 1.2) S.hits.push([+S.t.toFixed(0), +P.impact.toFixed(1), +P.x.toFixed(0), +P.z.toFixed(0)]);
      };
      let path = null,
        k = 0,
        tgId = null,
        reverse = 0,
        still = 0,
        plan = {},
        queue = [],
        lastCam = null;
      globalThis.play = (seconds) => {
        for (let n = 0; n < seconds * 60 && G.state === 'driving'; n++) {
          const tg = G.target;
          if (!tg) break;
          if (tg.marker.house.id !== tgId || k++ % 30 === 0) {
            tgId = tg.marker.house.id;
            path = route(near(P.x, P.z), near(tg.marker.x, tg.marker.z));
          }
          const v = Math.hypot(P.vx, P.vz);
          S.maxV = Math.max(S.maxV, v);
          if (k % 6 === 0) {
            let e = 0;
            if (path?.length) {
              const q = Math.min(path.length - 1, Math.round(5 + v * 0.8)),
                n = nodes[path[q]],
                m = nodes[path[Math.max(0, q - 2)]];
              let tx = n.x - m.x,
                tz = n.z - m.z;
              const l = Math.hypot(tx, tz) || 1;
              const gx = n.x - (tz / l) * 1.0,
                gz = n.z + (tx / l) * 1.0;
              e = Math.atan2(gx - P.x, gz - P.z) - P.yaw;
              e = Math.atan2(Math.sin(e), Math.cos(e));
            }
            e += (rnd() - 0.5) * 0.1;
            const left = path?.length ?? 0;
            let want = Math.min(PACE, 3 + left * 0.42) * (1 - Math.min(0.65, Math.abs(e) * 0.8));
            if (tg.distance < 7) want = 0;
            still = v < 0.4 && want > 1 ? still + 0.1 : Math.max(0, still - 0.2);
            if (still > 1.6 && reverse <= 0) {
              reverse = 1.4 + rnd();
              still = 0;
              S.stuck.push([+S.t.toFixed(0), +P.x.toFixed(0), +P.z.toFixed(0)]);
            }
            if (
              document.getElementById('say').classList.contains('on') &&
              /Stuck/.test(document.getElementById('say-en').textContent) &&
              S.t - (S.lastR ?? -9) > 6
            ) {
              S.lastR = S.t;
              S.rescues++;
              dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' }));
              dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyR' }));
              still = 0;
              reverse = 0;
              path = null;
              tgId = null;
            }
            if (reverse > 0) reverse -= 0.1;
            const st = reverse > 0 ? -Math.sign(e) : Math.abs(e) > 0.07 ? Math.sign(e) : 0;
            queue.push({ at: S.t + 0.12, up: reverse <= 0 && v < want, down: reverse > 0 || (v > want + 1 && v > 0.5), left: st > 0, right: st < 0 });
          }
          while (queue.length && queue[0].at <= S.t) {
            const q = queue.shift();
            key('KeyW', q.up);
            key('KeyS', q.down);
            key('KeyA', q.left);
            key('KeyD', q.right);
          }
          const had = G.delivered.size;
          a.advance(1 / 60);
          if (k % 3 === 0) a.tracks.flush(a.renderer, a.pose.x, a.pose.z);
          S.t += 1 / 60;
          if (G.delivered.size > had) S.delivered.push([tgId, +S.t.toFixed(0)]);
          if (P.offroad > 0.6) S.off += 1 / 60;
          if (Math.abs(P.rearSlip) > 0.8 && v > 4) S.spin += 1 / 60;
          const c = a.camera.position;
          let worst = 9,
            kind = '';
          for (const o of P.grid.near(c.x, c.z)) {
            if (o.kind === 'brush' || o.kind === 'fence') continue;
            const d = C.distanceToObstacle(o, c.x, c.z);
            if (d < worst) {
              worst = d;
              kind = o.kind;
            }
          }
          if (worst < 0.1 && (!S.cam.length || S.t - S.cam.at(-1)[0] > 1))
            S.cam.push([+S.t.toFixed(1), kind, +worst.toFixed(2), +c.x.toFixed(0), +c.z.toFixed(0)]);
          if (lastCam) {
            const j = c.distanceTo(lastCam) - v / 60;
            if (j > S.jump) {
              S.jump = j;
            }
          }
          lastCam = c.clone();
        }
        return G.state;
      };
    },
    { SEED, PACE },
  );
  let t = 0,
    n = 0;
  while (t < LIMIT) {
    const st = await page.evaluate((e) => {
      const s = play(e);
      harmakyla.render();
      return s;
    }, EVERY);
    await shot('h' + String(n++).padStart(2, '0'));
    t += EVERY;
    if (st !== 'driving') break;
  }
  console.log(
    JSON.stringify(await page.evaluate(() => ({ ...S, t: +S.t.toFixed(0), state: harmakyla.game.state, left: 8 - harmakyla.game.delivered.size }))),
  );
};
