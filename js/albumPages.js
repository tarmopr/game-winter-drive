import { GARAGE_PICTURES, OWN_WAYS } from './ownWayPictures.js';

// Outlines for pictures nobody has taken yet, drawn in a box of 48 by 32.
const HOUSE = 'M10 27V15l14-9 14 9v12zM21 27v-7h6v7M32 10V6h3v6';
const CHURCH = 'M8 28V17h20v11zM28 28V12l5-9 5 9v16zM33 3V0M31.5 1.2h3M13 28v-5h4v5';
const PAW = 'M24 26c-5 0-7-2-6-5s3-5 6-5 5 2 6 5-1 5-6 5zM15 17a2 2.6 0 1 0 .1 0M20 11a2 2.8 0 1 0 .1 0M28 11a2 2.8 0 1 0 .1 0M33 17a2 2.6 0 1 0 .1 0';
const ANTLERS = 'M24 28v-8M24 20c-7 0-10-4-11-13M24 20c7 0 10-4 11-13M14 12l-6-2M16 16l-8 1M34 12l6-2M32 16l8 1';
const BOOT = 'M18 5h10v13l9 4c2 1 2 5 1 6H18zM18 10h10M18 25h20';
const FISH = 'M7 16c6-9 18-9 26 0-8 9-20 9-26 0zM33 16l8-6v12zM14 14.5v.1';
const ICE = 'M5 24h38M10 24l6-8 5 4 7-9 10 13M24 3v6M21 5l6 2M27 5l-6 2';
const STEAM = 'M12 28h24v-9H12zM18 14c-3-3 3-5 0-9M25 14c-3-3 3-5 0-9M32 14c-3-3 3-5 0-9';
const STAR = 'M30 6l1.8 4 4.2.5-3 3 .8 4.3-3.8-2.2-3.8 2.2.8-4.3-3-3 4.2-.5zM24 16 8 27M26 19l-9 7';
const BUS = 'M6 25V9c0-2 1-3 3-3h28c3 0 4 2 5 6l1 6v7zM6 18h37M10 9h7v6h-7zM20 9h7v6h-7zM30 9h7l2 6h-9zM14 25a3.5 3.5 0 1 0 7 0M30 25a3.5 3.5 0 1 0 7 0';
const PERSON = 'M24 14a5 5 0 1 0-.1 0M14 29c0-8 4-12 10-12s10 4 10 12M18 5c2-4 10-4 12 0';
const RAKE = 'M24 29V9M15 9h18M15 9v5M20 9v5M28 9v5M33 9v5';
const PARCEL = 'M11 11h26v17H11zM24 11v17M11 17h26M24 11c-6 0-7-6-3-6 2 0 3 6 3 6s1-6 3-6c4 0 3 6-3 6';
const MASK = 'M14 8c6-3 14-3 20 0 1 10-3 19-10 19S13 18 14 8zM19 14h3M26 14h3M20 20c3 2 5 2 8 0';
const MITTENS = 'M9 29V14c0-7 11-7 11 0v15zM20 20c2-4 5-2 4 0l-4 5M39 29V14c0-7-11-7-11 0v15zM28 20c-2-4-5-2-4 0l4 5M9 25h11M28 25h11';
const RADIO = 'M9 12h30v16H9zM14 12 30 4M17 20a3 3 0 1 0 .1 0M28 17h7M28 21h7';

