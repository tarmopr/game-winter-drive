// What is said through the sauna door, on the bench, and in the snow afterwards.
export const DOOR_LINES = {
  needsWood: ['Keris jahtub! Too sületäis puid. Kuuri juures on virn, aga iga vana aed käib ka.', 'The stones are going cold! Bring an armful of wood. There is a stack at the barn, but any old fence will do.'],
  stillNoWood: ['Ilma puudeta sisse ei saa. Isegi jõuluvana tõi halu.', 'Nobody gets in without wood. Even Santa brought a log.'],
  logs: ['Kask! Nüüd tuleb õige leil. Tule sisse, uks kinni!', 'Birch! Now we shall have proper steam. Come in and shut the door!'],
  pickets: ['Oi kui head kuivad lipid! Kelle aed see oli? Ära ütle.', "What lovely dry pickets! Whose fence was it? Don't tell me."],
  again: ['Keris on kuum. Tule lavale!', 'The stones are hot. Come up on the bench!'],
};
export const WOOD_FROM_BARN = ['Võtsid virnast sületäie halge. Lehm vaatas mujale.', 'You take an armful of logs from the stack at the barn. The cow looks the other way.'];

export const WELCOMES = {
  first: [
    { by: 'kaja', says: ['Tere lavale! Müts pähe, mured maha.', 'Welcome to the bench! Hat on, worries off.'] },
    { by: 'ants', says: ['All on soe, keskel on kuum, üleval räägitakse tõtt.', 'Down there it is warm, in the middle it is hot, and up here people tell the truth.'] },
    { by: 'pekka', says: ['Meil Soomes on kuumem.', 'In Finland it is hotter.'] },
  ],
  again: [
    [{ by: 'kaja', says: ['Sinu koht on veel soe. Siin on kõik kohad soojad.', 'Your seat is still warm. All the seats are, in here.'] }],
    [{ by: 'ants', says: ['Uks! Leil läheb välja!', 'The door! You are letting the steam out!'] }, { by: 'kaja', says: ['Ants ütleb nii ka siis, kui uks on kinni.', 'Ants says that when the door is shut as well.'] }],
    [{ by: 'pekka', says: ['Terve! Hoidsin sulle kohta. Keegi ei tahtnud.', 'Hello! I saved you a seat. Nobody wanted it.'] }],
  ],
};

export const CHATS = [
  [
    { by: 'ants', says: ['Mul on kodus kolm sauna. Üks soe, üks varuks ja üks naabri kiusuks.', 'I have three saunas at home. One warm, one spare and one to annoy the neighbour.'] },
    { by: 'kaja', says: ['Miks sa siis siin käid?', 'Then why do you come here?'] },
    { by: 'ants', says: ['Kodus pole kellelegi rääkida, et mul on kolm sauna.', 'At home there is nobody to tell that I have three saunas.'] },
  ],
  [
    { by: 'pekka', says: ['Meil Soomes on viis miljonit inimest ja kolm miljonit sauna.', 'In Finland we have five million people and three million saunas.'] },
    { by: 'ants', says: ['Ja kus need inimesed on, kes ära ei mahu?', 'And where are the people who do not fit in?'] },
    { by: 'pekka', says: ['Teisel vahetusel.', 'On the second shift.'] },
  ],
  [
    { by: 'kaja', says: ['Saunas ei räägita poliitikast, rahast ega haigustest.', 'In the sauna we do not talk about politics, money or illness.'] },
    { by: 'ants', says: ['Millest siis räägitakse?', 'What do we talk about, then?'] },
    { by: 'kaja', says: ['Vaikitakse. Kordamööda.', 'We keep quiet. We take turns.'] },
  ],
  [
    { by: 'pekka', says: ['Käisin kümme aastat ühe mehe juures saunas. Siis ta ütles tere.', "I went to one man's sauna for ten years. Then he said hello."] },
    { by: 'pekka', says: ['Rohkem ma ei läinud. Liiga jutukas.', 'I never went back. Too talkative.'] },
  ],
  [
    { by: 'ants', says: ['Arst käskis stressi vältida. Tõin telefoni sauna.', 'The doctor told me to avoid stress. So I brought my phone into the sauna.'] },
    { by: 'ants', says: ['Sulas ära. Parim päev sel aastal.', 'It melted. Best day of the year.'] },
  ],
  [
    { by: 'kaja', says: ['Vanaema ütles, et saun ja tõrv ravivad kõike.', 'My grandmother said that sauna and tar cure everything.'] },
    { by: 'ants', says: ['Tõrvaga ole ettevaatlik. Jääd lava külge kinni.', 'Careful with the tar. You stick to the bench.'] },
    { by: 'kaja', says: ['Nii saigi vanaisa terveks. Ta ei saanud ära minna.', 'That is how Grandfather got well. He could not leave.'] },
  ],
  [
    { by: 'pekka', says: ['Kutsusin bussipeatuse mehe sauna.', 'I invited the man from the bus stop to the sauna.'] },
    { by: 'pekka', says: ['Ütles, et buss tuleb iga hetk.', 'He said the bus would be here any moment.'] },
    { by: 'ants', says: ['Seda ütles ta ka 1994. aastal.', 'He said that in 1994 too.'] },
  ],
  [
    { by: 'kaja', says: ['Urmo küsis mult parooli. Minu enda sauna uksel!', 'Urmo asked me for a password. At the door of my own sauna!'] },
    { by: 'ants', says: ['Ja mis sa ütlesid?', 'And what did you say?'] },
    { by: 'kaja', says: ['Et vali: kas parool või leil.', 'That it was the password or the steam. He chose the steam.'] },
  ],
];

