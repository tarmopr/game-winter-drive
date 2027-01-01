// Plays any accomplishment in the browser: const { find } = await import('/tests/shortcuts.js'); await find('pike')
import { DEN, GROVE, THRESHING_BARN, WELLS, RINK, bogTrack, houses, iceRoad, nearestOnRoad, roads, sauna } from '../js/layout.js';
import { PICTURES } from '../js/albumPages.js';
import { OPEN_WATER } from '../js/bog.js';
import { restPlaces } from '../js/restPlaces.js';
import { busStop } from '../js/props.js';
import { CARS } from '../js/cars.js';
import { DRINKS } from '../js/drinks.js';
import { APART } from '../js/horseAndSleigh.js';
import { LAP } from '../js/raceCourse.js';
import { GARAGE_PICTURES, OWN_WAYS } from '../js/ownWayPictures.js';

const STEP = 1 / 60;
const LONGEST = 240;
const HANDS_OFF = { steer: 0, throttle: 0, brake: 0, handbrake: false, look: 0 };
const RIGHT_LANE = 1.2;
const PASSES_WITHIN = 2.1;
const WITHIN_EARSHOT = 8;
const OUT_OF_EARSHOT = 60;
const AT_THE_BALL = 14;
const MAIN = 0;
const VILLAGE_ROAD = 1;
const FACING_NORTH = 300;
const FAR_FROM_LAKE = 500;
const IN_FRONT_OF_THING = 4.5;

const village = globalThis.harmakyla;
const { game, stories, surprises, physics: car, choice, wildlife, indoors } = village;
const homeOf = (id) => houses.find((house) => house.id === id);
const [THROWS_AT, MOST_HONKS] = [3, 15];
const breathe = () => new Promise((resolve) => setTimeout(resolve));

export function pass(seconds, input = HANDS_OFF) {
  village.override = input;
  for (let left = seconds; left > 0; left -= STEP) village.advance(STEP);
  village.override = null;
}

// Lets the village run, faster than it would, until something is true. Gives the page a moment to draw in between.
export async function until(isTrue, { atMost = LONGEST, input } = {}) {
  for (let passed = 0; passed < atMost; passed += 0.25) {
    if (isTrue()) return true;
    pass(0.25, input);
    if (passed % 1 === 0) await breathe();
  }
  return isTrue();
}

// A curtain keeps real time. In the village an hour may pass meanwhile, so nobody there moves until it is open again.
async function curtainOpens() {
  while (village.indoors.isMoving) await new Promise((resolve) => setTimeout(resolve, 30));
}

const hush = () => { game.messageUntil = 0; };
// Nobody stops for a chat beside the car, or stands in front of it with a horse.
const untilUndisturbed = (isTrue) => until(() => { sendTravellersOff(); return isTrue(); });
const isFound = (find) => surprises.found.has(find);
const standStillFor = (find) => until(() => isFound(find));

export const park = (x, z, facing = { x, z: z + 1 }) => village.placeCar(x, z, Math.atan2(facing.x - x, facing.z - z));

function onRoad(road, index, direction = 1) {
  const { samples, closed } = road;
  const at = (i) => samples[closed ? (i + samples.length) % samples.length : Math.min(Math.max(i, 0), samples.length - 1)];
  const [from, to] = [at(index - direction), at(index + direction)];
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const along = { x: (to.x - from.x) / length, z: (to.z - from.z) / length };
  const { x, z } = at(index);
  const lane = { x: x - along.z * RIGHT_LANE, z: z + along.x * RIGHT_LANE };
  park(lane.x, lane.z, { x: lane.x + along.x, z: lane.z + along.z });
}

// On the nearest road, or in the snow beside it when that is too far to hear anybody.
function stopBeside({ x, z }) {
  const nearest = roads.filter(({ kind }) => kind !== 'drive').map((road) => nearestOnRoad(road, x, z)).reduce((best, other) => (other.distance < best.distance ? other : best));
  const share = Math.min(1, WITHIN_EARSHOT / nearest.distance);
  park(x + (nearest.x - x) * share, z + (nearest.z - z) * share, { x, z });
}

const inYard = ({ yard, x, z }) => park(yard.x, yard.z, { x, z });
const atGate = ({ gate, x, z }) => park(gate.x, gate.z, { x, z });

// Where the wheel has to be to stay on a road.
function steerAlong(road, direction = 1) {
  const { samples, closed } = road;
  const place = nearestOnRoad(road, car.x, car.z);
  const ahead = place.index + direction * Math.round(5 + car.speed * 0.75);
  const goal = samples[closed ? (ahead + samples.length) % samples.length : Math.min(Math.max(ahead, 0), samples.length - 1)];
  const turn = Math.atan2(goal.x - car.x, goal.z - car.z) - car.yaw;
  return Math.min(1, Math.max(-1, Math.atan2(Math.sin(turn), Math.cos(turn)) * 2.6));
}

function steerBackAlong(road) {
  const { samples } = road;
  const { index } = nearestOnRoad(road, car.x, car.z);
  const goal = samples[(index - 7 + samples.length) % samples.length];
  const turn = Math.atan2(car.x - goal.x, car.z - goal.z) - car.yaw;
  return Math.min(1, Math.max(-1, Math.atan2(Math.sin(turn), Math.cos(turn)) * -3));
}

async function steer(input, isDone, atMost) {
  for (let passed = 0; passed < atMost && !isDone(); passed += STEP) {
    pass(STEP / 2, { ...HANDS_OFF, ...input() });
    if (Math.floor(passed) !== Math.floor(passed - STEP)) await breathe();
  }
}

async function follow(road, { from, speed, direction = 1, atMost = 90, headlights = true, throttle = 0.8 }, isDone) {
  onRoad(road, from, direction);
  village.headlights = headlights;
  await steer(() => ({ steer: steerAlong(road, direction), throttle: car.speed < speed ? throttle : 0, brake: car.speed > speed + 1.5 ? 0.5 : 0 }), isDone, atMost);
}

// A sleeping parcel in the car takes the first honk for itself.
const honksForParcel = () => {
  const { current } = stories.errands;
  return current?.kind === 'parcel' && !current.state.awake ? 1 : 0;
};

// The postman and Kalju stop for anybody who honks near them, and then they are the ones who answer.
function sendTravellersOff() {
  for (const traveller of [stories.postman, stories.kaljusRide]) {
    const isNear = () => { const { x, z } = traveller.spotAt(traveller.metres, 0); return Math.hypot(x - car.x, z - car.z) < OUT_OF_EARSHOT; };
    while (isNear()) traveller.metres += OUT_OF_EARSHOT;
    traveller.place();
  }
}

async function honk(times = 1, gap = 5) {
  pass(STEP);
  const all = times + honksForParcel();
  for (let i = 0; i < all; i++) {
    hush();
    sendTravellersOff();
    village.honk();
    pass(gap);
    await breathe();
  }
}

// The well in the yard may ask first, and nobody comes to the door while it waits for an answer.
async function untilGreetedAt(id) {
  await until(() => {
    if (stories.wells.isAsking) stories.wells.stopAsking();
    return surprises.host?.id === id;
  }, { atMost: ELF_HAS_SPOKEN });
}

// A present goes to whoever stands nearest, and that must not be the postman or a horse.
async function giveAtDoor(id, thing, estonian) {
  inYard(homeOf(id));
  sendTravellersOff();
  await untilGreetedAt(id);
  sendTravellersOff();
  hush();
  await fromBoot(thing, estonian);
}

async function answer(index) {
  await until(() => choice.isOpen);
  choice.pick(index);
}

// The way out opens once whatever goes on inside has come to its end.
async function leaveRoom() {
  if (!indoors.isAway) return;
  await until(() => choice.isOpen || !indoors.isAway);
  while (indoors.isMoving) await new Promise((resolve) => setTimeout(resolve, 50));
  await indoors.leave();
}

async function goInto(venue) {
  stories.pub.memory.age ??= 'grown';
  venue.goIn();
  while (indoors.isMoving) await new Promise((resolve) => setTimeout(resolve, 50));
}

// A ticket of the raffle at the village hall, with something of our own choice on the table.
async function pullTicket(table) {
  stories.hall.keepInMind(table);
  await goInto(stories.hall);
  await answer(0);
  await answer(1);
}

