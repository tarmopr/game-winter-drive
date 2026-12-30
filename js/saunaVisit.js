import { drinkOf } from './drinks.js';
import { houses, sauna } from './layout.js';
import { SaunaRoom } from './saunaRoom.js';
import { Venue } from './venue.js';
import { DOOR_LINES, WOOD_FROM_BARN, WELCOMES, CHATS, AFTER_STEAM, GIVE_UP, LAST_ON_BENCH, WHISK_LINES, GOODBYE, IN_THE_SNOW, TANKARD } from './saunaTalk.js';

const NAME = ['Rannasaun', 'The beach sauna'];
const INTO_THE_SNOW = ['Lumme!', 'Into the snow!'];
const AT_DOOR = [['Lähen lavale', 'Up on the bench'], ['Teine kord', 'Some other time']];
const VIEW_OF = { kaja: 'company', ants: 'near', pekka: 'company' };
const LOOKS_AROUND = 2.4;
const AT_THE_STACK = 14;
const PICKS_UP_IN = 1.1;
const DEGREES = { atRest: 78, perThrow: 9, coolsBy: 0.06 };
const ENDURES_FOR = 2.2;
const OUT_OF_THE_DOOR = 2.6;
const STEAMS_FOR = 14;
const EVERY_PUFF = 0.09;
const HENS_ALONE_FOR = 1.6;
const PEEPS_FOR = 4.2;
const COIN = 50;

const barn = houses.find(({ type }) => type === 'barn');

// An evening on the bench of the beach sauna. Whoever brings firewood once is welcome from then on.
export class SaunaVisit extends Venue {
  constructor(village) {
    super(village, { house: sauna, entrance: sauna.doorway.middle, name: NAME, storedAs: 'sauna', memory: { isWelcome: false, visits: 0, chats: 0, whiskings: 0, spells: 0 }, atDoor: AT_DOOR, viewOf: VIEW_OF });
    this.reset();
  }

  reset() {
    super.reset();
    this.isWoodWanted = false;
    this.hasLogs = false;
    this.atStackFor = 0;
    this.steamsFor = 0;
    this.puffAt = 0;
    this.drunk = 0;
    this.peeping = null;
  }

  save() {
    return { isWoodWanted: this.isWoodWanted, hasLogs: this.hasLogs };
  }

  restore({ isWoodWanted, hasLogs }) {
    Object.assign(this, { isWoodWanted, hasLogs });
  }

  get hasOtherPlans() {
    return this.village.sauna.stage !== null || super.hasOtherPlans;
  }

  update(dt) {
    super.update(dt);
    this.fetchLogs(dt);
    this.steamOff(dt);
  }

  fetchLogs(dt) {
    if (!this.isWoodWanted || this.hasLogs || this.memory.isWelcome) return;
    const isAtStack = this.isCarStill && Math.min(this.distanceTo(barn), this.distanceTo(barn.gate)) < AT_THE_STACK;
    this.atStackFor = isAtStack ? this.atStackFor + dt : 0;
    if (this.atStackFor < PICKS_UP_IN || this.game.isTalking) return;
    this.hasLogs = true;
    this.sound.clack();
    this.game.say(...WOOD_FROM_BARN, 6);
  }

  // What there is to burn, if anything.
  get wood() {
    const { evenings, breakables } = this.village;
    const hasDelivered = evenings.evening.givesSaunaWood && this.game.delivered.has(sauna.id);
    if (this.hasLogs || hasDelivered) return 'logs';
    return breakables.broken.some(({ kind }) => kind === 'fence') ? 'pickets' : null;
  }

  standsAtDoor() {
    if (this.memory.isWelcome) {
      this.invite(DOOR_LINES.again, sauna.person);
      return;
    }
    const { wood } = this;
    if (wood) {
      this.keepInMind({ isWelcome: true });
      this.invite(DOOR_LINES[wood], sauna.person);
      return;
    }
    const [estonian, english] = this.isWoodWanted ? DOOR_LINES.stillNoWood : DOOR_LINES.needsWood;
    this.isWoodWanted = true;
    this.game.say(`${sauna.person}: „${estonian}“`, `“${english}”`, 8);
  }

  get doorstep() {
    return this.village.sauna.doorstep;
  }

  openDoor(pause) {
    return SaunaRoom.build(this.village, pause);
  }

