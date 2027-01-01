import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { breakables } from './colliders.js';
import { clamp, makeRandom } from './util.js';

const MOST_WRECKS = 26;
const LINE_STAYS = 5;
const QUIET_FOR = 14;
const NOTICED_FROM = 2.4;
const FLAKES = { size: 0.14, growth: 0.55, life: 0.9, alpha: 0.42, gravity: 1.6 };
const THROWN_UP = { size: 0.3, growth: 1.3, life: 1.1, alpha: 0.34, gravity: 2.2 };
const FELT_WITHIN = 22;
// What the morning paper counts. Straw gets up again by itself.
const COUNTED_AS = { pole: ['breakages', 'poles'], strawMan: [], parkingSign: [] };
const USUALLY = ['breakages'];
const CRUSHED_WITH = 1.6;

const OUTCRIES = {
  mailbox: [
    ['Postkast! See oli täiesti uus. Aastast 1984.', 'My mailbox! It was brand new. In 1984.'],
    ['Ajaleht jõudis kohale. Laiali, aga jõudis.', 'The newspaper has been delivered. All over the place, but delivered.'],
    ['Arved läksid lumme. Las nad olla.', 'The bills are in the snow. Let them lie.'],
  ],
  fence: [
    ['Aed oli ees? Ta on seal viiskümmend aastat ees olnud.', 'The fence was in your way? It has been in the way for fifty years.'],
    ['Nüüd on küttepuud ka tehtud.', 'Well, that is the firewood done.'],
    ['Naabriga saab nüüd lõpuks otse rääkida.', 'Now I can talk to the neighbour at last.'],
  ],
  bench: [
    ['Pink puhkas siin kakskümmend aastat. Nüüd puhkab ta pikali.', 'This bench has been resting here for twenty years. Now it rests lying down.'],
    ['Istekohti enam ei ole. Seisukohti on.', 'No seats left. Standing room only.'],
    ['Muri nuusutas lauajuppe. Ühe võttis kaasa.', 'Muri sniffed at the planks. One of them is coming with us.'],
  ],
  sign: [
    ['Muri arvates seisis märk vales kohas.', 'Muri says the sign was in the wrong place.'],
    ['Märk hoiatas. Keegi ei lugenud.', 'The sign did warn us. Nobody read it.'],
  ],
  pole: [
    ['Post seisis siin nelikümmend aastat. Keegi ei hoiatanud teda.', 'The pole stood here for forty years. Nobody warned it.'],
    ['Nüüd on siin pime. Tähti on see-eest rohkem.', 'It is dark here now. On the bright side, there are more stars.'],
    ['Elektrimees tuleb hommikul. Või kevadel.', 'The electrician will come in the morning. Or in spring.'],
  ],
  youngSpruce: [
    ['Kuusk andis teed. Viisakas mets.', 'The spruce gave way. What a polite forest.'],
    ['Muri teadis seda puud isiklikult.', 'Muri knew that tree personally.'],
    ['Üks jõulukuusk on valmis. Nüüd veel jalg alla.', 'That is the Christmas tree sorted. Now it only needs a stand.'],
  ],
  appleTree: [
    ['Antonovka! Vanaisa istutas selle!', 'My Antonovka! Grandfather planted that!'],
    ['Õunamoosi sel aastal siis ei tule.', 'No apple jam this year, then.'],
    ['Naabri õunad olid nagunii magusamad.', "The neighbour's apples were sweeter anyway."],
  ],
  hedge: [
    ['Hekk vajaski pügamist. Aga mitte nii.', 'The hedge did need a trim. Just not like that.'],
    ['Nüüd näevad naabrid jälle, mida ma teen.', 'Now the neighbours can see what I am up to again.'],
  ],
  stoneWall: [
    ['Vanaisa ladus seda aeda kolm suve. Sul läks kolm sekundit.', 'Grandfather spent three summers on that wall. You needed three seconds.'],
    ['Need kivid seisid kümme tuhat aastat paigal. Nüüd on nad jälle teel.', 'Those stones lay still for ten thousand years. Now they are travelling again.'],
    ['Pole viga. Kevadel kasvab põllule uusi kive.', 'Never mind. The field grows new stones every spring.'],
  ],
  shelter: [
    ['Ootekojal on nüüd aken. Suur.', 'The bus shelter has a window now. A large one.'],
    ['Buss jääb ikka hiljaks, aga nüüd on näha, kui ta tuleb.', 'The bus will still be late, but now you can see it coming.'],
    ['Muri luges lauad üle. Neid on nüüd rohkem.', 'Muri counted the boards. There are more of them now.'],
  ],
  woodpile: [
    ['Kes lõhub, see laob.', 'You split it, you stack it.'],
    ['Riit oli just sirgeks saanud. Kolmandat korda.', 'I had just got that stack straight. For the third time.'],
    ['Halud on nüüd ahjule lähemal. Mõni on isegi trepil.', 'The firewood is closer to the stove now. Some of it is almost at the door.'],
  ],
  swing: [
    ['Kiik käis üle võlli! Lapsed on seda aastaid proovinud.', 'The swing went over the top! The children have been trying that for years.'],
    ['Lapsed küsivad, kas saab veel kord.', 'The children are asking if you could do that again.'],
  ],
  washing: [
    ['Pesu seisis juba enne ise püsti.', 'That washing could already stand up by itself.'],
    ['Pesu läks enne mind külla.', 'My washing has gone visiting without me.'],
    ['Pesu oli puhas. Oli.', 'That washing was clean. Was.'],
  ],
  outhouse: [
    ['Kinni! Noh, enam ei ole.', 'Occupied! Well, not any more.'],
    ['Nüüd on seal vaade. Kahjuks mõlemat pidi.', 'It has a view now. In both directions, unfortunately.'],
    ['Süda oli ukse sees. Nüüd on uks südame peal.', 'There was a heart in that door. Now that door is on my heart.'],
  ],
  kennel: [
    ['Kuut oli tühi. Koer magab talvel diivanil.', 'The kennel was empty. In winter the dog sleeps on the sofa.'],
    ['Koer küsib, kas see tähendab nüüd ka öösiti diivanit.', 'The dog would like to know if that means the sofa for good.'],
  ],
  lilac: [
    ['Sirel on hullematki näinud. Igas juunis murtakse teda lõpuaktuseks.', 'That lilac has seen worse. Every June it gets picked for graduation day.'],
    ['Kevadel ajab ta juurest kümme uut. Kahjuks.', 'It will be back in spring with ten more. I have tried everything.'],
  ],
  milkStand: [
    ['Kolmkümmend aastat ootas ta piimaautot. Nüüd tuli hoopis see.', 'It waited thirty years for the milk lorry. And then this came.'],
  ],
  marker: [
    ['Tee serv oli siin. Enam ei ole.', 'This was the edge of the road. Not any more.'],
  ],
  strawMan: [
    ['Ta seisis omal kohal! Pilet oli ka!', 'He was in his own place! With a ticket!'],
    ['Avarii parklas. Kannatanu ei kurda.', 'An accident in the car park. The victim has no complaints.'],
    ['Lamades saab poole hinnaga.', 'Lying down is half price.'],
  ],
  snowman: [
    ['Lumememm läks laiali. Porgand jäi terveks.', 'The snowman has gone to pieces. The carrot is fine.'],
  ],
};
const STOOD_FIRM = {
  snowFort: [
    ['Kindlus pidas vastu! Insener on seitsmeaastane.', 'The fort held! The engineer is seven years old.'],
    ['Uksest oleks ka saanud. Uks on taga.', 'There is a door, you know. It is at the back.'],
  ],
  stoneWall: [['Kiviaed jäi rahulikuks.', 'The stone wall remained calm.']],
  pole: [
    ['Post jäi püsti. Auto jäi ka, aga vähem uhkelt.', 'The pole is still standing. So is the car, only less proudly.'],
    ['Muri arvates tuleb posti vastu minna hooga. Või bussiga.', 'Muri thinks a pole takes a run-up. Or a bus.'],
  ],
  youngSpruce: [['Kuusk raputas lume kapotile ja jäi seisma.', 'The spruce shook its snow onto the bonnet and stayed where it was.']],
  milkStand: [
    ['Piimapukk jäi seisma. Ta on kannatlik, ta ootab piimaautot.', 'The milk stand did not move. It is patient. It is waiting for the milk lorry.'],
    ['Ühte kannu on ammu betooni valatud. Kodus ei räägita, miks.', 'One of those cans was filled with concrete long ago. The family does not talk about it.'],
  ],
  hive: [
    ['Tarust öeldi: „Summ.“ See tähendab: tule suvel tagasi, kui julged.', 'The hive said “Bzz.” It means: come back in summer, if you dare.'],
    ['Mesilased magavad edasi. Muri taganes igaks juhuks.', 'The bees slept on. Muri backed away, just in case.'],
  ],
  outhouse: [['Seest öeldi: „Kinni!“', 'A voice inside said: “Occupied!”']],
  kennel: [['Kuut kõikus. Keegi ei haukunud. Kõik on diivanil.', 'The kennel wobbled. Nobody barked. Everybody is on the sofa.']],
  washing: [['Pesu kolises nagu laudad.', 'The washing rattled like planks.']],
  appleTree: [['Õunapuu ei kukkunud. Õunad kukkusid juba sügisel.', 'The apple tree did not fall. The apples did, back in autumn.']],
};
const COMPLAINTS = {
  mailbox: ['Pane siia. Postkasti mul enam ei ole.', 'Put it here. I no longer have a mailbox.'],
  fence: ['Aitäh! Aed on läinud, aga vaade on parem.', 'Thank you! The fence is gone, but the view is better.'],
  appleTree: ['Pane siia. Õunapuust me täna ei räägi.', 'Put it here. Tonight we do not mention the apple tree.'],
  stoneWall: ['Aitäh! Aeda laome suvel. Kive kannad sina.', 'Thank you! We rebuild the wall in summer. You carry the stones.'],
  woodpile: ['Aitäh! Halge võid võtta. Neid on igal pool.', 'Thank you! Do take some firewood. It is everywhere.'],
  swing: ['Aitäh! Lapsed kiiguvad nüüd köögitoolidel. See ei ole parem.', 'Thank you! The children now swing on the kitchen chairs. This is not better.'],
  washing: ['Aitäh! Pool pesust on kuuse otsas. Seal ta vähemalt kuivab.', 'Thank you! Half of my washing is up a spruce. At least it will dry there.'],
  outhouse: ['Pane siia. Ja kui kiire on, siis naabri juurde.', "Put it here. And if you are in a hurry, use the neighbour's."],
  kennel: ['Aitäh! Koer magab täna minu voodis. Jälle.', 'Thank you! The dog sleeps in my bed tonight. Again.'],
  lilac: ['Aitäh! Juunis tuled ja lõhnad ise.', 'Thank you! In June you can come and smell nice yourself.'],
  milkStand: ['Aitäh! Piimaauto nüüd küll enam ei peatu.', 'Thank you! Now the milk lorry will never stop here.'],
  strawMan: ['Aitäh! Parklas on täna ruumi. Liiga palju.', 'Thank you! There is room in my car park tonight. Too much of it.'],
  parkingSign: ['Aitäh! Nüüd ei tea keegi enam, kus ta seisab.', 'Thank you! Now nobody knows where he stands.'],
  hedge: ['Aitäh! Hekist räägime kevadel.', 'Thank you! We will talk about the hedge in spring.'],
};

