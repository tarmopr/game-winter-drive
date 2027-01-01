import { THINGS } from './things.js';

const by = (id) => (estonian, english, more) => ({ by: id, says: [estonian, english], ...more });
const [milvi, rein, tiiu, evi] = ['milvi', 'rein', 'tiiu', 'evi'].map(by);

// An answer, and what the hall thinks of it. Nobody here has ever been wrong.
const right = (estonian, english, ...replies) => ({ text: [estonian, english], replies, isRight: true });
const other = (estonian, english, ...replies) => ({ text: [estonian, english], replies, isRight: false });

const EGG = ['Muna', 'an egg'];
// tiiu: what she wrote down, which is what she heard. evi: what the hens wrote, which is nearly always the same.
const question = (id, asks, answers, { tiiu: heard, evi: hens = EGG, ...more }) => ({ id, asks, answers, slips: { evi: hens, tiiu: heard }, ...more });

// These stay true whatever anybody has done tonight. after: what has to be found first, or the question would give it away. until: what makes it untrue.
export const ORDINARY = [
  question('above the stage', ['Mis on lava kohal kirjas?', 'What is written above the stage?'], [
    other('Uks kinni!', 'Shut the door!', milvi('Seda ütlen mina, mitte silt. Aga mina olen siin kauem olnud. Loeme õigeks.', 'That is me, not the sign. But I have been here longer. Accepted.')),
    right('Kes tuli, see on oma', 'Whoever comes belongs', milvi('Õige. Üles vaatamine on lubatud, selleks me selle sinna kirjutasimegi.', 'Correct. Looking up is allowed. That is why we put it there.', { shows: 'quiz sign' })),
    other('Väljapääs', 'Exit', rein('Väljapääsu seal ei ole. Otsisin seda terve koosoleku. Loeme õigeks, kaastundest.', 'There is no exit up there. I looked for one all through a meeting. Accepted, out of sympathy.')),
  ], { tiiu: ['Havi', 'a cage'] }),
  question('chairman', ['Mille esimees Rein on?', 'What is Rein the chairman of?'], [
    other('Jahiseltsi', 'The hunting club', rein('Ei ole. … Aga võtan vastu.', 'I am not. … But I accept.')),
    other('Parkla', 'The car park', rein('Kahe koha. Mõlemal seisan ise. Loeme õigeks.', 'Two spaces. I am parked on both. Accepted.')),
    right('Seda ei mäleta keegi', 'Nobody remembers', rein('Õige. See on protokollis. Protokoll on kadunud.', 'Correct. It is in the minutes. The minutes are lost.')),
  ], { tiiu: ['Esmaspäev', 'an armchair'] }),
  question("Evi's house", ['Mis värvi on Evi maja?', "What colour is Evi's house?"], [
    right('Sinine', 'Blue', evi('Sinine, et kanad õhtul koju leiaksid. Kanad ei tee vahet.', 'Blue, so that the hens can find their way home. The hens cannot tell.')),
    other('Punane', 'Red', rein('Punane on minu oma. Evi pargib seal tihti. Loeme õigeks.', 'The red one is mine. Evi parks there a lot. Accepted.')),
    other('Must', 'Black', rein('Vaatasin järele. Praegu on must. Hommikul vaatame uuesti.', 'I have checked. At the moment it is black. We shall look again in the morning.')),
  ], { tiiu: ['Varvas', 'a mouse'], evi: ['Munavalge', 'egg white'] }),
  question('church clock', ['Mitmel küljel on kirikutornil kell?', 'How many sides of the church tower have a clock?'], [
    other('Neljal', 'Four', rein('Neljas on tellitud. 1934. aastal. Loeme õigeks, kui kohale jõuab.', 'The fourth is on order. Since 1934. Accepted, on delivery.')),
    right('Kolmel', 'Three', milvi('Kolmel. Neljandast küljest vaadates ei ole keegi kunagi hiljaks jäänud.', 'Three. From the fourth side nobody has ever been late.')),
    other('Ühel', 'One', evi('Ühelt poolt vaadates küll!', 'Seen from one side, yes!')),
  ], { tiiu: ['Kelk', 'a sock'] }),
  question('parking', ['Mis maksab parkimine Reinu juures?', "What does parking cost at Rein's?"], [
    other('Mitte midagi', 'Nothing', rein('Mitte midagi? … Ainult minu enda auto. Ma tunnen omanikku. Loeme õigeks.', 'Nothing? … Only for my own car. I know the owner. Accepted.')),
    other('Üks muna', 'One egg', evi('See on meie vastus! … Aga võta, meil on neid veel.', 'That is our answer! … Oh, have it. We have more.')),
    right('Kaks pannkooki tunnis', 'Two pancakes an hour', rein('Õige. Moosi tagasi ei anna.', 'Correct. No change given in jam.')),
  ], { tiiu: ['Pakkimine', 'barking'] }),
  question("Jaan's dog", ['Kus magab Tamme Jaani koer?', "Where does Jaan's dog sleep?"], [
    right('Diivanil', 'On the sofa', milvi('Diivanil. Jaan magab seal, kus koer lubab.', 'On the sofa. Jaan sleeps where the dog lets him.')),
    other('Kuudis', 'In the kennel', rein('Kuut on koera nimel. Ta ise seal ei ela. Loeme õigeks, paberite järgi.', "The kennel is in the dog's name. He does not live there. Accepted, on paper.")),
    other('Naabri juures', "At the neighbour's", evi('Kõhu järgi otsustades küll.', 'Going by his waistline, yes.')),
  ], { tiiu: ['Koor', 'a log'] }),
  question("Linda's children", ['Mitu last on Kivi Lindal?', 'How many children does Linda have?'], [
    other('Kümme', 'Ten', evi('Kümme? Kostab küll nii. Loeme õigeks.', 'Ten? It does sound like it. Accepted.')),
    right('Kolm', 'Three', milvi('Kolm. Lugesime siis, kui nad magasid.', 'Three. We counted them while they were asleep.')),
    other('Ei saanud loetud', 'They would not stand still', rein('Linda ütles sama.', 'That is what Linda said.')),
  ], { tiiu: ['Kaks lindu', 'nine chickens'], evi: ['Kaks muna', 'two eggs'] }),
  question("Urmas's outhouse", ['Millest on Soo Urmase kemmerg tehtud?', "What is Urmas's outhouse made of?"], [
    other('Kirikupingist', 'A church pew', rein('Pingi kadumise kohta on mul eraldi ümbrik. Räägi edasi.', 'I have a separate envelope about a missing pew. Do go on.')),
    other('Lootusest', 'Hope', evi('Rabas on kõik lootusest tehtud.', 'Everything on a bog is made of hope.')),
    right('Poolest paadist', 'Half a boat', milvi('Poolest paadist. Teine pool on ikka veel järvel.', 'Half a boat. The other half is still out on the lake.')),
  ], { tiiu: ['Kummel', 'trousers'] }),
  question('Evi pays', ['Millega Evi maksab?', 'What does Evi pay with?'], [
    right('Munaga', 'An egg', evi('Lõpuks ometi! Seda vastust ma olen hoidnud.', 'At last! I have been saving that answer.')),
    other('Sularahaga', 'Cash', evi('See on ka ümmargune, aga kana seda ei mune. Loeme õigeks.', 'That is round too, but no hen lays it. Accepted.')),
    other('Hiljem', 'Later', rein('Hiljem on kehtiv makseviis. Mina kasutan seda ka.', 'Later is a valid method of payment. I use it myself.')),
  ], { tiiu: ['Maksapasteet', 'hay'], isForRegulars: true }),
  question("Arvo's greeting", ['Mitme sõrmega Arvo tervitab?', 'With how many fingers does Arvo say hello?'], [
    other('Viiega', 'Five', rein('Viis? Siis peab ta rooli lahti laskma. Loeme õigeks, aga ainult parklas.', 'Five? He would have to let go of the wheel. Accepted, but only while parked.')),
    right('Ühega', 'One', milvi('Ühega. Kaks oleks juba jutuajamine.', 'One. Two would be a conversation.')),
    other('Ei tervita', 'He does not', evi('Tervitab küll. Sa pilgutasid just silmi.', 'He does. You blinked.')),
  ], { tiiu: ['Sõrmik', 'ginger'] }),
  question('swapped rooster', ['Mille vastu Evi oma kukke pakkus?', 'What did Evi want for her rooster?'], [
    other('Vaikuse', 'Silence', evi('Vaikust ei olnud kellelgi. Ma küsisin.', 'Nobody had any. I asked.')),
    other('Kahe kana', 'Two hens', rein('Kukk ei andnud allkirja. … Kanad andsid.', 'The rooster would not sign. … The hens did.')),
    right('Äratuskella', 'An alarm clock', evi('Kell on ka vali, aga ta ei vaata sulle otsa.', 'A clock is loud as well, but it does not stare at you.')),
  ], { tiiu: ['Kukkel', 'a toaster'] }),
  question("Aino's hives", ['Mitu mesitaru on Kase Ainol?', 'How many beehives does Aino have?'], [
    right('Neli', 'Four', milvi('Neli. Sopran, alt, tenor ja bass. Nad peavad viisi paremini kui meie.', 'Four. Soprano, alto, tenor and bass. They stay in tune better than we do.')),
    other('Kolm', 'Three', rein('Kolm on Metsa Unol. Uno ei ole seda kellelegi öelnud. Loeme õigeks.', "Three are Uno's. Uno has told nobody. Accepted.")),
    other('Küsi mesilastelt', 'Ask the bees', evi('Küsisin. Nad ei vastanud, nad laulsid.', 'I did. They did not answer, they sang.')),
  ], { tiiu: ['Karu', 'four knives'], after: 'hive choir' }),
  question("Leena's island", ['Mis saarelt on Kaja vanaema Leena pärit?', "Which island is Kaja's granny Leena from?"], [
    other('Hiiumaalt', 'Hiiumaa', rein('Ära seda Leenale ütle. … Ümbrikule võib.', 'Do not tell Leena that. … The envelope will not mind.')),
    right('Kihnust', 'Kihnu', milvi('Kihnust. Tuli üheks õhtuks. See õhtu kestab siiani.', 'Kihnu. She came for one evening. It has not ended yet.')),
    other('See ei olnudki saar', 'It was not an island', evi('Talvel ei olnudki. Jää oli vahel.', 'Not in winter, no. There was ice in between.')),
  ], { tiiu: ['Sarapuu', 'Ireland'] }),
  question('village ladder', ['Kus on küla redel?', 'Where is the village ladder?'], [
    other('Kuuris', 'In the shed', milvi('Kuuri võti on redeli otsas.', 'The key to the shed is at the top of the ladder.')),
    other('Mina ei võtnud', 'It was not me', rein('Seda ma ei küsinud. … Panen kirja.', 'I did not ask that. … I am writing it down.')),
    right('Üleval', 'Up', rein('Õige. Ja see, kes selle võttis, on ka üleval.', 'Correct. And so is whoever took it.')),
  ], { tiiu: ['Reedel', 'a letter'] }),
];

