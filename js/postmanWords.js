// Everything here is written as he would say it with a clear nose.
export const HELLO = [
  ['Tere! Mina olen postiljon. Nina on kinni.', 'Good evening! I am the postman. My nose is shut.'],
  ['Majad leian ma muidu nina järgi. Nüüd ma lihtsalt sõidan ringi.', 'I normally find the houses by nose. Now I just go round and round.'],
  ['Midagi sooja aitaks. Aga kes postiljonile midagi annab?', 'Something warm might help. But who ever brings anything to a postman?'],
];
export const STILL_ILL = [
  ['Kohv. Kogelmogel munast. Villased sokid. Ma lihtsalt unistan.', 'Coffee. An egg whipped with sugar. Wool socks. I am only dreaming aloud.'],
  ['Arst käskis voodis olla. Aga voodi ei tea, kuhu kirjad lähevad.', 'The doctor said bed. But a bed has no idea where the letters go.'],
  ['Ratas on vanem kui mina. Ratas ei ole kunagi nohus.', 'The bicycle is older than I am. The bicycle never catches a cold.'],
  ['Koerad enam ei haugu. Hääl on neile võõras.', 'The dogs have stopped barking. They do not recognise the voice.'],
];
export const BLESSED = [['Aitäh! Sina oled täna esimene.', 'Thank you! You are the first one tonight.'], ['Aitäh! Neid tuleb veel.', 'Thank you! There are more where that came from.']];
export const IN_THE_SNOW = [
  ['Midagi ei ole katki. Lumi on pehme, sellepärast ma siin sõidangi.', 'Nothing is broken. Snow is soft, which is why I ride here.'],
  ['Kirjad on kuivad. Mina mitte nii väga.', 'The letters are dry. I am less so.'],
];

export const HAS_CLEAR_NOSE = [
  ['Kõik lõhnab jälle! … Sinu koer on märg.', 'Everything smells again! … Your dog is wet.'],
];
export const HANDS_OVER_LETTER = [
  ...HAS_CLEAR_NOSE,
  ['Ja siin kotis lõhnab aasta 1987. … Kiri! Voodri vahel!', 'And something in this bag smells of 1987. … A letter! Behind the lining!'],
  ['Unolt Õiele. Ma ei julge seda ise viia. Kas viiksid sina? Vana talu.', 'From Uno to Õie. I dare not take it there myself. Would you? The farm is called Vana.'],
];
export const HEALTHY = {
  always: [
    ['Ülesmäge lükkan mina ratast. Allamäge lükkab ratas mind.', 'Uphill I push the bicycle. Downhill the bicycle pushes me.'],
    ['Kiri on nagu e-kiri, ainult et ta jõuab kohale.', 'A letter is like an e-mail, except that it arrives.'],
    ['Üks käik. Rohkem pole keegi siin kunagi vajanud.', 'It has one gear. Nobody here has ever needed another.'],
  ],
  letter: [['Kiri läheb Õiele, Vana tallu. Kiiret ei ole. Kirjal ka ei olnud.', 'The letter goes to Õie, at Vana. There is no hurry. The letter was in none either.']],
  reply: [['Õie saatis vastuse sinuga? Õige. Posti ei saa usaldada.', 'Õie sent her answer with you? Quite right. You cannot trust the post.']],
  settled: [['Õie saatis mulle koogi. Margiga.', 'Õie sent me a cake. With a stamp on it.']],
};

export const OPENS_LETTER = [
  ['Kiri? Mulle? … Oota, ma toon prillid.', 'A letter? For me? … Wait, let me find my glasses.'],
  ['Unolt! Siin seisab: … Nii palju sõnu korraga!', 'From Uno! It says: … So many words, all at once!'],
  ['Vii talle vastus: jah. Ta teab, mis oli küsimus.', 'Take him my answer: yes. He knows what the question was.'],
];
export const HEARS_ANSWER = [
  ['… ?', '… ?'],
  ['… !', '… !'],
  ['Siis ma pean habeme ära ajama.', 'Then I had better shave.'],
];
export const NEWS_AT_DOORS = {
  vana: ['Uno käis külas. Me vaikisime koos. Kolm tundi!', 'Uno came to see me. We said nothing together. For three hours!'],
  metsa: ['Õie juures oli hea. Ta räägib täpselt nii palju kui mina.', 'It was good at Õie’s. She talks exactly as much as I do.'],
};

export const TAKES = {
  to: ['Postiljonile', 'For the postman'],
  thanks: ['Aitäh! Nina see lahti ei tee, aga südame teeb soojaks.', 'Thank you! It does nothing for the nose, but it warms the heart.'],
  thanksWhenWell: ['Aitäh! Tavaliselt olen mina see, kes toob.', 'Thank you! It is usually me who does the bringing.'],
};
// What opens a nose, and what he says the moment it does.
export const CURES = {
  coffee: ['Leida kohv! … Oi. … Nina läks lahti! Kõrvad ka!', 'Leida’s coffee! … Oh. … My nose has opened! So have my ears!'],
  socks: ['Soojad jalad, selge nina. Ema ütles alati. Ja mõlemad vasakud!', 'Warm feet, clear nose. Mother always said so. And both of them left!'],
  egg: ['Muna! Suhkur on mul endal kaasas. … Kogelmogel, ja nina on lahti!', 'An egg! I carry my own sugar. … Whisk, whisk, and the nose is open!'],
  mandarin: ['Mandariin! … Oota. … Oranž! Nina ütleb: oranž!', 'A mandarin! … Wait. … Orange! My nose says: orange!'],
};

export const SNEEZE = ['Aptsihh!', 'Ah-choo!'];
export const BLESS = ['Terviseks!', 'Bless you!'];

const M_IS_B = [[/m/g, 'b'], [/M/g, 'B']];
// In Estonian an n is only d where a vowel follows and none of its kind comes before, or nobody would follow him either.
const BLOCKED = [
  [...M_IS_B, [/(?<![A-ZÕÄÖÜa-zõäöü])n/g, 'd'], [/N/g, 'D'], [/(?<=[aeiouõäöü])n(?=[aeiouõäöü])/g, 'd']],
  [...M_IS_B, [/ng/g, 'gg'], [/\bkn/g, 'd'], [/n?nd?/g, 'd'], [/N/g, 'D']],
];

// The same words through a nose that lets nothing by.
export const throughBlockedNose = (line) => line.map((text, language) => BLOCKED[language].reduce((said, [sound, instead]) => said.replace(sound, instead), text));
