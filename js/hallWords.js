// Whatever is said at the village hall.
const milvi = (estonian, english, more) => ({ by: 'milvi', says: [estonian, english], ...more });
const rein = (estonian, english, more) => ({ by: 'rein', says: [estonian, english], ...more });
const tiiu = (estonian, english, more) => ({ by: 'tiiu', says: [estonian, english], ...more });
const evi = (estonian, english, more) => ({ by: 'evi', says: [estonian, english], ...more });

export const WELCOMES = {
  first: [
    milvi('Tere tulemast rahvamajja! Pane uks kinni, me ei küta harakaid.', 'Welcome to the village hall! Shut the door, we are not heating the magpies.'),
    milvi('Täna on loterii. Iga loos võidab. Teistmoodi me ei oska.', 'There is a raffle tonight. Every ticket wins. We never learned the other way.'),
    tiiu('Mis? Galerii? Siis olen ma õiges kohas.', 'What? A waffle? Then I have come to the right place.'),
  ],
  again: [
    [milvi('Jälle siin! Tool on veel soe.', 'Back again! Your chair is still warm.'), rein('Ühtegi tooli ei ole broneeritud.', 'No chair has been reserved.')],
    [milvi('Astu sisse! Täna on saal pooleldi täis.', 'Come in! The hall is half full tonight.'), evi('Me oleme siin kahekesi.', 'There are two of us.')],
    [milvi('Tule, tule! Alustame kohe, kui kõik kohal on.', 'Come in, come in! We begin as soon as everybody is here.'), rein('Kõik on kohal. Lugesin üle.', 'Everybody is here. I have counted.')],
  ],
  poursTin: tiiu('Tina peab jahtuma. Ma jõudsin sinust ette.', 'The tin has to cool. I got here before you.'),
  yours: milvi('Sinu kingitus on ka laual. Kes selle võidab, see võidab.', 'Your present is on the table too. Whoever wins it, wins it.'),
};

export const ASKS = milvi('Mis teeme?', 'What shall it be?').says;
export const GOODBYE = [
  milvi('Tule homme jälle! Homme on sama hea kui täna.', 'Come again tomorrow! Tomorrow is just as good as today.'),
  milvi('Head teed! Saal jääb siia.', 'Safe travels! The hall will be here.'),
];

export const TURNING = [
  milvi('Nii. Keerame loosid läbi!', 'Right. Let us spin the tickets!'),
  milvi('Trummel on pesumasinast. Loosid tulevad puhtad.', 'The drum is out of a washing machine. The tickets come out clean.'),
  milvi('Ettevaatust, trummel läheb käima!', 'Mind your sleeves, here goes the drum!'),
];
export const CHOOSE = ['Võta üks! Kõik on head.', 'Take one! They are all good.'];
export const ALL_THE_SAME = ['Võta üks. Vahet ei ole, kõik on kümned.', 'Take one. It makes no difference, they are all tens.'];

export const ENOUGH = rein('Kolm loosi inimese kohta õhtus. Muidu võidab keegi kõik ära.', 'Three tickets a person an evening. Or somebody might win the lot.');
export const ENOUGH_WITHOUT_REIN = milvi('Kolm loosi õhtus. Reinu ei ole siin, aga ta saaks teada.', 'Three tickets an evening. Rein is not here, but he would find out.');
export const TREATED = evi('Mina maksan. Kanad on täna tublid olnud.', 'I shall pay. The hens have done well today.');
export const TREATED_WITHOUT_EVI = milvi('Las olla, see loos on juhatuse poolt. Juhatus on mina.', 'Never mind, this one is on the committee. The committee is me.');
export const BRING_SOMETHING = milvi('Raha ei ole? Too pagasnikust midagi loteriile. Kõik kõlbab, vaata lauda.', 'No money? Bring something for the raffle from your boot. Anything will do. Look at the table.', { shows: 'table' });

