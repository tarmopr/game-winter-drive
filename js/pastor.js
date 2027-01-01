import { houses, groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { Villager, AT_EASE } from './villager.js';
import { PUB_PEOPLE } from './pubPeople.js';
import { FrontDoor } from './frontDoor.js';
import { mayGoIndoors } from './hallway.js';
import { RoadsideScene, isTakenByOthers } from './roadsides.js';
import { rearDoor, seatInCar, steppingOut } from './backSeat.js';
import { clamp, wrapAngle } from './util.js';

const APPEARS_AFTER = 1;
const APPEARS_BEYOND = 60;
const STAYS_NEAR_CHURCH = 90;
const KEEPS_APART = 22;
const HEARS_WITHIN = 11;
const PASSED_WITHIN = 12;
const WALKS = 1.35;
const LOOKED_AT = 1.25;
const ARRIVES_WITHIN = 16;
const CHATS_EVERY = 11;
const ASKS_AFTER = 5.4;

const HELLO = ['Kas sõidad kõrtsi poole? Jalgsi ma ei saa. Kogudus näeb.', 'Are you going past the pub? I cannot walk there. The parish would see me.'];
const ANSWERS = [['Hüppa peale', 'Hop in'], ['Täna mitte', 'Not tonight']];
const PASSED_BY = ['Kõrts on kohe siinsamas! … Head teed siis.', 'The pub is just over there! … Safe travels, then.'];
const REFUSED = ['Pole midagi. Kannatlikkus on voorus. Ma harjutan.', 'Never mind. Patience is a virtue. I am practising.'];
const ABOARD = ['Aitäh! Ma lähen sinna hingi päästma. Kella üheteistkümneni.', 'Thank you! I go there to save souls. Until eleven.'];
const CHATTER = [
  ['Kirik ja kõrts on kõrvuti põhjusega. Kaugemale poleks keegi jõudnud.', 'There is a reason the church and the pub are neighbours. Nobody would have made it any further.'],
  ['Kiirusepiirang on üheteistkümnes käsk.', 'The speed limit is the eleventh commandment.'],
  ['Kaardimäng ei ole patt. Kaotamine on.', 'Playing cards is not a sin. Losing is.'],
  ['Me sõidame vist ringiga. Ka see on tee.', 'I believe we are going the long way round. That, too, is a way.'],
];
const REGRET = ['Nüüd ma tean, mida tundis Joona. Ja mida tundis vaal.', 'Now I know how Jonah felt. And how the whale felt.'];
const HITS = ['Issand hoidku. … Ja hoiabki, näe.', 'Lord preserve us. … And look, He does.'];
const ARRIVED = ['Tule ka sisse. Ütle, et laulad kooris.', 'Come in with me. Tell them you sing in the choir.'];

const church = houses.find(({ type }) => type === 'church');
const pub = houses.find(({ type }) => type === 'pub');
const nearChurch = ({ x, z }) => Math.hypot(x - church.gate.x, z - church.gate.z);

// The pastor would like a lift from the church to the pub, and knows how to get you through its door.
export class Pastor extends RoadsideScene {
  constructor(scene, village) {
    super(village, { appearsAfter: APPEARS_AFTER, radius: 0.42, eyeHeight: 1.45 });
    const wool = villageMaterial({ vertexColors: true, roughness: 0.9 }, { wrap: 0.32, ambient: 1.6 });
    const { name, pitch, scale, outfit } = PUB_PEOPLE.pastor;
    Object.assign(this, { name, pitch });
    this.person = new Villager(wool, { ...outfit, length: 0.62 });
    this.person.root.scale.set(...scale);
    mayGoIndoors(this.person.root);
    this.root.add(this.person.root);
    scene.add(this.root);
    this.seated = seatInCar(village.car, outfit);
    this.places = this.roadsides.filter((spot) => nearChurch(spot) < STAYS_NEAR_CHURCH).sort((a, b) => nearChurch(a) - nearChurch(b));
    this.heading = 0;
    this.pubDoor = new FrontDoor(village, pub);
    this.reset();
  }

  reset() {
    super.reset();
    this.seated.root.visible = false;
    this.chats = 0;
    this.hasCalled = this.hasPrayed = false;
  }

  save() {
    const state = this.isUnwell ? 'aboard' : this.state;
    return { state: ['aboard', 'done'].includes(state) ? state : 'away' };
  }

  restore({ state }) {
    if (state === 'aboard') this.sitDown();
    else this.state = state;
  }

  get isAboard() {
    return this.state === 'aboard';
  }

  get isUnwell() {
    return this.state === 'unwell';
  }

  get patient() {
    return this.person;
  }

  get voice() {
    return { name: this.name, pitch: this.pitch };
  }

  get regret() {
    return REGRET;
  }

  feelSick() {
    this.state = 'unwell';
    this.seated.root.visible = false;
    this.root.visible = true;
  }

  stand(x, z, heading) {
    this.root.position.set(x, groundHeight(x, z), z);
    this.root.rotation.y = heading;
  }

  feelBetter() {
    this.sitDown();
  }

  unwell() {}

  get attraction() {
    if (['inviting', 'unwell'].includes(this.state)) return null;
    return this.choice.isOpen ? super.attraction?.setY(this.root.position.y + LOOKED_AT) ?? null : super.attraction;
  }

  update(dt) {
    super.update(dt);
    this.pubDoor.update(dt);
  }

  // Whoever finds the pub without him finds him there already.
  isInside() {
    if (this.state !== 'done') this.leave();
  }

  away() {
    const { game, village } = this;
    const isOut = ['driving', 'finished'].includes(game.state) && game.progress >= this.appearsAfter && village.mode.brings('pastor') && !game.isRoadTaken;
    const carriesOthers = village.evenings.carriesPeople && game.state === 'driving';
    if (!isOut || carriesOthers) return;
    const spot = this.places.find(({ x, z }) => Math.hypot(x - this.car.x, z - this.car.z) > APPEARS_BEYOND && !isTakenByOthers(village, this, x, z, KEEPS_APART));
    if (spot) this.standAt(spot);
  }

  standAt(spot) {
    super.standAt(spot);
    this.heading = this.root.rotation.y;
    this.hasCalled = false;
  }

  perform(dt) {
    const toCar = Math.atan2(this.car.x - this.root.position.x, this.car.z - this.root.position.z);
    this.heading += wrapAngle(toCar - this.heading) * (1 - Math.exp(-2.5 * dt));
    this.root.rotation.y = this.heading;
    const isCalling = this.state === 'waiting' && this.distance < 45;
    const wave = Math.sin(this.clock * 5);
    const cold = 0.02 * Math.sin(this.clock * 9);
    const clasped = [{ forward: 0.52 + cold, out: 0.02, bend: 1.22, inward: 0.75 }, { forward: 0.52 + cold, out: 0.02, bend: 1.28, inward: 0.75 }];
    this.person.wanted = { ...AT_EASE, nod: 0.04, tilt: 0.05 * Math.sin(this.clock * 0.7), arms: isCalling ? [clasped[0], { forward: 0.25, out: 1.85 + 0.18 * wave, bend: 0.75 }] : clasped };
    this.person.update(dt);
  }

  waiting(dt) {
    if (this.distance > 85) return;
    this.perform(dt);
    const isFree = !this.game.isTalking && !this.choice.isOpen && !this.game.isWrappingUp && !this.game.awaits(church);
    if (!isFree || this.village.isCarFull || this.village.chauffeur.isDriving || this.game.isByHorse) return;
    if (this.distance < HEARS_WITHIN && this.isCarStill) this.greet();
    else if (this.distance < PASSED_WITHIN && this.car.speed > 7 && !this.hasCalled) {
      this.hasCalled = true;
      this.say(PASSED_BY, 4);
    }
  }

  say([estonian, english], seconds = 5) {
    this.speaksUntil = this.clock + Math.min(seconds - 0.6, estonian.length * 0.05);
    this.sound.mumble(6, this.pitch);
    this.game.say(`${this.name}: „${estonian}“`, `“${english}”`, seconds);
  }

  greet() {
    this.state = 'asking';
    this.asksAt = this.clock + 1.2;
    this.say(HELLO, 90);
  }

  asking(dt) {
    this.perform(dt);
    if (this.isLeftBehind) {
      this.choice.close();
      this.game.messageUntil = 0;
      this.state = 'waiting';
      return;
    }
    if (this.clock < this.asksAt || this.choice.isOpen) return;
    this.choice.ask(ANSWERS, (index) => {
      this.state = index === 0 ? 'boarding' : 'content';
      if (index === 0) this.game.messageUntil = 0;
      else this.say(REFUSED);
    });
  }

  boarding(dt) {
    if (this.isLeftBehind) {
      this.state = 'waiting';
      return;
    }
    if (this.walkTowards(rearDoor(this.car, this.root.position), dt) < 0.25) this.climbIn();
  }

  // Returns how far there is still to go.
  walkTowards(goal, dt) {
    const { x, z } = this.root.position;
    const left = Math.hypot(goal.x - x, goal.z - z);
    const step = Math.min(left, WALKS * dt);
    this.heading += wrapAngle(Math.atan2(goal.x - x, goal.z - z) - this.heading) * (1 - Math.exp(-5 * dt));
    if (left > 0) this.moveTo(x + ((goal.x - x) / left) * step, z + ((goal.z - z) / left) * step, this.heading);
    this.person.wanted = AT_EASE;
    this.person.update(dt, WALKS);
    return left - step;
  }

  sitDown() {
    this.leave('aboard');
    this.seated.root.visible = true;
    this.chatAt = this.clock + CHATS_EVERY;
    this.stoodFor = 0;
  }

  climbIn() {
    this.sitDown();
    this.sound.slam();
    this.chase.shake = 0.2;
    this.passenger.perform('perk');
    this.surprises.found.add('pastor ride');
    this.say(ABOARD, ASKS_AFTER);
  }

  aboard(dt) {
    const { car, seated } = this;
    const hands = [{ forward: 0.5, out: 0.02, bend: 1.2, inward: 0.6 }, { forward: 0.5, out: 0.02, bend: 1.2, inward: 0.6 }];
    seated.wanted = { ...seated.ride, nod: 0.04, turn: 0.4 * Math.sin(this.clock * 0.41), tilt: clamp(-(car.yawRate ?? 0) * 0.10, -0.2, 0.2), arms: hands };
    seated.expression.isTalking = this.clock < this.speaksUntil;
    seated.update(dt);
    const isThere = Math.min(Math.hypot(car.x - pub.gate.x, car.z - pub.gate.z), Math.hypot(car.x - pub.doorstep.x, car.z - pub.doorstep.z)) < ARRIVES_WITHIN;
    if (isThere && this.isCarStill) {
      this.getOff();
      return;
    }
    if (this.game.isTalking || this.clock < this.chatAt || this.chats >= CHATTER.length) return;
    this.chatAt = this.clock + CHATS_EVERY;
    this.say(CHATTER[this.chats++], 5.4);
  }

  hit(impact) {
    if (!this.isAboard || impact < 2 || this.hasPrayed || this.game.isTalking) return;
    this.hasPrayed = true;
    this.say(HITS, 4.5);
  }

  getOff() {
    this.seated.root.visible = false;
    this.sound.slam();
    const at = steppingOut(this.car, pub.doorstep);
    this.heading = Math.atan2(this.car.x - at.x, this.car.z - at.z);
    this.moveTo(at.x, at.z, this.heading);
    this.root.visible = true;
    this.state = 'inviting';
    this.way = this.pubDoor.wayFrom(at);
    this.village.stories.pub.keepInMind({ isOpen: true });
    this.village.stories.pub.invite(ARRIVED, this.name);
  }

  // Walks to the door whatever the answer.
  inviting(dt) {
    if (this.village.stories.pub.isInviting) {
      this.perform(dt);
      return;
    }
    const { pubDoor, root: { position }, way } = this;
    if (this.walkTowards(way[0], dt) < 0.15) way.shift();
    if (pubDoor.letIn(position)) this.sound.creak();
    if (!way.length) this.leave();
  }

  leave(state) {
    this.pubDoor?.close();
    super.leave(state);
  }
}