// Here the envelope knows less than the village does. corrected: what gets written on it, in pencil and not in Rein's hand.
const outdated = (id, asks, answers, { envelope, upheld, corrected, ...slips }) => question(id, asks, answers, { ...slips, envelope: rein(...envelope), upheld: milvi(...upheld), corrected });

const KOHUKE = THINGS.kohuke.cents;

export const OUTDATED = [
  outdated("Ants's cars", ['Mitu autot on Põllu Antsul?', 'How many cars does Ants have?'], [
    other('Üks', 'One', evi('Üks? Siis olen ma sama autot kolm korda järjest näinud. Loeme õigeks.', 'One? Then I have seen the same car three times running. Accepted.')),
    right('Kolm', 'Three'),
    other('Alati üks puudu', 'One too few', rein('Ants ütles sama.', 'That is what Ants says.')),
  ], {
    after: 'three sigulis', tiiu: ['Põld', 'jars'], corrected: '3 autot',
    envelope: ['Vastu valgust paistab: üks. Järjekorras.', 'Held against the light, it says one. On the waiting list.'],
    upheld: ['Ümbrik on aastast 1987. Antsul on nüüd kolm autot ja üks number.', 'The envelope is from 1987. Ants now has three cars and one number plate.'],
  }),
  outdated('out of stock', ['Mis on poes otsas?', 'What has the shop run out of?'], [
    right('Hapukoor', 'Sour cream'),
    other('Kohukesed', 'Kohuke', milvi('Kohukesed saavad otsa iga päev. Ja iga päev on veel üks viimane.', 'They run out every day. And every day there is one last one.')),
    other('Kannatus', 'Patience', rein('See sai Mairel otsa juba lõunaks.', 'Maire was out of that by noon.')),
  ], {
    until: 'sour cream', tiiu: ['Katus', 'the door'], corrected: 'hapukoor',
    envelope: ['Vastu valgust paistab: kõik peale hapukoore.', 'Held against the light, it says everything but sour cream.'],
    upheld: ['Vanasti oli poes ainult hapukoor. Nüüd on kõike muud. Kokku on sama palju.', 'In those days there was only sour cream. Now there is everything else. It comes to the same.'],
  }),
  outdated('a beer', ['Kust saab külas õlut?', 'Where in the village can one get a beer?'], [
    other('Kirikust', 'The church', rein('Kirikust saab juhatust. Kõrts on kõrval.', 'At the church one gets directions. The pub is next door.')),
    other('Naabri keldrist', "A neighbour's cellar", evi('Mis kelder? … Milline naaber? … Loeme õigeks, aga vaikselt.', 'What cellar? … Which neighbour? … Accepted, but keep your voice down.')),
    right('Kirikukõrtsist', 'The Church Pub'),
  ], {
    tiiu: ['Jõulud', 'a deer'], corrected: 'kõrtsist',
    envelope: ['Vastu valgust paistab: mitte kuskilt. Ära küsi.', 'Held against the light, it says nowhere. Do not ask.'],
    upheld: ['1987. aastal ei tohtinud küsida. Kõik teadsid niigi.', 'In 1987 one was not allowed to ask. Everybody knew anyway.'],
  }),
  outdated('price of a kohuke', ['Mis maksab kohuke?', 'What does a kohuke cost?'], [
    other('Sõpruse', 'A friendship', evi('Viimane kohuke küll.', 'The last one does.')),
    right(`${KOHUKE} senti`, `${KOHUKE} cents`),
    other('Küsi Mairelt', 'Ask Maire', rein('Küsisin. Ta ohkas. Kanname sisse: üks ohe.', 'I did. She sighed. Entered in the minutes: one sigh.')),
  ], {
    tiiu: ['Kohver', 'a coat'], corrected: `${KOHUKE} senti`,
    envelope: ['Vastu valgust paistab: kakskümmend kopikat. Kui on.', 'Held against the light, it says twenty kopecks. When there are any.'],
    upheld: ['Kopikaid enam ei ole. Kohukesi on. Enne oli vastupidi.', 'There are no kopecks any more, but there is kohuke. It used to be the other way round.'],
  }),
];

