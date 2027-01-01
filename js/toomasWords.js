// Who finds him on the doorstep: what they say to him, and what they wear in bed. Not at Järve, where a spruce stands on the way to the door.
export const DOORSTEPS = {
  kuuse: { finds: ['Tahma-Toomas! Tule tuppa, sa oled ju üdini külmunud.', 'Tahma-Toomas! Come in, you must be chilled to the straw.'], wears: 'curlers' },
  kase: { finds: ['Kullake, sul on õlg varrukast väljas. Ma nõelun ära.', 'Dear me, your stuffing is showing. I shall darn you.'], wears: 'curlers' },
  tamme: { finds: ['Käed laiali ja tööd ei tee. Nagu brigadir.', 'Arms wide, and not lifting a thing. Like a foreman.'], wears: 'nightcap' },
  saare: { finds: ['Mina magasin. Kass magas. Mõlemad nägime kõike.', 'I was asleep. The cat was asleep. We both saw everything.'], wears: 'curlers' },
  nurme: { finds: ['Vanasti tehti Toomas korralikest õlgedest.', 'In my day they used proper straw.'], wears: 'nightcap' },
  mae: { finds: ['Kanad, vaadake! Pesa tuli ise ukse taha.', 'Look, girls! The nest has come to us.'], wears: 'curlers' },
  poldu: { finds: ['Väga hea. Mul oli neid ainult kolm.', 'Splendid. I only had three.'], wears: 'nightcap' },
  oja: { finds: ['Noormees, räägi valjemini! Ma ei kuule.', 'Speak up, young man! I cannot hear a word.'], wears: 'curlers' },
  metsa: { finds: ['… Lõpuks ometi keegi, kes ei lobise.', '… At last. Somebody who does not chatter.'], wears: 'nightcap' },
  pihla: { finds: ['Jõuluvana? Sa oled kõhnaks jäänud!', 'Santa? You have lost weight!'], wears: 'curlers' },
  lepa: { finds: ['Tasa! Naine arvab, et see olen mina.', 'Shh! My wife thinks that is me.'], wears: 'nightcap' },
  soo: { finds: ['Kas sind saatis ka GPS?', 'Did the GPS send you as well?'], wears: 'nightcap' },
  kivi: { finds: ['Lapsed! Keegi, kes seisab paigal! Vaadake ja õppige.', 'Children! Somebody who can stand still! Watch and learn.'], wears: 'curlers' },
  vana: { finds: ['Tule sisse, Arvo! … Ikka sama vaikne mees.', 'Come in, Arvo! … As quiet as ever.'], wears: 'curlers' },
};

// Said through the door by whoever has him and wants to be rid of him.
export const ALREADY_HERE = [
  ['Meil juba on! Ära mõtlegi.', 'We have one already! Do not even think about it.'],
  ['Ma ei tea, kust ta tuli. Aga ma tean, kuhu ta läheb.', 'I do not know where he came from. I do know where he is going.'],
  ['Ei, see ei ole minu mees. See siin teeb rohkem tööd.', 'No, that is not my husband. This one gets more done.'],
];

// Said from the window while the two of them stand still, one after another.
export const FROM_THE_WINDOW = [
  ['Kes seal on? … Ah, ainult hernehirmutised.', 'Who is there? … Oh. Only scarecrows.'],
  ['Ennist seisid nad kaugemal.', 'They were further away a moment ago.'],
  ['Üks hingab.', 'One of them is breathing.'],
  ['Ja neil on koer.', 'And they have a dog.'],
  ['Ma pean õhtuti vähem kohvi jooma.', 'I must drink less coffee in the evening.'],
];

export const TOOMAS = {
  getsIn: [
    ['Kolks! Tagaistmel istub keegi. Ta on õlgedest.', 'Thump! Somebody is sitting in the back. He is made of straw.'],
    ['Kolks! Keegi pani kellegi autosse. See keegi on õlgedest.', 'Thump! Somebody has put somebody in the car. The second somebody is straw.'],
    ['Kolks! Uks käis. Tagaistmel on õlemees, aga jälgi ei ole.', 'Thump! That was the door. A straw man in the back, and not a footprint anywhere.'],
  ],
  note: ['Sildil seisab: „Minu nimi on Tahma-Toomas. Anna edasi!“', 'The note says: “My name is Tahma-Toomas. Pass me on!”'],
  why: ['Räägitakse: kelle juurde ta aasta lõpuks jääb, see on terve järgmise aasta tahmane.', 'They say whoever has him when the year ends stays sooty until the next one does.'],
  notHere: ['Toomas vaatab maja. Ei, siia mitte.', 'Toomas looks at the house. No, not this one.'],
  lampsOn: ['Tuledega hiilib ainult tuletõrje.', 'Only the fire brigade sneaks up with its lights on.'],
  deed: ['Vii Toomas ukse taha', 'Take Toomas to the door'],
  tiptoe: ['Hoia all ja hiili. Kui aknas süttib tuli, lase lahti!', 'Press and hold to tiptoe. When the window lights up, let go!'],
  walks: ['Näe, üks kõnnib!', 'Look, one of them walks!'],
  two: ['Nõgi silmade ümber, ritv läbi varrukate. Nüüd on teid kaks. Head teed!', 'Soot round the eyes, a pole through the sleeves. Now there are two of you. Safe home!'],
  awake: ['Selles majas täna enam ei magata.', 'Nobody in this house is going to sleep tonight.'],
  changedMind: ['Toomas tuleb autosse tagasi. Temal kiiret ei ole.', 'Toomas comes back to the car. He is in no hurry.'],
  isBack: ['Kolks! Toomas on tagasi.', 'Thump! Toomas is back.'],
  names: (names) => [`Sildil on nimed: ${names}. Ja sina. Jälle.`, `The note has names on it now: ${names}. And you. Again.`],
};
