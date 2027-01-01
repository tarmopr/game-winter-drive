import * as THREE from 'three';
import { groundHeight, houses } from './layout.js';
import { villageMaterial } from './lighting.js';
import { Doorway } from './doorway.js';
import { STRAW_MEN, STRAW_MAN_ARMS, STRAW_MAN_HIPS, StrawMan } from './strawMan.js';
import { Tiptoe } from './tiptoe.js';
import { ALREADY_HERE, DOORSTEPS, FROM_THE_WINDOW, TOOMAS } from './toomasWords.js';
import { clamp } from './util.js';

const HIPS_OF_GUESTS = 0.90;
const LINING = 0.18;
// How far into the evening he first gets in, and how many times he does.
const COMES_AT = 2;
const COMES_AGAIN_AFTER = { progress: 2, seconds: 150 };
const COMES_AT_MOST = 2;
// Once he has been passed on, and parked, he only comes on some evenings, except when the year turns.
const FIRST_FINDS = ['tahma-toomas', 'fourteen'];
const COMES_ON_ONE_IN = 3;
const STILL_BELOW = 0.5;
const STANDS_FOR = 1.6;
const NEAR_YARD = 10;
// Nobody can be put down where the car stands.
const BESIDE_STEPS = 1.1;
const ROOM_FOR_HIM = 3.4;
const LEFT_YARD = 26;
const MOVES_ON = { beyond: 75, after: 12 };
const DOORS_ON_THE_WAY = 2;
const LINE_STAYS = 5;
const SEEN_WITHIN = 24;
const FLASH = 7;
const FACE = 1.3;
const FROM_BEHIND = 0.94 * Math.PI;
// Whoever has something to do out in the yard tonight would meet him in person.
const IS_OUTSIDE = {
  tamme: ({ tractor }) => tractor.state === 'waiting',
  vana: ({ yesterdaysCar }) => yesterdaysCar.isThere,
};

const homes = houses.filter(({ id }) => DOORSTEPS[id]).map((house) => ({ house, doorway: new Doorway(house) }));
const homeOf = (id) => homes.find(({ house }) => house.id === id);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// Nobody wants to be left with him when the year ends, so he goes from door to door. Somebody has put him into your car.
export class TahmaToomas {
  constructor(scene, village) {
    const { physics, game, sound, surprises, passenger, mode } = village;
    Object.assign(this, { scene, village, car: physics, game, sound, surprises, passenger, mode });
    this.material = villageMaterial({ vertexColors: true, roughness: 0.96 }, { wrap: 0.35, ambient: 1.5 });
    this.figure = new StrawMan(this.material, pick(STRAW_MEN));
    this.root = this.figure.root;
    this.root.visible = false;
    this.tiptoe = new Tiptoe(scene, village);
    this.seat = new THREE.Vector3();
    village.car.whenChanged((car) => {
      this.takeSeat(car);
      if (this.isInCar) this.sitInCar();
    });
    surprises.visitors.push((house) => this.comesUnseen(house));
    surprises.news.push((id) => (this.standsAt?.house.id === id ? this.complaint : null));
    this.reset();
  }

  reset() {
    Object.assign(this, { clock: 0, still: 0, times: 0, isInCar: false, standsAt: null, doors: [], comesAt: { progress: COMES_AT, clock: Infinity }, unseenFor: 0, quietYard: null, hasReadNote: false, hasHeardWhy: false, comesTonight: Math.random() * COMES_ON_ONE_IN < 1, complaint: pick(ALREADY_HERE) });
    this.awake = new Set();
    this.remarks = new Set();
    this.root.visible = false;
  }

  save() {
    return { times: this.times, isInCar: this.isInCar, standsAt: this.standsAt?.house.id, doors: this.doors, awake: [...this.awake], comesIn: this.comesAt.progress - this.game.progress };
  }

