import * as THREE from 'three';
import { houses, groundHeight, sauna } from './layout.js';
import { Choir } from './choir.js';
import { SaunaGoers } from './saunaGoers.js';
import { RoofLoad } from './roofLoad.js';

const CANDLELIGHT = 0.10;
const LAMPLIGHT = 0.30;
const NIGHTLIGHT = 0.03;
const LAST_PICTURE_HEIGHT = 2.2;
const NOTHING_TO_DO = 'A quiet night, fresh snow, and nowhere you have to be.';

const housesOf = (...ids) => ids.map((id) => houses.find((house) => house.id === id));
const church = houses.find((house) => house.type === 'church');

// One evening for each day of the week. Each has one small job with eight stops, because the weather turns with every stop.
// party: who rides along instead of a load on the roof. The last stop is where they are going.
export const EVENINGS = [
  {
    name: 'gingerbread',
    day: 'Monday',
    label: 'gingerbread',
    find: 'gingerbread evening',
    bestTime: 'best',
    cargo: 'parcels',
    stops: houses.filter((house) => house.deliver),
    treesAreLit: false,
    lightChange: (house) => ({ group: house.deliveryIndex, from: 0, to: 1 }),
    title: 'A quiet night, fresh snow, and a roof rack full of gingerbread for the neighbours.',
    begins: (neighbours) => ['Piparkoogid on soojad.', `The gingerbread is warm and ${neighbours} waiting. Stop at each gate.`],
    goesOn: (neighbours) => ['Piparkoogid on veel soojad.', `The gingerbread is still warm and ${neighbours} waiting.`],
    handing: 'Handing it over',
    count: (left) => `${left} to deliver`,
    words: {
      kase: ['Tänan, kullake! Astu vahel sisse ka.', 'Thank you, dear! Do drop in sometime.'],
      oja: ['Oi, veel soojad! Aitäh!', 'Oh, still warm! Thank you!'],
      metsa: ['Keegi leidis mu ikka üles. Aitäh.', 'So somebody did find me out here. Thanks.'],
      ranna: ['Saun on kuum! Tule pärast läbi.', "The sauna's hot! Come by later."],
      lounatalu: ['Vaata et libedaga ettevaatlik oled!', 'Mind the ice out there!'],
      jarve: ['Kass sai esimese. Suur aitäh!', 'The cat got the first one. Many thanks!'],
      lepa: ['Piparkoogid! Nüüd on jõulud käes.', "Gingerbread! Now it's properly Christmas."],
      kivi: ['Aitäh! Lapsed ei jõua ära oodata.', "Thank you! The children can't wait."],
    },
    ends: ['Kõik majad käidud', 'Every house has its gingerbread, and every yard spruce is lit.'],
    news: ['Külas lõhnab piparkookide järele. Ametlikku põhjust pole.', 'The village smells of gingerbread. No official reason is given.'],
  },
  {
    name: 'post',
    day: 'Tuesday',
    label: 'Christmas post',
    find: 'post evening',
    bestTime: 'best-post',
    cargo: 'letters',
    stops: housesOf('kuuse', 'mae', 'tamme', 'nurme', 'korterid', 'soo', 'vana', 'metsa'),
    treesAreLit: true,
    lightChange: () => null,
    title: 'A quiet night, fresh snow, and a roof rack full of Christmas post. The postman is in bed with a cold.',
    begins: (neighbours) => ['Postiljon on nohus.', `The postman has a cold, and ${neighbours} waiting for the post. Stop at each gate.`],
    goesOn: (neighbours) => ['Kirjad on veel kuivad.', `The letters are still dry and ${neighbours} waiting.`],
    handing: 'Handing it over',
    count: (left) => `${left} to deliver`,
    words: {
      kuuse: ['Kiri vennalt! Ta pani selle juunis posti.', 'A letter from my brother! He posted it in June.'],
      mae: ['Seemnekataloog! Kevad on ametlikult väljas.', 'The seed catalogue! Spring is now official.'],
      tamme: ['Arve. Ja mina arvasin, et me oleme sõbrad.', 'A bill. And I thought we were friends.'],
      nurme: ['Kaart Itaaliast! Nad arvavad, et ma olen kolmkümmend.', 'A card from Italy! They think I am thirty.'],
      korterid: ['Terve maja kirjad! Annan edasi, kui olen läbi lugenud.', "The whole building's letters! I'll pass them on when I have read them."],
      soo: ['Armastuskiri. Sina ei näinud midagi.', 'A love letter. You saw nothing.'],
      vana: ['Vastus! Ma küsisin 1987. aastal.', 'An answer! I asked in 1987.'],
      metsa: ['Aadress: mets. Ja jõudiski kohale.', 'Addressed to “the forest”. And here it is.'],
    },
    ends: ['Kõik kirjad käes', 'Every letter has found its house, even the one from 1987.'],
    news: ['Postiljon on haige. Post tuli õigel ajal.', 'The postman is ill. The post was on time.'],
  },
  {
    name: 'firewood',
    day: 'Wednesday',
    label: 'firewood',
    find: 'firewood evening',
    bestTime: 'best-firewood',
    cargo: 'logs',
    chimneysAreCold: true,
    givesSaunaWood: true,
    stops: housesOf('kuuse', 'poldu', 'saare', 'pihla', 'kivi', 'jarve', 'ranna', 'lounatalu'),
    treesAreLit: true,
    lightChange: (house) => ({ group: house.windowGroup, from: CANDLELIGHT, to: 1 }),
    title: 'A quiet night, hard frost on the way, and a roof rack full of birch logs for cold stoves.',
    begins: (neighbours) => ['Pakane tuleb ja ahjud on külmad.', `Hard frost is coming, and ${neighbours} sitting by candlelight. Bring them firewood.`],
    goesOn: (neighbours) => ['Halge veel jätkub.', `There is still wood on the roof and ${neighbours} waiting.`],
    handing: 'Stacking the logs',
    count: (left) => `${left} cold ${left === 1 ? 'stove' : 'stoves'}`,
    words: {
      kuuse: ['Tule sooja! Ei? Võta siis soe kaasa.', 'Come in and get warm! No? Then take some warmth with you.'],
      poldu: ['Kask! Kask põleb nagu laul.', 'Birch! Birch burns like a song.'],
      saare: ['Kass istub juba ahju ees ja ootab.', 'The cat is already in front of the stove, waiting.'],
      pihla: ['Korsten tõmbab! Esimest korda sel aastal.', 'The chimney draws! For the first time this year.'],
      kivi: ['Lapsed tahavad ahjukartuleid. Kohe.', 'The children want baked potatoes. At once.'],
      jarve: ['Nüüd sulab kohvikann ka üles.', 'Now the coffee pot can thaw as well.'],
      ranna: ['Saun ilma puudeta on lihtsalt väike pime tuba.', 'Without firewood, a sauna is just a small dark room.'],
      lounatalu: ['Oleksin ise toonud, aga auto ei mahu poe ette ära.', 'I would have fetched it myself, but my car does not fit in front of the shop.'],
    },
    ends: ['Kõik ahjud soojad', 'Every stove is warm, and there is smoke from every chimney.'],
    news: ['Külas lõhnab kasesuitsu järele. Kassid on rahul.', 'The village smells of birch smoke. The cats are content.'],
  },
  {
    name: 'sauerkraut',
    day: 'Thursday',
    label: 'sauerkraut',
    find: 'sauerkraut evening',
    bestTime: 'best-sauerkraut',
    cargo: 'barrels',
    stops: housesOf('saare', 'nurme', 'mae', 'poldu', 'oja', 'soo', 'vana', 'lounatalu'),
    treesAreLit: true,
    lightChange: (house) => ({ group: house.windowGroup, from: LAMPLIGHT, to: 1 }),
    title: 'A quiet night, fresh snow, and eight barrels of sauerkraut on the roof. Muri would like the window open.',
    begins: (neighbours) => ['Kapsas on valmis. Seda on tunda.', `The sauerkraut is ready, as you can smell, and ${neighbours} waiting. Stop at each gate.`],
    goesOn: (neighbours) => ['Kapsas läheb aina paremaks.', `The sauerkraut only gets better, and ${neighbours} waiting.`],
    handing: 'Rolling out a barrel',
    count: (left) => `${left} ${left === 1 ? 'barrel' : 'barrels'} to go`,
    words: {
      saare: ['Kass läks uksest välja. Kapsas tuli sisse.', 'The cat went out as the cabbage came in.'],
      nurme: ['Minu ajal oli kapsas hapum. Aga käib küll.', 'Cabbage was more sour in my day. But this will do.'],
      mae: ['Kanad ei söö seda. Rohkem mulle!', "The hens won't touch it. All the more for me!"],
      poldu: ['Mul on kolm tünni juba. Neljas on naabritele.', 'I have three barrels already. The fourth is for the neighbours.'],
      oja: ['Hapukapsas! Selleks panen hambad suhu.', 'Sauerkraut! For this I put my teeth in.'],
      soo: ['Kirjutasin talle, et mul on kapsas. Nüüd ta tuleb.', 'I wrote to her that I have sauerkraut. Now she is coming.'],
      vana: ['Mina tellisin kurgi. Aga see oli 1987.', 'I ordered pickles. But that was in 1987.'],
      lounatalu: ['Pane kuuri. Mitte tuppa. Jumala eest, mitte tuppa.', 'Put it in the shed. Not indoors. For heaven’s sake, not indoors.'],
    },
    ends: ['Kõik tünnid käes', 'Every cellar has its sauerkraut. The car will remember it until Easter.'],
    news: ['Külas on tunda hapukapsast. Tuul puhub Läti poole.', 'There is a smell of sauerkraut. The wind is blowing towards Latvia.'],
  },
  {
    name: 'spruce',
    day: 'Friday',
    label: 'Christmas trees',
    find: 'spruce evening',
    bestTime: 'best-spruce',
    cargo: 'spruces',
    stops: housesOf('kuuse', 'kase', 'tamme', 'pihla', 'lepa', 'korterid', 'nurme', 'metsa'),
    treesAreLit: true,
    lightChange: (house) => ({ group: house.windowGroup, from: LAMPLIGHT, to: 1 }),
    title: 'A quiet night, fresh snow, and a small forest on the roof. Everybody wants a tree, and nobody wants to go and get one.',
    begins: (neighbours) => ['Kuused on katusel. Mets sõidab külla.', `The forest is on its way into the village, and ${neighbours} waiting for a tree. Stop at each gate.`],
    goesOn: (neighbours) => ['Kuused ei ole veel okkaid ajanud.', `The trees still have their needles, and ${neighbours} waiting.`],
    handing: 'Untying a tree',
    count: (left) => `${left} ${left === 1 ? 'tree' : 'trees'} to go`,
    words: {
      kuuse: ['Kuuse talu, ja oma kuuske ei ole. Ära kellelegi ütle.', 'The farm is called Spruce, and we have no spruce. Tell nobody.'],
      kase: ['Aitäh, kullake! Kask oleks toas natuke hõre.', 'Thank you, dear! A birch would look a little thin indoors.'],
      tamme: ['Väike viltu. Nagu ma isegi. Sobib.', 'Slightly crooked. So am I. It will do.'],
      pihla: ['Kes selle korstnast alla toob? Ah, uksest. Ka võimalus.', 'And who brings it down the chimney? Oh, the door. That works too.'],
      lepa: ['Mina magan. Pane nurka. Rohkem paremale.', 'I am asleep. Put it in the corner. More to the right.'],
      korterid: ['Üks kuusk, kaksteist korterit. Teeme graafiku.', 'One tree, twelve flats. We shall make a rota.'],
      nurme: ['Minu ajal käidi metsas ise. Ja eksiti ära.', 'In my day we went to the forest ourselves. And got lost.'],
      metsa: ['Ma elan metsas. Sa tõid mulle puu.', 'I live in the forest. You have brought me a tree.'],
    },
    ends: ['Kõik kuused toas', 'Every house has its tree, and the forest has some peace and quiet.'],
    news: ['Külast sõitis läbi väike mets. Mets pidas kiirusest kinni.', 'A small forest drove through the village. It kept to the speed limit.'],
  },
  {
    name: 'sauna',
    day: 'Saturday',
    label: 'sauna guests',
    find: 'sauna evening',
    bestTime: 'best-sauna',
    cargo: null,
    party: 'saunaGoers',
    givesSaunaWood: true,
    stops: housesOf('kuuse', 'mae', 'poldu', 'nurme', 'soo', 'jarve', 'lounatalu', 'ranna'),
    lastStop: sauna,
    treesAreLit: true,
    lightChange: (house) => (house === sauna ? null : { group: house.windowGroup, from: 1, to: NIGHTLIGHT }),
    title: 'Saturday night, fresh snow, and the beach sauna is hot. Seven neighbours have a whisk each, and no car.',
    begins: () => ['Laupäev. Saun on kuum.', 'It is Saturday and the sauna is hot. Fetch the neighbours at their gates, then drive them to the beach sauna.'],
    goesOn: () => ['Saun ei jahtu, aga rahvas ootab.', 'The sauna keeps its heat, but people are waiting.'],
    handing: 'Making room',
    count: (left) => (left > 1 ? `${left - 1} to fetch` : 'To the beach sauna'),
    words: {
      kuuse: ['Võtsin kaasa viha ja kohvi. Kumbki on kange.', 'I have brought a whisk and some coffee. Both are strong.'],
      mae: ['Kanad jäid koju. Nad ei usu sauna.', 'The hens stayed at home. They do not believe in saunas.'],
      poldu: ['Mul on kodus kolm sauna. Aga seltskonda ei ole.', 'I have three saunas at home. But no company.'],
      nurme: ['Ma pesin ennast eelmisel laupäeval. Juba uuesti?', 'I washed last Saturday. What, again?'],
      soo: ['Kas ta tuleb ka? Ei? Mina niisama küsin.', 'Is she coming too? No? I am only asking.'],
      jarve: ['Kass valvab maja. Kass arvab, et see on tema maja.', 'The cat is guarding the house. The cat believes it is his.'],
      lounatalu: ['Istun kuhugi. Või kellelegi.', 'I shall sit on something. Or on somebody.'],
      ranna: ['Seitse inimest ja viis kohta! Mahute küll, kui välja hingate!', 'Seven people and five seats! You will fit if you all breathe out!'],
    },
    restsAfter: 19,
    ends: ['Saun on täis', 'Everybody is on the bench, and the snow on the sauna roof is melting.'],
    news: ['Ranna saunas nähti auru. Aurus nähti seitset inimest.', 'Steam was seen at the beach sauna. In the steam, seven people.'],
  },
  {
    name: 'singers',
    day: 'Sunday',
    label: 'the church choir',
    find: 'singers evening',
    bestTime: 'best-singers',
    cargo: null,
    party: 'choir',
    stops: housesOf('kase', 'tamme', 'saare', 'oja', 'korterid', 'pihla', 'lepa', 'kirik'),
    lastStop: church,
    treesAreLit: true,
    lightChange: (house) => (house === church ? null : { group: house.windowGroup, from: 1, to: NIGHTLIGHT }),
    title: 'A quiet night, fresh snow, and a church choir with no way to get to church. The bus has gone home.',
    begins: () => ['Kirikukoor ootab küüti.', 'The church choir needs a lift. Fetch the singers at their gates, then drive them to church.'],
    goesOn: () => ['Koor teeb juba häält lahti.', 'The choir is warming up its voices already.'],
    handing: 'Making room',
    count: (left) => (left > 1 ? `${left - 1} to fetch` : 'To the church'),
    words: {
      kase: ['Mina laulan alti. Vahel ka viisi.', 'I sing alto. Sometimes even the tune.'],
      tamme: ['Bass tuleb! Palun tehke ruumi.', 'Here comes the bass! Make room, please.'],
      saare: ['Kass tahtis ka tulla. Ta ei pea viisi.', 'The cat wanted to come too. It cannot hold a tune.'],
      oja: ['Hambad on suus. Võib laulda.', 'My teeth are in. We may sing.'],
      korterid: ['Terve maja harjutas kaasa. Läbi seina.', 'The whole building rehearsed with me. Through the wall.'],
      pihla: ['Noote pole vaja. Mul on kõik peas.', 'No need for sheet music. I have it all in my head.'],
      lepa: ['Mina laulan ainult refrääni. See-eest kõvasti.', 'I only sing the chorus. But loudly.'],
      kirik: ['Koor! Ja kõik ühes tükis! Laulge, laulge!', 'The choir! And all in one piece! Sing, sing!'],
    },
    restsAfter: 15,
    ends: ['Koor on kohal', 'Every singer is at the church, and the whole village can hear it.'],
    news: ['Külast sõitis läbi auto, mis laulis mitmel häälel.', 'A car drove through the village, singing in several voices.'],
  },
];

