import * as THREE from 'three';
import { distanceToObstacle } from './colliders.js';
import { FortuneCorner, POURING } from './fortuneCorner.js';
import { FORTUNES, WISHERS } from './fortunes.js';
import { HOSTS } from './hosts.js';
import { groundHeight, houses } from './layout.js';
import { OUT_OF_SIGHT, placesByRoad, RoadsideScene } from './roadsides.js';
import { Talk } from './talk.js';
import { shuffled } from './util.js';

const HOME = 'oja';
const home = houses.find(({ id }) => id === HOME);
const NEEDS_ROOM = 1.9;
const FOOTPRINT = 1.0;
const SLOPES_BY = 0.24;
const HEARS_HORN_WITHIN = 30;
const LINE_STAYS = 5;
const TAKES_WITHIN = 11;
const SMOKES_EVERY = 0.5;
const KEEPS_OFF_CAR = 0.4;
const SHEET = { x: 0.71, z: -0.95, hx: 0.85, hz: 0.06 };
// Where the camera looks while each thing happens, and how much of it has to fit in, as seen from the middle of the corner.
const LOOKS = {
  talks: { x: 0.02, y: 1.18, z: -0.30, size: 1.25 },
  pours: { x: -0.24, y: 0.86, z: 0.10, size: 0.80 },
  shows: { x: 0.46, y: 1.27, z: -0.45, size: 0.74 },
  showsUpright: { x: 0.36, y: 1.42, z: -0.45, size: 1.42 },
};
const SEEN_FROM = [[-0.10, 1.45, 2.55], [0.55, 1.45, 2.45], [-0.90, 1.50, 2.30], [0.10, 2.00, 2.10]].map((at) => new THREE.Vector3(...at));

const NOTE = ['Läksin tee äärde õnne valama. Hambad on kaasas.', 'Gone to the roadside to pour some luck. I have my teeth with me.'];
const HELLO = ['Õnnevalamine! Oota, ma panen hambad suhu.', 'Pouring for luck! Wait, let me put my teeth in.'];
const FOR_WHOM = ['Nii. Kellele valame? Räägi kõvasti!', 'There. Who shall we pour for? Speak up!'];
const TURNS_IT = ['Pööran … pööran … Näe! Mis see on?', 'I turn it … I turn it … Look! What is that?'];
const WHO_NEXT = ['Tina jagub veel. Kellele nüüd?', 'There is some tin left. Who is next?'];
const ENOUGH = ['Aitab küll', 'That will do'];
const GOODBYE = ['Vanasti oli plii, nüüd on tina. Õnn on ikka sama.', 'It used to be lead, now it is tin. The luck is still the same.'];
const ALL_GONE = ['Tina sai otsa. Edasi tuleb ise hakkama saada.', 'The tin is gone. From here on you will have to manage by yourself.'];
const DEAF_TO_HORNS = ['Keegi koputas? Tule sisse!', 'Did somebody knock? Come in!'];

// What stands there reaches a hand's breadth into the snow, and no further.
function isLevel({ x, z }) {
  const around = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => groundHeight(x + dx * FOOTPRINT, z + dz * FOOTPRINT));
  return Math.max(...around) - Math.min(...around) < SLOPES_BY;
}

const quoted = ([estonian, english]) => [`Tiiu: „${estonian}“`, `“${english}”`];

// Molten tin into cold water on the night the year turns. Tiiu pours, the candle draws a shadow on her frozen sheet, and the driver has to say what it is.
export class PouringLuck extends RoadsideScene {
  constructor(scene, village) {
    super(village, { radius: 1.2, roadsides: placesByRoad(NEEDS_ROOM).filter(isLevel) });
    this.body.kind = 'house';
    this.sheet = { box: true, x: 0, z: 0, yaw: 0, hx: SHEET.hx, hz: SHEET.hz, kind: 'pole' };
    this.corner = new FortuneCorner(village);
    this.root.add(this.corner.root);
    scene.add(this.root);
    this.talk = new Talk(village);
    this.voice = { name: HOSTS[HOME].name, pitch: HOSTS[HOME].pitch, person: this.corner.tiiu };
    village.surprises.notes.push((id) => (id === HOME && this.root.visible ? [`Silt uksel: „${NOTE[0]}“`, `A note on the door: “${NOTE[1]}”`] : null));
    this.startOver();
  }

