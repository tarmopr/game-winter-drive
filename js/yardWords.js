// What the yards have to say for themselves, each in its own way. First the answer to a horn, then whatever comes after it.

// Who sits behind which door.
export const OCCUPIED = {
  nurme: ['Kinni! Loen ajalehte. Jõudsin aastasse 1994.', 'Occupied! I am reading the paper. I have got as far as 1994.'],
  mae: ['Kaa-kaa-kaak!', 'Cluck, cluck, CLUCK!'],
  metsa: ['Kinni! Ja kui sa oled karu, siis ka kinni.', 'Occupied! And if you are the bear: also occupied.'],
  lounatalu: ['Kinni! Esimesed kümme minutit on tasuta.', 'Occupied! The first ten minutes are free.'],
  soo: ['Kinni! Meri on täna kõrge.', 'Occupied! The sea is rough tonight.'],
  vana: ['Kohe tulen! Olen siin alles eilsest saati.', 'Coming! I have only been here since yesterday.'],
};
export const STILL_OCCUPIED = [
  ['Ikka kinni!', 'Still occupied!'],
  ['Tuututamine ei aita. Olen ise ka proovinud.', 'Honking does not help. I have tried it myself.'],
  ['Küsi Antsult. Tal on kolm.', 'Ask Ants. He has three.'],
];
export const STILL_HATCHING = [['Kaak.', 'Cluck.']];
const [TAKEN, FREE] = [['„Kinni!“', '“Occupied!”'], ['…', '…']];
const DOORS_LEFT = [null, ['Üks uks', 'One door'], ['Kaks ust', 'Two doors'], ['Kolm ust', 'Three doors']];
// Only for the doors that still stand.
export const ROLL_CALL = (isFree) => DOORS_LEFT[isFree.length].map((intro, i) => `${intro}: ${isFree.map((one) => (one ? FREE : TAKEN)[i]).join(' ')}`);
export const WINKS_BACK = ['Ukse sees süda vilgutas vastu.', 'The heart in the door winked back.'];

export const POP_IN = ['Astun korraks sisse', 'Pop in for a moment'];
export const DOORS = ['Vasak uks', 'Keskmine uks', 'Parem uks'];
// Said through the boards, by the next door and the one after it.
export const FIRST_VISIT = [
  {
    by: 1, says: ['Tere õhtust. Täna on tihe õhtu.', 'Good evening. Busy tonight.'],
    answers: [
      { text: ['„Kinni!“', '“Occupied!”'], by: 0, says: ['Õige vastus. Viisakas inimene.', 'Correct. Somebody with manners.'] },
      { text: ['„Ilus ilm.“', '“Lovely weather.”'], by: 0, says: ['Siit paistab ainult üks süda. Aga ilus.', 'All one can see from here is a heart. But a lovely one.'] },
      { text: ['Vaikin, nagu kombeks', 'Say nothing, as is the custom'], by: 0, says: ['Ei ütle midagi. Täiesti oma inimene.', 'Not a word. Definitely one of us.'] },
    ],
  },
  {
    by: 1, says: ['Ega kellelgi paberit üle ei ole?', 'I do not suppose anybody has any paper to spare?'],
    answers: [
      { text: ['Annan ajalehe. Eilse', 'Pass over a newspaper. Yesterday’s'], by: 1, says: ['Aitäh. Ristsõna on juba ära lahendatud. Kahju.', 'Thank you. Somebody has done the crossword. Pity.'] },
      { text: ['Annan kohukese paberi', 'Pass over a kohuke wrapper'], by: 1, says: ['Lõhnab šokolaadi järele. Nii peenelt ei ole siin veel istutud.', 'It smells of chocolate. Nobody has ever sat here in such style.'] },
      { text: ['Mul endalgi üks leht', 'I have one sheet myself'], by: 0, says: ['Siis saeme pooleks. Antsul on saag. Kolm saagi.', 'Then we saw it in half. Ants has a saw. Three saws.'] },
    ],
  },
];
export const LATER_VISITS = [
  [{ by: 1, says: ['Kas see oled jälle sina?', 'Is that you again?'] }, { by: 0, says: ['Siin nime ei küsita. Kinni on kinni.', 'We do not ask for names here. Occupied is occupied.'] }],
  [{ by: 1, says: ['Milleks Antsule kolm?', 'What does Ants need three for?'] }, { by: 0, says: ['Kaks on varuks.', 'Two are spares.'] }],
  [{ by: 1, says: ['Kuulsite? Keegi tuututas.', 'Did you hear that? Somebody honked.'] }, { by: 0, says: ['Noored. Neil on alati kiire.', 'Young people. Always in a hurry.'] }],
];
export const GUARDED = ['Muri valvas ust. Keegi ei tulnud, aga ta valvas hästi.', 'Muri guarded the door. Nobody came, but he guarded it well.'];