// Raudi's shoe, from the fire to the hoof, with as many blows on the bellows as it needs.
async function shoeRaudi() {
  const { smithy } = stories;
  surprises.found.add('horseshoe');
  for (const finds of [surprises.found, village.album.found]) finds.delete('raudi shod');
  await goInto(smithy);
  await pickFrom('Raudi hobuseraud');
  for (let i = 0; i < 3; i++) await pickFrom('Puhun!');
  await pickFrom('Alasile!');
  for (let i = 0; i < 3; i++) {
    await until(() => choice.isOpen);
    choice.pick(smithy.forge.taps - 1);
  }
  await until(() => isFound('raudi shod'));
}

async function burnIron() {
  await goInto(stories.smithy);
  await pickFrom('Sepistame midagi');
  for (let i = 0; i < 5; i++) await pickFrom('Puhun!');
}

// The play from the first pull of the rope to the bow. Whispers by their number, and who did it by what is called out.
async function playTo(ending, whispers = [0, 0, 0], memory = {}) {
  stories.hall.keepInMind({ plays: 0, ...memory });
  await goInto(stories.hall);
  await answer(1);
  for (const pull of [0, 0, 0]) await answer(pull);
  const [first, second, third] = whispers;
  await answer(first);
  await answer(second);
  await until(() => choice.isOpen && !stories.hall.talk.isGoing);
  await answer(0);
  await answer(third);
  await pickFrom(ending);
}

// From the notice board to the floor, round after round, with a clap whenever somebody feels like it, until something is found.
async function danceUntil(find, feelsLikeClapping) {
  const { hall } = stories;
  await goInto(hall);
  await until(() => choice.isOpen);
  hall.read(0);
  await pickFrom('Tantsin kaasa');
  while (!isFound(find)) {
    await until(() => hall.dance.round || choice.isOpen);
    if (choice.isOpen) await pickFrom('Järgmine ring');
    else await danceRound(hall.dance, feelsLikeClapping);
  }
}

async function danceRound(dance, feelsLikeClapping) {
  const { round } = dance;
  dance.clap('o');
  for (let frames = 0; dance.round === round; frames++) {
    const sign = feelsLikeClapping(round);
    if (sign) dance.clap(sign);
    pass(STEP);
    if (frames % 60 === 0) await breathe();
  }
}

const inTheSilence = ({ bar, tally }) => bar?.kind === 'silence' && !tally.solos && 'o';
const afterTheMusic = ({ claps, time }) => claps.find(({ kind, isMet, at }) => kind === 'over' && !isMet && Math.abs(at - time) < 0.02)?.sign;

// From the notice board to the stage, and every last note held for so many seconds, until something is found.
async function singUntil(find, holdsFor) {
  const { hall } = stories;
  await goInto(hall);
  await until(() => choice.isOpen);
  hall.read(0);
  await pickFrom('Juhatan koori');
  await until(() => hall.song.warmUp);
  for (let frames = 0; !isFound(find); frames++) {
    if (isHandWanted(hall.song, holdsFor)) village.keys.add('hand');
    else village.keys.delete('hand');
    pass(STEP);
    if (frames % 60 === 0) await breathe();
  }
  village.keys.delete('hand');
}

function isHandWanted({ warmUp, leading }, holdsFor) {
  if (!leading) return warmUp !== null;
  return leading.phase === 'waits' || leading.isSinging && !(leading.isHolding && leading.held > holdsFor);
}

// From the notice board to the three tables, every question known or none of them, and every envelope protested against, until something is found.
async function quizUntil(find, isWanted) {
  const { hall } = stories;
  await goInto(hall);
  await until(() => choice.isOpen);
  hall.read(hall.papers.findIndex(({ invitesTo }) => invitesTo?.includes('quiz')));
  await pickFrom('Lähen mälumängule');
  while (!isFound(find)) {
    await until(() => choice.isOpen || isFound(find));
    if (isFound(find)) return;
    const protest = choice.answers.findIndex(([estonian]) => estonian === 'Esitan protesti');
    const { answers } = hall.quiz.questions[hall.quiz.asking];
    choice.pick(protest >= 0 ? protest : Math.max(0, answers.findIndex(isWanted)));
    pass(STEP);
  }
}

// Something out of the boot, and what is said when choosing what to do with it.
async function fromBoot(thing, estonian) {
  const { bootVisit, purse } = village;
  if (!purse.count(thing)) purse.add(thing);
  bootVisit.open();
  while (indoors.isMoving) await new Promise((resolve) => setTimeout(resolve, 50));
  await until(() => bootVisit.isBrowsing);
  bootVisit.about(thing).deeds.find(({ says }) => says[0] === estonian).does();
  while (bootVisit.isLeaving) await new Promise((resolve) => setTimeout(resolve, 50));
  if (indoors.isAway) await bootVisit.goOut();
}

async function lightGate() {
  atGate(village.gates.find(({ isLit }) => !isLit).house);
  await fromBoot('lights', 'Panen väravale');
}

async function lightEveryGate() {
  const dark = village.gates.filter(({ isLit }) => !isLit).slice(1);
  for (const { house } of dark) {
    village.purse.add('lights');
    atGate(house);
    stories.gateLights.begin('lights');
    stories.gateLights.finishWork();
  }
  hush();
  await lightGate();
}

async function layOut(food) {
  onRoad(roads[MAIN], FACING_NORTH);
  await fromBoot(food, 'Panen lumele');
  village.headlights = false;
}

// A round that has just begun, with the lights on and nobody talking.
export async function begin(evening = 'gingerbread') {
  await leaveRoom();
  if (game.state === 'title') document.getElementById('start').click();
  village.tidyUp(village.evenings.named(evening));
  game.begin();
  village.headlights = true;
  hush();
}

export function deliver(count = 1) {
  for (let i = 0; i < count && game.remaining; i++) game.deliver(game.target.marker.house);
  hush();
}

const visit = (id) => async () => {
  inYard(homeOf(id));
  await standStillFor(id);
};

const meet = (kind) => async () => {
  for (let index = 60; !wildlife.meet(car, kind); index += 25) {
    onRoad(roads[MAIN], index);
    wildlife.sendAway();
  }
  const { index } = nearestOnRoad(roads[MAIN], car.x, car.z);
  onRoad(roads[MAIN], index + 20);
  await standStillFor(kind);
};

async function meetMoose() {
  const { moose } = stories;
  const [crossing] = moose.crossings;
  onRoad(roads[MAIN], crossing.index - 16);
  moose.enter(crossing);
  await until(() => moose.state === 'standing');
}

async function readTracks(isDone) {
  for (const trail of stories.lynx.trails) {
    if (isDone()) return;
    hush();
    stopBeside(trail);
    await until(isDone, { atMost: 8 });
  }
}

async function waitForMidnight() {
  deliver(4);
  await until(() => village.midnight.clock !== null);
}

async function haveTea(find) {
  const place = restPlaces.find((candidate) => candidate.find === find);
  park(place.x, place.z, place.view);
  village.headlights = false;
  await standStillFor(find);
}

const nearChurch = () => atGate(homeOf('kirik'));

async function flashBeam(times) {
  nearChurch();
  for (let i = 0; i < times; i++) {
    hush();
    village.nextLights();
    pass(1);
  }
}

// Whoever happens to pass by answers the horn first, and then the house has not heard it.
async function provoke(house) {
  atGate(house);
  for (let tries = 0; tries < MOST_HONKS && (village.horn.heard.get(house.id) ?? 0) < THROWS_AT; tries++) await honk();
}

async function returnBoot() {
  const house = homeOf('kuuse');
  await provoke(house);
  const boot = village.horn.boots.find(({ whereabouts }) => whereabouts === 'snow');
  const { x, z } = boot.mesh.position;
  park(x, z + 1.5, { x, z });
  await until(() => boot.whereabouts === 'car');
  inYard(house);
}

function atBusStop() {
  const { queue, facing } = busStop;
  park(queue.x + Math.sin(facing) * 6.4, queue.z + Math.cos(facing) * 6.4, queue);
}

function bringArvoBack() {
  Object.assign(village.bus.memory, { isRunning: false, isKnown: false, asked: 0, told: [], hasStopped: false });
  village.bus.reset();
  stories.busStop.reset();
}

const drinkFromMenu = (estonian) => [...document.querySelectorAll('#drinks section button')].find(({ innerText }) => innerText.includes(estonian)).click();
const pickFrom = async (estonian) => {
  await until(() => choice.answers.some(([text]) => text === estonian));
  choice.pick(choice.answers.findIndex(([text]) => text === estonian));
};