  standAt(spot) {
    super.standAt(spot);
    this.corner.settle();
    const { x, z } = this.root.localToWorld(new THREE.Vector3(SHEET.x, 0, SHEET.z));
    Object.assign(this.sheet, { x, z, yaw: this.root.rotation.y });
    this.car.grid.add(this.sheet);
  }

  startOver() {
    Object.assign(this, { pouredAt: null, question: null, fortune: null, served: new Set(), fortunes: shuffled(FORTUNES), smokesAt: 0, heard: new Set() });
    this.corner.hasTin = true;
  }

  leave(state) {
    this.stopAsking();
    this.talk.stop();
    this.corner.darken();
    this.car.grid.remove(this.sheet);
    super.leave(state);
  }

  reset() {
    super.reset();
    this.startOver();
  }

  get since() {
    return this.pouredAt === null ? null : this.clock - this.pouredAt;
  }

  // The house of whoever stands here and would take a present.
  get receives() {
    return this.root.visible && this.distance < TAKES_WITHIN && this.state !== 'pouring' ? home : null;
  }

  // Not while somebody is on the way to her door, or she would have to be in two places.
  away() {
    const { traffic } = this.village.stories;
    if (!traffic.isNeededAt(HOME) && !traffic.isVisited(HOME)) super.away();
  }

  // Who is out of the house, and so not on the bus either.
  get out() {
    return this.root.visible ? [HOME] : [];
  }

  update(dt) {
    this.talk.update();
    super.update(dt);
  }

  greet() {
    this.state = 'inviting';
    if (this.served.size) this.askForWhom();
    else this.tell([HELLO, FOR_WHOM], () => this.askForWhom());
  }

  tell(lines, onEnd) {
    this.talk.tell(lines.map((says) => ({ by: this.voice, says })), onEnd);
  }

  askForWhom() {
    const waiting = WISHERS.filter(({ id }) => !this.served.has(id));
    const answers = [...waiting.map(({ says }) => says), ...(this.served.size ? [ENOUGH] : [])];
    this.ask(this.served.size ? WHO_NEXT : FOR_WHOM, answers, (index) => (waiting[index] ? this.pourFor(waiting[index]) : this.finish(GOODBYE)));
  }

  ask(line, answers, onPick) {
    this.question = { line, answers, onPick };
    this.putQuestion();
  }

  // Somebody else may be asking just now, and a look into the boot takes the answers away.
  putQuestion() {
    if (!this.question || this.choice.isOpen) return;
    const { line, answers, onPick } = this.question;
    this.game.say(...quoted(line), 60);
    this.choice.ask(answers, (index) => {
      this.question = null;
      this.game.messageUntil = 0;
      onPick(index);
    });
  }

  stopAsking() {
    if (this.question && this.choice.answers === this.question.answers) {
      this.choice.close();
      this.game.messageUntil = 0;
    }
    this.question = null;
  }

  pourFor(wisher) {
    this.wisher = wisher;
    this.fortune = this.fortunes.pop();
    this.corner.melt(this.fortune);
    this.state = 'pouring';
    this.pouredAt = this.clock;
    this.heard.clear();
    this.tell([wisher.heard, wisher.hushes]);
  }

  finish(line) {
    this.putAway('content');
    this.tell([line]);
  }

  putAway(state) {
    this.pouredAt = null;
    this.corner.forget();
    this.corner.hasTin = this.served.size < WISHERS.length;
    this.state = state;
  }

  // Whoever drives off in the middle of it may come back.
  isGivenUp() {
    if (!this.isLeftBehind) return false;
    this.stopAsking();
    this.talk.stop();
    if (this.fortune) this.fortunes.unshift(this.fortune);
    this.fortune = null;
    this.putAway(this.served.size < WISHERS.length ? 'waiting' : 'content');
    return true;
  }

  waiting(dt) {
    if (this.distance > OUT_OF_SIGHT) this.perform(dt);
    super.waiting(dt);
  }

