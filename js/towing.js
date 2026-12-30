import { contact } from './carPhysics.js';
import { clamp, wrapAngle } from './util.js';

const JUMPED = 3;
const KICK_FADES = 5;
const SPREADS_MASS = 0.6;
const LINES_UP_AT = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1];

// What hangs on the hook: it follows by its drawbar, cuts the corners a little, folds up when somebody reverses
// without thinking, and gets caught on whatever it does not pass.
export class Towing {
  // hookAt: how far behind the middle of the car the hook is, as a negative number. drawbar: from the hook to the axle it
  // rolls on. sharpest: the bend at which it touches the car. hull: its circles, measured forward from that axle.
  constructor(car, { mass, hookAt, drawbar, sharpest, hull }) {
    Object.assign(this, { car, mass, hookAt, drawbar, sharpest, hull });
    this.turnsLike = mass * (drawbar * drawbar + SPREADS_MASS);
    this.lineUp();
  }

  get hook() {
    const { x, z, yaw } = this.car;
    return { x: x + Math.sin(yaw) * this.hookAt, z: z + Math.cos(yaw) * this.hookAt };
  }

  // Straight behind the car if there is room, else where there is. What it stands in anyway lets it out.
  lineUp() {
    this.ball = this.hook;
    this.kick = this.turning = 0;
    const turned = LINES_UP_AT.map((turn) => this.car.yaw + turn);
    this.heading = turned.find((heading) => !this.touching(heading).length) ?? this.car.yaw;
    this.letsOut = new Set(this.touching(this.heading));
  }

  placeOf(part, heading) {
    const reach = part.z - this.drawbar;
    return { rx: Math.sin(heading) * reach, rz: Math.cos(heading) * reach };
  }

  touching(heading) {
    const { x, z } = this.hook;
    return this.hull.flatMap((part) => {
      const { rx, rz } = this.placeOf(part, heading);
      return this.car.grid.near(x + rx, z + rz).filter((o) => o.kind !== 'brush' && contact(o, x + rx, z + rz, part.r));
    });
  }

  follow(dt) {
    const { x, z } = this.hook;
    if (Math.hypot(x - this.ball.x, z - this.ball.z) > JUMPED) this.lineUp();
    const pulled = Math.atan2(x - this.ball.x + Math.sin(this.heading) * this.drawbar, z - this.ball.z + Math.cos(this.heading) * this.drawbar);
    this.turning = wrapAngle(pulled - this.heading) / dt + this.kick;
    this.kick *= Math.exp(-KICK_FADES * dt);
    this.turnTo(this.heading + this.turning * dt);
    if (this.letsOut.size) this.leaveBehind();
    this.collide();
    this.ball = this.hook;
  }

  turnTo(heading) {
    this.heading = this.car.yaw + clamp(wrapAngle(heading - this.car.yaw), -this.sharpest, this.sharpest);
  }

  leaveBehind() {
    const still = new Set(this.touching(this.heading));
    for (const o of this.letsOut) if (!still.has(o)) this.letsOut.delete(o);
  }

  collide() {
    const { car } = this;
    for (const part of this.hull) {
      const start = this.placeOf(part, this.heading);
      for (const o of car.grid.near(this.hook.x + start.rx, this.hook.z + start.rz)) {
        if (this.letsOut.has(o)) continue;
        const { rx, rz } = this.placeOf(part, this.heading);
        const at = { x: this.hook.x + rx, z: this.hook.z + rz };
        const hit = contact(o, at.x, at.z, part.r);
        if (hit) car.meet(o, hit, this.bodyAt(at, rx, rz, hit));
      }
    }
  }

  // A blow from the side swings it round the hook, and one along the drawbar reaches the car.
  bodyAt(at, rx, rz, { nx, nz }) {
    const { car } = this;
    const { mass, inertia } = car.dynamics;
    const all = mass + this.mass;
    const [dx, dz] = [Math.sin(this.heading), Math.cos(this.heading)];
    const [hx, hz] = [at.x - rx - car.x, at.z - rz - car.z];
    const swings = rz * nx - rx * nz;
    const isFolded = Math.abs(wrapAngle(this.heading - car.yaw)) > this.sharpest - 0.01 && Math.sign(swings) === Math.sign(wrapAngle(this.heading - car.yaw));
    const [px, pz] = isFolded ? [nx, nz] : [dx * (nx * dx + nz * dz), dz * (nx * dx + nz * dz)];
    const arm = hz * px - hx * pz;
    const share = px * px + pz * pz;
    const turns = isFolded ? 0 : (swings * swings) / this.turnsLike;
    return {
      ...at,
      vx: car.vx + car.yawRate * hz + this.turning * rz,
      vz: car.vz - car.yawRate * hx - this.turning * rx,
      lightness: share / all + (arm * arm) / inertia + turns,
      shift: (metres) => {
        const push = metres / (share / all + turns);
        car.x += (push * px) / all;
        car.z += (push * pz) / all;
        if (!isFolded) this.turnTo(this.heading + (push * swings) / this.turnsLike);
      },
      push: (impulse) => {
        car.vx += (impulse * px) / all;
        car.vz += (impulse * pz) / all;
        car.yawRate += (impulse * arm) / inertia;
        if (isFolded) return;
        const kick = (impulse * swings) / this.turnsLike;
        this.kick += kick;
        this.turning += kick;
      },
    };
  }
}
