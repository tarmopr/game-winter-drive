// The play "Kadunud hapukoor", word for word. cue: what happens on the stage meanwhile. points: whom a whisper throws suspicion on.
// shows: from where it is seen, when not from the usual place.
const says = (by) => (estonian, english, cue, shows) => ({ by, says: [estonian, english], cue, shows });
const [milvi, rein, tiiu, evi] = ['milvi', 'rein', 'tiiu', 'evi'].map(says);

export const HELP = ['Aitan näitemänguga', 'Help with the play'];
export const HELP_AGAIN = ['Teeme tüki uuesti', 'Do the play again'];

export const BEFORE = [
  [
    milvi('Suflöör on haige ja lavamees on Soomes. Sina oled nüüd mõlemad.', 'Our prompter is ill and our stagehand is in Finland. You are now both.'),
    rein('Mina olen konstaabel. Etenduses ka.', 'I am the constable. In the play as well.'),
    milvi('Kui keegi jääb vait, siis sosista. Mida sosistad, seda ta ütleb.', 'If somebody goes quiet, whisper. Whatever you whisper, they will say.'),
  ],
  [
    evi('Tekst on meil peas. Enamik. Enamikul meist.', 'We know it by heart. Most of it. Most of us.'),
    milvi('Kõik kohtadele! Kes on kass? … Mina olen kass.', 'Places, everybody! Who is the cat? … I am the cat.'),
  ],
  [
    tiiu('Kas täna on see tükk, kus mina olen vanaema?', 'Is this the one in which I am the granny?'),
    milvi('See on ainus tükk, mis meil on. Kohtadele!', 'It is the only one we have. Places!'),
  ],
];

export const PULL = ['Tõmban nöörist', 'Pull the rope'];
export const STUCK = [
  evi('Veel mitte! Põll on lahti!', 'Not yet! My apron is undone!', 'evi is not ready'),
  evi('Kinni! Kinni! … Ah, juba näevad.', 'Shut it! Shut it! … Oh well, they have seen us now.', 'evi is not ready'),
  evi('Oota! Ma olen alles Evi!', 'Wait! I am still Evi!', 'evi is not ready'),
];

