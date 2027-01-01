import { FOR_KALJU } from './kaljuWords.js';
import * as THREE from 'three';
import { ThingModels, OUTDOORS } from './thingModels.js';

const LINE_STAYS = 5.2;
const ADMIRED = { seconds: 6, height: 1.25, size: 1.15 };
const SNOWMAN_REACH = 9;
const MOOSE_REACH = 24;
const IN_HIS_HAND = { x: -0.80, y: 1.27, z: 0.14, scale: 2.6 };
// Socks hang by their cuffs.
const HANGS = { socks: { drop: 0.24, turn: Math.PI / 2 } };

// How each neighbour takes a present. gives: what comes back, because nobody leaves a house empty-handed. swaps: what one thing alone is worth to them, every time. loves: an answer for one thing alone. delights: what is found when somebody gets the one thing that was theirs.
const NEIGHBOURS = {
  kuuse: { to: ['Leidale', 'For Leida'], thanks: ['Mulle? Istu, kohvi juba keeb. Kohv keeb alati.', 'For me? Sit down, the coffee is on. The coffee is always on.'], gives: 'coffee', loves: { coffee: ['See on ju minu kohv! Ja ikka kuum.', 'But this is my own coffee! And still hot.'] } },
  kase: { to: ['Ainole', 'For Aino'], thanks: ['Oi, kullake. Nüüd pean ma sulle midagi kuduma.', 'Oh, dear. Now I shall have to knit you something.'], gives: 'socks', loves: { cranberries: ['Jõhvikad! Nüüd tuleb kook. Kilo suhkrut on juba laual.', 'Cranberries! That means cake. The kilo of sugar is on the table already.'], socks: ['Kaks vasakut? Siis on paremad kellelgi teisel.', 'Two left ones? Then somebody else has the right ones.'] } },
  tamme: { to: ['Jaanile', 'For Jaan'], thanks: ['Aitäh. Vastu annan nõu: ära pidurda jääl.', 'Thanks. Here is some advice in return: do not brake on ice.'] },
  saare: { to: ['Helgile', 'For Helgi'], thanks: ['Ma nägin juba ristmikult, et sul on midagi kaasas.', 'I could see from the crossroads that you had something with you.'] },
  nurme: { to: ['Kaljule', 'For Kalju'], thanks: ['Minu ajal olid need suuremad. Aitäh.', 'In my day they were bigger. Thank you.'], loves: FOR_KALJU },
  mae: { to: ['Evile', 'For Evi'], thanks: ['Kanad arutasid. Nad on nõus.', 'The hens have talked it over. They accept.'], gives: 'egg', delights: { alarm: 'rooster' }, loves: { rye: ['Rukis! Kanad on hommikul kõik üles rivistatud.', 'Rye! In the morning the hens will be standing in line.'], alarm: ['Äratuskell! Kukk on sinu! … Kukk ütles ei.', 'An alarm clock! The rooster is yours! … The rooster says no.'], egg: ['See on ju meie oma! Kana tahab seletust.', 'But that is one of ours! The hen would like an explanation.'] } },
  poldu: { to: ['Antsule', 'For Ants'], thanks: ['Kolmas sel nädalal! Nüüd on komplekt.', 'The third one this week! Now I have the set.'], gives: 'bolt', loves: { knob: ['Minu nupp! Nüüd on puudu ainult masin.', 'My knob! Now the only thing missing is the machine.'], bolt: ['Siin see ongi! Traktor sõidab juba kuu aega ainult vasakule.', 'There it is! For a month now the tractor has only turned left.'] } },
  korterid: { to: ['Maiele', 'For Maie'], thanks: ['Annan edasi. Kohe, kui olen ise proovinud.', 'I shall pass it on. As soon as I have tried it myself.'] },
  oja: { to: ['Tiiule', 'For Tiiu'], thanks: ['Mis? Kingitus? Oota, ma panen hambad suhu!', 'What? A present? Wait, let me put my teeth in!'], swaps: { bowl: 'alarm' }, loves: { bowl: ['Kauss! Hammastele, ööseks! Vastu saad kella. Ma ei kuule seda nagunii.', 'A bowl! For my teeth, at night! Take the clock. I cannot hear it anyway.'] } },
  metsa: { to: ['Unole', 'For Uno'], thanks: ['…', '… (For Uno, that was a speech.)'], gives: 'cone', loves: { cone: ['… !', '… ! (It was one of his favourites.)'] } },
  ranna: { to: ['Kajale', 'For Kaja'], thanks: ['Vanaema ütles: tühja käega sauna ei tulda.', 'My grandmother said: never come to a sauna empty-handed.'] },
  lounatalu: { to: ['Reinule', 'For Rein'], thanks: ['Hea küll. Täna on parkimine tasuta.', 'Very well. Tonight the parking is free.'] },
  jarve: { to: ['Mallele', 'For Mall'], thanks: ['Kass vaatas üle. Kala ei ole, aga sobib.', 'The cat has inspected it. It is no fish, but it will do.'] },
  pihla: { to: ['Sirjele', 'For Sirje'], thanks: ['Näed! Ma ju ütlesin, et olin hea laps!', 'You see! I told you I had been a good child!'], gives: 'apple' },
  lepa: { to: ['Heinole', 'For Heino'], thanks: ['Tasa! Selle ma peidan naise eest ära.', 'Shh! I shall hide this one from my wife.'], loves: { alarm: ['Ei! … Ma alles sain sellest lahti.', 'No! … I had only just got rid of it.'] } },
  soo: { to: ['Urmasele', 'For Urmas'], thanks: ['Kas kiri oli ka juures? … Ei midagi, niisama küsin.', 'Was there a letter with it? … Never mind, just asking.'], loves: { pigPortrait: ['Näe, siga! Ta küsis just, kellele see läks.', 'Look, it is her! She was asking who had won it.'], wellington: ['Vasak! Ma olen üheksa aastat ainult paremal jalal käinud!', 'The left one! For nine years I have been hopping on the right!'] }, delights: { wellington: 'both boots' } },
  kivi: { to: ['Lindale', 'For Linda'], thanks: ['Lastele! Kümme sekundit vaikust. Aitäh sulle.', 'For the children! Ten whole seconds of quiet. Thank you.'] },
  vana: { to: ['Õiele', 'For Õie'], thanks: ['Nii ilus! … Kes sa oled?', 'How lovely! … Who are you?'], gives: 'kroon', loves: { calendar: ['1987! See on ju täiesti uus!', '1987! But this is brand new!'], kroon: ['Näed, ma ju ütlesin, et see tuleb tagasi!', 'There, I told you it would come back!'] } },
};
const AGAIN = [['Veel? Kas sa kolid välja?', 'More? Are you moving out?'], ['Nüüd aitab, muidu pean su lapsendama.', 'That will do, or I shall have to adopt you.']];