export const AFTER_STEAM = [
  { by: 'ants', says: ['Kas keegi tegi midagi? Mina ei tundnud.', 'Did somebody do something? I felt nothing.'] },
  { by: 'pekka', says: ['Hea leil! Meil Soomes on see hommikukohv.', 'Good steam! In Finland we call that morning coffee.'] },
  { by: 'kaja', says: ['Kuulake, kõrvad hakkavad laulma.', 'Listen, your ears are starting to sing.'] },
  { by: 'ants', says: ['Mul sulasid prillid. Mul ei ole prille.', 'My glasses have melted. I do not wear glasses.'] },
  { by: 'kaja', says: ['Nüüd on õige. Muna oleks juba kõva.', 'That is more like it. An egg would be hard by now.'] },
  { by: 'ants', says: ['Mul on kodus kolm sauna. Ükski ei ole selline.', 'I have three saunas at home. None of them is like this.'] },
  { by: 'kaja', says: ['Veel üks ja ma näen vanaema.', 'One more and I shall see my grandmother.'] },
];

// Who gives up at how many degrees, and what the others have to say about it.
export const GIVE_UP = [
  { by: 'pekka', at: 102, says: ['Mul tuli meelde, et auto jäi käima.', 'I have just remembered. I left my car running.'], then: { by: 'ants', says: ['Ta tuli laevaga.', 'He came by ferry.'] } },
  { by: 'ants', at: 117, says: ['Ma ei lähe ära. Ma lähen vaatan, kas Pekkaga on kõik korras.', 'I am not leaving. I am going to see if Pekka is all right.'], then: { by: 'kaja', says: ['Kolm sauna, aga ühe keha jagu kannatust.', 'Three saunas at home, and not enough patience for one.'] } },
];
export const LAST_ON_BENCH = {
  at: 126,
  says: [
    { by: 'kaja', says: ['Viimane laval! Viimati sai sellega hakkama mu vanaema.', 'Last one on the bench! The last person to manage that was my grandmother.'] },
    { by: 'kaja', says: ['Aga nüüd aitab. Sa oled ametlikult küps. Lumme!', 'But that will do. You are officially done. Into the snow!'] },
  ],
};

export const WHISK_LINES = {
  before: { by: 'kaja', says: ['Selg siia! Augusti kask, kõige viisakam sort.', 'Turn your back! August birch, the most polite kind.'] },
  after: [
    { by: 'kaja', says: ['Nii. Nüüd lõhnad nagu jaanipäev.', 'There. Now you smell like midsummer.'] },
    { by: 'pekka', says: ['Meil Soomes öeldakse nii tere.', 'In Finland that is how we say hello.'] },
    { by: 'ants', says: ['Kui lehti järele ei jää, oli õige vihtlemine.', 'If there are no leaves left, it was done properly.'] },
  ],
};

