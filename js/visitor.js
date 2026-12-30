import { Boarding, TAKES } from './boarding.js';
import { distanceToObstacle } from './colliders.js';
import { mayGoIndoors } from './hallway.js';
import { HOSTS } from './hosts.js';
import { AT_EASE } from './villager.js';
import { Way } from './way.js';
import { clamp, damp, wrapAngle } from './util.js';

const PACE = 1.35;
const SEEN_WITHIN = 60;
const HEARD_WITHIN = 26;
const SOUNDS_WITHIN = 34;
const [KNOCKS_AT, WAITS_AT] = [0.60, 1.42];
const STANDS_ASIDE = 0.95;
const HOST = { at: 0.30, pace: 1.2 };
const [BY_THE_HINGES, BY_THE_HANDLE] = [-1, 1];
const TURNS_ROUND = 6;
const LOOKS_WHERE_IT_GOES = 0.6;
const NEEDS_ROOM = 0.42;
const KNOCKING = { seconds: 1.0, arm: { forward: 1.62, out: 0.05, bend: 0.75 }, beats: 3 };
const TURNS_HANDLE = { seconds: 0.6, arm: { forward: 1.05, out: 0.10, bend: 0.45 } };
const STAMPS_FOR = 0.9;
const HOST_COMES_AFTER = 1.1;
const DOOR_OPENS_IN = 0.55;
const PULLS_DOOR = { seconds: 0.55, arm: { forward: 1.25, out: 0.45, bend: 0.12 } };
const DOOR_SHUTS_IN = 0.9;
const BEHIND_DOOR = -0.40;
const LINE_STAYS = 3.3;
const [WAITS_FOR_WORD, NODS_FOR] = [3, 1.3];
const FACES_AT = 1.62;
const WAVES = { forward: 1.75, out: 0.30, bend: 1.25 };
const WAVES_FOR = 1.8;
const WAVES_BACK = { forward: 1.35, out: 0.20, bend: 1.45, from: 1.1, until: 2.7 };
const FOLDED = { forward: 0.30, out: 0.10, bend: 1.20, inward: 0.55 };
const POINTS_IN = { forward: 0.35, out: 0.62, bend: 0.55 };
const CLEAR_OF_THRESHOLD = 0.55;
const BODY = { r: 0.28, kind: 'soft' };
const PLAYER = { box: true, hx: 0.80, hz: 1.90 };

// Nobody stands like a post: the weight goes from one leg to the other, and the eyes wander.
const stands = (t, pose = AT_EASE) => ({ ...pose, turn: 0.16 * Math.sin(t * 0.8) * Math.sin(t * 0.33), tilt: 0.05 * Math.sin(t * 1.1), lean: 0.02 + 0.02 * Math.sin(t * 0.9) });
const reaches = (arm, pose = AT_EASE) => ({ ...pose, arms: [pose.arms[0], arm] });
const AT_HOME = { ...AT_EASE, arms: [FOLDED, FOLDED] };

const facing = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

// What a neighbour does between the driver's seat and a warm room: gets out, walks round to the door, knocks, says hello and goes in. And later all of it the other way round.
// It goes on whether anybody watches or not, so that nobody appears or disappears.
export class Visitor {
  constructor(traffic, who, car) {
    const { village } = traffic;
    Object.assign(this, { traffic, village, who, car, person: car.driver, sound: village.sound, grid: village.physics.grid });
    mayGoIndoors(this.person.root);
    this.boarding = new Boarding(car.model, car.driver);
    this.body = { x: 0, z: 0, pace: 0, ...BODY };
    this.script = this.hostScript = null;
    this.isInCar = true;
    this.isTalking = this.isGreeting = false;
  }

  get isInside() {
    return !this.isInCar && !this.script;
  }

  get isOnFoot() {
    return this.script !== null && this.isAfoot;
  }

