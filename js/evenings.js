import * as THREE from 'three';
import { houses, groundHeight } from './layout.js';
import { Choir } from './choir.js';
import { RoofLoad } from './roofLoad.js';

const CANDLELIGHT = 0.10;
const NIGHTLIGHT = 0.03;
const LAST_PICTURE_HEIGHT = 2.2;

const housesOf = (...ids) => ids.map((id) => houses.find((house) => house.id === id));
const church = houses.find((house) => house.type === 'church');

// Each evening has one small job with eight stops, because the weather turns with every stop.
export const EVENINGS = [
  {
    name: 'gingerbread',
    label: 'Gingerbread',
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
    count: (left) => (left ? `${left} to deliver` : 'All delivered'),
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
    count: (left) => (left ? `${left} to deliver` : 'All delivered'),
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
    label: 'Firewood',
    find: 'firewood evening',
    bestTime: 'best-firewood',
    cargo: 'logs',
    stops: housesOf('kuuse', 'poldu', 'saare', 'pihla', 'kivi', 'jarve', 'ranna', 'lounatalu'),
    treesAreLit: true,
    lightChange: (house) => ({ group: house.windowGroup, from: CANDLELIGHT, to: 1 }),
    title: 'A quiet night, hard frost on the way, and a roof rack full of birch logs for cold stoves.',
    begins: (neighbours) => ['Pakane tuleb ja ahjud on külmad.', `Hard frost is coming, and ${neighbours} sitting by candlelight. Bring them firewood.`],
    goesOn: (neighbours) => ['Halge veel jätkub.', `There is still wood on the roof and ${neighbours} waiting.`],
    handing: 'Stacking the logs',
    count: (left) => (left ? `${left} cold ${left === 1 ? 'stove' : 'stoves'}` : 'All warm'),
    words: {
      kuuse: ['Tule sooja! Ei? Võta siis soe kaasa.', 'Come in and get warm! No? Then take some warmth with you.'],
      poldu: ['Kask! Kask põleb nagu laul.', 'Birch! Birch burns like a song.'],
      saare: ['Kass istub juba ahju ees ja ootab.', 'The cat is already in front of the stove, waiting.'],
      pihla: ['Korsten tõmbab! Esimest korda sel aastal.', 'The chimney draws! For the first time this year.'],
      kivi: ['Lapsed tahavad ahjukartuleid. Kohe.', 'The children want baked potatoes. At once.'],
      jarve: ['Nüüd sulab kohvikann ka üles.', 'Now the coffee pot can thaw as well.'],
      ranna: ['Saun ilma puudeta on lihtsalt väike pime tuba.', 'Without firewood, a sauna is just a small dark room.'],
      lounatalu: ['Oleksin ise toonud, aga auto on kraavis.', 'I would have fetched it myself, but my car is in the ditch.'],
    },
    ends: ['Kõik ahjud soojad', 'Every stove is warm, and there is smoke from every chimney.'],
    news: ['Külas lõhnab kasesuitsu järele. Kassid on rahul.', 'The village smells of birch smoke. The cats are content.'],
  },
  {
    name: 'singers',
    label: 'The church choir',
    find: 'singers evening',
    bestTime: 'best-singers',
    cargo: null,
    stops: housesOf('kase', 'tamme', 'saare', 'oja', 'korterid', 'pihla', 'lepa', 'kirik'),
    lastStop: church,
    treesAreLit: true,
    lightChange: (house) => (house === church ? null : { group: house.windowGroup, from: 1, to: NIGHTLIGHT }),
    title: 'A quiet night, fresh snow, and a church choir with no way to get to church. The bus has gone home.',
    begins: () => ['Kirikukoor ootab küüti.', 'The church choir needs a lift. Fetch the singers at their gates, then drive them to church.'],
    goesOn: () => ['Koor teeb juba häält lahti.', 'The choir is warming up its voices already.'],
    handing: 'Making room',
    count: (left) => (left > 1 ? `${left - 1} to fetch` : left ? 'To the church' : 'All singing'),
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
  constructor(scene, { car, physics, game, sound, keepsakes, chimneySmoke }) {
    Object.assign(this, { car: physics, game, keepsakes, chimneySmoke });
    this.roofLoad = new RoofLoad(car);
    this.choir = new Choir(scene, car, physics, sound);
    this.picker = $('evening');
    this.picker.append(...EVENINGS.map(({ name, label }) => new Option(label, name)));
    this.picker.addEventListener('change', () => this.start(this.named(this.picker.value)));
    if (keepsakes.rounds) this.offerChoice();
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

  get carriesPeople() {
    return this.evening.name === 'singers';
  }

  offerChoice() {
    this.picker.parentElement.hidden = false;
  }

  start(evening) {
    this.evening = evening;
    this.game.plan(evening);
    this.settle();
    this.picker.value = evening.name;
    $('tonight').textContent = evening.title;
  }

  // Puts the load, the singers and the smoke where they belong after so many stops.
  settle() {
    const { delivered } = this.game;
    this.roofLoad.stack(this.evening.cargo);
    this.choir.leave();
    if (this.carriesPeople && this.game.remaining) for (const id of delivered) this.choir.board(id);
    const isCold = ({ id }) => this.evening.name === 'firewood' && !delivered.has(id);
    for (const house of houses) this.chimneySmoke.burn(house.lightGroup, !(this.evening.stops.includes(house) && isCold(house)), true);
  }

  delivered(house) {
    this.lastHouse = house;
    this.chimneySmoke.burn(house.lightGroup, true);
    if (!this.carriesPeople) return;
    if (house === church) this.choir.performAtChurch();
    else this.choir.board(house.id);
  }

  placeOf(find) {
    if (find !== this.evening.find || !this.lastHouse) return null;
    if (this.choir.stage) return this.choir.stage;
    const { x, z } = this.lastHouse;
    return new THREE.Vector3(x, groundHeight(x, z) + LAST_PICTURE_HEIGHT, z);
  }

  update(dt, isRadioOn) {
    this.roofLoad.show(this.game.remaining);
    this.chimneySmoke.update(dt);
    if (this.carriesPeople) this.choir.update(dt, isRadioOn || this.game.isTalking);
  }
}
