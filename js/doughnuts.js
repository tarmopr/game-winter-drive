import { rinkDistance } from './layout.js';
import { recall, remember } from './storage.js';

const SPINS_AT_LEAST = 0.45;
const FULL_TURN = Math.PI * 2;
const NEARLY_ROUND = 0.35;
const PATIENCE = 0.9;
const IMPRESSES_MURI = 3;
const COUNTED = [['Üks', 'One'], ['Kaks', 'Two'], ['Kolm', 'Three'], ['Neli', 'Four'], ['Viis', 'Five'], ['Kuus', 'Six'], ['Seitse', 'Seven'], ['Kaheksa', 'Eight'], ['Üheksa', 'Nine'], ['Kümme', 'Ten']];

export const ICE_SURPRISES = 1;

const wordsFor = (count) => COUNTED[count - 1] ?? [String(count), String(count)];

export class Doughnuts {
  constructor({ game, sound, passenger, surprises }) {
    Object.assign(this, { game, sound, passenger, surprises });
    this.reset();
  }

  reset() {
    this.turned = 0;
    this.count = 0;
    this.steadyFor = 0;
  }

  update(dt, car) {
    const spinning = rinkDistance(car.x, car.z) < 0.5 && Math.abs(car.yawRate) > SPINS_AT_LEAST;
    if (spinning) {
      this.steadyFor = 0;
      this.turned += car.yawRate * dt;
      this.countTurns();
      return;
    }
    this.steadyFor += dt;
    if (!this.turned || this.steadyFor < PATIENCE) return;

    if (this.count) this.judge();
    this.reset();
  }

  countTurns() {
    const count = Math.floor((Math.abs(this.turned) + NEARLY_ROUND) / FULL_TURN);
    if (count <= this.count) return;
    this.count = count;
    const [estonian, english] = wordsFor(count);
    this.game.say(`${estonian}!`, `${english}!`, 4);
  }

  judge() {
    const { count } = this;
    const [estonian, english] = wordsFor(count);
    const cat = Math.min(9.9, 2 + count * 1.3).toFixed(1);
    const comma = cat.replace('.', ',');
    const best = recall('doughnuts') ?? 0;
    const verdict = count > best && best ? ' A new record.' : count < best ? ` Your record is ${best}.` : '';
    if (count > best) remember('doughnuts', count);
    this.surprises.found.add('doughnut');
    this.game.say(
      `${estonian} ${count === 1 ? 'sõõrik' : 'sõõrikut'}! Kass ${comma}, kaja ${comma}, haug 10.`,
      `${english} ${count === 1 ? 'doughnut' : 'doughnuts'}! The cat gives ${cat}, the echo agrees, the pike gives 10.${verdict}`,
      6.5);
    this.sound.chime();
    if (count >= IMPRESSES_MURI) this.passenger.perform('joy');
  }
}
