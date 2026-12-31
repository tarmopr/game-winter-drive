import * as THREE from 'three';
import { CarOffer } from './carOffer.js';
import { distanceToObstacle } from './colliders.js';
import { GrannyLeena } from './grannyLeena.js';
import { groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { loneSki } from './loneSki.js';
import { FORT, FortGarrison } from './snowFort.js';
import { nearby } from './tailor.js';
import { Talk } from './talk.js';
import { clamp, smoothstep } from './util.js';

const FIND = 'one ski';
const AT_WINDOW = new THREE.Vector3();
const BEACH = { x: 192.6, z: 66.4, yaw: -0.62 };
const TALKS_WITHIN = 13;
const FORT_HEARS_WITHIN = 17;
const PEEKS_WITHIN = 30;
const STOOD_FOR = 0.8;
const SAYS_MORE_AFTER = 24;
const TALKS_AGAIN_BEYOND = 34;
const HEARS_HORN_WITHIN = 32;
const GOES_HOME_BEYOND = 60;
const LINE_STAYS = 5;
const FLIES_FOR = 1.0;
const FLIES_OVER = 1.9;
const [LIES_FLAT_BY, LIES_STRAIGHT_BY] = [0.45, 0.85];
const LEENA = { name: 'Leena', pitch: 178 };
const CHILDREN = { name: 'Kivi lapsed', pitch: 330 };
const SKI_ABOARD = { x: 0.50, y: 1.49, z: -0.52 };
// Whatever sticks out at the back has to wear something red.
const RAG = { z: -0.60, wide: 0.15, long: 0.19, red: [0.60, 0.035, 0.02] };
const SEEN_FROM = [[-4.3, 1.60, 3.1], [-5.0, 1.65, 0.5], [-2.9, 1.65, 4.7], [3.1, 1.75, 3.6]].map((at) => new THREE.Vector3(...at));
const FORT_SEEN_FROM = [[0.6, 1.9, 4.6], [-1.6, 2.0, 4.4], [2.4, 2.0, 4.2]].map((at) => new THREE.Vector3(...at));
const KEEPS_OFF_CAR = 0.5;
// The lines stand above her head, the answers below her.
const LOOKS = { fort: { x: 0.1, y: 1.40, z: 0.9 }, talking: { x: -0.25, y: 0.95, z: 0 }, asking: { x: -0.25, y: 0.80, z: 0 } };

const HELLO = [
  ['Istu peale, sõidame Kihnu! … Ah jaa. Suusk.', 'Hop on, we are off to Kihnu! … Ah yes. The ski.'],
  ['Korv seisab suusal. Suusk seisab Kivi laste kindlusel. Lipp pidi kuskil lehvima.', 'The basket stands on a ski. The ski stands on the fort of the children at Kivi. A flag has to fly from something.'],
];
const WAITS = [
  ['Tulin üle jää üheks õhtuks. Hommikul oli jää läinud. Sellest on nüüd nelikümmend aastat.', 'I came over the ice for one evening. By morning the ice had left. That was forty years ago.'],
  ['Kihnus sõidavad naised. Mehed on merel ja nii on kõigile rahulikum.', 'On Kihnu the women do the driving. The men are at sea, which is calmer for everybody.'],
  ['Kiiver on sellele, kes juhib. Mulle on rätik ja arvamus.', 'The helmet is for whoever drives. I have a headscarf and an opinion.'],
  ['Paremale keerates tõuseb korv lendu. Seepärast istus seal alati ämm.', 'Turn right and the basket takes off. That is why my mother-in-law always sat in it.'],
];
const GIVE_SKI = ['Suusk Leenale', "Leena's ski"];
const FITTED = [
  ['Sobib! Nüüd võiksin kohe koju sõita. … Aga saun on kuum.', 'It fits! Now I could ride home at once. … But the sauna is hot.'],
  ['Võta tema. Üks tingimus: korv ei tohi kunagi tühjalt sõita.', 'You take her. One condition: the basket must never ride empty.'],
];
const OFFER = {
  takeIt: FITTED.at(-1),
  climbAboard: ['Istun sadulasse', 'Into the saddle'],
  behindCurtain: ['Muri proovib prille', 'Muri tries on the goggles'],
  takesYourCar: ['Sinu auto viib Kaja garaaži. Ta on minu lapselaps, tema oskab kõike.', 'Kaja will take your car to the garage. She is my granddaughter, she can drive anything.'],
  bringsIt: ['Kaja toob Külgkorvi sulle garaaži. Mina istun korvis ja juhatan.', 'Kaja will bring the Sidecar to your garage. I shall sit in the basket and give directions.'],
};
const HUSH = ['Ära tuututa. Ma ootan jääd, mitte sind.', 'Do not honk. I am waiting for the ice, not for you.'];

const CHALLENGE = ['Stopp! Kes sõidab? Parool!', 'Halt! Who goes there? Password!'];
const MURI_KNOWS = ['Muri ütleb parooli', 'Muri says the password'];
const RIGHT = ['Õige! Kust koer seda teadis?', 'Correct! How did the dog know that?'];
// For whoever comes here before they have been to the beach.
const HANDS_OFF = ['Edasi võib sõita. Aga masti ei puutu! Üks vanaema rannas otsib just sellist suuska.', 'You may pass. But hands off the mast! A grandmother at the beach is looking for a ski just like it.'];
const PASSES = ['Edasi võib sõita. Koer võib jääda.', 'You may pass. The dog may stay.'];
const TAKE_MAST = ['Leena tahab suuska tagasi? Võta mast. Aga püksid jäävad meile!', 'Leena wants her ski back? Take the mast. But the pants are ours!'];
const HONKED_AT = ['Ära tuututa! Ema loeb toas vaikuse sekundeid. Juba kolmsada!', 'Do not honk! Mother is indoors, counting seconds of quiet. Three hundred already!'];
const ABOARD = ['Suusk on peal. Muri hoiab silma peal, mitte käppa.', 'The ski is on board. Muri keeps an eye on it, not a paw.'];

const NEWS = {
  ranna: ['Vanaema küsib iga päev, kas korv on täis. Ma ütlen alati jah.', 'Grandmother asks every day whether the basket is full. I always say yes.'],
  kivi: ['Lipp lehvib nüüd luua otsas. Põrand on pühkimata, aga toas on vaikne.', 'The flag flies from the broom now. The floor is unswept, but it is quiet in here.'],
};

function rag() {
  const cloth = new THREE.BoxGeometry(RAG.wide, RAG.long, 0.006, 6, 6, 1);
  const { position } = cloth.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, hangs] = [position.getX(i), 0.5 - position.getY(i) / RAG.long];
    position.setXYZ(i, x * (1 - 0.35 * hangs) + 0.02 * hangs, position.getY(i) - RAG.long / 2 + 0.012, position.getZ(i) + RAG.z - 0.05 * hangs + 0.014 * Math.sin(x * 60) * hangs);
  }
  cloth.computeVertexNormals();
  return cloth;
}