export const HIVES = {
  hums: ['Taru sumiseb. Nad ei maga, nad hoiavad üksteist soojas.', 'The hive is humming. They are not asleep, they are keeping each other warm.'],
  greet: ['Tere õhtust, linnud', 'Good evening, birds'],
  joins: [
    ['Üks taru vastas. Mesilane on vana kombe järgi lind, ja linnu kuuldes ei vannuta.', 'One hive answered. By old custom a bee is a bird, and nobody swears in front of a bird.'],
    ['Teine taru tuli juurde. Natuke kõrgemalt.', 'A second hive joined in, a little higher.'],
    ['Kolmas laulab alti. Ta on oma kohta oodanud sügisest saati.', 'The third one sings alto. It has been waiting for its part since autumn.'],
  ],
  sings: ['Koor on koos. Dirigent on ema, teda ei näe keegi.', 'The choir is complete. The conductor is the queen, and nobody ever sees her.'],
  offended: ['Tarud jäid vait. Solvunult vait.', 'The hives have gone quiet. It is an offended sort of quiet.'],
  sorry: ['Vabandust, linnud', 'Sorry, birds'],
  forgives: ['Kõige vanem taru ohkas. Siis sumises edasi.', 'The oldest hive sighed. Then it went on humming.'],
  applause: {
    kase: ['Nüüd lase neil puhata. Juunis on neil laulupidu.', 'Now let them rest. They have a song festival in June.'],
    metsa: ['… Mhm. Päris ilus.', '… Mhm. Rather nice.'],
  },
};

export const WASHING = {
  first: {
    kuuse: ['See pesu on eelmisest talvest. Ära teda nüüd üles aja!', 'That washing is from last winter. Do not go and wake it now!'],
    oja: ['Mis? Ei, pikad aluspüksid ei ole müügiks!', 'What? No, the long johns are not for sale!'],
    jarve: ['Kass ütleb, et kinnas liigutas esimesena.', 'The cat says that the mitten moved first.'],
    pihla: ['Särgid on peaaegu kuivad. Maiks saavad valmis.', 'The shirts are nearly dry. They will be done by May.'],
    soo: ['Kolm sokki. Neljas on kaevus, küsi Näkilt.', 'Three socks. The fourth is in the well, ask the Näkk.'],
    kivi: ['Lapsed küsivad, kas püksid tulevad tuppa omal jalal.', 'The children are asking if the trousers will walk in by themselves.'],
  },
  rattles: ['Pesu kolises. Rohkem ta ei oska.', 'The washing rattled. That is all it knows.'],
  finds: ['Pikad aluspüksid said rütmi kätte. Üks jalg juba tatsub.', 'The long johns have found the beat. One leg is already tapping.'],
  applause: {
    oja: ['Kes seal minu aluspükstega tantsib?', 'Who is that, dancing with my long johns?'],
    soo: ['Nad tantsivad paremini kui mina.', 'They dance better than I do.'],
    kivi: ['Nüüd tahavad kõik lapsed külmunud pükse.', 'Now all the children want frozen trousers.'],
  },
};

export const KENNELS = {
  tamme: [['Koer on diivanil. Ta võtab sind vastu homme.', 'The dog is on the sofa. He will see you tomorrow.'], ['Ta ütles, et homme!', 'He said tomorrow!']],
  lounatalu: [['Kuut on üürile anda. Kaks pannkooki öö.', 'The kennel is to let. Two pancakes a night.'], ['Kolm pannkooki. Hind just tõusis.', 'Three pancakes. The price has just gone up.']],
};
export const TENANT = {
  barks: [
    ['Auh.', 'Woof.'],
    ['Auh, ma ütlesin!', 'I said woof!'],
    ['Tasa! Naine arvab, et ma olen koer.', 'Shh! My wife thinks I am the dog.'],
  ],
  after: ['Auh. … Kas sul vorsti ei ole?', 'Woof. … You would not have a sausage, would you?'],
  giveSausage: ['Annan koerale vorsti', 'Give the dog a sausage'],
  thanks: ['Auh! … Aitäh.', 'Woof! … Thank you.'],
  isOut: ['Kuut on tühi. Põhk on veel soe.', 'The kennel is empty. The straw is still warm.'],
};

export const CELLARS = {
  nurme: [
    ['Kohe tulen, proovin veel ühte!', 'Coming! I am just trying one more!'],
    ['Ainult see kurk veel!', 'Only this gherkin left!'],
    ['See oli nüüd viimane. Purk number … kes neid enam loeb.', 'That was the last one. Jar number … who is counting any more.'],
  ],
};
// She is in the cellar, he is in the kennel.
export const MARRIED = { asks: ['Heino! Kas sa magad?', 'Heino! Are you asleep?'], answers: ['Magan!', 'I am!'], silence: ['… Siis magab.', '… Then he must be.'] };

export const MILK_LORRY = {
  arrives: [['Piimaauto! Lõpuks ometi! Kolmkümmend aastat!', 'The milk lorry! At last! Thirty years!'], ['Ah, sina oled. Ütle seda ise kannudele.', 'Oh, it is you. You tell the cans.']],
  again: ['Piimaauto tuututas madalamalt. Ma ju mäletan.', 'The milk lorry had a deeper voice. I remember it well.'],
};

export const FROM = {
  outhouse: ['Kemmergust', 'From the outhouse'],
  kennel: ['Kuudist', 'From the kennel'],
  cellar: ['Keldrist', 'From the cellar'],
};