  get distance() {
    const { x, z } = this.village.physics;
    return Math.hypot(this.at.x - x, this.at.z - z);
  }

  get isSeen() {
    return this.distance < SEEN_WITHIN;
  }

  get quietly() {
    return this.who.treadsSoftly ?? 1;
  }

  // Without a word and without anybody seeing it, as at the beginning of an evening.
  beInside() {
    this.stop();
    this.isInCar = false;
  }

  beInCar() {
    this.stop();
    this.isInCar = true;
    this.car.takeSeat();
  }

  stop() {
    this.script = this.hostScript = null;
    this.isAfoot = false;
    this.isTalking = this.isGreeting = false;
    this.grid.remove(this.body);
    this.person.root.visible = false;
    this.car.model.openDoor(0);
    this.car.isDoorOpen = false;
    this.door?.close();
    this.dismissHost();
  }

  goIn(id) {
    this.play(this.enter(id), id);
  }

  comeOut(id) {
    if (this.isInCar) return;
    this.play(this.comeBack(id), id);
  }

  play(script, id) {
    this.age = 0;
    this.door = this.traffic.doorOf(id);
    this.at = this.isInCar ? this.boarding.beside : this.door.before(0);
    this.script = script;
    this.script.next();
  }

  update(dt) {
    this.age += dt;
    if (this.hostScript?.next(dt).done) this.hostScript = null;
    if (!this.script) return;
    if (this.script.next(dt).done) this.script = null;
    this.person.root.visible = !this.isInside && this.isSeen;
  }

  * enter(id) {
    yield* this.getOut();
    const { door } = this;
    const { behindCar } = this.boarding;
    const [corner, front] = door.wayFrom(behindCar);
    yield* this.walk([this.at, behindCar, corner, front, door.before(KNOCKS_AT)].filter(Boolean));
    if (id === this.who.home) yield* this.letOneselfIn();
    else if (HOSTS[id]) yield* this.beWelcomed(id);
    else yield* this.openDoor();
    yield* this.walk([this.at, door.wayInside(BY_THE_HINGES)[0]]);
    yield* this.pullDoorShut(door.inward + Math.PI);
    yield* this.wait(DOOR_SHUTS_IN);
    this.isAfoot = false;
    this.grid.remove(this.body);
    this.dismissHost();
  }

  * comeBack(id) {
    const { door } = this;
    const front = door.before(WAITS_AT, STANDS_ASIDE);
    const isGuest = id !== this.who.home && HOSTS[id];
    this.at = door.before(BEHIND_DOOR);
    this.standUp(door.inward + Math.PI);
    if (isGuest) this.placeHost(id, door.wayInside(BY_THE_HANDLE)[1]);
    door.open();
    this.hear(() => this.sound.creak());
    yield* this.wait(DOOR_OPENS_IN, () => reaches(TURNS_HANDLE.arm));
    yield* this.walk([this.at, door.before(CLEAR_OF_THRESHOLD)]);
    if (isGuest) this.meanwhile(this.hostComes());
    yield* this.walk([this.at, front]);
    if (isGuest) yield* this.sayGoodbye(id);
    else yield* this.pullDoorShut(this.facingDoor);
    const { beside, behindCar } = this.boarding;
    const [corner, middle] = door.wayFrom(behindCar);
    yield* this.walk([this.at, middle, corner, behindCar, beside].filter(Boolean));
    yield* this.turnTo(this.boarding.heading);
    yield* this.getIn();
  }

  * getOut() {
    this.car.isDoorOpen = true;
    this.isInCar = false;
    this.hear(() => this.sound.carDoor(this.quietly));
    yield* this.film((t) => t);
    this.standUp(this.boarding.heading, this.boarding.beside);
  }

  * getIn() {
    this.isAfoot = false;
    this.grid.remove(this.body);
    this.car.model.coachRoot.add(this.person.root);
    this.car.isDoorOpen = true;
    this.hear(() => this.sound.carDoor(this.quietly));
    yield* this.film((t) => TAKES - t);
    this.isInCar = true;
    this.car.takeSeat();
  }