const quoted = ([estonian, english]) => [`${LEENA.name}: „${estonian}“`, `“${english}”`];

// A grandmother who means to ride home over the ice, three children who needed a mast, and one ski for both.
export class OneSki {
  constructor(scene, village) {
    const { physics, game, sound, surprises, album, passenger } = village;
    Object.assign(this, { village, player: physics, game, sound, surprises, album, passenger });
    this.leena = nearby(BEACH, () => new GrannyLeena(scene, village));
    this.fort = nearby(FORT, () => new FortGarrison(scene, village));
    this.flying = loneSki().build(villageMaterial({ vertexColors: true, roughness: 0.7 }, { wrap: 0.2 }));
    this.flying.visible = false;
    scene.add(this.flying);
    this.aboard = loneSki().add(rag(), RAG.red).build(village.car.materials.figure);
    this.aboard.position.set(SKI_ABOARD.x, SKI_ABOARD.y, SKI_ABOARD.z);
    village.car.rack.add(this.aboard);
    this.talk = new Talk(village);
    this.voices = { leena: { ...LEENA, person: this.leena.person }, children: { ...CHILDREN, person: this.fort.spokesman } };
    this.offer = new CarOffer(village, { id: 'külgkorv', lines: OFFER, quoted, says: (line) => this.say(LEENA, line), berth: () => this.leena.berth, leave: () => this.leaveBeach() });
    this.clock = 0;
    surprises.news.push((id) => (this.isDone ? NEWS[id] ?? null : null));
    this.reset();
  }

  get isDone() {
    return this.album.found.has(FIND);
  }

  // Where the ski is: 'mast', 'car', 'machine', or 'away' together with it.
  reset() {
    this.offer.withdraw();
    this.talk.stop();
    this.flight = null;
    this.flying.visible = false;
    Object.assign(this, { hasMet: false, isLetIn: false, told: 0, beachTalksAt: 0, stoodAtBeach: 0, stoodAtFort: 0, isAsked: false, wasAsked: false, answeredAt: null });
    this.leaveBeach();
    this.put(this.isDone ? 'away' : 'mast');
    if (!this.isDone) this.arrive();
  }

  save() {
    return { hasMet: this.hasMet, isAboard: this.ski === 'car' };
  }

  restore({ hasMet, isAboard }) {
    if (this.isDone) return;
    this.hasMet = hasMet;
    if (isAboard) this.put('car');
  }

  arrive() {
    this.isAtBeach = true;
    this.leena.stand(BEACH);
  }

  leaveBeach() {
    if (this.isAtBeach) this.leena.leave();
    this.isAtBeach = false;
  }

