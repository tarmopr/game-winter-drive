import { clamp, damp, lerp, smoothstep } from './util.js';

const RESTLESS_AFTER = 10;
const SINGS_AFTER = 24;
const SLEEPS_AFTER = 40;
const FAST = 9;
// A hound knows when a wheel is about to leave the ground, and which way to throw his weight.
const FEELS_IT_LIFT = [0.70, 0.92];
const LEANS_AGAINST = 0.15;
const WILDLIFE_REACH = 48;
const ACTS = {
  joy: { seconds: 3.6, barks: [0.25, 0.7, 1.5] },
  grumble: { seconds: 2.2 },
  honk: { seconds: 3.2, horns: [0.7, 1.25] },
  sing: { seconds: 5.5, howls: [0.6, 3.0] },
  perk: { seconds: 0.9 },
  choir: { seconds: 11, howls: [1.6, 4.6, 7.8] },
  startle: { seconds: 1.1 },
  watchWipers: { seconds: 7 },
  talk: { seconds: 2.6 },
};

// What a hound does with a long straight road, over and over. Null is looking about.
const airs = (clock) => ({ out: 1, yaw: 0.10 * Math.sin(clock * 0.7) - 0.05, pitch: -0.12, jaw: 0.38, ears: 0.2 });
const restsChin = (clock) => ({ rest: 1, yaw: 0.35 * Math.sin(clock * 0.5), pitch: 0.04 * Math.sin(clock * 0.9), ears: -0.1 });
const liesDown = (clock) => ({ lie: 1, yaw: 0.45 * Math.sin(clock * 0.37), pitch: -0.05 + 0.05 * Math.sin(clock * 0.6), jaw: 0.10, ears: 0.1, driverGlance: 0 });
const PASTIMES = [{ until: 15, does: airs }, { until: 23, does: null }, { until: 36, does: restsChin }, { until: 42, does: null }, { until: 57, does: airs }, { until: 63, does: null }, { until: 77, does: liesDown }, { until: 84, does: null }];

// Muri the hound: springs carry the body around the seat, and a small mind decides where to look.
export class Passenger {
  constructor(sound, { onHonk }) {
    this.sound = sound;
    this.onHonk = onHonk;
    this.clock = 0;
    this.act = null;
    this.isDriving = false;
    this.stopped = 0;
    this.cruising = 0;
    this.barkAt = 0;
    this.lean = { value: 0, rate: 0 };
    this.surge = { value: 0, rate: 0 };
    this.lastSpeed = 0;
    this.wiperSwing = 0;
    this.pose = { lean: 0, surge: 0, out: 0, toDriver: 0, yaw: 0, pitch: 0, roll: 0, ears: 0, flap: 0, jaw: 0, bounce: 0, sleep: 0, lie: 0, rest: 0, paw: 0, driverGlance: 0, driverShake: 0, window: 0 };
  }

  perform(name) {
    this.act = { ...ACTS[name], name, clock: 0, played: 0 };
  }

  settle() {
    this.act = null;
    this.stopped = 0;
  }

  hearHorn() {
    const asleep = this.stopped > SLEEPS_AFTER;
    this.stopped = Math.min(this.stopped, RESTLESS_AFTER + 1);
    if (asleep) this.perform('startle');
    else if (!this.act) this.perform('perk');
  }

  // Nobody gets bored over a cup of tea.
  dozeOff() {
    this.stopped = Math.max(this.stopped, SINGS_AFTER);
  }

  hit(strength) {
    if (strength > 4) this.sound.yelp();
    if (strength > 1.8 && this.act?.name !== 'choir') this.perform('grumble');
  }

  spring(state, target, dt) {
    state.rate += ((target - state.value) * 130 - state.rate * 9) * dt;
    state.value += state.rate * dt;
  }

  feelMotion(car, dt) {
    const acceleration = clamp((car.speed - this.lastSpeed) / dt, -12, 12);
    this.lastSpeed = car.speed;
    this.spring(this.surge, clamp(-acceleration * 0.011, -0.07, 0.10), dt);
    const thrownOut = clamp(-car.speed * car.yawRate * 0.016, -0.10, 0.10);
    this.spring(this.lean, lerp(thrownOut, -Math.sign(thrownOut) * LEANS_AGAINST, smoothstep(...FEELS_IT_LIFT, car.tipping.strain)), dt);
  }