async function fetchBus() {
  bringArvoBack();
  village.purse.add('kohuke');
  atBusStop();
  await pickFrom('Võta kohuke');
  await pickFrom('Lähme bussi juurde');
  await until(() => stories.busStop.isAboard);
  const { x, z } = village.bus.beside(4.4, 9.5);
  park(x, z, village.bus.body);
}

async function waitForBus() {
  Object.assign(village.bus.memory, { isRunning: true, wasOnTime: true, hasGivenKey: false });
  village.bus.reset();
  stories.busStop.reset();
  atBusStop();
  await untilUndisturbed(() => isFound('spare key'));
}

function meetShopVan(visits) {
  const van = stories.shopVan;
  van.visits = visits;
  van.park(van.parkings.find(({ house }) => !village.evenings.evening.stops.includes(house)));
  const { samples } = roads[MAIN];
  const { x, z, yaw } = van.body;
  const behind = { x: x - Math.sin(yaw) * 9, z: z - Math.cos(yaw) * 9 };
  onRoad(roads[MAIN], nearestOnRoad(roads[MAIN], behind.x, behind.z).index % samples.length);
}

async function carryErrands() {
  const { errands } = stories;
  while (game.remaining) {
    const waiting = game.evening.stops.find(({ id }) => !game.delivered.has(id) && id !== errands.current?.to);
    game.deliver(errands.current ? homeOf(errands.current.to) : waiting);
    hush();
    await until(() => errands.current || !game.remaining, { atMost: 6 });
  }
}

async function driveAwayWithHen() {
  const { errands } = stories;
  errands.load('hen', 'lounatalu', { where: 'aboard' });
  onRoad(roads[MAIN], 300);
  pass(1);
  errands.escape(errands.current.state);
  await until(() => errands.runner.mode === 'running');
  await honk();
}

async function drivePastor() {
  const { pastor } = stories;
  deliver(1);
  await until(() => pastor.state === 'waiting');
  stopBeside(pastor.root.position);
  await answer(0);
}

async function spinPastor() {
  await drivePastor();
  await until(() => stories.pastor.isAboard);
  park(RINK.x, RINK.z);
  await until(() => village.doughnuts.count >= 3, { input: { ...HANDS_OFF, steer: 1, throttle: 1 } });
  await until(() => Math.hypot(car.vx, car.vz) < 0.3, { input: { ...HANDS_OFF, handbrake: true } });
}

// Which game it is on the list at the table, and what a villager would do in your place.
const CARD_PLAYS = {
  turakas: { place: 0, plays({ rules, hand }) {
    const card = rules.advise();
    if (card) hand.pick(hand.cards.indexOf(card));
    else hand.pass();
  } },
  'must notsu': { place: 1, plays({ hand }) {
    if (hand.offered.cards.length) hand.pick(0);
    hand.answer(0);
  } },
  'usun ei usu': { place: 2, plays({ rules, hand }) {
    const move = rules.advise({ doubts: 0.2, lies: 0.2 });
    if (!move) {
      hand.pass();
      return;
    }
    for (const card of move.cards) hand.pick(hand.cards.indexOf(card));
    hand.answer(0);
  } },
};

async function playCards(id) {
  const { pub } = stories;
  const { place, plays } = CARD_PLAYS[id];
  await goInto(pub);
  await answer(2);
  await answer(place);
  if (!pub.memory.known.includes(id)) await answer(0);
  await until(() => pub.cards.isOn || choice.isOpen);
  if (choice.isOpen) await answer(0);
  await until(() => pub.cards.isOn);
  const { cards } = pub;
  while (cards.isOn) {
    if (cards.hand.asked) plays(cards);
    pass(0.1);
    await breathe();
  }
}

async function throwWaterUntil(isDone) {
  while (!isDone()) {
    await until(() => choice.isOpen || isDone());
    if (!isDone()) choice.pick(0);
  }
}

const spend = (evening) => async () => {
  while (game.remaining) deliver(1);
  await standStillFor(`${evening} evening`);
};

const pickUpTape = (find) => async () => {
  const tape = stories.cassettes.lost.get(find);
  if (!tape) throw new Error(`The ${find} is in the car already. localStorage.removeItem('harmakyla-tapes') and a reload put it back.`);
  stopBeside(tape.spot);
  await standStillFor(find);
};

const seeKeepsake = (find) => async () => {
  const { keepsakes } = village;
  const item = keepsakes.items.find((candidate) => candidate.find === find);
  keepsakes.rounds = Math.max(keepsakes.rounds, keepsakes.items.indexOf(item) + 1);
  village.album.found.delete(find);
  if (!item.isUp) keepsakes.putUp(item, car.grid);
  stopBeside(item.at);
  await standStillFor(find);
};

const atCrossroads = (road) => onRoad(roads[road], 3);

async function buildKratt() {
  const { kratt } = stories;
  Object.assign(kratt, { fetched: [], pranks: 0, state: 'lost', seat: null });
  kratt.reset();
  for (const { name, spot } of kratt.tools) {
    stopBeside(spot);
    await until(() => kratt.fetched.includes(name));
  }
  atCrossroads(VILLAGE_ROAD);
  await until(() => kratt.state === 'serving');
}

async function employKratt() {
  const { kratt } = stories;
  await buildKratt();
  onRoad(roads[MAIN], 300);
  await until(() => kratt.pranks && !kratt.prank);
  atCrossroads(2);
  await until(() => kratt.state === 'counting');
}

const UNDER_ITS_WAY = 248;

async function waitForPisuhand(isDone, waitAt = () => onRoad(roads[MAIN], UNDER_ITS_WAY)) {
  waitAt();
  stories.pisuhand.setOut(homeOf('nurme'));
  await untilUndisturbed(isDone);
}

async function undoButtons() {
  await waitForPisuhand(() => stories.pisuhand.deed);
  stories.pisuhand.deed.does();
  await until(() => stories.pisuhand.flight === 'light');
}

async function getLost() {
  const { eksitaja, moose, shopVan } = stories;
  deliver(3);
  moose.hasMet = true;
  Object.assign(shopVan, { visits: 2 });
  shopVan.goAway();
  await follow(roads[MAIN], { from: 456, speed: 11 }, () => eksitaja.laps > 0 || eksitaja.farewell);
  const { index } = nearestOnRoad(roads[MAIN], car.x, car.z);
  await follow(roads[MAIN], { from: index, speed: 11, headlights: false }, () => isFound('eksitaja'));
}

async function throwCoin() {
  village.purse.earn(10, '');
  const [{ x, z }] = WELLS;
  stopBeside({ x, z });
  await answer(0);
}

async function fillSlippers(count) {
  const { slippers } = stories;
  for (const place of slippers.places.filter((candidate) => slippers.isWaiting(candidate)).slice(0, count)) {
    hush();
    const { sill, house } = place;
    const away = Math.hypot(house.yard.x - sill.x, house.yard.z - sill.z);
    const share = Math.min(1, 10 / away);
    park(sill.x + (house.yard.x - sill.x) * share, sill.z + (house.yard.z - sill.z) * share, sill);
    village.headlights = false;
    await until(() => slippers.filled.has(house.id));
  }
}

// He gets in by himself, and then he wants to be taken to a door.
async function meetToomas() {
  const { toomas } = stories;
  toomas.reset();
  Object.assign(toomas, { comesTonight: true });
  toomas.comesAt.progress = 0;
  onRoad(roads[MAIN], FACING_NORTH);
  await untilUndisturbed(() => toomas.isInCar);
}

const walksOn = (isWalking) => village.keys[isWalking ? 'add' : 'delete']('enter');

const whileNobodyLooks = ({ watch }) => watch === 'quiet';
const always = () => true;

async function sneakUpOn(id, mayWalk) {
  const { toomas, slippers } = stories;
  slippers.places.forEach(({ house }) => slippers.filled.add(house.id));
  game.delivered.add(id);
  inYard(homeOf(id));
  village.headlights = false;
  await untilUndisturbed(() => { hush(); const { deed } = toomas; deed?.does(); return deed; });
  await until(() => { walksOn(mayWalk(toomas.tiptoe)); return toomas.standsAt || toomas.tiptoe.isMarked; });
  walksOn(false);
  await until(() => !village.stroll.isGoing);
}