// A saved round knows a thing by where it stands, because a new version may have more of them.
const placeOf = ({ kind, solids: [{ x, z }] }) => `${kind} ${x.toFixed(1)} ${z.toFixed(1)}`;
const speedOf = ({ vx, vz }) => Math.hypot(vx, vz);

// Mailboxes, fences, signs, small trees and poles give way to a car that brings enough energy along. By the next evening somebody has put them right.
export class Breakables {
  constructor(scene, materials, { physics, lights, post, game, sound, puffs, sparks, news, bakedShadows, chase }) {
    Object.assign(this, { scene, materials, car: physics, lights, post, game, sound, puffs, sparks, news, bakedShadows, chase });
    this.random = makeRandom(77);
    this.wrecks = [];
    this.upset = new Map();
    this.reset();
  }

  get broken() {
    return breakables.filter(({ isBroken }) => isBroken);
  }

  middleOf({ solids: [{ x, z }] }) {
    return new THREE.Vector3(x, groundHeight(x, z) + 0.6, z);
  }

  update(dt) {
    for (const { piece, ...blow } of this.car.smashed.splice(0)) this.bringDown(piece, blow);
    const [hardest] = this.car.withstood.splice(0).sort((a, b) => speedOf(b) - speedOf(a));
    if (hardest && speedOf(hardest) > NOTICED_FROM) this.rattle(hardest);
    for (const wreck of this.wrecks) wreck.update(dt, this);
  }