  * film(at) {
    let dt = yield;
    for (let t = 0; t < TAKES; t += dt = yield) this.boarding.show(at(t), dt);
    this.boarding.show(at(TAKES), dt);
    this.car.isDoorOpen = false;
    this.hear(() => this.sound.shutCarDoor(this.quietly));
  }

  standUp(heading, at = this.at) {
    this.at = { x: at.x, z: at.z };
    this.isAfoot = true;
    this.heading = heading;
    this.village.scene.add(this.person.root);
    this.person.root.scale.setScalar(1);
    this.person.root.rotation.set(0, heading, 0);
    this.height = this.door.heightAt(this.at);
    this.stand(0, 0, AT_EASE);
  }

  stand(dt, pace, pose) {
    const { x, z } = this.at;
    this.height = dt ? damp(this.height, this.door.heightAt(this.at), 14, dt) : this.height;
    this.person.placeAt(x, this.height, z, this.heading);
    this.person.wanted = pose;
    if (this.person.update(dt, pace) && this.isSeen) this.village.tracks.stampPrint(x, z, this.heading, 0.26, 0.10);
    this.grid.remove(this.body);
    this.grid.add(Object.assign(this.body, { x, z, pace }));
  }

  turn(heading, dt) {
    this.heading += wrapAngle(heading - this.heading) * (1 - Math.exp(-TURNS_ROUND * dt));
  }

  * walk(points) {
    const way = new Way(points);
    let travelled = 0;
    while (travelled < way.length) {
      const dt = yield;
      const { heading } = way.at(travelled);
      if (this.isTalking || this.isCarInTheWay(heading)) {
        this.turn(facing(this.at, this.village.physics), dt);
        this.stand(dt, 0, AT_EASE);
        continue;
      }
      const pace = PACE * this.quietly ** 0.5 * clamp(Math.cos(wrapAngle(heading - this.heading)), 0.15, 1);
      travelled += pace * dt;
      const { x, z } = way.at(Math.min(travelled, way.length));
      this.at = { x, z };
      this.turn(heading, dt);
      this.stand(dt, pace, this.quietly < 1 ? { ...AT_EASE, lean: 0.16, nod: 0.1 } : AT_EASE);
    }
  }

  isCarInTheWay(heading) {
    const { x, z, yaw } = this.village.physics;
    const ahead = { x: this.at.x + Math.sin(heading) * LOOKS_WHERE_IT_GOES, z: this.at.z + Math.cos(heading) * LOOKS_WHERE_IT_GOES };
    return distanceToObstacle(Object.assign(PLAYER, { x, z, yaw }), ahead.x, ahead.z) < NEEDS_ROOM;
  }

  * wait(seconds, pose = () => AT_EASE, heading = this.heading) {
    for (let t = 0; t < seconds;) {
      const dt = yield;
      t += dt;
      this.turn(heading, dt);
      this.stand(dt, 0, pose(t));
    }
  }

  * turnTo(heading) {
    yield* this.wait(0.45, undefined, heading);
    this.heading = heading;
  }

  get facingDoor() {
    return facing(this.at, this.door.before(HOST.at));
  }

  // Backwards and aside, out of the way of the door.
  * stepBack() {
    const { door } = this;
    for (let out = KNOCKS_AT; out < WAITS_AT;) {
      const dt = yield;
      out = Math.min(WAITS_AT, out + PACE * 0.7 * dt);
      this.at = door.before(out, STANDS_ASIDE * (out - KNOCKS_AT) / (WAITS_AT - KNOCKS_AT));
      this.turn(this.facingDoor, dt);
      this.stand(dt, -PACE * 0.7, AT_EASE);
    }
  }