  keepTime(car, dt, spotted) {
    const speed = Math.hypot(car.vx, car.vz);
    const wasAsleep = this.stopped > SLEEPS_AFTER;
    const before = this.stopped;
    this.stopped = speed < 0.4 ? this.stopped + dt : 0;
    this.cruising = speed > FAST ? this.cruising + dt : Math.max(0, this.cruising - dt * 4);
    if (wasAsleep && !this.stopped) this.perform('startle');
    const reaches = (moment) => before < moment && this.stopped >= moment;
    if (reaches(RESTLESS_AFTER) && !spotted && this.act?.name !== 'choir') this.perform('honk');
    if (reaches(SINGS_AFTER) && !spotted) this.perform('sing');
    return speed;
  }

  playAct(dt) {
    const { act } = this;
    if (!act) return;
    act.clock += dt;
    const cues = act.barks ?? act.horns ?? act.howls ?? [];
    if (act.clock >= cues[act.played]) {
      act.played++;
      if (act.barks) this.bark();
      if (act.horns) {
        this.sound.horn();
        this.onHonk();
      }
      if (act.howls) this.sound.howl();
    }
    if (act.clock > act.seconds) this.act = null;
  }

  bark() {
    this.sound.bark();
    this.snap = 1;
  }

  update(dt, car, animals) {
    if (dt <= 0) return this.pose;
    this.clock += dt;
    this.feelMotion(car, dt);
    const spotted = animals.filter((animal) => animal.distance < WILDLIFE_REACH && animal.seen).sort((a, b) => a.distance - b.distance)[0];
    const speed = this.keepTime(car, dt, spotted);
    this.playAct(dt);
    this.snap = Math.max(0, (this.snap ?? 0) - dt * 5);

    const wish = this.act ? this.actingOut() : this.isDriving ? this.mindsTheRoad(car, spotted) : this.wishes(car, speed, spotted);
    if (this.isDriving) wish.out = wish.toDriver = 0;
    const { pose } = this;
    const follow = (key, target, rate) => { pose[key] = damp(pose[key], target ?? 0, rate, dt); };
    follow('window', wish.out ? 1 : 0, 5);
    follow('out', pose.window > 0.6 ? wish.out : 0, 6);
    for (const key of ['toDriver', 'pitch', 'roll', 'bounce', 'ears']) follow(key, wish[key], 8);
    follow('yaw', wish.yaw, 7);
    follow('sleep', wish.sleep, 1.2);
    follow('lie', wish.lie, 2.6);
    follow('rest', wish.rest, 2.6);
    follow('paw', wish.paw, 7);
    follow('jaw', wish.jaw, 12);
    follow('driverGlance', wish.driverGlance, 6);
    follow('driverShake', wish.driverShake, 6);
    follow('flap', pose.out * clamp(speed / 14, 0, 1), 6);
    pose.lean = this.lean.value;
    pose.surge = this.surge.value;
    pose.snap = this.snap;
    pose.clock = this.clock;
    pose.isDriving = this.isDriving;
    return pose;
  }