  restore({ times, isInCar, standsAt, doors, awake, comesIn }) {
    Object.assign(this, { times, isInCar, doors, standsAt: null, hasReadNote: true, hasHeardWhy: true });
    this.awake = new Set(awake);
    this.comesAt = { progress: this.game.progress + comesIn, clock: times ? this.clock + COMES_AGAIN_AFTER.seconds : Infinity };
    this.quietYard = homeOf(standsAt)?.house ?? null;
    if (isInCar) this.sitInCar();
    else if (standsAt) this.standAt(homeOf(standsAt));
  }

  // His arms do not fold, so he moves away from the window, and in a small car he is squeezed. In the open he sits like a doll, in a closed car the wrong way round, and looks out of the rear window.
  takeSeat({ seats: { guest: [x, y, z], guestLegs }, dynamics: { stance: { reach } } }) {
    const room = reach.aside - LINING;
    const mayMove = Math.max(0, room - STRAW_MAN_ARMS);
    this.isOutside = guestLegs !== undefined;
    this.squeezed = this.isOutside ? 1 : Math.min(1, room / STRAW_MAN_ARMS);
    this.seat.set(this.isOutside ? x : clamp(x, -mayMove, mayMove), y + HIPS_OF_GUESTS - STRAW_MAN_HIPS, z);
  }

  get speed() {
    return Math.hypot(this.car.vx, this.car.vz);
  }

  awayFrom({ x, z }) {
    return Math.hypot(this.car.x - x, this.car.z - z);
  }

  sitInCar() {
    const { root, village: { car } } = this;
    this.wear(car.materials.figure);
    car.body.add(root);
    root.position.copy(this.seat);
    root.rotation.set(0, this.isOutside ? 0 : Math.PI, 0);
    root.scale.x = this.squeezed;
    this.figure.sit(this.isOutside);
    root.visible = !this.village.isCarFull;
  }

  standAt(home, place = null) {
    const { root } = this;
    this.standsAt = home;
    this.unseenFor = 0;
    this.comeOut();
    if (!place) {
      const { house, doorway } = home;
      place = { ...doorway.before(house.entrance.to - house.entrance.from + 0.42, 1.42), heading: Math.atan2(house.front.x, house.front.z) };
    }
    root.position.set(place.x, groundHeight(place.x, place.z), place.z);
    root.rotation.set(0, place.heading, 0);
  }

  comeOut() {
    this.wear(this.material);
    this.figure.stand();
    this.root.scale.x = 1;
    this.scene.add(this.root);
    this.root.visible = true;
  }

  wear(material) {
    for (const part of this.figure.parts) part.material = material;
  }

  update(dt) {
    this.clock += dt;
    if (this.game.state === 'title') return;
    this.still = this.speed < STILL_BELOW ? this.still + dt : 0;
    if (this.quietYard && this.awayFrom(this.quietYard.yard) > LEFT_YARD) this.quietYard = null;
    if (this.isInCar) this.ride();
    else if (this.standsAt) this.stand(dt);
    else if (this.isDue && this.mayGetIn) this.getIn();
  }

  get isDue() {
    return this.times < COMES_AT_MOST && this.isExpected && this.mode.brings('toomas') && (this.game.progress >= this.comesAt.progress || this.clock > this.comesAt.clock);
  }

  get isExpected() {
    const { album, stories: { calendar } } = this.village;
    return this.comesTonight || this.times > 0 || FIRST_FINDS.some((find) => !album.found.has(find)) || calendar.holidays.some(({ name }) => name === 'naarid');
  }

  get isUndisturbed() {
    return this.still > STANDS_FOR && this.village.stories.yards.mayAnswer && !this.game.isTalking;
  }

  get mayGetIn() {
    return this.isUndisturbed && !this.village.isCarFull && !this.village.stories.quietStops.isResting;
  }