export const SCENES = [
  {
    lines: [
      evi('Oi, kui ilus hommik! Ma küpsetan pannkooke, täiesti juhuslikult.', 'Oh, what a lovely morning! I am making pancakes, quite by chance.', 'evi greets the hall'),
      evi('Toon ainult hapukoore.', 'I shall just fetch the sour cream.', 'evi fetches the jar'),
      evi('Oi! Purk on tühi! Mitte tilkagi! Kes seda oleks arvanud!', 'Oh! The jar is empty! Not a drop! Who would have thought it!', 'evi turns the jar over', 'close evi'),
    ],
    answersFrom: 'clue',
    prompt: evi('Ja põrandal … põrandal on …', 'And on the floor … on the floor there is …', 'evi is lost'),
    whispers: [[
      { clue: 'paw', text: ['käpajälg', 'a paw print'], points: 'cat', answer: [evi('Käpajälg! Valge! Ja ma ju alles pesin põrandat! 1996. aastal!', 'A paw print! A white one! And I have only just washed this floor! In 1996!', 'evi looks at the floor')] },
      { clue: 'button', text: ['nööp', 'a button'], points: 'constable', answer: [evi('Nööp! Mundrinööp! Kellel meist küll on munder?', 'A button! Off a uniform! Now which of us has a uniform?', 'evi looks at the floor')] },
      { clue: 'floor', text: ['põrand', 'a floor'], points: 'nobody', answer: [evi('Põrandal on … põrand! Täitsa puhas. Nagu siin polekski kunagi hapukoort olnud.', 'On the floor there is … a floor! Perfectly clean. As if there had never been any sour cream.', 'evi looks at the floor')] },
    ], [
      { clue: 'suitcase', text: ['kohver', 'a suitcase'], points: 'constable', answer: [evi('Kohver! Valmis pakitud! Peal on kiri: „Konstaabel, kiire.“', 'A suitcase! All packed! The label says: “Constable, urgent.”', 'evi looks at the floor')] },
      { clue: 'needle', text: ['sukavarras', 'a knitting needle'], points: 'granny', answer: [evi('Sukavarras! Ots koorene! Ma ei süüdista kedagi. Aga koob meil ainult üks.', 'A knitting needle! With cream on the end! I accuse nobody. But only one of us knits.', 'evi looks at the floor')] },
      { clue: 'mouse', text: ['hiir', 'a mouse'], points: 'cat', answer: [evi('Hiir! Elus ja terve! Mida siis kass sõi?', 'A mouse! Alive and well! Then what has the cat been eating?', 'evi looks at the floor')] },
    ]],
  },
  {
    lines: [
      rein('Tere! Mina olen konstaabel. Mind kutsuti.', 'Good morning! I am the constable. I was sent for.', 'rein enters', 'stage'),
      evi('Ma ei ole veel kutsunud!', 'I have not sent for you yet!'),
      rein('Siis ma ootan.', 'Then I shall wait.'),
      evi('Appi! Konstaabel!', 'Help! Constable!', 'evi calls'),
      rein('Tere! Mina olen konstaabel. … Vanaema! Kus te olite eile õhtul?', 'Good morning! I am the constable. … Granny! Where were you last night?', 'rein questions'),
    ],
    prompt: tiiu('Mina? Mina olin … Kus ma olin?', 'Me? I was … Where was I?', 'tiiu is lost'),
    whispers: [[
      { text: ['Voodis!', 'In bed!'], evidence: ['moos', 'bread'], points: 'nobody', answer: [tiiu('Moosis? Muidugi moosis! Meil on pannkoogid alati moosiga. Hapukoort pole ma siin näinudki.', 'With bread? Always with bread. I have never even seen any sour cream here.', 'tiiu waves it off')] },
      { text: ['Kirikus!', 'At church!'], evidence: ['kiirus', 'a search'], points: 'constable', answer: [tiiu('Kiirus? Oi, konstaabel jooksis küll kiiresti! Purk kaenlas.', 'A search? Oh, the constable searched all right! And left with a jar under his coat.', 'tiiu points at rein')] },
      { text: ['Poes!', 'At the shop!'], evidence: ['mood', 'something on top'], points: 'granny', answer: [tiiu('Moes? Muidugi olen moes! Hapukoor näkku, ja kortse ei ole.', 'On top? Of course on top! Sour cream on top, and not a wrinkle underneath.', 'tiiu shows her face')] },
    ], [
      { text: ['Saunas!', 'In the sauna!'], evidence: ['Kaunas', 'an iguana'], points: 'cat', answer: [tiiu('Kaunas? Nii kaugel? … No kass läheb hapukoore järele ka Kaunasesse.', 'An iguana? No, smaller. With whiskers. And it was licking them.', 'tiiu waves it off')] },
      { text: ['Metsas!', 'In the forest!'], evidence: ['lusikas', 'a spoon'], points: 'granny', answer: [tiiu('Mett sees? Ei, mett ma sinna ei pane. Ainult hapukoor ja lusikas.', 'With porridge? No, nothing with it. Just the sour cream and a spoon.', 'tiiu shows her face')] },
      { text: ['Teatris!', 'At the theatre!'], evidence: ['teatis', 'a cheater'], points: 'constable', answer: [tiiu('Teatis? Mingit teatist ma ei saanud! Konstaabel tuli enne, kui kutsuti.', 'A cheater? That is what I say! The constable was here before he was called.', 'tiiu points at rein')] },
    ]],
  },
  {
    lines: [
      rein('Asi on tõsine. Küla kõige suurem kuritöö pärast redelit.', 'This is a serious matter. The greatest crime in the village since the ladder.', 'rein thinks'),
      evi('Ja ilm läheb ka käest ära.', 'And the weather is turning as well.', 'evi spreads her arms'),
      rein('Keegi ei lahku köögist! Äkki müristab.', 'Nobody leaves this kitchen! Suddenly, thunder.', 'rein listens'),
    ],
    waits: rein('… Äkki müristab!', '… Suddenly, thunder!', 'rein is lost'),
    weather: {
      tin: { text: ['Raputan plekki', 'Shake the tin sheet'], early: rein('Vara! Ma ei ole veel nii kaugel!', 'Too early! I have not got that far!', 'rein is annoyed'), answer: [evi('Oi! Ma tean, et see on plekk, ja ehmatasin ikka.', 'Oh! I know that it is a sheet of tin, and I still jumped.', 'evi jumps')] },
      snow: { text: ['Puistan lund', 'Tip out the snow'], early: evi('Lumi! … Nii et suvi läks jälle ruttu.', 'Snow! … Well, that was the summer.', 'evi jumps'), answer: [rein('Müristab … pehmelt. Köögis. Juulis.', 'It is thundering … softly. In a kitchen. In July.', 'rein holds out a hand')] },
      wind: { text: ['Vändan tuult', 'Crank the wind'], early: tiiu('Pange uks kinni! Tekst lendab minema!', 'Shut the door! There goes the script!', 'tiiu waves it off'), answer: [rein('Müristab kuskil mujal. Siin tõmbab.', 'The thunder is somewhere else. In here there is a draught.', 'rein holds his cap')] },
    },
  },
  {
    lines: [
      evi('Kes seal on? Kas see on … kass?', 'Who goes there? Is it … the cat?', 'milvi enters', 'stage'),
      milvi('…', '…', 'milvi is lost'),
      evi('Tal on terve tüki peale üks sõna.', 'She has one word in the whole play.', 'evi despairs'),
    ],
    prompt: milvi('Ma tean. Ja see läks meelest.', 'I know. And I have forgotten it.', 'milvi is lost'),
    whispers: [[
      { text: ['Näu', 'Miaow'], points: 'cat', answer: [milvi('Näu! … Mis te vaatate? Mul ongi vurrud valged.', 'Miaow! … What are you all looking at? My whiskers have always been white.', 'milvi strokes her whiskers')] },
      { text: ['Auh', 'Woof'], points: 'granny', answer: [milvi('Auh! „Kass vaatab vanaema poole.“ … Seda viimast ei pidanud vist ütlema.', 'Woof! “The cat looks at Granny.” … I do not think I was meant to say that part.', 'milvi looks at tiiu')] },
      { text: ['Muu', 'Moo'], points: 'nobody', answer: [milvi('Muu! … Lehma meil ei olegi. See seal on maalitud. Kust see hapukoor siis tuli?', 'Moo! … But we have no cow. That one is painted. So where did the sour cream come from?', 'everybody looks at the cow', 'stage')] },
    ], [
      { text: ['Nurr', 'Purr'], points: 'cat', answer: [milvi('Nurr! … Nii teeb kass, kellel on kõht täis.', 'Purr! … That is what a cat says when it is full.', 'milvi strokes her whiskers')] },
      { text: ['Kikerikii', 'Cock-a-doodle-doo'], points: 'nobody', answer: [milvi('Kikerikii! … Hommik! Ma nägin seda kõike unes. Hapukoore ka.', 'Cock-a-doodle-doo! … Morning! I dreamt all this. The sour cream too.', 'milvi shrugs')] },
      { text: ['Tere', 'Good evening'], points: 'constable', answer: [milvi('Tere! … Kass räägib! Ja kõik teavad, kes kasse rääkima paneb. Politsei.', 'Good evening! … The cat is talking! And who makes everybody talk? The police.', 'milvi looks at rein')] },
    ]],
  },
  {
    lines: [rein('Kõik ette! Ma tean, kes on varas.', 'Everybody to the front! I know who the thief is.', 'everybody to the front', 'stage')],
    prompt: rein('Varas on … varas on …', 'The thief is … the thief is …', 'rein is lost'),
  },
];