  arrive(room) {
    this.company = room.company;
    for (const id of Object.keys(this.company.guests)) this.company.setAbsent(id, false);
    this.company.tidyUp();
    this.room.showPeeper(0);
    this.degrees = DEGREES.atRest;
    this.throws = 0;
    this.drunk = 0;
    this.hadHens = false;
    const { visits } = this.memory;
    this.keepInMind({ visits: visits + 1 });
    this.sound.creak();
    this.after(LOOKS_AROUND, () => {
      this.surprises.found.add('sauna bench');
      const welcome = visits ? WELCOMES.again[(visits - 1) % WELCOMES.again.length] : WELCOMES.first;
      this.tell(this.purse.hasTankard ? [...welcome, TANKARD.noticed] : welcome, () => this.onBench());
    });
  }

  // Everything ends up here again, until it is too hot.
  onBench() {
    this.village.indoors.lookAt('bench');
    this.ask([
      { text: ['Leili!', 'More steam'], does: () => this.throwWater() },
      { text: ['Vihta!', 'The birch whisk'], does: () => this.whisk() },
      this.purse.hasTankard ? { text: ['Kapp ringi!', 'Pass the tankard round'], does: () => this.offerRound() } : { text: ['Räägi midagi', 'Say something'], does: () => this.chat() },
      { text: INTO_THE_SNOW, does: () => this.tell([GOODBYE], () => this.runOut()) },
    ]);
  }

  throwWater() {
    this.village.indoors.lookAt('stove');
    this.company.throwWater(() => {
      this.degrees += DEGREES.perThrow;
      this.throws++;
      this.company.endure(ENDURES_FOR + this.throws * 0.3);
      this.after(1.1, () => {
        this.village.indoors.lookAt('bench');
        this.after(2.2, () => this.takeStock());
      });
    });
  }

  // The heat decides who stays.
  takeStock() {
    if (this.degrees >= LAST_ON_BENCH.at) {
      this.surprises.found.add('last on the bench');
      this.tell(LAST_ON_BENCH.says, () => this.runOut());
      return;
    }
    const quitter = GIVE_UP.find(({ by, at }) => this.degrees >= at && this.company.isPresent(by));
    if (quitter) this.tell([quitter], () => this.seeOut(quitter));
    else this.tell([this.oneOf(AFTER_STEAM, this.throws - 1)], () => this.onBench());
  }

  seeOut({ by, then }) {
    this.village.indoors.lookAt('exit');
    this.room.swingDoor(OUT_OF_THE_DOOR);
    this.after(0.8, () => {
      this.company.setAbsent(by, true);
      this.after(OUT_OF_THE_DOOR - 0.8, () => {
        this.sound.yell(0.3);
        this.sound.plunge();
        this.after(1.6, () => this.tell([then], () => this.onBench()));
      });
    });
  }

  oneOf(remarks, turn) {
    const said = remarks.filter(({ by }) => this.company.isPresent(by));
    return said[turn % said.length];
  }

  whisk() {
    const { whiskings } = this.memory;
    this.keepInMind({ whiskings: whiskings + 1 });
    this.tell([WHISK_LINES.before], () => {
      this.village.indoors.lookAt('bench');
      this.company.whiskYou(() => this.tell([this.oneOf(WHISK_LINES.after, whiskings)], () => this.onBench()));
    });
  }

  chat() {
    const { chats } = this.memory;
    this.keepInMind({ chats: chats + 1 });
    const told = CHATS.filter((lines) => lines.every(({ by }) => this.company.isPresent(by)));
    this.tell(told[chats % told.length], () => this.onBench());
  }

  // Whoever has seen the hens once knows whom the first sip is for.
  offerRound() {
    if (!this.memory.spells) {
      this.passRound(() => this.oddFeeling());
      return;
    }
    this.ask([
      { text: ['Esimene lonks kerisele', 'The first sip for the stones'], does: () => this.honourOldOnes() },
      { text: ['Kohe ringi', 'Straight round'], does: () => this.passRound(() => this.oddFeeling()) },
    ]);
  }

  passRound(then) {
    const drink = this.purse.takeTankard();
    this.village.indoors.lookAt('company');
    this.company.passRound({
      onSip: (id) => {
        this.sound.swallow();
        if (id === 'you') this.drunk = drinkOf(drink).strength;
        else this.game.say(...TANKARD.sips[id], 4);
      },
      onDone: () => this.after(1.2, then),
    });
  }