async function leaveToomas() {
  await meetToomas();
  await sneakUpOn('kuuse', whileNobodyLooks);
}

async function getToomasBack() {
  await leaveToomas();
  onRoad(roads[MAIN], FACING_NORTH);
  await until(() => !stories.toomas.standsAt);
  stories.toomas.comesAt.progress = 0;
  await untilUndisturbed(() => isFound('back again'));
}

// Leida waits beside the pot, and wants an answer.
async function answerLeida(index) {
  const { sausages } = stories;
  inYard(homeOf('kuuse'));
  await untilUndisturbed(() => sausages.question.isOpen && choice.isOpen);
  choice.pick(index);
  await until(() => !sausages.talk.isGoing);
}

// Whoever has fetched the bender once is not sent for it again.
async function lightSausageFire() {
  village.album.found.delete('vorstipaine');
  await waitForLeida();
}

async function waitForLeida() {
  stories.sausages.reset();
  game.delivered.add('kase');
  onRoad(roads[MAIN], FACING_NORTH);
  await untilUndisturbed(() => stories.sausages.isThere);
}

async function fetchBenders() {
  const { sausages } = stories;
  await lightSausageFire();
  await answerLeida(0);
  while (sausages.stage === 'seeking') {
    const before = sausages.lent.length;
    inYard(homeOf(sausages.nextLender));
    await untilUndisturbed(() => { hush(); sausages.deed?.does(); return sausages.lent.length > before; });
    await until(() => !sausages.talk.isGoing);
  }
  await answerLeida(0);
}

// The thirteen are there as soon as one has been passed on.
function openCarPark() {
  village.album.found.add('tahma-toomas');
  stories.carPark.reset();
}

async function parkToomas() {
  await meetToomas();
  openCarPark();
  const rein = homeOf('lounatalu');
  game.delivered.add(rein.id);
  inYard(rein);
  await untilUndisturbed(() => { hush(); const { deed } = stories.carPark; deed?.does(); return deed; });
  await until(() => isFound('fourteen') && !village.stroll.isGoing);
}

async function playSkittles() {
  openCarPark();
  const [first, second] = stories.carPark.men;
  const [alongX, alongZ] = [second.x - first.x, second.z - first.z];
  park(first.x - alongX * 3.5, first.z - alongZ * 3.5, first);
  await until(() => isFound('skittles'), { atMost: 20, input: { ...HANDS_OFF, throttle: 1 } });
}

async function meetSanta() {
  const { santa } = stories;
  deliver(2);
  await until(() => santa.state === 'waiting');
  stopBeside(santa.person.root.position);
  while (!santa.isAboard) {
    await until(() => choice.isOpen || santa.isAboard);
    if (choice.isOpen) choice.pick(0);
  }
}

async function celebrate(holiday, visitor = holiday) {
  stories.calendar.celebrate(holiday);
  const festivity = stories.calendar.visitors.get(visitor);
  if (holiday === 'flag-day') return festivity;
  deliver(1);
  await until(() => festivity.state === 'waiting');
  stopBeside(festivity.root.position);
  return festivity;
}

async function pourLuck(times) {
  while (stories.traffic.isNeededAt('oja') && game.remaining) deliver(1);
  await celebrate('naarid', 'pouring-luck');
  for (let left = times * 2; left > 0; left--) {
    await until(() => choice.isOpen);
    choice.pick(0);
  }
}

function isStraightAhead(metres) {
  const { samples } = roads[MAIN];
  const { index, x, z, tx, tz } = nearestOnRoad(roads[MAIN], car.x, car.z);
  return Array.from({ length: metres }, (_, i) => samples[(index + i) % samples.length]).every((at) => Math.abs((at.x - x) * tz - (at.z - z) * tx) < 1.5);
}

async function towSledge() {
  const sledge = await celebrate('vastlapaev');
  while (!isFound('longest ride')) {
    stopBeside(sledge.root.position);
    await until(() => sledge.state === 'towed');
    const { index } = nearestOnRoad(roads[MAIN], car.x, car.z);
    await follow(roads[MAIN], { from: index, speed: 17 }, () => sledge.speed > 14 && isStraightAhead(60));
    village.honk();
    await until(() => sledge.state === 'waiting');
  }
}

// A slipper may stand on any window sill, and then the elf speaks before the owner does.
const ELF_HAS_SPOKEN = 40;

const curtain = async () => { while (indoors.isMoving) await new Promise((resolve) => setTimeout(resolve, 50)); };

function unhitchTrailer() {
  const { outfit, trailer } = village;
  if (trailer.isHitched) outfit.toggle(outfit.unlocked.find(({ name }) => name === trailer.name));
}

async function pullTractor() {
  const { tractor } = stories;
  village.album.found.delete('tractor');
  tractor.reset();
  unhitchTrailer();
  inYard(homeOf('tamme'));
  await until(() => choice.isOpen, { atMost: ELF_HAS_SPOKEN });
  await answer(0);
  await curtain();
  const { index } = nearestOnRoad(roads[VILLAGE_ROAD], car.x, car.z);
  await follow(roads[VILLAGE_ROAD], { from: index, speed: 7 }, () => tractor.state === 'running');
  await until(() => tractor.isAsking, { input: { ...HANDS_OFF, brake: car.speed > 0.3 ? 1 : 0, handbrake: true } });
}

// Far enough away for Mall to set out, and then beside her.
async function catchBurbot() {
  const { iceFishing } = stories;
  village.album.found.delete('burbot');
  game.delivered.add('jarve');
  onRoad(roads[MAIN], FAR_FROM_LAKE);
  await until(() => iceFishing.isOut);
  const hole = iceFishing.camp.holeAt;
  park(hole.x + 3.5, hole.z - 5, hole);
  await until(() => iceFishing.hasMet);
  hush();
  await fromBoot('sausage', 'Mallele');
  await until(() => iceFishing.state === 'caught');
}

// First to hear what is missing, then to those who have it, and back.
async function bringSki() {
  const { oneSki } = stories;
  village.album.found.delete('one ski');
  oneSki.reset();
  const { berth } = oneSki.leena;
  const besideLeena = () => park(berth.x - 6, berth.z + 1, berth);
  const doDeed = () => until(() => { hush(); const { deed } = oneSki; deed?.does(); return deed; });
  besideLeena();
  await until(() => oneSki.hasMet && !oneSki.talk.isGoing);
  atGate(homeOf('kivi'));
  await doDeed();
  await until(() => oneSki.ski === 'car' && !oneSki.talk.isGoing);
  besideLeena();
  await doDeed();
  await until(() => isFound('one ski'));
}

// Right in front of what answers in somebody's yard, nearer to it than to the door.
function besideInYard(kind, id) {
  const { things } = stories.yards.spots.find((spot) => spot.kind === kind && spot.house.id === id);
  const { x, z, yaw } = things[Math.floor(things.length / 2)];
  park(x + Math.sin(yaw) * IN_FRONT_OF_THING, z + Math.cos(yaw) * IN_FRONT_OF_THING, { x, z });
  pass(1);
}

const honkInYard = (kind, id, times, gap) => async () => {
  besideInYard(kind, id);
  await honk(times, gap);
};

// Once Jaan is rid of his tractor, the first honk of an evening is his.
async function honkAtMilkStand() {
  stories.tractor.hasHonkedFromHome = true;
  await honkInYard('milkStand', 'tamme', 1)();
}

const doYardDeed = () => until(() => { const { deed } = stories.yards; deed?.does(); return deed; });

async function visitOuthouse() {
  besideInYard('outhouse', 'poldu');
  await doYardDeed();
  await until(() => { if (choice.isOpen) choice.pick(0); return isFound('vacant'); });
}

// One polite word for each hive at Metsa.
async function greetBees() {
  besideInYard('hive', 'metsa');
  for (let hives = 0; hives < 3; hives++) await doYardDeed();
}

// Õie lets go of it once her letter has been answered. Then it takes three pulls.
async function openYesterdaysCar() {
  const { yesterdaysCar } = stories;
  for (const find of ['letter from 1987', 'answer']) village.album.found.add(find);
  village.album.found.delete('yesterday');
  yesterdaysCar.reset();
  const { berth } = yesterdaysCar.waiting;
  park(berth.x - 6, berth.z + 1, berth);
  for (let pulls = 0; pulls < 3; pulls++) await until(() => { if (!yesterdaysCar.talk.isGoing) hush(); const { deed } = yesterdaysCar; deed?.does(); return deed; });
  await until(() => isFound('yesterday'));
}