// Rein sums up whatever you have whispered.
const sentence = (words) => `${words[0].toUpperCase()}${words.slice(1)}.`;
export const evidenceOf = (whispers) => {
  const [estonian, english] = [0, 1].map((language) => whispers.map(({ text, evidence = text }) => sentence(evidence[language])).join(' '));
  return rein(`Tõendid. ${estonian} Kõik on selge.`, `The evidence. ${english} It is all quite clear.`, 'rein thinks');
};

export const SUSPECTS = {
  cat: ['Kass!', 'The cat!'],
  constable: ['Konstaabel!', 'The constable!'],
  granny: ['Vanaema!', 'Granny!'],
  nobody: ['Mitte keegi!', 'Nobody!'],
};
export const SAY_NOTHING = ['Ei ütle midagi', 'Say nothing'];

export const ENDINGS = {
  cat: [
    rein('Kass! Seaduse nimel, paigale!', 'The cat! In the name of the law, stay!', 'rein points at milvi'),
    milvi('Näu.', 'Miaow.', 'milvi strokes her whiskers'),
    evi('Kassi ei saa kinni panna. Ta tuleb ja läheb, millal ise tahab.', 'You cannot lock up a cat. It comes and goes as it likes.'),
    rein('Siis panen purgi kinni.', 'Then I shall lock up the jar.', 'rein nods'),
  ],
  constable: [
    rein('Konstaabel! … See olen ju mina.', 'The constable! … But that is me.', 'rein points at himself'),
    rein('Vahistan iseenda. Vastupanu ei osuta. … Natuke osutan.', 'I arrest myself. I am offering no resistance. … Well, a little.', 'rein arrests himself'),
    tiiu('Lõpuks ometi saab keegi kellegi kätte!', 'At last somebody catches somebody!', 'tiiu waves it off'),
  ],
  granny: [
    rein('Vanaema! Teie sõite hapukoore ära!', 'Granny! You ate the sour cream!', 'rein points at tiiu'),
    tiiu('Ei söönud. Määrisin näkku. Kolmandast reast ei näe ühtegi kortsu!', 'I did not. I put it on my face. From the third row you cannot see a single wrinkle!', 'tiiu shows her face'),
    evi('Meil ongi ainult kaks rida.', 'We only have two rows.', 'evi despairs'),
  ],
  nobody: [
    rein('Mitte keegi! Hapukoort ei olegi kunagi olnud!', 'Nobody! There has never been any sour cream!', 'rein nods'),
    evi('Millega ma siis kakskümmend kuus aastat pannkooke olen söönud?', 'Then what have I been eating on my pancakes for twenty-six years?', 'evi jumps'),
    tiiu('Lootusega!', 'Hope!', 'tiiu waves it off'),
  ],
  prompter: [
    rein('… Suflöör! … Suflöör!!', '… Prompter! … Prompter!!', 'rein calls you', 'close rein'),
    evi('Suflöör?! … Nii et tema see oligi!', 'The prompter?! … So that is who it was!', 'everybody points at you', 'stage'),
    milvi('Ja mina pakkusin talle veel tooli.', 'And I even offered them a chair.', null, 'stage'),
    rein('Kastist välja, käed nähtaval! Tekst jätke palun sinna.', 'Come out of that box with your hands up! And kindly leave the script.', null, 'stage'),
  ],
};