  put(place) {
    this.ski = place;
    this.aboard.visible = place === 'car';
    this.fort.fliesFromSki(place === 'mast');
    if (this.isAtBeach) this.leena.standsOnSki = place === 'machine';
  }

  distanceTo({ x, z }) {
    return Math.hypot(this.player.x - x, this.player.z - z);
  }

  get isCarStill() {
    return Math.hypot(this.player.vx, this.player.vz) < 0.5;
  }

  get isAtLeena() {
    return this.isAtBeach && this.distanceTo(BEACH) < TALKS_WITHIN && this.isCarStill;
  }

  get isAtFort() {
    return this.distanceTo(FORT) < FORT_HEARS_WITHIN && this.isCarStill;
  }

  get isSkiWanted() {
    return this.hasMet && this.ski === 'mast';
  }

  // As long as Leena has business with somebody, the sauna behind her waits.
  get hasTheFloor() {
    return this.isAtLeena && (!this.hasMet || this.ski === 'car' || Boolean(this.flight) || this.talk.isGoing || this.offer.isOpen);
  }

  get maySpeak() {
    const { game, choice, chauffeur, stroll } = this.village;
    return ['driving', 'finished'].includes(game.state) && !game.isWrappingUp && !game.isTalking && !choice.isOpen && !chauffeur.isDriving && !stroll.isGoing && !game.race;
  }

  get isIdle() {
    return this.maySpeak && !this.talk.isGoing && !this.flight;
  }

  update(dt) {
    this.clock += dt;
    if (this.answeredAt && this.distanceTo(this.answeredAt) > TALKS_AGAIN_BEYOND) this.answeredAt = null;
    this.talk.update();
    if (this.flight) this.fly(dt);
    this.keepFort(dt);
    if (this.isAtBeach) this.keepBeach(dt);
  }

  keepBeach(dt) {
    const distance = this.distanceTo(BEACH);
    const isTalking = this.talk.isGoing || this.offer.isOpen;
    this.leena.live(dt, { distance, rides: isTalking || this.ski === 'machine' ? 0 : 1, listener: this.isAtLeena && isTalking ? this.lookedAtFrom(BEACH) : null });
    this.stoodAtBeach = this.isAtLeena ? this.stoodAtBeach + dt : 0;
    if (this.ski === 'machine') this.partWithIt(distance);
    else this.greet(distance);
  }

  partWithIt(distance) {
    if (this.offer.isOpen && !this.isCarStill) this.offer.driveOff();
    if (!this.offer.isOpen && !this.talk.isGoing && distance > GOES_HOME_BEYOND) this.leaveBeach();
  }

  greet(distance) {
    if (distance > TALKS_AGAIN_BEYOND) this.beachTalksAt = 0;
    if (this.stoodAtBeach < STOOD_FOR || this.clock < this.beachTalksAt || !this.isIdle || this.ski === 'car') return;
    this.beachTalksAt = this.clock + SAYS_MORE_AFTER;
    this.tell('leena', this.hasMet ? [WAITS[this.told++ % WAITS.length]] : HELLO);
    this.hasMet = true;
  }

  keepFort(dt) {
    const distance = this.distanceTo(FORT);
    const isNear = distance < PEEKS_WITHIN;
    this.fort.live(dt, { distance, alarm: isNear ? 1 : 0, listener: isNear ? this.lookedAtFrom(FORT) : null });
    if (distance > TALKS_AGAIN_BEYOND) {
      this.isAsked = this.wasAsked = false;
      this.stoodAtFort = 0;
      return;
    }
    this.stoodAtFort = this.isAtFort ? this.stoodAtFort + dt : 0;
    if (this.stoodAtFort < STOOD_FOR || this.wasAsked || !this.isIdle || (this.isLetIn && !this.isSkiWanted)) return;
    this.wasAsked = true;
    this.isAsked = true;
    this.tell('children', [CHALLENGE]);
  }

  // Muri has been here before. Whoever has said it once is known for the rest of the evening.
  givePassword() {
    this.isAsked = false;
    this.talk.stop();
    this.passenger.perform('joy');
    this.isLetIn = true;
    if (this.isSkiWanted) this.tell('children', [RIGHT, TAKE_MAST], () => this.takeMast());
    else this.tell('children', [RIGHT, this.ski === 'mast' ? HANDS_OFF : PASSES]);
  }

  takeMast() {
    this.throwSki({ from: this.fort.ski.getWorldPosition(new THREE.Vector3()), to: () => this.besideCar, leans: -Math.PI / 2, yaw: this.player.yaw }, () => {
      this.put('car');
      this.game.say(...ABOARD, LINE_STAYS);
    });
    this.fort.fliesFromSki(false);
  }