// A word with Asta, hot water from Kaja, and back again.
async function wakeLorry() {
  const { astasLorry } = stories;
  village.album.found.delete('hot water');
  astasLorry.reset();
  const { x, z, yaw } = astasLorry.waiting.berth;
  const besideLorry = () => park(x + Math.sin(yaw) * 7.6 - Math.cos(yaw) * 1.5, z + Math.cos(yaw) * 7.6 + Math.sin(yaw) * 1.5, { x, z });
  const doAstasDeed = () => untilUndisturbed(() => { if (!astasLorry.talk.isGoing) hush(); const { deed } = astasLorry; deed?.does(); return deed; });
  besideLorry();
  await doAstasDeed();
  const { yard } = homeOf('ranna');
  park(yard.x, yard.z);
  await doAstasDeed();
  besideLorry();
  await doAstasDeed();
  await until(() => isFound('hot water'));
}

// Loads whatever lies there, and takes it to whoever waits for it.
const deliverLoad = (find, kind, from, to) => async () => {
  const { flatbed } = stories;
  const doBedDeed = () => until(() => { const { deed } = flatbed; deed?.does(); return deed; });
  unhitchTrailer();
  drive('kolhoosnik');
  flatbed.reset();
  besideInYard(kind, from);
  await doBedDeed();
  const { yard } = homeOf(to);
  park(yard.x, yard.z);
  await doBedDeed();
  await until(() => isFound(find));
};

const KUSTAS_BEND = 929;
const atKustas = () => onRoad(roads[MAIN], KUSTAS_BEND);

async function doKustasDeed() {
  const { kustasShop } = stories;
  await untilUndisturbed(() => { if (!kustasShop.talk.isGoing) hush(); const { deed } = kustasShop; deed?.does(); return deed; });
}

async function pushShopUpright() {
  const { kustasShop } = stories;
  for (const find of ['right way up', 'good swap']) village.album.found.delete(find);
  kustasShop.reset();
  atKustas();
  await doKustasDeed();
  await until(() => isFound('right way up') && village.purse.count('bowl'));
}

// The bowl for the clock, the clock for the rooster, and the rooster for the van.
async function swapUntilItCrows() {
  await pushShopUpright();
  await giveAtDoor('oja', 'bowl', 'Tiiule');
  await until(() => village.purse.count('alarm'));
  await giveAtDoor('mae', 'alarm', 'Evile');
  await until(() => isFound('rooster'));
  await doKustasDeed();
  await until(() => stories.kustasShop.isRoosterAboard);
  atKustas();
  await doKustasDeed();
  await until(() => isFound('good swap'));
}

const ON_THRESHING_FLOOR = { x: THRESHING_BARN.x + Math.sin(THRESHING_BARN.yaw), z: THRESHING_BARN.z + Math.cos(THRESHING_BARN.yaw) };
const ontoThreshingFloor = () => park(THRESHING_BARN.x, THRESHING_BARN.z, ON_THRESHING_FLOOR);

async function doPappsDeed() {
  const { rehepapp } = stories;
  await untilUndisturbed(() => { if (!rehepapp.talk.isGoing) hush(); const { deed } = rehepapp; deed?.does(); return deed; });
}

// The bad mood for a grain, and the grain three times over for something worse.
async function swapWithoutMinding() {
  const { rehepapp } = stories;
  rehepapp.keepInMind({ stage: 'strangers', had: [] });
  rehepapp.reset();
  ontoThreshingFloor();
  await doPappsDeed();
  for (const id of ['kuuse', 'metsa', 'pihla']) {
    inYard(homeOf(id));
    await untilGreetedAt(id);
    await doPappsDeed();
  }
  ontoThreshingFloor();
  await until(() => { if (!rehepapp.talk.isGoing) hush(); return isFound('hat of gold'); });
}

async function liftStone() {
  const { giant } = stories;
  giant.reset();
  const { x, z } = giant.stone.at(0, 0, 13);
  park(x, z, giant.stone.place.position);
  await until(() => { hush(); const { deed } = giant; deed?.does(); return deed; });
  await until(() => isFound('stone carrier'));
}

// Three buckets, and the car stands where the water comes.
async function boilWell() {
  const { boilingWell } = stories;
  boilingWell.reset();
  const { x, z } = boilingWell.well.at(-3, 0, 9);
  park(x, z, boilingWell.well.root.position);
  await until(() => { boilingWell.talk.hurry(); boilingWell.deed?.does(); return boilingWell.isOver; });
  await until(() => isFound('car in the sauna'));
}

async function startleHim() {
  ontoThreshingFloor();
  await until(() => { hush(); village.honk(); return isFound('both legs'); });
}

// Off the throttle and the wheel hard over, on the straight where there is room for it.
async function fallOver(isDone) {
  drive('kolmas');
  await alongMain(15, () => car.speed > 14.5);
  await steer(() => ({ steer: 1 }), isDone, 12);
}

// A little less wheel the higher it hangs. It may take more than one bend to get the feel of it.
async function balance(isDone) {
  for (let bends = 0; bends < 6 && !isDone(); bends++) {
    await alongMain(12, () => car.speed > 11.8 || isDone());
    await steer(() => ({ steer: Math.max(1 - 3 * car.tipping.angle - 1.5 * car.tipping.rate, -0.5), throttle: 0 }), () => isDone() || car.speed < 6, 5);
  }
}

const neighbours = ['kuuse', 'kase', 'tamme', 'saare', 'nurme', 'mae', 'poldu', 'kuur', 'oja', 'metsa', 'ranna', 'lounatalu', 'jarve', 'pihla', 'lepa', 'soo', 'kivi', 'ait', 'vana'];
const tapes = ['fiddle tape', 'jaw harp tape', 'choir tape', 'disco tape', 'bagpipe tape'];
const keepsakes = ['lanterns by the sign', 'snow hound', 'street lights', 'bird table', 'muri road', 'snow castle', 'lanterns by the lake', 'village swing'];
const evenings = ['gingerbread', 'post', 'firewood', 'sauerkraut', 'spruce', 'sauna', 'singers'];
const each = (names, play, find = (name) => name) => Object.fromEntries(names.map((name) => [find(name), play(name)]));

// On the road, a little ahead of a neighbour who has just set off.
const stopInFrontOf = (find) => async () => {
  const { traffic } = stories;
  const neighbour = traffic.neighbours.find(({ who }) => who.find === find);
  const { traveller, who } = neighbour;
  for (const other of traffic.neighbours) other.stayAt(other.who.home, Infinity);
  onRoad(iceRoad, 40);
  neighbour.setOff(who.errands[0]);
  await until(() => traveller.leg === 'ahead' && traveller.metres > 25);
  const { x, z, tx, tz } = traveller.track.pose(traveller.metres + 50);
  park(x + tz * PASSES_WITHIN, z - tx * PASSES_WITHIN, { x: x - tx * 9, z: z - tz * 9 });
};

// Beside the postman, who stops for whoever waits for him.
// Where on his round nothing else lies about that a waiting car would pick up.
const CLEAR_OF_TAPES = 60;

async function meetPostman() {
  const { postman } = stories;
  surprises.found.delete('postman');
  waitAheadOfPostman();
  await until(() => isFound('postman') && !postman.talk.isGoing);
}

function waitAheadOfPostman() {
  const { postman } = stories;
  for (const other of stories.traffic.neighbours) other.stayAt(other.who.home, Infinity);
  postman.metres = CLEAR_OF_TAPES;
  const ahead = postman.spotAt(postman.metres + 14, -PASSES_WITHIN);
  park(ahead.x, ahead.z, { x: ahead.x + Math.sin(ahead.heading), z: ahead.z + Math.cos(ahead.heading) });
}

// Whoever knows about the sausage bender is asked for it by the next one, who then takes a long look.
async function beLookedAtByPostman() {
  const { sausages: { errand } } = stories;
  village.album.found.add('vorstipaine');
  for (const find of ['straight face', 'caught it too']) village.album.found.delete(find);
  await waitForLeida();
  await untilUndisturbed(() => errand.isAsking);
  waitAheadOfPostman();
  await until(() => errand.question.isOpen && choice.isOpen);
  choice.pick(0);
  await until(() => errand.deed);
}