  getIn() {
    this.times++;
    this.isInCar = true;
    this.hasReadNote = false;
    this.sitInCar();
    this.sound.slam();
    this.passenger.perform('startle');
    this.game.say(...(this.doors.length ? TOOMAS.isBack : pick(TOOMAS.getsIn)), LINE_STAYS);
    if (this.doors.length) this.surprises.found.add('back again');
  }

  ride() {
    const { isCarFull, isAtTheWheel, stroll } = this.village;
    if (!stroll.act) this.root.visible = !isCarFull;
    if (this.game.isTalking || isCarFull || !isAtTheWheel) return;
    if (!this.hasReadNote) this.readNote();
    else if (!this.hasHeardWhy) this.hearWhy();
    else if (this.yard && this.still > STANDS_FOR) this.hint();
  }

  readNote() {
    this.hasReadNote = true;
    const names = this.doors.map((id) => homeOf(id).house.person);
    this.game.say(...(names.length ? TOOMAS.names(names.join(', ')) : TOOMAS.note), LINE_STAYS + 1);
  }

  hearWhy() {
    this.hasHeardWhy = true;
    this.game.say(...TOOMAS.why, LINE_STAYS + 1);
  }

  get yard() {
    return homes.find(({ house }) => this.awayFrom(house.yard) < NEAR_YARD) ?? null;
  }

  // The house whose yard the car stands in, if he could be left there.
  get home() {
    const { yard: home } = this;
    if (!home) return null;
    const { house: { id } } = home;
    const { stories, stories: { slippers, yards, traffic } } = this.village;
    const isSomebodyAbout = IS_OUTSIDE[id]?.(stories) || traffic.neighbours.some(({ visitor }) => visitor.isOnFoot && visitor.isNear);
    const isTaken = this.game.expects(id) || this.awake.has(id) || this.doors.includes(id) || yards.isOut({ id }) || slippers.awaits(id);
    return isTaken || isSomebodyAbout ? null : home;
  }

  // Each at most once an evening.
  hint() {
    const { headlights } = this.village;
    if (this.awake.has(this.yard.house.id)) this.remark('awake');
    else if (!this.home) this.remark('notHere');
    else if (headlights) this.remark('lampsOn');
  }

  remark(name) {
    if (this.remarks.has(name)) return;
    this.remarks.add(name);
    this.game.say(...TOOMAS[name], LINE_STAYS);
  }

  get deed() {
    if (!this.isInCar || !this.isUndisturbed || this.village.headlights || this.village.isCarFull) return null;
    const { home } = this;
    if (!home || this.awayFrom(home.doorway.before(BESIDE_STEPS)) < ROOM_FOR_HIM) return null;
    return { says: TOOMAS.deed, does: () => this.carryTo(home) };
  }

  comesUnseen({ id }) {
    if (this.quietYard?.id === id) return true;
    return this.isInCar && !this.village.headlights && this.home?.house.id === id;
  }

  carryTo(home) {
    const { house, doorway } = home;
    const owner = ([estonian, english]) => this.game.say(`${house.person}: „${estonian}“`, `“${english}”`, LINE_STAYS);
    this.comeOut();
    this.tiptoe.to({
      house, doorway, load: this.root, wears: DOORSTEPS[house.id].wears,
      tells: {
        explains: () => this.game.say(...TOOMAS.tiptoe, LINE_STAYS),
        looksOut: (times) => owner(FROM_THE_WINDOW[times % FROM_THE_WINDOW.length]),
        isCaught: () => owner(TOOMAS.walks),
        isMarked: () => this.mark(),
        isLeftAt: (place) => this.leaveAt(home, place),
        isFound: () => this.beFound(house, owner),
        isBack: () => this.passenger.perform('joy'),
        isSentBack: () => this.sendBack(house),
        changesMind: () => this.changeMind(),
      },
    });
  }

  mark() {
    this.game.say(...TOOMAS.two, LINE_STAYS + 1);
    this.surprises.found.add('two toomases');
  }