  bringDown(piece, blow) {
    if (piece.isBroken) return;
    piece.isBroken = true;
    const wreck = piece.body.comeDown(blow, this);
    this.wrecks.push(wreck);
    if (this.wrecks.length > MOST_WRECKS) this.wrecks.shift().dispose();
    this.bakedShadows.changedAt(this.middleOf(piece), piece.body.shadowReach);
    this.shakeSnowOff(piece, blow);
    this.sound.splinter(clamp(speedOf(blow) / 12, 0.3, 1), piece.kind);
    if (piece.body.lamp) this.shortCircuit(piece.body.lamp);
    for (const tally of COUNTED_AS[piece.kind] ?? USUALLY) this.news.count(tally);
    if (piece.house) this.upset.set(piece.house, piece.kind);
    this.remark(piece, OUTCRIES);
  }

  // It was not enough. The snow comes off, and that is all.
  rattle({ piece, ...blow }) {
    if (this.game.clock < this.rattledUntil) return;
    this.rattledUntil = this.game.clock + 1;
    this.shakeSnowOff(piece, { vx: blow.vx * 0.2, vz: blow.vz * 0.2 });
    this.remark(piece, STOOD_FIRM);
  }

  shakeSnowOff({ body }, { vx, vz }) {
    const { random } = this;
    for (const at of body.snowyAt) this.puffs.emit(at, { x: vx * 0.25 + random.range(-0.6, 0.6), y: random.range(0.3, 1.4), z: vz * 0.25 + random.range(-0.6, 0.6) }, FLAKES);
  }