  oddFeeling() {
    const drinkers = this.company.present;
    this.tell(drinkers.map((by) => ({ by, says: TANKARD.oddFeeling[by] })), () => {
      this.village.indoors.lookAt('hens');
      this.after(0.7, () => this.company.change(drinkers, true, () => this.after(HENS_ALONE_FOR, () => this.asHens(drinkers))));
    });
  }

  asHens(drinkers) {
    this.hadHens = true;
    this.surprises.found.add('sauna hens');
    const lines = drinkers.map((by) => ({ by, says: TANKARD.asHens[by], does: () => this.cackle(by) }));
    this.tell(lines, () => this.somebodyPeeps(TANKARD.atWindow, () => this.cockCrows(drinkers)));
  }

  cackle(by) {
    this.village.indoors.lookAt('hens');
    this.company.hens.flap(by);
  }

  somebodyPeeps(line, then) {
    this.village.indoors.lookAt('window');
    this.peeping = { since: this.game.clock };
    this.game.say(...line, PEEPS_FOR + 1);
    this.after(PEEPS_FOR + 1, () => {
      this.peeping.until = this.game.clock;
      then();
    });
  }

  // No spell outlasts the first cock-crow.
  cockCrows(drinkers) {
    this.sound.crow();
    this.game.say(...TANKARD.cockCrow, 4);
    this.after(2, () => {
      this.village.indoors.lookAt('hens');
      this.after(1.2, () => this.company.change(drinkers, false, () => this.wonder(drinkers)));
    });
  }

  wonder(drinkers) {
    this.keepInMind({ spells: this.memory.spells + 1 });
    if (drinkers.includes('pekka')) this.company.hens.layEgg('ants');
    this.village.indoors.lookAt('bench');
    this.game.say(...TANKARD.wondering, 6.5);
    this.after(6.5, () => {
      const remarks = ['kaja', 'ants', 'pekka'].filter((by) => drinkers.includes(by)).map((by) => ({ by, says: TANKARD.afterwards[by] }));
      this.tell([...remarks, ...TANKARD.explanation], () => this.onBench());
    });
  }

  honourOldOnes() {
    this.village.indoors.lookAt('stove');
    this.game.say(...TANKARD.firstSip, 5);
    this.company.throwWater(() => this.after(1.5, () => this.passRound(() => this.somebodyPeeps(TANKARD.thanks, () => {
      this.purse.earn(COIN, 'from Vanapagan');
      this.onBench();
    }))));
  }

  showPeeper() {
    if (!this.peeping) return;
    const { since, until = Infinity } = this.peeping;
    const share = Math.min(1, (this.game.clock - since) / 1.4) * Math.max(0, 1 - Math.max(0, this.game.clock - until) / 0.35);
    this.room.showPeeper(share);
    if (share === 0 && this.game.clock > until) this.peeping = null;
  }

  runOut() {
    this.village.indoors.leave(INTO_THE_SNOW);
  }

  leave() {
    super.leave();
    this.sound.creak();
    this.sound.plunge();
    this.sound.yell(0.35);
    this.steamsFor = STEAMS_FOR;
    this.peeping = null;
    if (this.drunk) this.village.chauffeur.takeHome(this.drunk);
    this.drunk = 0;
    this.game.say(...(this.hadHens ? TANKARD.inTheSnow : IN_THE_SNOW[(this.memory.visits - 1) % IN_THE_SNOW.length]), 6);
  }

  // The driver is still hot, and the car shows it.
  steamOff(dt) {
    this.steamsFor -= dt;
    this.puffAt -= dt;
    if (this.steamsFor <= 0 || this.puffAt > 0) return;
    this.puffAt = EVERY_PUFF;
    const { x, z, yaw } = this.car;
    const [side, along] = [(Math.random() - 0.5) * 1.3, (Math.random() - 0.5) * 1.4];
    const at = { x: x + Math.cos(yaw) * side + Math.sin(yaw) * along, z: z - Math.sin(yaw) * side + Math.cos(yaw) * along };
    this.village.puffs.emit({ ...at, y: this.village.pose.y + 1.25 }, { x: this.car.vx * 0.6, y: 0.7, z: this.car.vz * 0.6 }, { size: 0.18, growth: 0.6, life: 1.4, alpha: 0.12 * Math.min(1, this.steamsFor / 5), gravity: -0.3 });
  }

  updateIndoors(dt) {
    super.updateIndoors();
    this.degrees = Math.max(DEGREES.atRest, this.degrees - DEGREES.coolsBy * dt);
    this.room.showDegrees(this.degrees);
    this.showPeeper();
  }
}