// On a straight part of his round, in the other lane, facing him.
const [KALJU_COMES_FROM, OTHER_LANE] = [700, -3.6];
async function meetKalju() {
  const { kaljusRide, postman, traffic } = stories;
  surprises.found.delete('one horsepower');
  for (const other of traffic.neighbours) other.stayAt(other.who.home, Infinity);
  Object.assign(kaljusRide, { isOut: true, metres: KALJU_COMES_FROM });
  const { x, z, heading } = kaljusRide.spotAt(KALJU_COMES_FROM + 24, OTHER_LANE);
  park(x, z, { x: x - Math.sin(heading), z: z - Math.cos(heading) });
  postman.rideOnUnseen();
  await until(() => isFound('one horsepower'));
}

// Kalju stops, and the two of you change places.
async function takeReins() {
  village.album.found.add('raudi shod');
  surprises.found.add('raudi shod');
  await meetKalju();
  stories.kaljusRide.breakOff();
  stories.reins.told.add('offer');
  await until(() => village.deeds.atHand?.says[0] === 'Võta ohjad');
  village.deeds.do();
  await curtainOpens();
}

// metres: how far along Kalju's round the sleigh is to go on from.
async function driveRaudiFrom(metres) {
  await takeReins();
  const { kaljusRide, reins } = stories;
  const { x, z, heading } = kaljusRide.spotAt(metres, 1.25);
  reins.driving.startFrom({ x: x + Math.sin(heading) * APART, z: z + Math.cos(heading) * APART, heading }, { x, z, heading }, kaljusRide.bodies);
  reins.arrive();
}

async function slackenReins() {
  await takeReins();
  await steer(() => ({ steer: 0, throttle: 1, brake: 0 }), () => stories.reins.driving.speed > 1.2, 5);
  await until(() => isFound('loose reins'), { atMost: 180, input: { steer: 0, throttle: 0, brake: 0, handbrake: false, look: 0 } });
}

async function passPubByHorse() {
  const { gate } = homeOf('korts');
  const { kaljusRide } = stories;
  const away = (metres) => { const { x, z } = kaljusRide.spotAt(metres, 1.25); return Math.hypot(x - gate.x, z - gate.z); };
  const nearest = Array.from({ length: Math.floor(kaljusRide.round.length) }, (_, metres) => metres).reduce((a, b) => (away(b) < away(a) ? b : a));
  await driveRaudiFrom(nearest - 24);
  await steer(() => ({ steer: 0, throttle: 1, brake: 0 }), () => isFound('usual stop'), 30);
}

async function deliverByHorse() {
  await takeReins();
  const { driving } = stories.reins;
  const { x, z } = village.game.target.marker;
  driving.startFrom({ x, z: z + APART, heading: 0 }, { x, z, heading: 0 }, stories.kaljusRide.bodies);
  stories.reins.arrive();
  await until(() => isFound('parcel by horse'));
}

// As long as Kalju has something to offer, Raudi lets him finish.
async function crossForRaudi() {
  stories.reins.told.add('offer');
  await meetKalju();
  const { kaljusRide } = stories;
  await until(() => kaljusRide.spirit && !kaljusRide.talk.isGoing, { atMost: 120 });
  const { x, z, heading } = kaljusRide.spotAt(kaljusRide.metres + 7, -4.4);
  park(x, z, { x: x - Math.cos(heading), z: z + Math.sin(heading) });
  await steer(() => ({ steer: 0, throttle: 0.5, brake: 0 }), () => isFound('cross on the road'), 12);
}

async function passKalju() {
  await meetKalju();
  const { kaljusRide } = stories;
  kaljusRide.talk.stop();
  kaljusRide.talksAgainAt = Infinity;
  const { x, z, heading } = kaljusRide.spotAt(kaljusRide.metres + 22, OTHER_LANE);
  park(x, z, { x: x - Math.sin(heading), z: z - Math.cos(heading) });
  await steer(() => ({ steer: 0, throttle: car.speed < 5 ? 0.5 : 0, brake: 0 }), () => isFound('tipped hat'), 20);
}

async function feedRaudi() {
  await meetKalju();
  await until(() => !stories.kaljusRide.talk.isGoing);
  await fromBoot('apple', 'Raudile');
}

async function curePostman() {
  await meetPostman();
  await fromBoot('coffee', 'Postiljonile');
  await until(() => isFound('cure') && !stories.postman.talk.isGoing);
}

// By the gate of somebody whose visitor has just arrived.
async function listenAtDoor() {
  const { neighbours } = stories.traffic;
  for (const neighbour of neighbours) neighbour.stayAt(neighbour.who.home, Infinity);
  const [ants] = neighbours;
  const [host] = ants.who.errands;
  atGate(homeOf(host));
  ants.stayAt(host, Infinity);
  ants.visitor.beInCar();
  ants.visitor.goIn(host);
  await until(() => isFound('at the door'));
}

// The dare, the bark, and the last metres before the washing line.
const winAgainst = (id) => async () => {
  const { races, traffic } = stories;
  const { who } = traffic.neighbours.find((neighbour) => neighbour.who.id === id);
  if (village.car.car.id === who.car.id) drive(CARS.find((other) => other.id !== who.car.id).id);
  await stopInFrontOf(who.find)();
  await untilUndisturbed(() => races.asking && choice.isOpen);
  choice.pick(0);
  await until(() => races.isOn && !indoors.isMoving);
  await curtain();
  await until(() => races.race.hasBarked);
  const { own, course } = races.race;
  const { x, z, yaw } = course.startBeside;
  own.step += LAP;
  village.placeCar(x, z, yaw);
  await until(() => !races.isOn, { input: { ...HANDS_OFF, throttle: 1 } });
};

const takeLetterTo = (id, ...soFar) => async () => {
  village.album.found.delete('answer');
  for (const find of soFar) village.album.found.add(find);
  inYard(homeOf(id));
  await untilGreetedAt(id);
};

// The main road where it runs straight for longest, and where a round of it begins at the bus stop.
const STRAIGHT = 520;
const LONG_RUN_UP = 960;
const OPEN_FIELD = { x: 75, z: 255 };
const MUSHROOM_SPOT = [-10, 250];
// Nobody slow is in front of whoever drives a round without looking.
const alongMain = (speed, isDone, from = STRAIGHT) => follow(roads[MAIN], { from, speed, atMost: 120 }, () => { sendTravellersOff(); return isDone(); });

// Full gas, and the wheel over to the other side as soon as the nose leaves the line of the road.
const sway = (isDone) => {
  let side = 1;
  return steer(() => {
    const back = steerAlong(roads[MAIN]);
    if (Math.abs(back) > 0.4) side = Math.sign(back);
    return { steer: side, throttle: 1 };
  }, isDone, 12);
};

const coastAlong = (isDone) => steer(() => ({ steer: steerAlong(roads[MAIN]) }), isDone, 60);

// Round and round in an open field.
const crossCountry = async (isDone) => {
  park(OPEN_FIELD.x, OPEN_FIELD.z);
  await steer(() => ({ steer: 0.35, throttle: 1 }), isDone, 60);
};

async function rideLine94(isDone) {
  atBusStop();
  pass(2);
  const { index } = nearestOnRoad(roads[MAIN], car.x, car.z);
  await follow(roads[MAIN], { from: index, speed: 11, atMost: 200 }, () => stories.ownWays.share > 0.95);
  atBusStop();
  await until(isDone, { atMost: 5 });
}

