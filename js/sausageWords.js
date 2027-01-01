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