export const pencilledIn = (ids) => OUTDATED.filter(({ id }) => ids.includes(id)).map(({ corrected }) => corrected);

const DAYS = { gingerbread: ['Esmaspäev', 'Monday'], post: ['Teisipäev', 'Tuesday'], firewood: ['Kolmapäev', 'Wednesday'], sauerkraut: ['Neljapäev', 'Thursday'], spruce: ['Reede', 'Friday'], sauna: ['Laupäev', 'Saturday'], singers: ['Pühapäev', 'Sunday'] };
const LOADS = { gingerbread: ['Piparkooke', 'Gingerbread'], post: ['Jõuluposti', 'Christmas post'], firewood: ['Küttepuid', 'Firewood'], sauerkraut: ['Hapukapsast', 'Sauerkraut'], spruce: ['Kuuski', 'Spruces'] };
const NAMES = { rein: ['Rein', 'Rein'], tiiu: ['Tiiu', 'Tiiu'], evi: ['Evi', 'Evi'] };
const NOBODY = ['Mitte keegi', 'Nobody'];

// Two others out of a table, never the right one.
const othersIn = (table, name, turn) => {
  const names = Object.keys(table).filter((id) => id !== name);
  return [0, Math.floor(names.length / 2)].map((step) => table[names[(turn + step) % names.length]]);
};

