import { CARS } from './cars.js';
import { GARAGE_PICTURES } from './ownWayPictures.js';
import { recall, remember } from './storage.js';

const STORED_AS = 'garage';
const TELLS_FOR = 7;
const ADVISES_FOR = 6;
const ADVISES_AFTER = 6;
const MOVING = 2;
const [FIRST] = CARS;

const stored = () => ({ chosen: FIRST.id, told: [], seen: [], advised: [FIRST.id], ...recall(STORED_AS) });

export const chosenCar = () => CARS.find(({ id }) => id === stored().chosen) ?? FIRST;

// Which cars the driver has earned, which one is on the road, and which ones are still news.
export class Garage {
  constructor(village) {
    const { car, physics, album, todo, keepsakes, game, sound, passenger } = village;
    Object.assign(this, { car, physics, deeds: { album, todo, keepsakes }, game, sound, passenger });
    this.memory = stored();
    this.drivenFor = 0;
    this.heldBack = null;
    car.whenChanged(() => { this.drivenFor = 0; });
    this.showNews();
    this.pasteIn();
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
    this.pasteIn();
  }

  // Every car that has been earned has its place in the album. The picture follows on its first drive.
  pasteIn() {
    this.deeds.album.admit(this.earned.flatMap(({ id }) => GARAGE_PICTURES[id]?.find ?? []));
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

  // Straight from its owner's hands and onto the road, without a sheet over it.
  handOver(id) {
    const car = CARS.find((one) => one.id === id);
    this.keepInMind({ told: [...this.memory.told, id] });
    this.hasShown(car);
    this.choose(car);
    this.car.change(car);
  }

  showNews() {
    const { earned } = this;
    document.body.classList.toggle('new-car', earned.some((car) => this.isNew(car)));
    document.getElementById('title-garage').hidden = earned.length < 2;
  }

  // Every car has its own way of going round a bend, and Muri mentions it once.
  advise({ id, advice }) {
    if (this.memory.advised.includes(id)) return;
    this.keepInMind({ advised: [...this.memory.advised, id] });
    this.game.say(...advice, ADVISES_FOR);
  }

  update(dt) {
    if (this.physics.speed > MOVING) this.drivenFor += dt;
    if (this.game.isTalking || this.game.race || this.game.isWrappingUp || this.game.state === 'title') return;
    if (this.drivenFor > ADVISES_AFTER) this.advise(this.car.car);
    const waiting = this.earned.filter((car) => car !== FIRST && car.id !== this.heldBack && !this.memory.told.includes(car.id));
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