const MAIRE = {
  to: ['Poe-Mairele', 'For Maire'], thanks: ['Mulle? Öösel? … Panen kassa alla. Aitäh.', 'For me? In the middle of the night? … It goes under the till. Thank you.'],
  loves: { kohuke: ['Ma just müüsin selle sulle! … Nüüd on see jälle viimane.', 'I only just sold you that! … Now it is the last one again.'], sourCream: ['Hapukoor! … Panen akna peale. Müüa seda muidugi ei saa. See on viimane.', 'Sour cream! … It goes in the window. I cannot sell it, of course. It is the last one.'] },
  delights: { sourCream: 'sour cream' },
};
const PASTOR = {
  to: ['Õpetajale', 'For the pastor'], thanks: ['Andja käsi ei väsi. Võtja oma ka mitte, nagu näha.', 'The hand that gives never tires. Nor does the one that takes, it seems.'],
  loves: { candle: ['Küünal! Kirikus on neid alati üks puudu.', 'A candle! The church is always one short.'], jug: ['1703! Selle peitis minu eelkäija. Kaarti ta ei jätnud, janu küll.', '1703! One of my predecessors hid that. He left no map, only the thirst.'] },
  delights: { jug: 'old thirst' },
};
const SANTA = {
  to: ['Jõuluvanale', 'For Santa'], thanks: ['Mulle? Tavaliselt käib see teistpidi.', 'For me? It usually goes the other way round.'],
  loves: { gingerbread: ['Mul on neid kodus tonn. … Aga ükski ei ole koer.', 'I have a tonne of these at home. … But not one of them is a dog.'] },
};
const SNOWMAN = {
  to: ['Lumememmele', 'For the snowman'], thanks: ['Ta hoiab seda. Ta hoiab kõike.', 'He is holding on to it. He holds on to everything.'],
  loves: {
    carrot: ['Varunina. Lumememm ei öelnud midagi, aga on liigutatud.', 'A spare nose. The snowman says nothing, but he is moved.'],
    socks: ['Sokid on käes. Jalgu ta alles otsib.', 'He has got the socks. He is still looking for his feet.'],
    candle: ['Ta astus sammu tagasi. Kui keegi ei vaadanud.', 'He took a step back. While nobody was looking.'],
  },
};
const MOOSE = {
  to: ['Põdrale', 'For the moose'], thanks: ['Põder nuusutas. Põder jättis selle sulle.', 'The moose had a sniff. The moose left it for you.'],
  loves: {
    apple: ['Põder võttis väga ettevaatlikult. Kinda ka.', 'The moose took it very gently. The glove as well.'],
    carrot: ['Põder võttis väga ettevaatlikult. Kinda ka.', 'The moose took it very gently. The glove as well.'],
    kohuke: ['Põder sõi kohukese koos paberiga. Paber oli ka hea.', 'The moose ate the kohuke, paper and all. The paper was good too.'],
  },
};

const BACK = { coffee: 'Coffee in a jar, in return', socks: 'Wool socks, in return', egg: 'An egg, in return', bolt: 'A spare bolt, in return', cone: 'A pine cone, in return', apple: 'An apple, in return', alarm: 'An alarm clock, in return', kroon: 'An old kroon, in return' };

const quoted = (name) => ([estonian, english]) => [`${name}: „${estonian}“`, `“${english}”`];
const asTold = (line) => line;