const OWN_WAY_PLAYS = {
  punane: async () => { await alongMain(11, () => car.speed > 10.5); pass(3.5, { ...HANDS_OFF, steer: 1, handbrake: true }); },
  mossu: async (isDone) => { await alongMain(16, () => car.speed > 15.5); await coastAlong(isDone); },
  sapakas: (isDone) => { onRoad(roads[MAIN], STRAIGHT); return steer(() => ({ steer: steerBackAlong(roads[MAIN]), brake: 1 }), isDone, 30); },
  taatsun: async (isDone) => { await alongMain(14, () => car.speed > 13.5); await sway(isDone); },
  sirje: async () => { await alongMain(18, () => car.speed > 17.2); pass(6, { ...HANDS_OFF, brake: 1 }); },
  simman: (isDone) => alongMain(8, isDone),
  metsis: () => { park(...MUSHROOM_SPOT); pass(3); },
  kärt: (isDone) => alongMain(15, isDone),
  mull: (isDone) => follow(roads[MAIN], { from: STRAIGHT, speed: Infinity, throttle: 1, atMost: 60 }, isDone),
  esimees: (isDone) => alongMain(4.5, isDone),
  viuh: (isDone) => alongMain(30, isDone),
  kahlaja: (isDone) => crossCountry(isDone),
  paasik: rideLine94,
  'külgkorv': (isDone) => alongMain(19, isDone),
  eilne: (isDone) => alongMain(25, isDone, LONG_RUN_UP),
  kolmas: balance,
  kolhoosnik: async (isDone) => { stories.flatbed.reset(); besideInYard('milkStand', 'tamme'); await until(() => { const { deed } = stories.flatbed; deed?.does(); return deed; }); await alongMain(7, isDone); },
  jonnipunn: (isDone) => { const { solid } = stories.looseThings.things.find(({ home }) => home.kind === 'bale' && home.x === 62); park(solid.x, solid.z - 5, solid); return steer(() => ({ throttle: 1 }), isDone, 12); },
};

const driveItsOwnWay = (find) => async () => {
  const { car: id } = OWN_WAYS[find];
  unhitchTrailer();
  drive(id);
  await OWN_WAY_PLAYS[id](() => isFound(find));
};

const driveNewCar = (find) => async () => {
  const [id] = Object.entries(GARAGE_PICTURES).find(([, picture]) => picture.find === find);
  drive(id);
  await alongMain(8, () => isFound(find));
};

const IN_THE_GROVE = 27;
const BEFORE_FOREST = 585;
async function hearKnock() {
  onRoad(GROVE.track, IN_THE_GROVE);
  await until(() => stories.grove.hasKnocked);
}

async function meetOldMan() {
  await hearKnock();
  await until(() => { hush(); const { deed } = stories.grove; deed?.does(); return deed; });
  choice.pick(choice.answers.length - 1);
  await until(() => isFound('hiievana'));
}

async function tieRibbon() {
  await meetOldMan();
  await until(() => { stories.grove.talk.hurry(); return stories.grove.isAsking; });
  choice.pick(0);
}

async function besideDen(honks) {
  onRoad(roads[MAIN], nearestOnRoad(roads[MAIN], DEN.x, DEN.z).index - 6);
  await honk(honks, 11);
}

// He keeps a calm driver company and sits down where the forest ends.
async function walkedHome() {
  stories.greyOne.leave();
  stories.greyOne.rest = 0;
  const isSeated = () => stories.greyOne.state === 'sits' && stories.greyOne.distance < 16;
  await follow(roads[MAIN], { from: BEFORE_FOREST, speed: 10 }, isSeated);
  await steer(() => ({ brake: car.speed > 1 ? 0.6 : 0, handbrake: car.speed <= 1 }), () => isFound('seen home') && car.speed < 0.3, 20);
}

async function askBog(times) {
  stopBeside(OPEN_WATER);
  for (let i = 0; i < times; i++) {
    await until(() => !stories.bog.isAnswering && !stories.bog.water.isStirred);
    hush();
    await honk();
    await until(() => !stories.bog.isAnswering);
  }
}

async function followBogLight() {
  await follow(bogTrack, { from: 106, speed: 5, headlights: false }, () => stories.ball.distance < AT_THE_BALL);
  await until(() => stories.ball.state === 'waits' && !stories.ball.talk.isGoing, { input: { ...HANDS_OFF, handbrake: true } });
}

async function danceOnBog() {
  await followBogLight();
  stories.ball.deed.does();
}

async function tieLace() {
  const { walkingTrees } = stories;
  stopBeside(walkingTrees.middle);
  await until(() => { hush(); const { deed } = walkingTrees; deed?.does(); return deed; });
}