  giveBack() {
    this.talk.stop();
    this.aboard.visible = false;
    this.throwSki({ from: this.besideCar, to: () => this.leena.skiLandsAt, leans: 0, yaw: this.leena.berth.yaw }, () => {
      this.put('machine');
      this.sound.knock();
      this.surprises.found.add(FIND);
      this.passenger.perform('joy');
      this.tell('leena', FITTED, () => (this.isAtLeena ? this.offer.make() : this.offer.sendToGarage()));
    });
  }

  get besideCar() {
    const { x, z } = this.player;
    return new THREE.Vector3(x, groundHeight(x, z) + SKI_ABOARD.y, z);
  }

  // leans: how it stands before it is thrown. yaw: where it points when it lands.
  throwSki(way, lands) {
    this.flight = { ...way, lands, gone: 0 };
    this.flying.visible = true;
    this.fly(0);
  }

  fly(dt) {
    const { flight, flying } = this;
    flight.gone = clamp(flight.gone + dt / FLIES_FOR, 0, 1);
    const share = smoothstep(0, 1, flight.gone);
    flying.position.lerpVectors(flight.from, flight.to(), share);
    flying.position.y += FLIES_OVER * Math.sin(Math.PI * share);
    const flat = smoothstep(0, LIES_FLAT_BY, share);
    flying.rotation.set(flight.leans * (1 - flat), flight.yaw + Math.PI * 2 * (1 - smoothstep(0, LIES_STRAIGHT_BY, share)), 0, 'YXZ');
    if (flight.gone < 1) return;
    this.flight = null;
    flying.visible = false;
    flight.lands();
  }

  get deed() {
    if (!this.maySpeak && !this.talk.isGoing) return null;
    if (this.flight || this.offer.isOpen) return null;
    if (this.ski === 'car' && this.isAtLeena) return { says: GIVE_SKI, does: () => this.giveBack() };
    return this.isAsked && this.isAtFort ? { says: MURI_KNOWS, does: () => this.givePassword() } : null;
  }

  tell(who, lines, onEnd) {
    this.talk.tell(lines.map((says) => ({ by: this.voices[who], says })), onEnd);
  }

  say({ name, pitch }, [estonian, english]) {
    this.sound.mumble(3 + Math.round(estonian.length / 10), pitch);
    this.game.say(`${name}: „${estonian}“`, `“${english}”`, LINE_STAYS);
  }

  hearHorn() {
    if (!this.maySpeak) return false;
    if (this.distanceTo(FORT) < HEARS_HORN_WITHIN) return this.answerOnce(FORT, CHILDREN, HONKED_AT);
    if (this.isAtBeach && this.ski !== 'machine' && this.distanceTo(BEACH) < TALKS_WITHIN) return this.answerOnce(BEACH, LEENA, HUSH);
    return false;
  }

  // Whoever honks again means the house behind them.
  answerOnce(place, who, line) {
    if (this.answeredAt === place) return false;
    this.answeredAt = place;
    this.say(who, line);
    return true;
  }

  // Whom one looks at: the one behind the window of the car, or whoever watches the scene.
  lookedAtFrom(place) {
    const { x, z } = this.player;
    return this.watches === place ? this.viewpointAt(place) : AT_WINDOW.set(x, groundHeight(x, z) + 1.4, z);
  }

  // The place where something is to be seen just now.
  get watches() {
    if (!this.talk.isGoing && !this.offer.isOpen) return null;
    if (this.talk.speaker === this.voices.children) return this.isAtFort ? FORT : null;
    return this.isAtLeena ? BEACH : null;
  }

  viewpointAt(place) {
    const { x, z, yaw } = this.player;
    const car = { box: true, x, z, yaw, hx: 0.95, hz: 2.0 };
    const { root } = place === FORT ? this.fort : this.leena;
    const places = (place === FORT ? FORT_SEEN_FROM : SEEN_FROM).map((at) => root.localToWorld(at.clone()));
    return places.find((at) => distanceToObstacle(car, at.x, at.z) > KEEPS_OFF_CAR) ?? places.at(-1);
  }

  get attraction() {
    const { watches } = this;
    if (!watches) return null;
    const { root } = watches === FORT ? this.fort : this.leena;
    const { x, y, z } = watches === FORT ? LOOKS.fort : this.offer.isOpen ? LOOKS.asking : LOOKS.talking;
    const at = new THREE.Vector3(x, y, z);
    return Object.assign(root.localToWorld(at), { size: watches === FORT ? 1.5 : 1.35, viewpoint: this.viewpointAt(watches) });
  }

  get spectacle() {
    const places = this.isAtBeach ? [BEACH, FORT] : [FORT];
    return places.map(({ x, z }) => {
      const distance = this.distanceTo({ x, z });
      return { x, z, distance, seen: distance < 26, isHushed: this.talk.isGoing };
    });
  }
}