// The right answer is not always in the same place.
const mixed = (correct, [first, second], turn) => {
  const answers = [first, second];
  answers.splice(turn % 3, 0, correct);
  return answers;
};

// What one can only know by having been here tonight. Each of them is a question, or null when tonight is not the evening for it.
const ABOUT_TONIGHT = [
  ({ car, turn }) => question('at the door', ['Mis auto seisab praegu ukse ees?', 'Which car is standing outside the door?'], mixed(
    right(car, car, rein('Õige. Pargitud viltu.', 'Correct. Parked crooked.')),
    [['Kombain', 'A combine harvester'], ['Kelk', 'A sledge']].map((vehicle) => other(...vehicle, rein('Vaatasin aknast. … Pimedas on kõik autod ühte nägu. Loeme õigeks.', 'I have looked out of the window. … In the dark all cars look the same. Accepted.'))), turn), { tiiu: ['Uksematt', 'the doormat'] }),
  ({ evening, turn }) => question('weekday', ['Mis päev täna on?', 'What day is it today?'], mixed(
    right(...DAYS[evening], milvi('Õige. Rein, nüüd võid kalendrit keerata.', 'Correct. Rein, you can turn the calendar now.')),
    othersIn(DAYS, evening, turn).map((day) => other(...day, evi('Kanadel on iga päev sama päev. Loeme õigeks.', 'With the hens it is always the same day. Accepted.'))), turn), { tiiu: ['Päike', 'a tray'] }),
  ({ evening, delivers, turn }) => (delivers && LOADS[evening] ? question('the load', ['Mida täna külas laiali veetakse?', 'What is being delivered in the village tonight?'], mixed(
    right(...LOADS[evening], milvi('Õige. Krae pealt on näha.', 'Correct. One can tell from your collar.')),
    othersIn(LOADS, evening, turn).map((load) => other(...load, evi('See oli eile. Või homme. Nädala peale tuleb õige välja.', 'That was yesterday. Or tomorrow. It comes right over the week.'))), turn), { tiiu: ['Vett', 'the liver'] }) : null),
  ({ missing, turn }) => {
    const [absent] = missing;
    if (missing.length > 1) return null;
    const correct = absent ? NAMES[absent] : NOBODY;
    const reply = absent ? rein('Õige. Mopp käib kirja poolena.', 'Correct. The mop is entered as a half.') : rein('Õige. Lugesin üle. Kaks korda.', 'Correct. I have counted. Twice.');
    const wrong = [...Object.entries(NAMES).filter(([id]) => id !== absent).map(([, name]) => name), ...(absent ? [NOBODY] : [])].slice(-2);
    return question('missing', ['Kes on täna saalist puudu?', 'Who is missing from the hall tonight?'], mixed(right(...correct, reply), wrong.map((name) => other(...name, milvi('Mõtetes küll. Loeme õigeks.', 'In spirit, yes. Accepted.'))), turn), { tiiu: ['Puud', 'kissing'] });
  },
];