  inviting(dt) {
    this.perform(dt);
    if (!this.isGivenUp()) this.putQuestion();
  }

  pouring(dt) {
    this.perform(dt);
    if (this.isGivenUp()) return;
    this.at(POURING.tips, () => this.hiss());
    this.at(POURING.dips + 0.5, () => this.sound.slosh());
    this.at(POURING.lifts, () => this.sound.drip());
    if (this.since < POURING.shows || this.talk.isGoing) return;
    this.state = 'reading';
    this.tell([TURNS_IT], () => this.askWhatItIs());
  }

  at(seconds, does) {
    if (this.since < seconds || this.heard.has(seconds)) return;
    this.heard.add(seconds);
    does();
  }

  hiss() {
    this.sound.waterOnStones();
    this.passenger.perform('perk');
    const { x, y, z } = this.corner.waterAt;
    for (let i = 0; i < 12; i++) this.puffs.emit({ x: x + (Math.random() - 0.5) * 0.16, y, z: z + (Math.random() - 0.5) * 0.16 }, { x: (Math.random() - 0.5) * 0.3, y: 0.5 + Math.random() * 0.7, z: (Math.random() - 0.5) * 0.3 }, { size: 0.10, growth: 0.34, life: 1.4 + Math.random(), alpha: 0.26, gravity: -0.1 });
  }

  reading(dt) {
    this.perform(dt);
    if (!this.isGivenUp()) this.putQuestion();
  }

  askWhatItIs(seen = this.fortune.seen) {
    this.ask(TURNS_IT, seen.map(({ as }) => as), (index) => {
      const { means, isRefused } = seen[index];
      if (isRefused) {
        this.tell([means], () => this.askWhatItIs(seen.filter((_, i) => i !== index)));
        return;
      }
      this.fortune = null;
      this.served.add(this.wisher.id);
      this.surprises.found.add('poured luck');
      if (this.served.size === WISHERS.length) this.surprises.found.add('luck for three');
      this.tell([means], () => this.pourAgain());
    });
  }

  pourAgain() {
    if (this.served.size === WISHERS.length) {
      this.finish(ALL_GONE);
      return;
    }
    this.pouredAt = null;
    this.state = 'inviting';
    this.askForWhom();
  }

  perform(dt) {
    const listener = this.talk.isGoing || this.question || this.distance < 16 ? this.listener : null;
    this.corner.live(dt, { distance: this.distance, since: this.since, listener });
    if (this.clock < this.smokesAt || this.distance > 60) return;
    this.smokesAt = this.clock + SMOKES_EVERY;
    this.puffs.emit(this.corner.smokeAt, { x: 0.10, y: 0.55, z: 0.04 }, { size: 0.09, growth: 0.26, life: 2.6, alpha: 0.13, gravity: -0.05 });
  }

  get listener() {
    return this.isShown ? this.viewpoint : new THREE.Vector3(this.car.x, 1.4, this.car.z);
  }

  hearHorn() {
    if (!this.root.visible || this.distance > HEARS_HORN_WITHIN || this.state !== 'waiting' || this.game.isTalking) return false;
    this.sound.mumble(5, this.voice.pitch);
    this.game.say(...quoted(DEAF_TO_HORNS), LINE_STAYS);
    return true;
  }

  get isShown() {
    return ['inviting', 'pouring', 'reading'].includes(this.state);
  }

  get viewpoint() {
    const { x, z, yaw } = this.car;
    const car = { box: true, x, z, yaw, hx: 0.95, hz: 2.0 };
    const places = SEEN_FROM.map((at) => this.root.localToWorld(at.clone()));
    return places.find((at) => distanceToObstacle(car, at.x, at.z) > KEEPS_OFF_CAR) ?? places.at(-1);
  }

  get attraction() {
    if (!this.isShown) return super.attraction;
    const { since } = this;
    const shows = this.village.camera.aspect < 1 ? LOOKS.showsUpright : LOOKS.shows;
    const { x, y, z, size } = since === null ? LOOKS.talks : since < POURING.lifts + 0.4 ? LOOKS.pours : shows;
    return Object.assign(this.root.localToWorld(new THREE.Vector3(x, y, z)), { size, viewpoint: this.viewpoint });
  }
}