// What a tankard from the pub does to the company, and what everybody makes of it.
export const TANKARD = {
  noticed: { by: 'kaja', says: ['Oot, mis sul seal on? Urmo õllekapp? Saunas käib kapp ringi!', "Wait, what have you got there? Urmo's tankard? In the sauna a tankard goes round!"] },
  sips: {
    ants: ['Ants: „Aah. Mul on kodus kolm sauna, aga mitte ühtegi kappi.“', 'Ants: “Aah. I have three saunas at home, but not one tankard.”'],
    pekka: ['Pekka: „Meil Soomes joome vaikides.“', 'Pekka: “In Finland we drink in silence.”'],
    kaja: ['Kaja: „Ongi otsas. Vanadele ei jäänud tilkagi.“', 'Kaja: “All gone. Not a drop left for the old ones.”'],
  },
  oddFeeling: {
    ants: ['Kuulge, mul hakkas kõrvus kaagutama.', 'I say, there is a clucking in my ears.'],
    pekka: ['Kas siin läks kitsaks või läksin mina väikseks?', 'Is it getting crowded in here, or am I getting smaller?'],
    kaja: ['Miks mul on tunne, et peaksin õrrele minema?', 'Why do I feel I ought to go to roost?'],
  },
  asHens: {
    ants: ['Kok-kok-kolm! Mul on kodus kolm kok… kanakuuti!', 'Cluck-cluck-three! At home I have three cluck… henhouses!'],
    pekka: ['Meil Soomes on kok… munad suuremad.', 'In Finland the cluck… eggs are bigger.'],
    kaja: ['Kok-kok-kooo! Kes mu kulbi võttis?', 'Cluck-cluck-cluuuck! Who took my ladle?'],
  },
  atWindow: ['Keegi vaatab aknast sisse. Sarved peas ja suu kõrvuni.', 'Somebody is looking in at the window. Horns on his head, and a grin from ear to ear.'],
  cockCrow: ['Kuskil kireb kukk. Aknast kaob nägu.', 'Somewhere a cock crows. The face is gone from the window.'],
  wondering: ['Mida põrgut? Kas laval istusid just kanad? Kas Vanapagan ise käib siin leili võtmas?', 'What the hell? Were those hens on the bench just now? Does Vanapagan himself come here for the steam?'],
  afterwards: {
    kaja: ['Mis sa vahid, nagu oleksid kana näinud?', 'Why are you staring as if you had seen a hen?'],
    ants: ['Miks mul suled suus on?', 'Why are there feathers in my mouth?'],
    pekka: ['Kelle muna see on?', 'Whose egg is this?'],
  },
  explanation: [
    { by: 'kaja', says: ['Vanaema ütles: esimene lonks kerisele, viimane leil vanadele. Muidu teeb Vanapagan nalja.', 'Grandmother used to say: the first sip for the stones, the last steam for the old ones. Or Vanapagan will have his little joke.'] },
  ],
  firstSip: ['Kaja kallab esimese lonksu kerisele. Lõhnab nagu värske leib.', 'Kaja pours the first sip on the stones. It smells of fresh bread.'],
  thanks: ['Akna taga kergitab keegi kaabut. Sarved paistavad. Aknalaual on münt.', 'Outside the window somebody lifts his hat. There are horns under it. On the sill there is a coin.'],
  inTheSnow: ['Lumes on jäljed: üks saabas, üks kabi, üks saabas, üks kabi.', 'There are tracks in the snow: one boot, one hoof, one boot, one hoof.'],
};

export const GOODBYE = { by: 'kaja', says: ['Lumme ja tagasi! Tagasi tulla ei pea.', 'Into the snow and back! Coming back is optional.'] };
export const IN_THE_SNOW = [
  ['Hüppasid hange. Muri keeras pea ära. Viisakas koer.', 'You jumped into a snowdrift. Muri looked the other way. A polite dog.'],
  ['Sinust tõuseb auru. Autost nüüd ka.', 'You are steaming. Now the car is too.'],
  ['Hanges on sinu kuju. Hea kuju, natuke lühike.', 'There is a shape of you in the snowdrift. A good likeness, a little short.'],
];