// What Milvi calls out, and what Tiiu hears. The table has eight places, and the grand prize is a ten.
export const NUMBERS = {
  1: { calls: ['Number üks!', 'Number one!'], hears: ['Uks? Lahti või kinni?', 'Gone? Who is gone?'] },
  2: { calls: ['Number kaks!', 'Number two!'], hears: ['Maks? Ma juba maksin!', 'Who? Me?'] },
  3: { calls: ['Number kolm!', 'Number three!'], hears: ['Külm? Pane sall kaela!', 'Free? Then I shall have two!'] },
  4: { calls: ['Number neli!', 'Number four!'], hears: ['Nali? Räägi kõvemini!', 'Door? It is over there!'] },
  5: { calls: ['Number viis!', 'Number five!'], hears: ['Viin? Kus?', 'Alive? Well, of course I am!'] },
  6: { calls: ['Number kuus!', 'Number six!'], hears: ['Kuusk? See on nurgas!', 'Sticks? Behind the stove!'] },
  7: { calls: ['Number seitse!', 'Number seven!'], hears: ['Leitsid? Kust sa selle leidsid?', 'Heaven? Not yet, thank you!'] },
  8: { calls: ['Number kaheksa!', 'Number eight!'], hears: ['Kell kaheksa juba? Nii vara ma koju ei lähe!', 'Late? It is not even nine!'] },
  10: { calls: ['Number kümme! … Kümme!', 'Number ten! … Ten!'], hears: ['Lumme? Kes kukkus lumme?', 'When? Well, now!'] },
};

// Who gave it, and what goes with it.
export const PRIZES = {
  alarm: ['Äratuskell, Lepa Heinolt! Töötab hästi. Selles häda ongi.', 'An alarm clock, from Heino at Lepa! It works very well. That was the trouble.'],
  calendar: ['Kalender, Õielt! Aasta 1987, ainult korra kasutatud.', 'A calendar, from Õie! 1987, and only used once.'],
  doily: ['Linik, minu heegeldatud! Igal aastal keegi võidab selle ja igal aastal keegi toob tagasi.', 'A doily, crocheted by me! Every year somebody wins it, and every year somebody brings it back.'],
  pigPortrait: ['Soo Urmase sea portree! Allkirjaga. Allkiri on sea oma.', 'A portrait of the pig at Soo! Signed. By the pig.'],
  coffee: ['Purk kohvi, Leidalt! Lahti ei tasu teha, see mõjub läbi kaane.', 'A jar of coffee, from Leida! No need to open it. It works through the lid.'],
  socks: ['Sokid, Ainolt! Mõlemad vasakud, nii et paremat ei saa ära kaotada.', 'Socks, from Aino! Both left ones, so you cannot lose the right one.'],
  bolt: ['Polt, Antsult! Ants küsib, kas keegi on näinud polti.', 'A bolt, from Ants! Ants is asking whether anybody has seen a bolt.'],
  cone: ['Käbi, Unolt! Kaardi peal on ainult kolm punkti.', 'A pine cone, from Uno! The card just says “dot, dot, dot”.'],
  apple: ['Õun, Sirjelt! Talvitus keldris paremini kui mõni meist.', 'An apple, from Sirje! It has wintered better than some of us.'],
  mandarin: ['Mandariin! Tuli täna kohale kõige kaugemalt.', 'A mandarin! Nobody here tonight has come further.'],
  gingerbread: ['Piparkook, koorilt! Kõrvad tegid sopranid.', 'A gingerbread, from the choir! The sopranos did the ears.'],
  egg: ['Muna, Evilt! Ta on ise siin seitse korda muna võitnud. Oma muna.', 'An egg, from Evi! She has won an egg here seven times herself. Her own.'],
  cranberries: ['Jõhvikad, Urmaselt! Põhjas on kiri. See ei ole sulle.', 'Cranberries, from Urmas! There is a letter at the bottom. It is not for you.'],
  candle: ['Küünal, kirikust! Õpetaja luges küünlad enne ja pärast üle.', 'A candle, from the church! The pastor counted them before, and again after.'],
  sparkler: ['Säraküünal! Hoidsime seda aastast 1999 millegi erilise jaoks. Ole lahke.', 'A sparkler! We have been saving it since 1999 for something special. Here you are.'],
  carrot: ['Porgand, lumememmelt! Tal oli varuks.', 'A carrot, from the snowman! He had a spare.'],
  kohuke: ['Kohuke, poest! Maire vandus, et see oli viimane.', 'A kohuke, from the shop! Maire swore that it was the last one.'],
  lights: ['Tuledekett, Tamme Jaanilt! Ta harutas seda advendist saati. Nüüd on sinu kord.', 'A string of lights, from Jaan! He has been untangling it since Advent. Now it is your turn.'],
};
export const YOUR_OWN = [
  milvi('Oi! Selle tõi üks väga kena inimene. … Sina.', 'Oh! A very kind person brought this. … You.'),
  rein('Protokolli: vara liikus ja jäi paigale.', 'For the minutes: property has moved and stayed where it was.'),
];

