// What is said on the evening when Leida boils the blood sausages. Nobody ever says what the sausage bender looks like.
export const LEIDA = {
  hello: ['Tule siia, tule siia! Vaata neid vorste!', 'Come here, come here! Look at these sausages!'],
  straight: ['Kõik sirged nagu küünlad. Sirget verivorsti ei söö keegi.', 'Every one as straight as a candle. Nobody eats a straight blood sausage.'],
  asks: (at) => [`Vorstipaine on välja laenatud. Viimati nähti seda ${at.at}.`, `Somebody has borrowed my sausage bender. It was last seen at ${at.name}’s.`],
  explains: ['Vorstipaine. Sellega painutatakse vorsti. Mis siin seletada on?', 'A sausage bender. It bends sausages. What is there to explain?'],
  isLaden: ['Vii enne see kraam ära, siis räägime edasi.', 'Deliver that first, and then we shall talk.'],
  waits: ['Ära tühja käega tagasi tule! Ma segan seni.', 'Do not come back empty-handed! I shall keep stirring.'],
  halfway: [
    ['Ilma paineta? … Vorstid on ikka veel sirged.', 'Without the bender? … The sausages are still straight.'],
    ['See on alles algus. Sellega painutad ainult ühe otsa.', 'That is a start. But it only bends the one end.'],
    ['Nüüd saab mõlemad otsad kõveraks. Keskkoht on veel sirge.', 'Now we can bend both ends. The middle is still straight.'],
  ],
  whoTold: ['Ei ole? … Kes sulle rääkis?', 'There is not? … Who told you?'],
  whatIsThat: ['Ei ole? … Ja mis sul siis auto peal on?', 'There is not? … Then what is that on your car?'],
  oneForYou: ['Näe, rätiku all tuli üks ise kõver. Võta see endale.', 'Look, under the towel one came out crooked by itself. It is yours.'],
  lookAtThat: ['Kõik kolm! Pane need sinna lumele. Tasa, need on laenatud.', 'All three of them! Put them down there in the snow. Gently, they are borrowed.'],
  eat: ['Söö nüüd, enne kui need jälle sirgeks lähevad.', 'Now eat, before they go straight again.'],
  praised: ['Jah. Ilma sinuta ei oleks neist midagi saanud.', 'Yes. They would have come to nothing without you.'],
  hush: ['Kuss! … Järgmisel aastal saadame kellegi teise.', 'Hush! … Next year we send somebody else.'],
  knows: [
    [['Täna tulid kõik kohe kõverad. Ise.', 'Tonight they all came out crooked at once. By themselves.'], ['Võta rõngas kaasa. Ja painest ära kellelegi räägi.', 'Take a ring along. And not a word to anybody about the bender.']],
    [['Otsisin vorstipainet. Siis tuli meelde.', 'I was looking for the sausage bender. Then I remembered.'], ['Söö, söö. Sina oled selle ära teeninud.', 'Eat, eat. You have earned it.']],
  ],
  hasSent: [['Saatsin postiljoni vorstipainet tooma. Ta käib niikuinii igas majas.', 'I have sent the postman for the sausage bender. He goes to every house anyway.'], ['Kui ta sinult küsib, siis jää tõsiseks.', 'If he asks you, keep a straight face.']],
  everyYear: ['Igal aastal? … Ja mina mõtlesin, et ta usub.', 'Every year? … And I thought that he believed it.'],
  ringForBoth: ['Võta rõngas kaasa. Sina ka, postiljon. Jälle.', 'Take a ring along. You too, postman. Again.'],
  honked: ['Ära tuututa! Vorst ehmub sirgeks.', 'Do not honk! It frightens the sausages straight.'],
  note: ['Silt uksel: „Olen õues paja juures. Nina juhatab.“', 'A note on the door: “I am outside by the pot. Follow your nose.”'],
};

export const ANSWERS = {
  fetch: ['Toon ära', 'I will fetch it'],
  fetchMore: ['Toon veel', 'I will fetch some more'],
  what: ['Mis asi see on?', 'A what?'],
  noSuchThing: ['Sellist asja ei ole', 'There is no such thing'],
  wellBent: ['Hästi painutatud!', 'Nicely bent!'],
};

export const DEEDS = {
  ask: ['Küsin vorstipainet', 'Ask for the sausage bender'],
  take: ['Võtan kaasa', 'Take it along'],
};