const $ = (id) => document.getElementById(id);

// Decides what tonight's job is, and shows it on the roof, over the chimneys and on the title screen.
export class Evenings {
  constructor(scene, village) {
    const { car, game, keepsakes, chimneySmoke } = village;
    Object.assign(this, { game, keepsakes, chimneySmoke });
    this.roofLoad = new RoofLoad(car);
    this.parties = { choir: new Choir(scene, village), saunaGoers: new SaunaGoers(scene, village) };
    this.picker = $('evening');
    this.picker.append(...EVENINGS.map(({ name, day, label }) => new Option(`${day}: ${label}`, name)));
    this.picker.addEventListener('change', () => this.start(this.named(this.picker.value)));
    this.mayChoose = keepsakes.rounds > 0;
    this.start(this.next);
  }

  get next() {
    return EVENINGS[this.keepsakes.rounds % EVENINGS.length];
  }

  get following() {
    return EVENINGS[(EVENINGS.indexOf(this.evening) + 1) % EVENINGS.length];
  }

  named(name) {
    return EVENINGS.find((evening) => evening.name === name) ?? EVENINGS[0];
  }

  get party() {
    return this.parties[this.evening.party];
  }

  get carriesPeople() {
    return this.game.delivers && Boolean(this.party);
  }

  // Neighbours who are out with you tonight.
  get aboard() {
    return this.carriesPeople ? this.party.aboard : [];
  }