const PLAYS = {
  ...each(neighbours, visit),
  kauplus: () => stopBeside(stories.nightShop),

  ...each(['deer', 'fox', 'hare'], meet),
  leap: async () => { await meet('fox')(); await honk(); },
  moose: meetMoose,
  'moose sat': async () => { await meetMoose(); await honk(); },
  'lynx tracks': () => readTracks(() => isFound('lynx tracks')),
  lynx: () => readTracks(() => isFound('lynx')),
  midnight: waitForMidnight,
  gossip: async () => { await waitForMidnight(); atGate(homeOf('ait')); },
  egg: driveAwayWithHen,

  'ice road': () => follow(iceRoad, { from: 2, speed: 5 }, () => isFound('ice road')),
  pike: () => follow(iceRoad, { from: 6, speed: 8.6 }, () => isFound('pike')),
  doughnut: async () => {
    park(RINK.x - 6, RINK.z, RINK);
    pass(9, { ...HANDS_OFF, steer: 1, throttle: 1 });
  },
  echo: async () => { onRoad(iceRoad, Math.round(iceRoad.samples.length / 2)); await honk(); },
  'langev täht': () => { onRoad(roads[MAIN], 300); village.nightSky.shootStar(1); },
  virmalised: () => { onRoad(roads[MAIN], FACING_NORTH); village.nightSky.raiseLights(); },

  ...each(['tea by the fields', 'tea by the church', 'tea by the lake', 'tea by the bog'], (find) => () => haveTea(find)),

  kirik: () => flashBeam(1),
  pastor: () => flashBeam(5),
  hymn: async () => { nearChurch(); await honk(); },
  snowman: async () => { const { x, z } = village.snowman.place; park(x + 7, z - 4, { x, z }); await honk(); },
  tune: () => { onRoad(roads[MAIN], 300); return honk(5, 0.5); },
  boot: () => provoke(homeOf('kuuse')),
  'returned boot': returnBoot,
  sauna: async () => { inYard(sauna); for (let tries = 0; tries < MOST_HONKS && !isFound('sauna'); tries++) await honk(1, 7); },
  nod: async () => { bringArvoBack(); atBusStop(); await pickFrom('Vaikime koos'); },
  hello: async () => { bringArvoBack(); atBusStop(); await honk(); },
  bus: fetchBus,
  'spare key': waitForBus,
  'shop van': () => meetShopVan(0),
  'last kohuke': async () => { meetShopVan(1); await answer(0); },
  kohuke: () => fromBoot('kohuke', 'Söön ära'),
  'shared kohuke': () => fromBoot('kohuke', 'Pool Murile'),
  errands: carryErrands,
  'weather report': () => village.radio.choose('harmakyla'),

  tractor: pullTractor,
  burbot: catchBurbot,
  'one ski': bringSki,
  yesterday: openYesterdaysCar,
  'hot water': wakeLorry,
  'milk delivered': deliverLoad('milk delivered', 'milkStand', 'tamme', 'kauplus'),
  potatoes: deliverLoad('potatoes', 'cellar', 'lepa', 'korts'),
  'right way up': pushShopUpright,
  'good swap': swapUntilItCrows,
  'stone carrier': liftStone,
  'early cock': async () => { await liftStone(); await until(() => stories.giant.isListening); village.honk(); await until(() => isFound('early cock')); },
  'boiling well': boilWell,
  'car in the sauna': boilWell,
  'hat of gold': swapWithoutMinding,
  'both legs': startleHim,
  'on its side': () => fallOver(() => isFound('on its side')),
  vacant: visitOuthouse,
  'hive choir': greetBees,
  'long johns': honkInYard('washing', 'oja', 3, 1),
  'man in the kennel': honkInYard('kennel', 'lepa', 3),
  'one more jar': honkInYard('cellar', 'nurme', 3),
  'milk lorry': honkAtMilkStand,
  ...each(['three sigulis', 'namesake', 'sleepwalker', 'night patrol', 'moose hunt', 'not a pram', 'two places', 'one seat'], stopInFrontOf),
  'at the door': listenAtDoor,
  ...each(['ants', 'sirje', 'heino', 'helgi', 'ranger', 'maie', 'rein', 'linda'], winAgainst, (id) => `beat ${id}`),

  ...each(Object.values(GARAGE_PICTURES).map(({ find }) => find), driveNewCar),
  ...each(Object.keys(OWN_WAYS), driveItsOwnWay),

  'one horsepower': meetKalju,
  'tipped hat': passKalju,
  'cross on the road': crossForRaudi,
  'treat for raudi': feedRaudi,
  'at the reins': takeReins,
  'loose reins': slackenReins,
  'usual stop': passPubByHorse,
  'parcel by horse': deliverByHorse,
  postman: meetPostman,
  'bless you': async () => { await meetPostman(); stories.postman.sneezesAt = 0; await until(() => { const { deed } = stories.postman; deed?.does(); return deed; }); },
  cure: curePostman,
  'letter from 1987': async () => { village.album.found.delete('letter from 1987'); await takeLetterTo('vana', 'cure')(); },
  answer: takeLetterTo('metsa', 'cure', 'letter from 1987'),

  'three cones': () => fromBoot('cone', 'Viskan Murile'),
  present: () => giveAtDoor('kuuse', 'kohuke', 'Leidale'),
  'hare supper': () => layOut('carrot'),
  'fox supper': () => layOut('sausage'),
  'own lantern': async () => { onRoad(roads[MAIN], FACING_NORTH); await fromBoot('candle', 'Ehitan lumelaterna'); },
  sparkler: async () => { onRoad(roads[MAIN], FACING_NORTH); await fromBoot('sparkler', 'Panen põlema'); },
  'gate lights': lightGate,
  'every gate': lightEveryGate,

  'pastor ride': drivePastor,
  queasy: spinPastor,
  rahvamaja: () => goInto(stories.hall),
  raffle: () => pullTicket({}),
  'grand prize': () => pullTicket({ laid: [] }),
  'own present': () => pullTicket({ laid: ['jug'], yours: ['jug'] }),
  play: () => playTo('Kass!'),
  'prompter did it': () => playTo('Ei ütle midagi'),
  'every ending': () => playTo('Vanaema!', [0, 0, 1], { endings: ['cat', 'constable', 'nobody', 'prompter'] }),
  'folk dance': () => danceUntil('folk dance', () => null),
  'solo clap': () => danceUntil('solo clap', inTheSilence),
  encore: () => danceUntil('encore', afterTheMusic),
  'twelfth voice': () => singUntil('twelfth voice', 1),
  'held note': () => singUntil('held note', 15),
  quiz: () => quizUntil('quiz', ({ isRight }) => !isRight),
  protest: () => quizUntil('protest', ({ isRight }) => isRight),
  'know-all': () => quizUntil('know-all', ({ isRight }) => isRight),
  'sour cream': async () => { stopBeside(stories.nightShop); await until(() => stories.nightShop.canServe); hush(); await fromBoot('sourCream', 'Poe-Mairele'); },
  rooster: () => giveAtDoor('mae', 'alarm', 'Evile'),
  sepikoda: () => goInto(stories.smithy),
  horseshoe: async () => { stopBeside(stories.lostShoe.shoe.spot); await standStillFor('horseshoe'); },
  'raudi shod': shoeRaudi,
  'white heat': burnIron,
  urmo: () => goInto(stories.pub),
  beer: async () => { village.purse.earn(120, ''); await goInto(stories.pub); await answer(1); drinkFromMenu('Pilku'); },
  'koera karv': async () => { stories.pub.keepInMind({ age: 'grown', tasted: DRINKS.map(({ id }) => id) }); village.purse.earn(30, ''); await goInto(stories.pub); await answer(1); drinkFromMenu('Koera karv'); },
  round: async () => { village.purse.earn(720, ''); await goInto(stories.pub); await answer(1); document.getElementById('drinks-round').click(); drinkFromMenu('Pilku'); },
  turakas: () => playCards('turakas'),
  'must notsu': () => playCards('must notsu'),
  'usun ei usu': () => playCards('usun ei usu'),
  'sauna bench': () => goInto(stories.saunaVisit),
  'sauna hens': async () => { village.purse.addTankard('pilku'); await goInto(stories.saunaVisit); await pickFrom('Kapp ringi!'); if (stories.saunaVisit.memory.spells) await answer(1); },
  'last on the bench': async () => { await goInto(stories.saunaVisit); await throwWaterUntil(() => isFound('last on the bench')); },

  ...each(evenings, spend, (evening) => `${evening} evening`),
  ...each(tapes, pickUpTape),
  ...each(keepsakes, seeKeepsake),

  'pisuhänd': () => waitForPisuhand(() => isFound('pisuhänd')),
  'dropped load': undoButtons,
  'third of everything': () => waitForPisuhand(() => isFound('third of everything'), () => atGate(homeOf('poldu'))),
  'only two': async () => { await undoButtons(); atGate(homeOf('poldu')); await until(() => isFound('only two')); },
  kratt: buildKratt,
  counting: employKratt,
  'lost count': async () => { await employKratt(); await honk(); },
  eksitaja: getLost,
  nakk: throwCoin,
  slipper: () => fillSlippers(1),
  elf: () => fillSlippers(5),
  santa: meetSanta,
  'santa at the pub': async () => { await meetSanta(); atGate(homeOf('korts')); },
  'santa in the sauna': async () => { await meetSanta(); inYard(sauna); },

  'tahma-toomas': leaveToomas,
  'two toomases': async () => { await meetToomas(); await sneakUpOn('kuuse', always); },
  'back again': getToomasBack,
  fourteen: parkToomas,
  skittles: playSkittles,
  vorstipaine: fetchBenders,
  'no such thing': async () => { await lightSausageFire(); await answerLeida(1); await answerLeida(1); },
  'straight face': async () => { await beLookedAtByPostman(); await standStillFor('straight face'); },
  'caught it too': async () => { await beLookedAtByPostman(); stories.sausages.errand.deed.does(); },

  grove: hearKnock,
  hiievana: meetOldMan,
  ribbon: tieRibbon,
  hobbled: async () => {
    onRoad(GROVE.track, IN_THE_GROVE - 12);
    await steer(() => ({ steer: steerAlong(GROVE.track), throttle: car.speed < 3 ? 0.8 : 0, handbrake: true }), () => isFound('hobbled'), 30);
  },
  'grove snow': async () => { await hearKnock(); await honk(); await pass(1); },

  'seen home': walkedHome,
  'said the word': async () => {
    await walkedHome();
    await until(() => { hush(); const { deed } = stories.greyOne; deed?.does(); return deed; }, { input: { ...HANDS_OFF, handbrake: true } });
    choice.pick(choice.answers.length - 1);
  },
  bear: () => besideDen(1),
  'polite bear': () => besideDen(2),
  shoelace: tieLace,
  'walking trees': async () => {
    await tieLace();
    onRoad(roads[MAIN], FAR_FROM_LAKE + 400);
    await until(() => stories.walkingTrees.isAtBusStop);
    stopBeside(stories.walkingTrees.middle);
  },

  'quaking bog': async () => { await follow(bogTrack, { from: 60, speed: 10 }, () => isFound('quaking bog')); },
  'bog berries': async () => { stopBeside(stories.bog.patch); await until(() => { hush(); const { deed } = stories.bog; deed?.does(); return deed; }); },
  'bog gives back': () => askBog(2),
  'both boots': () => giveAtDoor('soo', 'wellington', 'Urmasele'),
  'old thirst': async () => { await drivePastor(); await until(() => stories.pastor.isAboard); await fromBoot('jug', 'Õpetajale'); },
  'bog lights': async () => { onRoad(bogTrack, 100); village.headlights = false; await until(() => isFound('bog lights')); },
  'bog ball': danceOnBog,
  'rowed bog': danceOnBog,

  mardid: () => celebrate('mardipaev'),
  kadrid: () => celebrate('kadripaev'),
  näärisokk: () => celebrate('naarid'),
  'poured luck': () => pourLuck(1),
  'luck for three': () => pourLuck(3),
  'longest ride': towSledge,
  'flag day': async () => { const { masts: [mast] } = await celebrate('flag-day'); stopBeside(mast); await honk(); },
};

export const shortcuts = Object.keys(PLAYS);

// Starts a fresh evening in Siguli, plays one accomplishment and says whether it turned up.
export async function find(name) {
  if (!PLAYS[name]) throw new Error(`No accomplishment called “${name}”. There are: ${shortcuts.join(', ')}`);
  await begin(name.endsWith(' evening') ? name.replace(' evening', '') : undefined);
  drive('punane');
  surprises.found.delete(name);
  await PLAYS[name]();
  return standStillFor(name);
}

export const drive = (id) => village.car.change(CARS.find((candidate) => candidate.id === id));

export const missing = () => [...PICTURES.keys()].filter((picture) => !PLAYS[picture]);