const CAR = 'M4 22v-6l7-2 5-7h14l7 7 6 2v6zM17 14h13M23 7v7M9 22a4 4 0 1 0 8 0a4 4 0 1 0-8 0M30 22a4 4 0 1 0 8 0a4 4 0 1 0-8 0M43 12l4-2M44 16h4';
const ANVIL = 'M6 9h34v3c-8 0-11 3-12 7h3l3 7H15l3-7h3c0-4-5-8-15-7z';
const HORSESHOE = 'M16 5c-7 11-4 23 8 23s15-12 8-23l-5 1c5 9 3 16-3 16s-8-7-3-16zM15.500 13v.1M15.500 19v.1M20 24.500v.1M28 24.500v.1M32.500 19v.1M32.500 13v.1';
const LANTERN = 'M14 26h20l-3-15H17zM24 20c-3 0-3-4 0-7 3 3 3 7 0 7M24 7V3M31 8l3-3M17 8l-3-3';
const CASSETTE = 'M8 7h32v19H8zM12 10h24v9H12zM18 14.5a2 2 0 1 0 .1 0M30 14.5a2 2 0 1 0 .1 0M16 26l2-4h12l2 4';
const LETTER = 'M9 8h30v18H9zM9 9l15 10L39 9M31 21h5';
const FLAMES = 'M24 28c-7 0-10-4-9-10 1-4 4-5 4-10 4 2 6 5 6 8 1-1 2-2 2-4 4 3 7 7 6 10-1 4-4 6-9 6zM24 28c-3-1-4-4-1-8 3 3 4 6 1 8z';
const BARREL = 'M15 7h18c3 6 3 13 0 20H15c-3-7-3-14 0-20zM13.6 12h20.8M13.6 22h20.8M20 7c-2-4 8-4 7 0';
const SPRUCE = 'M24 3l6 8h-3l6 7h-4l7 8H12l7-8h-4l6-7h-3zM24 26v4';
const BEAR_PAW = 'M24 17c6 0 10 4 10 8 0 3-3 5-6 4-3-1-5-1-8 0-3 1-6-1-6-4 0-4 4-8 10-8M13 18a2 2.6 0 1 0-.1 0M18 13.5a2.2 3 0 1 0-.1 0M24 12a2.2 3 0 1 0-.1 0M30 13.5a2.2 3 0 1 0-.1 0M35 18a2 2.6 0 1 0-.1 0M12.500 11.500l-1.500-3M17.500 6.500l-1-3M24 5V2M30.500 6.500l1-3M35.500 11.500l1.500-3';
const BOG_PINE = 'M23 25c2-4 1-7 0-10-1-4 1-6 1-9M23.500 17c4 0 6-2 9-3M24 21c-4-1-7-1-10-4M16 6c0-3 3-4 5-3 2-2 6-2 7 0 3-1 5 1 4 3-1 2-15 2-16 0zM28 14c0-3 3-3 4-2 2-2 5-1 5 0 3 0 3 3 1 3-3 1-9 1-10-1zM7 17c0-3 3-3 4-2 2-2 5-1 5 0 3 0 3 3 1 3-3 1-9 1-10-1zM4 27c6-3 12-2 19-2s14-1 21 2M10 31h9M27 31h10';
const OAK = 'M20 29c1-4 1-8 0-12M28 29c-1-4-1-8 0-12M22 22.5a2 3.2 0 1 0 4 0a2 3.2 0 1 0-4 0M20 17c-8 2-12-1-11-5 0-3 3-4 5-4 1-4 6-6 10-4 4-2 9 0 10 4 3 0 5 2 5 5 0 4-4 6-11 4M12 17v5M15 17.5v3.5M16 29h16';
const NOTES = 'M18 25a4 3 0 1 1-.1-1.6V8l15-3v16M33 21.5a4 3 0 1 1-.1-1.5M18 12.5l15-3';
const MUG = 'M13 10h17v18H13zM30 14h5c3 0 3 9 0 9h-5M13 10c-2-5 5-6 6-4 2-3 8-2 8 1 3-1 5 1 3 3M18 14v10M22 14v10M26 14v10';
const TICKET = 'M8 8h32v5a3.500 3.500 0 0 0 0 7v5H8v-5a3.500 3.500 0 0 0 0-7zM17 8v17M29 12.500l1.200 2.500 2.800.3-2 1.900.5 2.700-2.500-1.300-2.500 1.300.5-2.700-2-1.900 2.800-.3z';
const CARDS = 'M12 9l12-4 7 19-12 4zM27 6l9 2-4 19-3-.6M20 13c-2-2-5 0-3 3l4 2 2-4c1-3-2-4-3-1z';
const TRACTOR = 'M20 21V6h15v15M18 6h19M6 14h14v8H6zM10 14V8M9 26a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0M24 23a8 8 0 1 0 16 0a8 8 0 1 0-16 0M29 23a3 3 0 1 0 6 0a3 3 0 1 0-6 0';
const LID = 'M7 15l5-9h24l5 9M7 15h34v11H7zM11 20h5M32 20h5M20 21h8v5h-8z';
const SPARKS = 'M12 30 26 14M31 4v5M31 15v5M23 12h-4M43 12h-4M25 6l2.5 2.5M37 6l-2.5 2.5M37 18l-2.5-2.5M31 12v.1';
const GATE = 'M9 8l4 6h-2l4 6h-3l4 7H2l4-7H3l4-6H5zM39 8l4 6h-2l4 6h-3l4 7H32l4-7h-3l4-6h-2zM9 8c8 7 22 7 30 0M16 15v.1M21 16v.1M27 16v.1M32 15v.1';
const WASHING = 'M3 6c12 4 30 4 42 0M7 8v9h6V9M18 9h12v9H18zM21 12h6M21 15h4M35 9l-3 4 3 2v8h8v-8l2-3-4-4zM5 3v27M44 3v3';
const HEART_DOOR = 'M12 30V7l24-4v27zM17 30V10h14v20M24 19c-5-3-4-6-2-6 1 0 2 1 2 2 0-1 1-2 2-2 2 0 3 3-2 6zM28 22v2';
const TEA = 'M12 14h18v9c0 4-3 6-7 6h-4c-4 0-7-2-7-6zM30 16c6-1 7 8 0 8M17 10c-3-3 3-4 0-8M24 10c-3-3 3-4 0-8';