  // Where they are to be seen once they have arrived.
  get stage() {
    return this.party?.stage ?? null;
  }

  get attraction() {
    return this.party?.attraction ?? null;
  }

  offerChoice() {
    this.mayChoose = true;
    this.announce();
  }

  // The start screen tells what there is to do tonight, if anything.
  announce() {
    const { delivers } = this.game;
    this.picker.parentElement.hidden = !delivers || !this.mayChoose;
    $('tonight').textContent = delivers ? this.evening.title : (this.game.mode.chosen.title ?? NOTHING_TO_DO);
  }

  start(evening) {
    this.evening = evening;
    this.game.plan(evening);
    this.settle();
    this.picker.value = evening.name;
    this.announce();
  }

  // Puts the load, the passengers and the smoke where they belong after so many stops.
  settle() {
    const { delivered } = this.game;
    this.roofLoad.stack(this.evening.cargo);
    for (const party of Object.values(this.parties)) party.leave();
    if (this.carriesPeople && this.game.remaining) for (const id of delivered) this.party.board(id);
    const isCold = (house) => this.game.delivers && this.evening.chimneysAreCold && this.evening.stops.includes(house) && !delivered.has(house.id);
    for (const house of houses) this.chimneySmoke.burn(house.lightGroup, !isCold(house), true);
  }

  delivered(house) {
    this.lastHouse = house;
    this.chimneySmoke.burn(house.lightGroup, true);
    if (house === this.evening.lastStop) {
      if (this.party.isUnwell) this.party.feelBetter();
      this.party.arrive();
    }
    else this.party?.board(house.id);
  }

  placeOf(find) {
    if (find !== this.evening.find || !this.lastHouse) return null;
    if (this.stage) return this.stage;
    const { x, z } = this.lastHouse;
    return new THREE.Vector3(x, groundHeight(x, z) + LAST_PICTURE_HEIGHT, z);
  }

  update(dt, isRadioOn) {
    this.roofLoad.show(this.game.delivers ? this.game.remaining : 0);
    this.chimneySmoke.update(dt);
    this.party?.update(dt, isRadioOn || this.game.isTalking);
  }
}