  leaveAt(home, place) {
    this.isInCar = false;
    this.doors.push(home.house.id);
    this.quietYard = home.house;
    this.complaint = pick(ALREADY_HERE);
    this.standAt(home, place);
  }

  sendBack(house) {
    this.awake.add(house.id);
    this.quietYard = house;
    this.sitInCar();
    this.passenger.perform('grumble');
  }

  // Once he stands by the door, he stays there whatever becomes of the walk.
  changeMind() {
    if (!this.isInCar) return;
    this.sitInCar();
    if (this.game.state !== 'title') this.game.say(...TOOMAS.changedMind, LINE_STAYS);
  }

  beFound(house, owner) {
    owner(DOORSTEPS[house.id].finds);
    this.sound.creak();
    this.surprises.blinkPorch(house);
    this.surprises.found.add('tahma-toomas');
  }

  // Whoever finds him takes him on to the next door the same night, as long as nobody is looking.
  stand(dt) {
    this.unseenFor = this.awayFrom(this.root.position) > MOVES_ON.beyond ? this.unseenFor + dt : 0;
    if (this.unseenFor < MOVES_ON.after) return;
    if (this.doors.length % (DOORS_ON_THE_WAY + 1)) this.goToNextDoor();
    else this.leave();
  }

  // Rather to somebody who is going to be visited tonight.
  goToNextDoor() {
    const isFree = ({ house }) => !this.doors.includes(house.id) && this.awayFrom(house.yard) > MOVES_ON.beyond;
    const free = homes.filter(isFree);
    const expecting = free.filter(({ house: { id } }) => this.game.expects(id));
    const next = pick(expecting.length ? expecting : free);
    this.doors.push(next.house.id);
    this.complaint = pick(ALREADY_HERE);
    this.standAt(next);
  }

  // Somebody else has room for him tonight.
  handOver() {
    this.isInCar = false;
    this.leave();
  }

  leave() {
    this.standsAt = null;
    this.root.visible = false;
    this.comesAt = { progress: this.game.progress + COMES_AGAIN_AFTER.progress, clock: this.clock + COMES_AGAIN_AFTER.seconds };
  }

  get spectacle() {
    if (!this.standsAt) return [];
    const { x, z } = this.root.position;
    const distance = this.awayFrom({ x, z });
    return distance < SEEN_WITHIN ? [{ x, z, distance, height: 1.2, seen: distance < 16, isHushed: true }] : [];
  }

  // From in front of him, with the door in the picture.
  get portrait() {
    const { position: { x, y, z }, rotation: { y: heading } } = this.root;
    return this.pictured(new THREE.Vector3(x, y + 1.0, z), heading, { out: 3.6, aside: 0.8, up: 1.5, height: 2.3 });
  }

  pictured(subject, heading, { out, aside, up, height }) {
    const viewpoint = new THREE.Vector3(subject.x + Math.sin(heading) * out + Math.cos(heading) * aside, 0, subject.z + Math.cos(heading) * out - Math.sin(heading) * aside);
    viewpoint.y = groundHeight(viewpoint.x, viewpoint.z) + up;
    return Object.assign(subject, { viewpoint, height, flash: FLASH });
  }

  placeOf(find) {
    if (find === 'tahma-toomas' && this.standsAt) return this.portrait;
    if (find === 'two toomases' && this.tiptoe.isMarked) {
      const between = this.root.position.clone().lerp(this.village.stroll.hero.root.position, 0.5).add(new THREE.Vector3(0, 1.25, 0));
      return this.pictured(between, this.root.rotation.y, { out: 3.8, aside: 0, up: 1.4, height: 2.15 });
    }
    if (find !== 'back again') return null;
    const face = this.root.localToWorld(new THREE.Vector3(0, FACE, 0));
    return this.pictured(face, this.car.yaw + FROM_BEHIND, { out: 2.6, aside: 0, up: face.y - groundHeight(face.x, face.z) + 0.45, height: 1.0 });
  }
}
