import { CARS } from './cars.js';
import { recall, remember } from './storage.js';

const STORED_AS = 'garage';
const TELLS_FOR = 7;
const [FIRST] = CARS;

const stored = () => ({ chosen: FIRST.id, told: [], seen: [], ...recall(STORED_AS) });

export const chosenCar = () => CARS.find(({ id }) => id === stored().chosen) ?? FIRST;

// Which cars the driver has earned, which one is on the road, and which ones are still news.
export class Garage {
  constructor(village) {
    const { car, album, todo, keepsakes, game, sound, passenger } = village;
    Object.assign(this, { car, deeds: { album, todo, keepsakes }, game, sound, passenger });
    this.memory = stored();
    this.showNews();
  }

  isEarned(car) {
    return car === FIRST || car.key.opens(this.deeds);
  }

  get earned() {
    return CARS.filter((car) => this.isEarned(car));
  }

  keepInMind(news) {
    Object.assign(this.memory, news);
    remember(STORED_AS, this.memory);
    this.showNews();
  }

  isNew({ id }) {
    return id !== FIRST.id && !this.memory.seen.includes(id);
  }

  hasShown({ id }) {
    if (!this.memory.seen.includes(id)) this.keepInMind({ seen: [...this.memory.seen, id] });
  }

  choose(car) {
    this.keepInMind({ chosen: car.id });
  }

  showNews() {
    const { earned } = this;
    document.body.classList.toggle('new-car', earned.some((car) => this.isNew(car)));
    document.getElementById('title-garage').hidden = earned.length < 2;
  }

  update() {
    if (this.game.isTalking || this.game.state === 'title') return;
    const waiting = this.earned.filter((car) => car !== FIRST && !this.memory.told.includes(car.id));
    if (!waiting.length) return;
    this.keepInMind({ told: [...this.memory.told, ...waiting.map(({ id }) => id)] });
    const [{ name }] = waiting;
    const line = waiting.length === 1
      ? [`Garaažis ootab sind ${name}.`, `${name} is waiting for you in the garage. You will find it in the pause menu.`]
      : [`Garaažis ootab sind ${waiting.length} autot.`, `${waiting.length} cars are waiting for you in the garage. You will find it in the pause menu.`];
    this.passenger.perform('joy');
    this.sound.chime();
    this.game.say(...line, TELLS_FOR);
  }
}
