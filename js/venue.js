import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { Talk } from './talk.js';
import { recall, remember } from './storage.js';

const DRIVES_OFF_BEYOND = 2;
const ASKS_AGAIN_BEYOND = 8;
const ASKS_AFTER = 1.1;
const INVITATION_STAYS = 90;
const QUESTION_STAYS = 600;
const HAS_COMPANY = ['Autos juba istub keegi. Vii ta enne kohale.', 'Somebody is already sitting in the car. Take them where they are going first.'];

// A house the driver can walk into: asks at the door, and runs the conversation inside.
// A venue says what happens there: doorstep, standsAtDoor(), openDoor(pause) -> room, arrive(room), leave() and press(code).
export class Venue {
  constructor(village, { house, entrance, name, storedAs, memory, atDoor, viewOf, hearsWithin = 15 }) {
    const { physics, game, sound, surprises, choice, purse } = village;
    Object.assign(this, { village, car: physics, game, sound, surprises, choice, purse, house, entrance, name, storedAs, atDoor, viewOf, hearsWithin });
    this.talk = new Talk(village);
    this.memory = { ...memory, ...recall(storedAs) };
    this.door = new THREE.Vector3(entrance.x, groundHeight(entrance.x, entrance.z) + 1.9, entrance.z);
    this.startsAt = 'door';
  }

  reset() {
    this.distance = Infinity;
    this.stoodFor = 0;
    this.askedFrom = null;
    this.isInviting = false;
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
    const { chauffeur, stories } = this.village;
    return chauffeur.isDriving || stories.reins.isHeld || stories.quietStops.isResting || stories.oneSki.hasTheFloor || stories.yards.isNearerThan(this.distance);
  }

  update(dt) {
    this.distance = Math.min(this.distanceTo(this.house.gate), this.distanceTo(this.entrance));
    if (this.isInviting && (this.distanceTo(this.askedFrom) > DRIVES_OFF_BEYOND || !this.choice.isOpen)) this.stopInviting();
    if (this.askedFrom && this.distanceTo(this.askedFrom) > ASKS_AGAIN_BEYOND) this.askedFrom = null;
    this.stoodFor = this.distance < this.hearsWithin && this.isCarStill ? this.stoodFor + dt : 0;
    if (this.stoodFor < ASKS_AFTER || this.askedFrom || this.game.isTalking || this.choice.isOpen || this.game.isWrappingUp || this.hasOtherPlans) return;
    this.noteAsking();
    if (this.village.isCarFull) this.game.say(...HAS_COMPANY, 5);
    else this.standsAtDoor();
  }

  // For whoever said no at first.
  get deed() {
    const canAskAgain = this.stoodFor > ASKS_AFTER && this.askedFrom && !this.game.isTalking && !this.hasOtherPlans && !this.village.isCarFull;
    return canAskAgain ? { says: this.atDoor[0], does: () => this.standsAtDoor() } : null;
  }

  noteAsking() {
    this.askedFrom = { x: this.car.x, z: this.car.z };
  }

  invite(line, by = null) {
    this.noteAsking();
    this.isInviting = true;
    this.game.say(by ? `${by}: „${line[0]}“` : line[0], by ? `“${line[1]}”` : line[1], INVITATION_STAYS);
    this.choice.ask(this.atDoor, (index) => {
      this.isInviting = false;
      this.game.messageUntil = 0;
      if (index === 0) this.walkIn();
    });
  }

  // Whoever stops here once more is asked once more.
  stopInviting() {
    this.isInviting = false;
    this.askedFrom = null;
    this.choice.close();
    this.game.messageUntil = 0;
  }

  walkIn() {
    this.village.stroll.to(this.doorstep, () => this.goIn());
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
    this.noteAsking();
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

  // { name, pitch, person } of whoever is talking.
  voiceOf(by) {
    return this.company.guests[by];
  }

  tell(lines, onEnd) {
    this.talk.tell(lines.map(({ by, says, does }) => ({ by: this.voiceOf(by), says, does: () => this.lookAt(by, does) })), () => {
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

  // Stays in sight until something happens.
  remark(by, [estonian, english]) {
    const { name, pitch } = this.voiceOf(by);
    this.lookAt(by);
    this.sound.mumble(6, pitch);
    this.game.say(`${name}: „${estonian}“`, `“${english}”`, QUESTION_STAYS);
  }

  pose(by, says, answers) {
    this.remark(by, says);
    this.choice.ask(answers.map(({ text }) => text), (index) => {
      this.company.listenTo(null);
      this.game.messageUntil = 0;
      answers[index].does();
    });
  }

  updateIndoors() {
    this.talk.update();
    if (!this.later || this.game.clock < this.later.at) return;
    const { then } = this.later;
    this.later = null;
    then();
  }
}