export const MINUTES = [
  rein('Protokolli kantud. Võitja: sina. Tunnistaja: mina.', 'Entered in the minutes. Winner: you. Witness: me.', { with: 'stamp' }),
  rein('Tempel on peal. Nüüd on see ametlikult sinu mure.', 'Stamped. It is now officially your problem.', { with: 'stamp' }),
  rein('Kaebusi võtan vastu kolmapäeviti. Kolmapäeviti mind ei ole.', 'Complaints are heard on Wednesdays. On Wednesdays I am out.', { with: 'stamp' }),
  rein('Kirjas! 1998. aastal läks vaja teist lehekülge.', 'Noted! In 1998 we needed a second page.', { with: 'stamp' }),
];
export const REMARKS = [
  evi('Jälle võitja! Siin ongi ainult võitjad.', 'Another winner! That is all we ever get here.', { with: 'applause' }),
  tiiu('Plaksutame! Siis on käed soojad.', 'Let us clap! It keeps the hands warm.', { with: 'applause' }),
  evi('Ma ei ole kade. Ma tahan ainult teada, mis number.', 'I am not jealous. I only want to know which number it was.', { with: 'applause' }),
  tiiu('Kes võttis? … Ah, võitis! Palju õnne!', 'What is wrong? … Oh, won! Congratulations!', { with: 'applause' }),
];

// The washing machine. shows: where everybody looks. with: what happens meanwhile.
export const GRAND_PRIZE = [
  [
    milvi('Peavõit! Palju õnne! Pesumasin!', 'The grand prize! Congratulations! A washing machine!', { shows: 'machine', with: 'applause' }),
    milvi('Põllu Ants annetas. Trumlit sees ei ole. Sellest tulid just loosid.', 'Ants at Põllu donated it. There is no drum in it. Your ticket has just come out of that.', { shows: 'machine' }),
    rein('Välja loositud igal aastal alates 1996. aastast. Välja viidud mitte kordagi.', 'Won every year since 1996. Taken home: never.', { with: 'stamp' }),
    evi('Mina võitsin selle kaks korda. Uksest ei mahtunud kummalgi korral.', 'I have won it twice. The door was against it both times.'),
    milvi('Võta vähemalt nupp kaasa. Programm neli on villased.', 'Take the knob, at least. Programme four is woollens.', { shows: 'machine', with: 'knob' }),
  ],
  [
    milvi('Peavõit! Jälle sina! Masin hakkab sinuga harjuma.', 'The grand prize! You again! The machine is getting used to you.', { shows: 'machine', with: 'applause' }),
    rein('Nimi on juba kirjas. Panen jutumärgid alla.', 'Your name is here already. I shall put ditto marks.', { with: 'stamp' }),
    milvi('Purk kohvi transpordi eest. Transporti ei toimunud.', 'A jar of coffee, towards the transport. There was no transport.'),
  ],
  [
    milvi('Peavõit! Tõstame kõik koos! … Ei. Istume jälle.', 'The grand prize! Everybody lift! … No. Let us sit down again.', { shows: 'machine', with: 'applause' }),
    rein('Protokolli: nihkus kaks sentimeetrit. Vasakule.', 'For the minutes: it moved two centimetres. To the left.', { with: 'stamp' }),
    milvi('Kohuke tõstjale. See oli viimane.', 'A kohuke for the lifter. It was the last one.'),
  ],
];
export const NEXT_TABLE = milvi('Laud on tühi! Mis seal ikka, küla on asju täis.', 'The table is empty! Never mind, the village is full of things.', { shows: 'table' });

export const ONE_LEFT = milvi('Laual ei ole enam midagi. Trumlis on ainult kümned.', 'There is nothing left on the table. Only tens left in the drum.');

export const FOR_THE_RAFFLE = {
  to: ['Loteriile', 'For the raffle'],
  thanks: ['Loteriile? Tore! Läheb järgmisele lauale, ja sulle üks loos vastu.', 'For the raffle? Lovely! It goes on the next table, and you get a ticket for it.'],
  loves: {
    doily: ['Ma teadsin! Iga aasta tuleb see tagasi. Üks loos sulle.', 'I knew it! It comes back every year. One ticket for you.'],
    sourCream: ['Oma palga annad loosi! … Mida ma sellele sildile kirjutan? „Suflöörilt, sosinal.“', 'You give away your own pay! … What shall I write on the label? “From the prompter, in a whisper.”'],
    knob: ['Nupp! Nüüd on peavõit jälle peaaegu terve. Üks loos sulle.', 'The knob! Now the grand prize is very nearly whole again. One ticket for you.'],
    egg: ['Muna! Evi rõõmustab. Ta võidab selle alati ise. Üks loos sulle.', 'An egg! Evi will be pleased. She always wins it herself. One ticket for you.'],
  },
};