// Whoever has to go, may.
export const ENOUGH = ['Lõpetame siin', 'Let us stop here'];
export const CUT_SHORT = evi('Juba? … Siis jääb hapukoor kadunuks.', 'Already? … Then the sour cream stays missing.', 'evi despairs');

export const CLOSE = ['Tõmban eesriide kinni', 'Close the curtain'];
export const APPLAUSE = [
  evi('Keegi peab ju plaksutama ka. Jooksime ruttu saali.', 'Well, somebody has to do the clapping. We ran round.'),
  tiiu('Väga hea tükk! Kes seda vanaema mängis?', 'A very good play! Who was that granny?'),
  evi('Ma nutsin. Naersin ka. Ja siis tuli minu kord rääkida.', 'I cried. I laughed. And then it was my turn to speak.'),
];
// With nobody else in the hall tonight.
export const APPLAUSE_ALONE = milvi('Aplaus! … Teen selle ise.', 'Applause! … I shall do it myself.');

export const SOUR_CREAM = [
  milvi('Etenduses peab purk tühi olema. Selle kallal me näeme palju vaeva.', 'In the play the jar has to be empty. We put a lot of work into that.'),
  rein('Protokolli: kakskümmend kuus aastat proove. Igaks prooviks üks purk.', 'For the minutes: twenty-six years of rehearsals. One jar for each.', 'stamp'),
  milvi('See jäi täna üle. Suflööri palk. Aga Mairele ära ütle.', 'This one was left over. It is what a prompter earns. Only do not tell Maire.', 'pays'),
];
// For whoever has eaten the first one.
export const ANOTHER_JAR = milvi('Üks purk jäi jälle üle. Ole lahke.', 'One jar was left over again. Here you are.', 'pays');
export const NEW_ENDING = milvi('Vaat kus! Niimoodi ei ole see veel kunagi lõppenud.', 'Well, well! It has never ended like that before.');
export const EVERY_ENDING = [
  milvi('Viis lõppu! Mina kirjutasin ainult ühe.', 'Five endings! I only wrote one.'),
  rein('Protokolli: juhtum on viis korda lahendatud. Hapukoor on endiselt kadunud.', 'For the minutes: the case has been solved five times. The sour cream is still missing.', 'stamp'),
];

// Whoever is not here tonight is played by a mop, and Milvi lends it her voice.
export const MOPS = {
  rein: milvi('Rein on väljas. Teda mängib täna mopp. Ära ütle Reinule, et mopp on parem.', 'Rein is out. Tonight he is played by a mop. Do not tell Rein that the mop is better.'),
  tiiu: milvi('Tiiu on väljas. Teda mängib mopp. Kuuleb sama hästi.', 'Tiiu is out. She is played by a mop. It hears just as well.'),
  evi: milvi('Evi on väljas. Teda mängib mopp. Tekst on tal sama hästi peas.', 'Evi is out. She is played by a mop. It knows her lines just as well.'),
};