// Who has one, and what it turns out to be. sent: what they say beside the pot.
export const LENDERS = {
  nurme: {
    tool: 'lump', name: 'Kalju', pitch: 86, at: 'Kalju juures', from: 'Kaljult',
    says: [['Vorstipaine? Selle tegi veel mu isa.', 'The sausage bender? My father made it.'], ['Ära seda maha pane! … Ja too tagasi. Isa küsib.', 'Do not put it down! … And bring it back. My father will ask.']],
    sent: ['Vanasti käis seda toomas pool küla. Nüüd ainult sina.', 'In my day half the village went to fetch it. Now it is only you.'],
  },
  poldu: {
    tool: 'rim', name: 'Ants', pitch: 118, at: 'Antsu juures', from: 'Antsult',
    says: [['On ikka! Üks on kuuris ja teine on alles auto all.', 'Of course! One is in the shed, and the other is still under a car.'], ['Sellega painutad kümme tükki korraga. Igaks juhuks.', 'This does ten at a time. Just in case.']],
    sent: ['Mind saadeti kolm korda. Kolmas kord igaks juhuks.', 'They sent me three times. The third time just in case.'],
  },
  lounatalu: {
    tool: 'rake', name: 'Rein', pitch: 101, at: 'Reinu juures', from: 'Reinult',
    says: [['On. Aga see siin on ainult pool vorstipainet.', 'I have one. But this is only half a sausage bender.'], ['Teise poole rent on kaks pannkooki.', 'The other half can be hired for two pancakes.']],
    sent: ['Mina otsisin seda kaks tundi. Parkimine oli vähemalt tasuta.', 'I looked for it for two hours. At least the parking was free.'],
  },
  oja: {
    tool: 'collar', name: 'Tiiu', pitch: 220, at: 'Tiiu juures', from: 'Tiiult',
    says: [['Vorstilaine? Seda ei mängita raadios enam ammu.', 'A sausage fender? That sounds like one for Ants.'], ['Aa, paine! Võta see. Hobune seda enam tagasi ei küsi.', 'Ah, a bender! Take this. The horse has stopped asking for it.']],
    sent: ['Mind saadeti ka. Ma kuulsin valesti ja tõin kirikuõpetaja.', 'They sent me too. I misheard, and came back with the pastor.'],
  },
  metsa: {
    tool: 'twigs', name: 'Uno', pitch: 96, at: 'Uno juures', from: 'Unolt',
    says: [['… (Läheb nurga taha. Miski praksub.)', '… (He goes round the corner. Something snaps.)'], ['Õrnalt.', 'Gently.']],
    sent: ['Kolm päeva.', 'Three days.'],
  },
};

// Nobody asks them for a bender, but they know where there is sausage.
export const ALSO_THERE = {
  saare: { name: 'Helgi', pitch: 196, sent: ['Mind ei saadetud. Ma nägin kõike kardina tagant.', 'Nobody sent me. I watched all of it from behind the curtain.'] },
  pihla: { name: 'Sirje', pitch: 208, sent: ['Mina käisin kaheksas talus. Kaheksandas öeldi, et see on Leida käes.', 'I went to eight farms. At the eighth they told me that Leida had it.'] },
};

export const ASK_NEXT = [
  ({ from, name }) => [`Kui see ei sobi, küsi ${from}.`, `If it does not fit, ask ${name}.`],
  ({ from, name }) => [`See päris õige sai muidugi ${from} laenatud.`, `The proper one, of course, came from ${name}.`],
];

export const PASSED_ON = [
  ({ from, name }) => [`Andsin enda oma just ära. Küsi ${from}.`, `I have just given mine away. Ask ${name}.`],
  ({ from, name }) => [`Kas vasakukäeline või paremakäeline? … Küsi parem ${from}.`, `Left-handed or right-handed? … You had better ask ${name}.`],
  ({ from, name }) => [`Mul on ainult singipaine. Küsi ${from}.`, `I only have a ham bender. Ask ${name}.`],
  ({ from, name }) => [`Kas vorstid tulid jälle sirged? Küsi kohe ${from}!`, `Have they come out straight again? Ask ${name}, quickly!`],
];
export const ONE_IS_NOT_ENOUGH = ({ from, name }) => [`Ühest ei piisanud? Küsi siis ${from}.`, `One was not enough? Then ask ${name}.`];