  * openDoor() {
    const { door } = this;
    yield* this.turnTo(door.inward);
    yield* this.wait(TURNS_HANDLE.seconds, () => reaches(TURNS_HANDLE.arm));
    door.open();
    this.hear(() => this.sound.creak());
    yield* this.stepBack();
  }

  * pullDoorShut(heading) {
    yield* this.turnTo(heading);
    yield* this.wait(PULLS_DOOR.seconds, () => reaches(PULLS_DOOR.arm));
    this.shutDoor();
  }

  // Snow stays outside.
  * letOneselfIn() {
    if (this.quietly === 1) {
      this.hear(() => { this.sound.thump(1.2); });
      for (let t = 0; t < STAMPS_FOR;) {
        const dt = yield;
        t += dt;
        this.turn(this.door.inward, dt);
        this.stand(dt, PACE, AT_EASE);
      }
      this.hear(() => { this.sound.thump(1.0); });
    }
    yield* this.openDoor();
  }

  * beWelcomed(id) {
    const { door } = this;
    yield* this.turnTo(door.inward);
    this.hear(() => this.sound.knock());
    yield* this.wait(KNOCKING.seconds, (t) => reaches({ ...KNOCKING.arm, bend: KNOCKING.arm.bend + 0.28 * Math.sin((t / KNOCKING.seconds) * Math.PI * 2 * KNOCKING.beats) }));
    yield* this.stepBack();
    yield* this.wait(HOST_COMES_AFTER, stands);
    this.placeHost(id, door.before(BEHIND_DOOR));
    this.meanwhile(this.hostOpens());
    yield* this.waitForHost();
    const [hello, answer] = HOSTS[id].welcomes[this.who.id];
    const isHeard = yield* this.exchange({ by: this.who, says: hello }, { by: HOSTS[id], says: answer, pose: POINTS_IN });
    if (isHeard) this.village.surprises.found.add('at the door');
    this.meanwhile(this.hostGoes());
    yield* this.waitForHost();
  }

  // What the host does goes on by itself, next to what the visitor does.
  meanwhile(script) {
    this.hostScript = script;
    script.next();
  }

  * waitForHost() {
    while (this.hostScript) {
      const dt = yield;
      this.turn(this.facingDoor, dt);
      this.stand(dt, 0, stands(this.age));
    }
  }

  * sayGoodbye(id) {
    yield* this.waitForHost();
    yield* this.exchange({ by: HOSTS[id], says: HOSTS[id].goodbye, pose: WAVES });
    this.meanwhile(this.hostSeesOff());
  }

  placeHost(id, at) {
    this.host = this.traffic.hosts.at(id);
    this.hostAt = at;
    this.hostHeading = this.door.inward + Math.PI;
    this.village.scene.add(this.host.root);
    this.poseHost(0, 0, AT_HOME, this.hostHeading);
  }

  * hostOpens() {
    const { door } = this;
    door.open();
    this.hear(() => this.sound.creak());
    yield* this.hostWaits(DOOR_OPENS_IN, () => reaches(TURNS_HANDLE.arm), this.hostHeading);
    yield* this.hostComes();
  }

  * hostComes() {
    yield* this.hostWalks([this.hostAt, this.door.before(HOST.at)]);
  }

  // Out of the way of the guest, who comes in last and shuts the door.
  * hostGoes() {
    yield* this.hostWalks([this.hostAt, ...this.door.wayInside(BY_THE_HANDLE)]);
  }

  * hostSeesOff() {
    yield* this.hostWaits(WAVES_FOR, () => reaches(WAVES, AT_HOME));
    yield* this.hostStepsBack();
    yield* this.hostWaits(PULLS_DOOR.seconds, () => reaches(PULLS_DOOR.arm), this.door.inward + Math.PI);
    this.shutDoor();
    yield* this.hostWaits(DOOR_SHUTS_IN, () => AT_EASE, this.door.inward + Math.PI);
    this.dismissHost();
  }

