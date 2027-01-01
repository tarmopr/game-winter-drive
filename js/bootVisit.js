import { NO_BOOT } from './reinsWords.js';
import { Browsing } from './browsing.js';
import { BootRoom } from './bootRoom.js';
import { borrowLamplight } from './lamplight.js';
import { THINGS, FITTINGS } from './things.js';

const NAME = ['Pagasnik', 'The boot'];
const MOVING = ['Pagasnikut sõidu ajal ei avata. Muri proovis korra.', 'The boot stays shut while driving. Muri tried it once.'];
const EMPTY = ['Ruumi on. Naabritel on alati midagi anda.', 'There is room. A neighbour always has something to give.'];
const STANDS_STILL = 0.6;
const LINE_STAYS = 4.6;
const LOOKS_IN_AFTER = 0.75;
const SHUTS_FOR = 700;

// Everything you have with you, in the open boot of the car.
export class BootVisit extends Browsing {
  constructor(village) {
    super(village);
    this.rooms = new Map();
    this.key = 'KeyI';
    this.leaves = 'Shut the boot';
    this.startsAt = 'boot';
    for (const id of ['open-boot', 'purse']) document.getElementById(id).addEventListener('click', (event) => {
      event.currentTarget.blur();
      this.open();
    });
  }

  open() {
    const { village } = this;
    const { indoors, physics, game, stroll } = village;
    if (indoors.isAway || indoors.isMoving || game.state === 'title') return;
    if (village.stories.reins.isHeld) {
      game.say(...NO_BOOT, LINE_STAYS);
      return;
    }
    village.driveOn();
    stroll.stop();
    if (Math.hypot(physics.vx, physics.vz) > STANDS_STILL) {
      game.say(...MOVING, LINE_STAYS);
      return;
    }
    village.choice.close();
    indoors.enter(this, async () => {
      this.room = this.roomOf(village.car.car);
      this.room.wearCoatOf(village.car);
      this.room.show(village.purse);
      this.giveLightBack = borrowLamplight();
      return this.room;
    }, NAME);
  }

  roomOf(car) {
    if (!this.rooms.has(car)) this.rooms.set(car, new BootRoom(this.village, car));
    return this.rooms.get(car);
  }

  arrive(room) {
    this.clock = 0;
    room.open();
    this.village.sound.bootOpens();
  }

  updateIndoors(dt) {
    this.clock += dt;
    if (this.clock < LOOKS_IN_AFTER || this.isBrowsing || this.isLeaving) return;
    const { purse, game } = this.village;
    if (!purse.aboard.length) game.say(...EMPTY, LINE_STAYS);
    this.beginBrowsing(this.stock[0]);
  }

  get stock() {
    return [...this.village.purse.aboard, ...Object.keys(FITTINGS)];
  }

  about(id) {
    const { purse } = this.village;
    if (FITTINGS[id]) return { ...FITTINGS[id], note: '', deeds: [] };
    const count = purse.count(id);
    const uses = THINGS[id].uses.map((use) => ({ says: use.says, does: () => this.use(id, use) }));
    return { ...THINGS[id], ...THINGS[id].insideNow?.(this.village.stories), note: count > 1 ? `×${count}` : '', deeds: [...this.presents(id), ...uses] };
  }

  // Whoever stands nearby would not mind one either. The tankard is not for giving away.
  presents(id) {
    const { gifts } = this.village.stories;
    const { taker } = gifts;
    const { uses, onlyFor } = THINGS[id];
    if (!taker || !uses.length || onlyFor?.includes(taker.id) === false) return [];
    return [{ says: taker.to, does: () => this.goOut(() => gifts.give(id, taker)) }];
  }

  use(id, { line, lines, sound, find, pleasesMuri, brings = 0, keeps, outside }) {
    const { purse, game, surprises, passenger, sound: sounds, stories } = this.village;
    if (this.isLeaving) return;
    if (outside) {
      this.goOut(() => stories[outside].begin(id));
      return;
    }
    if (!keeps) purse.take(id);
    if (brings) purse.add(id, brings);
    sounds[sound]();
    if (find) surprises.found.add(find);
    if (pleasesMuri) {
      this.room.pleaseMuri();
      passenger.perform('joy');
    }
    this.timesUsed = (this.timesUsed ?? -1) + 1;
    game.say(...(line ?? lines[this.timesUsed % lines.length]), LINE_STAYS);
    this.room.show(purse);
    if (purse.count(id)) this.describe();
    else this.lookAt(this.stock[0]);
  }

  async goOut(thenOutside = null) {
    if (this.isLeaving) return;
    this.isLeaving = true;
    const { village } = this;
    village.thingsCard.close();
    this.room.shut();
    village.sound.bootShuts();
    await new Promise((resolve) => setTimeout(resolve, SHUTS_FOR));
    this.outside = thenOutside;
    await village.indoors.leave();
    this.isLeaving = false;
  }

  // Behind the curtain, so that everything lies in its place when it opens.
  leave() {
    this.giveLightBack();
    this.outside?.();
  }
}