export const AT_LAST_DOOR = ['Silt uksel: „Läksin Leida juurde vorsti sööma. Vorstipaine on ukse kõrval.“', 'A note on the door: “Gone to Leida’s to eat sausages. The sausage bender is beside the door.”'];
export const AT_THE_POT = ['Silt uksel: „Läksin Leida juurde. Vorst jahtub.“', 'A note on the door: “Gone to Leida’s. The sausages are getting cold.”'];
export const ALL_ABOARD = ['Kolm vorstipainet. Üks neist peab ju õige olema.', 'Three sausage benders. One of them has to be the right one.'];
export const RING_ABOARD = 'A ring of blood sausage';

// The next one who is sent for it. He says all of this through his nose, if it is still blocked.
export const POSTMAN = {
  calls: ['Oota! Üks ametlik küsimus!', 'Wait! One official question!'],
  asks: [
    [['Leida saatis mind vorstipainet tooma.', 'Leida has sent me for the sausage bender.'], ['Antsult sain velje ja Tiiult rangid. Kas sinul on ka midagi?', 'Ants gave me a wheel rim, and Tiiu a horse collar. Do you have anything?']],
    [['Jälle mina. Eelmine vorstipaine oli suvevorstide jaoks.', 'Me again. The last sausage bender was for summer sausages.'], ['Nüüd on vaja talvist. Kas sul on?', 'Do you have a winter one?']],
  ],
  looksAtYou: ['Postiljon vaatab sulle otsa. Kaua. Su suunurk tõmbleb.', 'The postman looks you in the eye. He takes his time. The corner of your mouth twitches.'],
  noticesDog: ['Miks su koer mulle otsa ei vaata?', 'Why will your dog not look at me?'],
  dogLooksAway: ['Muri vaatab aknast välja.', 'Muri is looking out of the other window.'],
  blesses: { ill: ['Terviseks! Nüüd on see sul ka.', 'Bless you! Now you have it too.'], well: ['Terviseks! Minul oli see eelmisel nädalal.', 'Bless you! I had that last week.'] },
  atThePot: {
    straight: ['Sa jäid ilusti tõsiseks. Mina ka.', 'You kept a very straight face. So did I.'],
    laughed: ['Sina naersid kohe. Mina alles kuuskede taga.', 'You laughed at once. I waited until I was behind the spruces.'],
    left: ['Sa sõitsid minema. Ka nii saab tõsiseks jääda.', 'You drove off. That is one way to keep a straight face.'],
  },
  everyYear: ['Mind saadetakse igal aastal. Vorst on hea ja sõit ka.', 'They send me every year. I like the sausage, and I like the ride.'],
};

// What you can give him, and what he makes of it. tool: what he carries about from then on.
const IS_THERE_ONE = ['Vaata mulle otsa. Kas vorstipaine on päriselt olemas?', 'Look at me. Is there really such a thing as a sausage bender?'];
const NO_LIAR = ['Hea küll. Sellise näoga ei valetata.', 'Very well. Nobody lies with a face like that.'];
export const YOUR_ANSWERS = [
  { says: ['Annan lumeharja', 'Lend him the snow brush'], tool: 'brush', reply: ['Harjastega! Siis ei tee see vorstile haiget.', 'Bristles! Then it will not hurt the sausage.'], wonders: IS_THERE_ONE, believes: NO_LIAR },
  { says: ['Annan puksiirköie', 'Lend him the tow rope'], tool: 'rope', reply: ['Pikk vorst, pikk paine. Loogiline.', 'A long sausage, a long bender. Logical.'], wonders: IS_THERE_ONE, believes: NO_LIAR },
  { says: ['Sellist asja ei ole', 'There is no such thing'], tool: null, reply: ['Leida ütles, et sa nii ütled.', 'Leida told me you would say that.'], wonders: ['Ütle seda uuesti. Ja vaata mulle otsa.', 'Say that again. And look at me.'], believes: ['Nii tõsine nägu! Siis on asi tõesti salajane.', 'Such a straight face! Then it really is a secret.'] },
];
export const LET_IT_OUT = ['Pahvatan naerma', 'Burst out laughing'];
export const YOU_LAUGH = ['Sina: „Pff… Hah-hah-haa!“', '“Pff… Hah-hah-hah!”'];