  * hostStepsBack() {
    for (let out = HOST.at; out > BEHIND_DOOR;) {
      const dt = yield;
      out -= HOST.pace * 0.7 * dt;
      this.hostAt = this.door.before(out);
      this.poseHost(dt, -HOST.pace * 0.7, AT_EASE, this.door.inward + Math.PI);
    }
  }

  * hostWaits(seconds, pose, heading) {
    for (let t = 0; t < seconds;) {
      const dt = yield;
      t += dt;
      this.poseHost(dt, 0, pose(t), heading);
    }
  }

  dismissHost() {
    this.host?.root.removeFromParent();
    this.host = null;
  }

  * hostWalks(points) {
    const way = new Way(points);
    for (let travelled = 0; travelled < way.length;) {
      const dt = yield;
      const { heading } = way.at(travelled);
      const pace = HOST.pace * clamp(Math.cos(wrapAngle(heading - this.hostHeading)), 0.15, 1);
      travelled += pace * dt;
      const { x, z } = way.at(Math.min(travelled, way.length));
      this.hostAt = { x, z };
      this.poseHost(dt, pace, AT_EASE, heading);
    }
  }

  poseHost(dt, pace, pose, heading = facing(this.hostAt, this.at)) {
    const { door, host, hostAt } = this;
    this.hostHeading += wrapAngle(heading - this.hostHeading) * (1 - Math.exp(-TURNS_ROUND * dt));
    host.root.visible = this.isSeen;
    host.placeAt(hostAt.x, door.heightAt(hostAt), hostAt.z, this.hostHeading);
    host.wanted = pose;
    host.update(dt, pace);
  }

  // One after the other, aloud if somebody is near enough to hear it. Returns whether all of it was heard.
  * exchange(...lines) {
    for (let t = 0; t < WAITS_FOR_WORD && this.isNear && !this.traffic.mayTalk;) {
      const dt = yield;
      t += dt;
      this.stand(dt, 0, stands(this.age));
      this.poseHost(dt, 0, stands(this.age + 2, AT_HOME));
    }
    const isAloud = this.isNear && this.traffic.mayTalk;
    this.isGreeting = true;
    for (const { by, says, pose } of lines) {
      if (isAloud) this.traffic.say(by, says, LINE_STAYS + 0.4);
      const isHost = by !== this.who;
      const speaking = (t, ease) => ({ ...(pose ? reaches(pose, ease) : ease), nod: 0.05 + 0.07 * Math.sin(t * 5.5), tilt: 0.05 * Math.sin(t * 2.3) });
      const listening = (t, ease) => ({ ...stands(this.age, ease), turn: 0, nod: 0.10 * Math.max(0, Math.sin(t * 2.2 - 1)) ** 2 });
      const isWavedAt = (t) => pose === WAVES && t > WAVES_BACK.from && t < WAVES_BACK.until;
      const seconds = isAloud ? LINE_STAYS : NODS_FOR;
      for (let t = 0; t < seconds;) {
        const dt = yield;
        t += dt;
        this.stand(dt, 0, isHost ? listening(t, isWavedAt(t) ? reaches(WAVES_BACK) : AT_EASE) : speaking(t, AT_EASE));
        this.poseHost(dt, 0, isHost ? speaking(t, AT_HOME) : listening(t, AT_HOME));
      }
    }
    this.isGreeting = false;
    return isAloud;
  }

  // Between the two of them, a little below their eyes.
  get stage() {
    const { x, z } = this.door.before((WAITS_AT + HOST.at) / 2);
    return { x, y: this.door.heightAt(this.at) + FACES_AT, z };
  }

  get isNear() {
    return this.distance < HEARD_WITHIN;
  }

  shutDoor() {
    this.door.close(() => this.hear(() => this.sound.thump(1.4 * this.quietly)));
  }

  hear(play) {
    if (this.distance < SOUNDS_WITHIN) play();
  }
}