  actingOut() {
    const { name, clock } = this.act;
    if (name === 'joy') return { out: 1, yaw: -0.5 + 0.3 * Math.sin(clock * 7), bounce: 1, jaw: 0.45, ears: 0.6, driverGlance: 0.5 };
    if (name === 'grumble') return { yaw: 1.15, pitch: 0.05, ears: -0.5, driverGlance: 0.8, driverShake: 1 };
    if (name === 'honk') {
      const pawing = clock > 0.5 && clock < 1.7;
      return { toDriver: pawing ? 1 : 0, paw: pawing ? 1 : 0, yaw: pawing ? 0.5 : 1.0, pitch: pawing ? 0.35 : -0.05, ears: 0.4, driverGlance: clock > 0.8 ? 1 : 0, driverShake: clock > 1.8 ? 1 : 0 };
    }
    if (name === 'perk') return { yaw: 0.95, pitch: -0.12, ears: 1, driverGlance: 0.4 };
    if (name === 'watchWipers') return { yaw: -0.15 - 0.55 * this.wiperSwing, pitch: -0.10, roll: 0.10 * this.wiperSwing, ears: 0.6, driverGlance: clock > 5.8 ? 0.5 : 0 };
    if (name === 'talk') return { yaw: 1.15 + 0.08 * Math.sin(clock * 5), pitch: 0.05 * Math.sin(clock * 9), jaw: 0.22 + 0.24 * Math.sin(clock * 19), ears: 0.5, driverGlance: clock > 0.4 ? 1 : 0 };
    if (name === 'startle') return { yaw: 0.5 * Math.sin(clock * 9), pitch: -0.25, ears: 1 };
    return { out: name === 'sing' ? 1 : 0.8, yaw: -0.3, pitch: -0.95, jaw: 0.5, ears: -0.2, driverGlance: 0.6 };
  }

  mindsTheRoad(car, spotted) {
    if (spotted) {
      const { yaw, ...rest } = this.pointAt(car, spotted);
      return { ...rest, yaw: -yaw };
    }
    const glancesAcross = Math.sin(this.clock * 0.7) > 0.86;
    return { yaw: glancesAcross ? 1.0 : -car.steer * 0.9, pitch: glancesAcross ? 0.02 : -0.08 + 0.03 * Math.sin(this.clock * 1.3), jaw: 0.30, ears: 0.35, bounce: 0.12, driverGlance: glancesAcross ? 1 : 0 };
  }

  wishes(car, speed, spotted) {
    if (spotted) return this.pointAt(car, spotted);
    if (car.slip > 0.45 && speed > 4) return { yaw: clamp(-car.rearSlip, -1, 1) * 0.6, ears: 1, jaw: 0.35, bounce: 0.3, driverShake: 0 };
    if (this.stopped > SLEEPS_AFTER) return { sleep: 1, rest: 1, pitch: 0.12, roll: 0.10, ears: -0.2 };
    if (this.stopped > 3) {
      const askingDriver = Math.sin(this.clock * 0.9) > 0.2;
      const insists = askingDriver && Math.sin(this.clock * 0.45) > 0.6;
      return { paw: insists ? 1 : 0, toDriver: insists ? 0.35 : 0, yaw: askingDriver ? 1.25 : -0.7, pitch: insists ? -0.12 : 0, roll: askingDriver ? 0.32 * Math.sin(this.clock * 1.7) : 0, jaw: 0.12, ears: 0.3, driverGlance: askingDriver ? 0.5 : 0 };
    }
    const pastime = this.cruising > 4 ? PASTIMES.find(({ until }) => this.cruising % PASTIMES.at(-1).until < until).does : null;
    if (pastime) return pastime(this.clock);
    const curiosity = Math.sin(this.clock * 0.31) + Math.sin(this.clock * 0.83 + 1.7);
    return { yaw: car.steer * 0.35 + 0.38 * Math.tanh(curiosity * 1.8) - 0.12, pitch: -0.06 + 0.05 * Math.sin(this.clock * 0.57), roll: 0.10 * Math.sin(this.clock * 0.43 + 0.6) };
  }

  pointAt(car, animal) {
    const dx = animal.x - car.x;
    const dz = animal.z - car.z;
    const toRight = dz * Math.sin(car.yaw) - dx * Math.cos(car.yaw);
    const ahead = dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw);
    const yaw = clamp(-Math.atan2(toRight, ahead), -1.4, 1.4);
    if (animal.isAvoided) return { yaw: yaw > 0 ? -1.2 : 1.2, pitch: -0.12, ears: -0.3 };
    if (animal.isHushed) return { yaw, pitch: -0.10, ears: 1 };
    if (this.clock > this.barkAt) {
      this.barkAt = this.clock + 0.55 + 0.5 * Math.abs(Math.sin(this.clock * 12.9));
      this.bark();
    }
    return { out: toRight > -3 ? 1 : 0, yaw, pitch: -0.05, ears: 0.8, jaw: 0.2, bounce: 0.5, driverGlance: 0 };
  }
}