const PRIZE = question('the prize', ['Ja viimane küsimus. Mis on tänane auhind?', "And the last one. What is tonight's prize?"], [
  other('Pesumasin', 'A washing machine', milvi('See on loterii peaauhind. Meie oma mahub uksest välja.', 'That is the raffle. Ours fits through the door.'), evi('Muna! Terve õhtu olen öelnud.', 'An egg! I have been saying so all evening.')),
  other('Au ja kuulsus', 'Honour and glory', rein('Kuulsust jagan mina. Auhind on muna.', 'Glory is my department. The prize is an egg.'), evi('Terve õhtu olen öelnud.', 'I have been saying so all evening.')),
  right('Muna', 'An egg', rein('Õige. … Kanad, teil oli ka õige.', 'Correct. … Hens, you had it as well.'), evi('Ma ju ütlesin. Terve õhtu.', 'I did say so. All evening.')),
], { tiiu: ['Auh', 'flies'] });

// Rein gets a little further with the peas each time.
const COUNTED = [
  [rein('Üks. Kaks. … Kolm. Vastus selgub kevadel.', 'One. Two. … Three. The answer will be known in spring.')],
  [rein('Jäin eelmine kord pooleli. Kakssada neliteist. … Kakssada viisteist.', 'I had to break off last time. Two hundred and fourteen. … Two hundred and fifteen.')],
  [rein('Nelisada kolm. … Keegi on purgist söönud.', 'Four hundred and three. … Somebody has been eating from the jar.'), tiiu('Ma arvasin, et need on pähklid.', 'I thought they were nuts.')],
  [rein('Alustasin otsast. Siis tuli Milvi ja küsis, mitu.', 'I started again. Then Milvi came and asked how many.'), milvi('Mitu?', 'How many?'), rein('Alustan otsast.', 'I am starting again.')],
];
const peas = (quizzes) => {
  const replies = COUNTED[(quizzes - 1) % COUNTED.length];
  return question('the peas', ['Ja viimane küsimus. Mitu hernest on purgis?', 'And the last one. How many peas are in the jar?'], [other('Sada', 'A hundred', ...replies), other('Tuhat', 'A thousand', ...replies), other('Palju', 'Many', ...replies)], { tiiu: ['Hernesupp', 'bees'] });
};

