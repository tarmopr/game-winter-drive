import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { Talk } from './talk.js';
import { recall, remember } from './storage.js';

const HEARS_WITHIN = 15;
const LEFT_BEHIND = 24;
const ASKS_AFTER = 1.1;
const INVITATION_STAYS = 90;

// A house the driver can walk into: asks at the door, and runs the conversation inside.
// A venue says what happens there: standsAtDoor(), openDoor(pause) -> room, arrive(room), leave() and press(code).
export class Venue {
  constructor(village, { house, entrance, name, storedAs, memory, atDoor, viewOf }) {
    const { physics, game, sound, surprises, choice, purse } = village;
    Object.assign(this, { village, car: physics, game, sound, surprises, choice, purse, house, entrance, name, storedAs, atDoor, viewOf });
    this.talk = new Talk(village);
    this.memory = { ...memory, ...recall(storedAs) };
    this.door = new THREE.Vector3(entrance.x, groundHeight(entrance.x, entrance.z) + 1.9, entrance.z);
    this.startsAt = 'door';
  }

  reset() {
    this.distance = Infinity;
    this.stoodFor = 0;
    this.hasAsked = false;
  }

  keepInMind(news) {
    Object.assign(this.memory, news);
    remember(this.storedAs, this.memory);
  }

  get attraction() {
    return this.isInviting ? this.door.clone() : null;
  }

  distanceTo({ x, z }) {
    return Math.hypot(this.car.x - x, this.car.z - z);
  }

  get isCarStill() {
    return Math.hypot(this.car.vx, this.car.vz) < 0.5;
  }

  get hasOtherPlans() {
    const { evenings, chauffeur, stories } = this.village;
    return chauffeur.isDriving || stories.quietStops.isResting || stories.pastor.isAboard || stories.santa.state === 'aboard' || (evenings.carriesPeople && this.game.state === 'driving');
  }

  update(dt) {
    this.distance = Math.min(this.distanceTo(this.house.gate), this.distanceTo(this.entrance));
    if (this.distance > LEFT_BEHIND) this.hasAsked = false;
    if (this.isInviting && (!this.isCarStill || !this.choice.isOpen)) this.stopInviting();
    this.stoodFor = this.distance < HEARS_WITHIN && this.isCarStill ? this.stoodFor + dt : 0;
    if (this.stoodFor < ASKS_AFTER || this.hasAsked || this.game.isTalking || this.choice.isOpen || this.game.isWrappingUp || this.hasOtherPlans) return;
    this.hasAsked = true;
    this.standsAtDoor();
  }

  invite(line, by = null) {
    this.hasAsked = true;
    this.isInviting = true;
    this.game.say(by ? `${by}: „${line[0]}“` : line[0], by ? `“${line[1]}”` : line[1], INVITATION_STAYS);
    this.choice.ask(this.atDoor, (index) => {
      this.isInviting = false;
      this.game.messageUntil = 0;
      if (index === 0) this.goIn();
    });
  }

  stopInviting() {
    this.isInviting = false;
    this.choice.close();
    this.game.messageUntil = 0;
  }

  goIn() {
    this.village.indoors.enter(this, async (pause) => (this.room ??= await this.openDoor(pause)), this.name);
  }

  // Whatever was going on inside is over.
  leave() {
    this.talk.stop();
    this.choice.close();
    this.game.messageUntil = 0;
    this.later = null;
    this.hasAsked = true;
  }

  after(seconds, then) {
    this.later = { at: this.game.clock + seconds, then };
  }

  hurry() {
    if (this.talk.isGoing) this.talk.hurry();
  }

  press() {
    return false;
  }

  tell(lines, onEnd) {
    this.talk.tell(lines.map(({ by, says, does }) => ({ by: this.company.guests[by], says, does: () => this.lookAt(by, does) })), () => {
      this.company.listenTo(null);
      onEnd();
    });
  }

  lookAt(by, does) {
    this.company.listenTo(by);
    this.village.indoors.lookAt(this.viewOf[by]);
    does?.();
  }

  ask(answers) {
    this.choice.ask(answers.map(({ text }) => text), (index) => answers[index].does());
  }

  updateIndoors() {
    this.talk.update();
    if (!this.later || this.game.clock < this.later.at) return;
    const { then } = this.later;
    this.later = null;
    then();
  }
}