const KRINGEL = 'M9 30C15 27 29 20 30 13c1-7-5-7-6-1-1-6-7-6-6 1 1 7 15 14 21 17M6 18a18 12 0 1 0 36 0a18 12 0 1 0-36 0';
const SPOON = 'M24 30V15M24 15c-5 0-7-4-7-7 0-3 3-6 7-6s7 3 7 6c0 3-2 7-7 7M20 8c0-2 2-3 3-3M10 13l-4-2M9 19H5M38 13l4-2M39 19h4';
const STRAW_MAN = 'M24 15a4.200 4.200 0 1 0-.1 0M16 7.500h16M19.500 7.500V3h9v4.500M5 18.500h38M5 18.500l-3-2M5 18.500l-3 2M43 18.500l3-2M43 18.500l3 2M18.500 18.500l-3 11h17l-3-11M17 24.500h14M21 29.500v5M27 29.500v5';
const WHEEL = 'M24 4a12 12 0 1 0 .1 0M24 13a3 3 0 1 0 .1 0M12.5 14.5l8.6 1M35.5 14.5l-8.6 1M24 19v9';

export const PAGES = [
  { title: ['Naabrid', 'Neighbours'], outline: HOUSE, pictures: {
    kuuse: ['Leida pakub kohvi', 'Coffee with Leida'],
    kase: ['Aino uks', "Aino's door"],
    tamme: ['Jaani lumelabidas', "Jaan's snow shovel"],
    kauplus: ['Hapukoor on otsas', 'Out of sour cream'],
    saare: ['Helgi kass teab kõike', "Helgi's cat knows everything"],
    nurme: ['Kalju on noorem', 'Kalju is younger'],
    mae: ['Kanad magasid', 'The hens were asleep'],
    poldu: ['Antsul on kolm', 'Ants has three'],
    kuur: ['Muu', 'Moo'],
    oja: ['Tiiu ja tema hambad', 'Tiiu and her teeth'],
    metsa: ['Uno teine külaline', "Uno's second visitor"],
    ranna: ['Leil läks välja', 'There goes the steam'],
    lounatalu: ['Reinu parkla', "Rein's car park"],
    jarve: ['Malle kass ootas kala', "Mall's cat expected fish"],
    pihla: ['Sirje ummistunud korsten', "Sirje's blocked chimney"],
    lepa: ['Heino ei maga', 'Heino is not asleep'],
    soo: ['Urmas ja soo', 'Urmas and the bog'],
    kivi: ['Linda lapsed', "Linda's children"],
    ait: ['Huu-huu', 'Hoo-hoo'],
    vana: ['Õie ootas 1987. aastast', 'Õie, waiting since 1987'],
  } },
  { title: ['Loomad', 'Animals'], outline: PAW, pictures: {
    deer: ['Metskitsed', 'Roe deer'],
    fox: ['Rebane', 'A fox on business'],
    hare: ['Halljänes', 'The brown hare'],
    leap: ['Kukerpall', 'A somersault'],
    moose: { caption: ['Põder', 'The moose'], outline: ANTLERS },
    'moose sat': { caption: ['Põder istus', 'The moose sat down'], outline: ANTLERS },
    'lynx tracks': ['Kelle jäljed?', 'Whose tracks?'],
    lynx: ['Ilves', 'The lynx'],
    midnight: ['Muri räägib', 'Muri talks'],
    gossip: ['Loomade arvamus', 'What animals think'],
    egg: ['Muna istmel', 'An egg on the seat'],
  } },
  { title: ['Jää ja taevas', 'Ice and sky'], outline: ICE, pictures: {
    'ice road': ['Vaikselt üle järve', 'Quietly across the lake'],
    pike: { caption: ['Prillidega haug', 'The pike in glasses'], outline: FISH },
    burbot: { caption: ['Kass on rahul', 'The cat is pleased'], outline: FISH },
    doughnut: ['Sõõrik', 'A doughnut'],
    queasy: { caption: ['Üks ring liiast', 'One circle too many'], outline: PERSON },
    echo: ['Järv vastas', 'The lake answered'],
    'langev täht': { caption: ['Langev täht', 'A falling star'], outline: STAR },
    virmalised: { caption: ['Virmalised', 'Northern lights'], outline: STAR },
  } },
  { title: ['Teepausid', 'Tea stops'], outline: TEA, pictures: {
    'tea by the fields': ['Tee põldude ääres', 'Tea by the fields'],
    'tea by the church': ['Tee kiriku juures', 'Tea by the church'],
    'tea by the lake': ['Tee järve ääres', 'Tea by the lake'],
    'tea by the bog': ['Tee raba ääres', 'Tea by the bog'],
  } },
  { title: ['Külaelu', 'Village life'], outline: PERSON, pictures: {
    kirik: { caption: ['Õpetaja uurib', 'The pastor wonders'], outline: CHURCH },
    pastor: { caption: ['Siis juba kellad ka', 'With bells on'], outline: CHURCH },
    hymn: { caption: ['Kirik laulab kaasa', 'The church sings along'], outline: CHURCH },
    snowman: ['Lumememm', 'The snowman'],
    tune: ['Terve küla koputas', 'The whole village knocked'],
    boot: { caption: ['Lendav saabas', 'A flying boot'], outline: BOOT },
    'returned boot': { caption: ['Saabas kodus', 'The boot came home'], outline: BOOT },
    sauna: { caption: ['Kiire lahkumine', 'A hurried exit'], outline: STEAM },
    nod: ['Noogutus', 'The nod'],
    hello: ['Tere', 'Hello'],
    bus: { caption: ['Buss tuli', 'The bus has come'], outline: BUS },
    'spare key': { caption: ['Kolmkümmend aastat taskus', 'Thirty years in a pocket'], outline: BUS },
    tractor: { caption: ['Jonnipunn läks käima', 'Old Stubborn gave in'], outline: TRACTOR },
    'one ski': ['Üheks õhtuks, neljakümneks aastaks', 'For one evening, for forty years'],
    yesterday: ['Ta lubas eile tagasi tulla', 'He said he would be back yesterday'],
    'hot water': ['Kümme liitrit ja kaks tiiru', 'Ten litres and two turns'],
    'milk delivered': ['Kolmkümmend aastat ja neli minutit', 'Thirty years and four minutes'],
    potatoes: ['Kolmkümmend kotti', 'Thirty sacks'],
    'right way up': ['Pood on püsti', 'The shop is upright'],
    'good swap': ['Buss kuke vastu', 'A van for a rooster'],
    'on its side': ['Valetpidi pargitud', 'Parked the wrong way up'],
    'shop van': ['Poe-Vello auto', "Vello's shop van"],
    'last kohuke': ['Viimane kohuke', 'The last kohuke'],
    kohuke: ['Päris oma kohuke', 'A kohuke of your own'],
    'shared kohuke': ['Pool Murile', 'Half for Muri'],
    errands: { caption: ['Neli kummalist asja', 'Four odd things'], outline: PARCEL },
    'weather report': { caption: ['Ilm on lõppenud', 'The weather has ended'], outline: RADIO },
  } },
  { title: ['Hoovid', 'The yards'], outline: HEART_DOOR, pictures: {
    vacant: ['Üks oli vaba', 'One was free'],
    'hive choir': ['Mesilaste kooriproov', 'The bees at choir practice'],
    'long johns': ['Pikad aluspüksid tantsisid', 'The long johns danced'],
    'man in the kennel': ['Kuri koer', 'Beware of the dog'],
    'one more jar': ['Veel üks purk', 'Just one more jar'],
    'milk lorry': ['Piimaauto ei tulnud', 'It was not the milk lorry'],
  } },
  { title: ['Pagasnik', 'The boot of the car'], outline: LID, pictures: {
    present: { caption: ['Kingitus', 'A present'], outline: PARCEL },
    'three cones': { caption: ['Üks läks, kolm tuli', 'One out, three back'], outline: SPRUCE },
    'hare supper': { caption: ['Jänes lauas', 'A hare at the table'], outline: PAW },
    'fox supper': { caption: ['Kiire sööja', 'A quick eater'], outline: PAW },
    'own lantern': { caption: ['Tuli koduteele', 'A light for the way home'], outline: LANTERN },
    sparkler: { caption: ['Minut sära', 'A minute of sparkle'], outline: SPARKS },
    'gate lights': { caption: ['Auvärav', 'A gate of honour'], outline: GATE },
    'every gate': { caption: ['Küla paistab Soome', 'You can see it from Finland'], outline: GATE },
  } },
  { title: ['Kõrts ja saun', 'Pub and sauna'], outline: MUG, pictures: {
    'pastor ride': { caption: ['Õpetaja küüdis', 'A lift for the pastor'], outline: CHURCH },
    urmo: ['Urmo leti taga', 'Urmo behind the bar'],
    beer: ['Terviseks!', 'Cheers!'],
    'koera karv': ['Leti alt', 'From under the bar'],
    round: ['Kõigile!', 'For everybody!'],
    turakas: { caption: ['Turaka partii', 'A game of Turakas'], outline: CARDS },
    'must notsu': { caption: ['Must notsu', 'The Black Pig'], outline: CARDS },
    'usun ei usu': { caption: ['Usun, ei usu', 'I believe it, I do not'], outline: CARDS },
    'sauna bench': { caption: ['Tere lavale!', 'Welcome to the bench'], outline: STEAM },
    'sauna hens': { caption: ['Kolm kana laval', 'Three hens on the bench'], outline: STEAM },
    'last on the bench': { caption: ['Viimane laval', 'Last one on the bench'], outline: STEAM },
  } },
  { title: ['Rahvamaja', 'The village hall'], outline: TICKET, pictures: {
    rahvamaja: ['Kes tuli, see on oma', 'Whoever comes belongs'],
    raffle: ['Iga loos võidab', 'Every ticket wins'],
    'grand prize': ['Peavõit, mis ei mahu', 'The prize that never fits'],
    'own present': ['Tuli tagasi', 'It came back'],
    play: { caption: ['Kadunud hapukoor', 'The missing sour cream'], outline: MASK },
    'prompter did it': { caption: ['Suflöör!', 'It was the prompter'], outline: MASK },
    'every ending': { caption: ['Viis lõppu', 'Solved five times'], outline: MASK },
    'folk dance': { caption: ['Kaks paari, neli inimest', 'Two couples, four people'], outline: MITTENS },
    'solo clap': { caption: ['Soolo, üks plaks', 'A solo, one clap'], outline: MITTENS },
    encore: { caption: ['Muusika lõppes juba', 'The music had stopped'], outline: MITTENS },
    'twelfth voice': { caption: ['Üks laulis väljas', 'One of them sang outside'], outline: SPOON },
    'held note': { caption: ['Tiiu hingab hiljem', 'Tiiu will breathe later'], outline: SPOON },
    quiz: { caption: ['Esikoht: kõik', 'First place: everybody'], outline: KRINGEL },
    protest: { caption: ['Protest rahuldati', 'The protest was upheld'], outline: KRINGEL },
    'know-all': { caption: ['Mitte ühtegi viga', 'Not one mistake'], outline: KRINGEL },
    'sour cream': { caption: ['Poes on hapukoort!', 'The shop has sour cream'], outline: HOUSE },
    rooster: { caption: ['Kukk ütles ei', 'The rooster said no'], outline: HOUSE },
  } },
  { title: ['Õhtutööd', 'Evening jobs'], outline: PARCEL, pictures: {
    'gingerbread evening': ['Piparkoogiõhtu', 'The gingerbread evening'],
    'post evening': { caption: ['Postiõhtu', 'The post evening'], outline: LETTER },
    'firewood evening': { caption: ['Soojad ahjud', 'Warm stoves'], outline: FLAMES },
    'sauerkraut evening': { caption: ['Kapsas igas keldris', 'Cabbage in every cellar'], outline: BARREL },
    'spruce evening': { caption: ['Mets tuli tuppa', 'The forest came indoors'], outline: SPRUCE },
    'sauna evening': { caption: ['Laupäeval saunas', 'Saturday at the sauna'], outline: STEAM },
    'singers evening': { caption: ['Koor kiriku ees', 'The choir at church'], outline: NOTES },
  } },
  { title: ['Kassetid', 'Lost cassettes'], outline: CASSETTE, pictures: {
    'fiddle tape': ['Viiul ja lumelabidas', 'Fiddle and snow shovel'],
    'jaw harp tape': ['Parmupill külma käes', 'Jaw harp in the cold'],
    'choir tape': ['Kooriproov keldris', 'Choir practice in the cellar'],
    'disco tape': ['Talvedisko 1986', 'Winter disco 1986'],
    'bagpipe tape': ['Torupillilugu hülgele', 'A bagpipe tune for a seal'],
  } },
  { title: ['Küla mäletab', 'The village remembers'], outline: LANTERN, pictures: {
    'lanterns by the sign': ['Laternad külasildi juures', 'Lanterns by the sign'],
    'snow hound': { caption: ['Lumekoer', 'The snow hound'], outline: PAW },
    'street lights': ['Tuled poe juures', 'Lights by the shop'],
    'bird table': { caption: ['Leevikeste söökla', 'The bullfinch canteen'], outline: HOUSE },
    'muri road': { caption: ['Muri tee', 'Muri Road'], outline: PAW },
    'snow castle': ['Lumekindlus', 'The snow castle'],
    'lanterns by the lake': ['Valgus jääni', 'Lights to the ice'],
    'village swing': ['Külakiik', 'The village swing'],
  } },
  { title: ['Imelikud asjad', 'Odd things'], outline: RAKE, pictures: {
    kratt: ['Kratt', 'The kratt'],
    counting: ['Loeb helbeid', 'Counting snowflakes'],
    'lost count': ['Läks sassi', 'Lost count'],
    'pisuhänd': { caption: ['Pisuhänd', 'The pisuhänd'], outline: STAR },
    'dropped load': { caption: ['Nööbid lahti', 'Buttons undone'], outline: PARCEL },
    'third of everything': { caption: ['Nüüd on kolm', 'That makes three'], outline: HOUSE },
    'only two': { caption: ['Seekord kaks', 'Only two this time'], outline: HOUSE },
    eksitaja: ['Eksitaja', 'The one who leads astray'],
    nakk: ['Näkk kaevus', 'The näkk in the well'],
    slipper: { caption: ['Suss aknal', 'A slipper on the sill'], outline: BOOT },
    elf: ['Päkapikk', 'An elf at work'],
    'hat of gold': ['Müts oli auguga', 'There was a hole in the hat'],
    'both legs': { caption: ['Kukkus parrelt', 'Fell off a beam'], outline: BOOT },
    'stone carrier': ['Põll ette ja läheb', 'An apron helps'],
    'early cock': ['Peeti kukeks', 'Taken for a cock'],
    'boiling well': { caption: ['Kaev ajas üle', 'The well boiled over'], outline: STEAM },
    'car in the sauna': { caption: ['Auto käis saunas', 'The car had a sauna'], outline: STEAM },
    santa: ['Jõuluvana', 'Santa'],
    'santa at the pub': { caption: ['Jõuluvana kõrtsis', 'Santa at the pub'], outline: MUG },
    'santa in the sauna': { caption: ['Jõuluvana leilis', 'Santa in the sauna'], outline: STEAM },
  } },
  { title: ['Jõulukombed', 'Christmas customs'], outline: STRAW_MAN, pictures: {
    'tahma-toomas': ['Õlgedest mees ukse taga', 'A man of straw at the door'],
    'two toomases': ['Kaks Toomast, üks hingab', 'Two of them, one breathing'],
    'back again': ['Ta tuli tagasi', 'He came back'],
    fourteen: ['Neliteist, ja kõik vaatavad', 'Fourteen, and all of them staring'],
    skittles: ['Kurnimäng', 'Skittles'],
    vorstipaine: ['Kolm vorstipainet', 'Three sausage benders'],
    'no such thing': ['Sellist asja ei ole', 'There is no such thing'],
    'straight face': ['Tõsine nägu', 'A straight face'],
    'caught it too': ['Nüüd on see sul ka', 'Now you have it too'],
  } },
  { title: ['Hiis', 'The grove'], outline: OAK, pictures: {
    grove: ['Keegi koputab', 'Somebody is knocking'],
    hiievana: ['Hiievana', 'The old man of the grove'],
    ribbon: ['Oma lint', 'A ribbon of one’s own'],
    hobbled: ['Kammitsas', 'In hobbles'],
    'grove snow': ['Lumi krae vahel', 'Snow down the neck'],
  } },
  { title: ['Metsarahvas', 'Forest folk'], outline: BEAR_PAW, pictures: {
    'seen home': ['Koju saadetud', 'Walked home'],
    'said the word': ['Nimi sai öeldud', 'The name was said'],
    bear: ['Teine külg', 'The other side'],
    'polite bear': ['Palun kevadel', 'In spring, please'],
    shoelace: ['Paelad kinni', 'Laces tied'],
    'walking trees': ['Kolm kuuske ootavad bussi', 'Three spruces for the bus'],
  } },
  { title: ['Raba', 'The bog'], outline: BOG_PINE, pictures: {
    'quaking bog': ['Maa õõtsub', 'The ground sways'],
    'bog berries': ['Marjad lume alt', 'Berries from under the snow'],
    'bog gives back': ['Raba annab tagasi', 'The bog gives something back'],
    'both boots': ['Teine jalg ka', 'The other foot as well'],
    'old thirst': ['Kolmesaja-aastane janu', 'A thirst three hundred years old'],
    'bog lights': ['Tuled, mis ei soojenda', 'Lights that warm nobody'],
    'bog ball': ['Tants ilma põrandata', 'A dance without a floor'],
    'rowed bog': ['Meeter läände', 'One metre to the west'],
  } },
  { title: ['Vastutulijad', 'Oncoming traffic'], outline: CAR, pictures: {
    'three sigulis': ['Kolmest autost teine', 'The second of three'],
    namesake: ['Sirje sõidab Sirjega', 'Sirje in a Sirje'],
    sleepwalker: ['Heino magab', 'Heino is asleep'],
    'night patrol': ['Külas kõik korras', 'Nothing to report'],
    'moose hunt': ['Põder jäi leidmata', 'No moose tonight'],
    'not a pram': ['See ei ole lapsevanker', 'It is not a pram'],
    'two places': ['Üks auto, kaks kohta', 'One car, two places'],
    'one seat': ['Kolm last, üks iste', 'Three children, one seat'],
    'at the door': ['Tere, astu sisse!', 'Do come in'],
  } },
  { title: ['Võidusõidud', 'Races'], outline: WASHING, pictures: {
    'beat ants': ['Õige auto jäi koju', 'The right car stayed at home'],
    'beat sirje': ['Sirje jäi teiseks', 'Sirje came second'],
    'beat heino': ['Heino magas võidu maha', 'Heino slept through it'],
    'beat helgi': ['Kass tahab revanši', 'The cat wants a rematch'],
    'beat ranger': ['Põder oleks võitnud', 'The moose would have won'],
    'beat maie': ['Kolmteist väikest hobust', 'Thirteen small horses'],
    'beat rein': ['Esimees oli teine', 'The chairman came second'],
    'beat linda': ['Linda peseb nõud', 'Linda does the dishes'],
  } },
  { title: ['Garaaž', 'The garage'], outline: CAR, pictures: Object.fromEntries(Object.values(GARAGE_PICTURES).map(({ find, caption }) => [find, caption])) },
  { title: ['Omamoodi', 'In its own way'], outline: WHEEL, pictures: Object.fromEntries(Object.entries(OWN_WAYS).map(([find, { caption }]) => [find, caption])) },
  { title: ['Kalju ja Raudi', 'Kalju and Raudi'], outline: HORSESHOE, pictures: {
    'one horsepower': ['Üks hobujõud', 'One horsepower'],
    'tipped hat': ['Müts maha', 'Hats off'],
    'cross on the road': ['Rist tee peal', 'A cross on the road'],
    'treat for raudi': ['Krõmps!', 'Crunch!'],
    horseshoe: ['Raud ilma hobuseta', 'A shoe without a horse'],
    sepikoda: { caption: ['Kuum või raske', 'Hot or heavy'], outline: ANVIL },
    'raudi shod': ['Neli ühesugust', 'Four of the same'],
    'white heat': { caption: ['Küsijale: kunst', 'If anybody asks, it is art'], outline: ANVIL },
    'at the reins': ['Ohjad peos', 'Reins in hand'],
    'loose reins': ['Isesõitev', 'Self-driving'],
    'usual stop': ['Raudi peatus', 'The usual stop'],
    'parcel by horse': ['Kullerhobune', 'Courier on four legs'],
  } },
  { title: ['Post', 'The post'], outline: LETTER, pictures: {
    postman: ['Postiljon nohus', 'The postman has a cold'],
    'bless you': ['Üks tänulik nina', 'One grateful nose'],
    cure: ['Nina lahti', 'A clear nose'],
    'letter from 1987': ['Kiri aastast 1987', 'A letter from 1987'],
    answer: ['Vastus on jah', 'The answer is yes'],
  } },
  { title: ['Tähtpäevad', 'Special days'], outline: MASK, pictures: {
    mardid: ['Mardid', 'St Martin’s mummers'],
    kadrid: ['Kadrid', 'St Catherine’s mummers'],
    näärisokk: ['Näärisokk', 'The New Year goat'],
    'poured luck': ['Õnnevalamine', 'Poured luck'],
    'luck for three': ['Õnne kolmele', 'Luck for three'],
    'longest ride': ['Pikk liug', 'A long slide'],
    'flag day': ['Lipp vardasse', 'Flag day'],
  } },
];

export const PICTURES = new Map(PAGES.flatMap(({ outline, pictures }) => Object.entries(pictures).map(([find, entry]) => [find, Array.isArray(entry) ? { caption: entry, outline } : entry])));