// Something out of your own boot for whoever happens to be near it.
export class Gifts {
  constructor(village) {
    this.village = village;
    this.models = new ThingModels(OUTDOORS);
    this.reset();
  }

  reset() {
    this.given = {};
    this.admiredFor = 0;
    this.handToSnowman(null);
  }

  save() {
    return { given: this.given, withSnowman: this.withSnowman };
  }

  restore({ given, withSnowman }) {
    this.given = given;
    this.handToSnowman(withSnowman);
  }

  // What the snowman got is worth a look.
  get attraction() {
    if (this.admiredFor <= 0) return null;
    const { x, y, z } = this.village.snowman.root.position;
    return Object.assign(new THREE.Vector3(x, y + ADMIRED.height, z), { size: ADMIRED.size });
  }

  update(dt) {
    this.admiredFor = Math.max(0, this.admiredFor - dt);
    if (this.onTwig) this.onTwig.visible = !this.village.snowman.piece.isBroken;
  }

  handToSnowman(id) {
    this.onTwig?.removeFromParent();
    this.withSnowman = id;
    this.onTwig = id && this.models.of(id);
    if (!id) return;
    const { x, y, z, scale } = IN_HIS_HAND;
    const { drop, turn } = HANGS[id] ?? { drop: 0, turn: 0 };
    this.onTwig.position.set(x, y - drop, z);
    this.onTwig.rotation.x = turn;
    this.onTwig.scale.setScalar(scale);
    this.village.snowman.root.add(this.onTwig);
  }

  // While you were rummaging in the boot he has turned round. He will not admit it.
  turnSnowman() {
    const { snowman, physics } = this.village;
    const { x, z } = snowman.place;
    snowman.moveTo(physics.grid, { x, z, yaw: Math.atan2(physics.x - x, physics.z - z) });
  }

  // Who would take it: the one in the car first, then whoever stands outside, then the house whose yard this is.
  get taker() {
    const { stories, surprises, snowman, physics } = this.village;
    const { pastor, santa, nightShop, moose, postman, kaljusRide, iceFishing, grove, sleeper, hall, calendar, sausages } = stories;
    const awayFrom = ({ x, z }) => Math.hypot(physics.x - x, physics.z - z);
    if (santa.isAboard) return { ...SANTA, id: 'santa', pitch: 88, voice: quoted('Jõuluvana') };
    if (pastor.isAboard) return { ...PASTOR, id: 'pastor', pitch: 110, voice: quoted('Õpetaja') };
    if (moose.state === 'standing' && moose.distance < MOOSE_REACH) return { ...MOOSE, id: 'moose', voice: asTold, takesOnly: Object.keys(MOOSE.loves) };
    if (postman.taker) return postman.taker;
    if (kaljusRide.taker) return kaljusRide.taker;
    if (iceFishing.taker) return iceFishing.taker;
    if (grove.taker) return grove.taker;
    if (sleeper.taker) return sleeper.taker;
    if (hall.taker) return hall.taker;
    const outdoors = calendar.festivities.find(({ receives }) => receives)?.receives ?? sausages.receives;
    if (outdoors) return this.neighbour(outdoors);
    if (nightShop.canServe) return { ...MAIRE, id: 'maire', pitch: 205, voice: quoted('Poe-Maire') };
    if (!snowman.piece.isBroken && awayFrom(snowman.place) < SNOWMAN_REACH) return { ...SNOWMAN, id: 'snowman', voice: asTold };
    const { host } = surprises;
    return NEIGHBOURS[host?.id] && !surprises.noteOnDoorOf(host) ? this.neighbour(host) : null;
  }

  neighbour(house) {
    return { ...NEIGHBOURS[house.id], id: house.id, pitch: 150, voice: quoted(house.person), house };
  }

  give(id, taker) {
    const { purse, sound, game, surprises, passenger, stories } = this.village;
    const isTaken = !taker.takesOnly || taker.takesOnly.includes(id);
    const times = isTaken ? this.given[taker.id] ?? 0 : 0;
    if (isTaken) {
      purse.take(id);
      this.given[taker.id] = times + 1;
      surprises.found.add('present');
      passenger.perform('joy');
    }
    if (taker.delights?.[id]) surprises.found.add(taker.delights[id]);
    if (taker.id === 'snowman') {
      this.turnSnowman();
      this.handToSnowman(id);
      this.admiredFor = ADMIRED.seconds;
    }
    if (taker.id === 'moose') stories.moose.sniff();
    taker.receives?.(id);
    if (taker.house) surprises.blinkPorch(taker.house);
    if (taker.pitch) sound.mumble(6, taker.pitch);
    const isAgain = times > 0 && taker.house;
    game.say(...taker.voice(taker.loves?.[id] ?? (isAgain ? AGAIN[(times - 1) % AGAIN.length] : taker.thanks)), LINE_STAYS);
    const favour = taker.gives !== id && times === 0 ? taker.gives : null;
    const back = taker.swaps?.[id] ?? favour;
    if (back) this.returnFavour(back);
  }

  returnFavour(thing) {
    this.village.purse.add(thing);
    this.village.purse.tell(BACK[thing]);
  }
}