  shortCircuit({ position }) {
    const { random } = this;
    for (let i = 0; i < 34; i++) this.sparks.emit(position.clone(), { x: random.range(-2.2, 2.2), y: random.range(-0.5, 3), z: random.range(-2.2, 2.2) }, { size: random.range(0.03, 0.07), life: random.range(0.5, 1.3) });
    this.sound.relay();
  }

  // Something long has reached the ground.
  landed(wreck) {
    const { random, car } = this;
    const { along, length } = wreck;
    for (const at of along) {
      for (let i = 0; i < 3; i++) this.puffs.emit({ x: at.x + random.range(-0.4, 0.4), y: groundHeight(at.x, at.z) + 0.15, z: at.z + random.range(-0.4, 0.4) }, { x: random.range(-1.2, 1.2), y: random.range(0.4, 1.5), z: random.range(-1.2, 1.2) }, THROWN_UP);
    }
    const near = clamp(1 - Math.hypot(along[2].x - car.x, along[2].z - car.z) / FELT_WITHIN, 0, 1);
    this.sound.thump(length * 0.4 * near);
    this.chase.shake = Math.max(this.chase.shake, 0.09 * length * near);
    this.crushUnder(wreck);
  }

  crushUnder(wreck) {
    const crushed = breakables.filter((piece) => !piece.isBroken && piece.strength < wreck.crushesBelow && piece.solids.some((solid) => wreck.isOver(solid)));
    for (const piece of crushed) {
      for (const solid of piece.solids) this.car.grid.remove(solid);
      const [{ x, z }] = piece.solids;
      this.bringDown(piece, { x, z, vx: Math.sin(wreck.heading) * CRUSHED_WITH, vz: Math.cos(wreck.heading) * CRUSHED_WITH });
    }
  }

  // Each line is heard once an evening. After that the village has got used to it.
  remark({ kind, house }, lines) {
    if (this.game.isTalking || this.game.clock < this.quietUntil) return;
    const line = lines[kind]?.find((candidate) => !this.said.has(candidate));
    if (!line) return;
    this.said.add(line);
    this.quietUntil = this.game.clock + QUIET_FOR;
    const [estonian, english] = line;
    this.game.say(house && lines === OUTCRIES ? `${house.person}: „${estonian}“` : estonian, english, LINE_STAYS);
  }

  // What the owner has to say about it when the car is back with a delivery.
  complaintOf(house) {
    return COMPLAINTS[this.upset.get(house)] ?? null;
  }

  // What was broken there, if anything. It is not brought up again.
  forgiveAt(id) {
    const house = [...this.upset.keys()].find((owner) => owner.id === id);
    const kind = this.upset.get(house);
    this.upset.delete(house);
    return kind ?? null;
  }

  mend(piece) {
    piece.isBroken = false;
    this.wrecks = this.wrecks.filter((wreck) => wreck !== piece.body);
    piece.body.standUp(this);
    for (const solid of piece.solids) this.car.grid.add(solid);
    this.bakedShadows.changedAt(this.middleOf(piece), piece.body.shadowReach);
  }

  reset() {
    for (const piece of this.broken) this.mend(piece);
    for (const wreck of this.wrecks.splice(0)) wreck.dispose();
    this.upset.clear();
    this.said = new Set();
    this.quietUntil = this.rattledUntil = 0;
  }

  // Which ones, and which way they fell.
  save() {
    return this.broken.map((piece) => [placeOf(piece), piece.body.heading ?? null]);
  }

  restore(broken) {
    for (const [place, heading] of broken) {
      const piece = breakables.find((candidate) => placeOf(candidate) === place);
      const isThere = piece && piece.strength < Infinity;
      if (!isThere || piece.isBroken) continue;
      piece.isBroken = true;
      for (const solid of piece.solids) this.car.grid.remove(solid);
      piece.body.beGone(this, heading);
      this.bakedShadows.changedAt(this.middleOf(piece), piece.body.shadowReach);
    }
  }
}