// The one that has not been asked for the longest time, and of those the first on the list.
const longestAgo = (questions, asked) => questions.reduce((best, each) => (asked.indexOf(each.id) < asked.indexOf(best.id) ? each : best));

// As many questions as two quizzes have. Whoever lets the envelope be is not asked the same thing again at once.
const LATELY = 8;

// Tonight's questions: one that stays true, one the envelope has wrong, one about tonight, and the last one. The order changes, so that the envelope cannot be foreseen.
export function questionsFor({ quizzes, asked, corrected }, tonight) {
  const { found } = tonight;
  const mayBeAsked = ({ isForRegulars, after, until }) => (!isForRegulars || quizzes) && (!after || found.has(after)) && !found.has(until);
  const isCorrected = ({ id }) => corrected.includes(id);
  const lately = asked.slice(-LATELY);
  const wrongs = OUTDATED.filter((each) => mayBeAsked(each) && !isCorrected(each) && !lately.includes(each.id));
  const ordinary = [...ORDINARY, ...OUTDATED.filter(isCorrected)].filter(mayBeAsked);
  const first = longestAgo(ordinary, asked);
  const second = longestAgo(wrongs.length ? wrongs : ordinary.filter((each) => each !== first), asked);
  const third = longestAgo(ABOUT_TONIGHT.map((make) => make({ ...tonight, turn: quizzes })).filter(Boolean), asked);
  const three = [first, second, third];
  const turn = quizzes % three.length;
  return [...three.slice(turn), ...three.slice(0, turn), quizzes ? peas(quizzes) : PRIZE];
}
