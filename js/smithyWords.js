// Whatever is said at the smithy.
const hilja = (estonian, english, more) => ({ by: 'hilja', says: [estonian, english], ...more });
const kalju = (estonian, english, more) => ({ by: 'kalju', says: [estonian, english], ...more });

export const INVITE = ['Sepikoja värav on lahti. Sees kõliseb.', 'The gate of the smithy stands open. Something rings inside.'];

export const WELCOMES = {
  first: [
    hilja('Tule sooja! Ära midagi puuduta. Siin on kõik kas kuum või raske.', 'Come into the warm! Touch nothing. In here everything is either hot or heavy.'),
    hilja('Hilja. Eesti keeles hiline, soome keeles vaikne. Sepikojas ei ole ma üks ega teine.', 'Hilja. It means ‘late’ in Estonian and ‘quiet’ in Finnish. In here I am neither.'),
  ],
  again: [
    hilja('Jälle siin! Tuli põleb, alasi on kodus.', 'Back again! The fire is lit, and the anvil is at home.'),
    hilja('Astu sisse! Värav on lahti, sest teda ei saa kinni.', 'Come in! The gate is open, because it will not shut.'),
    hilja('Tere, pealelööja! Haamer küsis sinu järele.', 'Hello, striker! The hammer has been asking after you.'),
    hilja('Soojenda käsi. Ainult mitte alasil.', 'Warm your hands. Only not on the anvil.'),
  ],
  hearsGap: [
    hilja('Kuula teed. Kalju hobune jookseb: kõlks ja mütsti, kõlks ja mütsti. Üks raud on läinud.', 'Listen to the road. Kalju’s horse at a trot: clink and thud, clink and thud. One shoe is gone.'),
    hilja('Vedeleb kuskil Kalju tee ääres hanges. Raud läigib autotuledes.', 'It is lying in a snowbank somewhere along Kalju’s round. Iron shines in the headlights.'),
  ],
  stillLost: [
    hilja('Raudi käib ikka veel kolme ja poole rauaga.', 'Raudi is still going about on three shoes and a memory.'),
    hilja('Kõlks ja mütsti. Ma magan selle järgi halvasti.', 'Clink and thud. I cannot sleep to that.'),
  ],
  seesShoe: hilja('Mis sul käes on? Raudi raud! Anna siia.', 'What have you got there? Raudi’s shoe! Hand it over.'),
};
export const ASKS = ['Mis teeme?', 'What shall it be?'];
export const GOODBYE = [
  hilja('Head teed! Kui midagi kolksub, tule tagasi.', 'Safe travels! If anything rattles, come back.'),
  hilja('Ega sepal endal nuga ole. Aga nõu on alati.', 'The smith never has a knife of her own. Advice, always.'),
];

export const CALLS = [
  hilja('Nüüd helistame Kaljule. Kata kõrvad kinni.', 'Now we ring Kalju. Cover your ears.'),
  hilja('Külatelefon. Kolm lööki on hobune, neli on tulekahju.', 'The village telephone. Three strokes for a horse, four for a fire.'),
];
export const COMES_IN = [
  kalju('Prrr! Raudi keeras ise sisse. Mina ootan ukse taga.', 'Whoa! Raudi turned in by himself. I shall wait outside the door.'),
  kalju('Ta on rahulikum, kui ma nõu ei anna.', 'He is calmer when I give no advice.'),
];

export const INTO_FIRE = {
  first: hilja('Raud läheb tulle, sina lõõtsa taha. Ütle ise, millal on paras.', 'The iron goes in the fire, and you go to the bellows. Tell me yourself when it is right.'),
  again: hilja('Raud tulle! Sina tead juba, kuidas lõõts hingab.', 'Iron in the fire! You know by now how the bellows breathe.'),
};
// By how often it has been blown at.
export const COLOURS = [
  ['Must. Külm nagu esmaspäev.', 'Black. As cold as a Monday.'],
  ['Tumepunane. Peedisupp.', 'Dark red. Beetroot soup.'],
  ['Punane. Jõuluvana nina.', 'Red. Santa’s nose.'],
  ['Oranž. Nüüd on raud nõus rääkima.', 'Orange. Now the iron is willing to talk.'],
  ['Kollane! Pehme nagu või. Edasi läheb ohtlikuks.', 'Yellow! Soft as butter. Any further is asking for it.'],
];
export const TOO_COLD = [
  hilja('Seda sa ei painuta. See painutab sind. Tagasi tulle!', 'You will not bend that. That will bend you. Back into the fire!'),
  hilja('Ikka veel solvunud. Oranž või kollane, siis räägime.', 'Still sulking. Orange or yellow, and then we shall talk.'),
];
export const BURNT = {
  shoe: [
    hilja('Valge! Põles ära! Rauast sai tähesadu.', 'White! It has burnt! We have made a shower of stars.'),
    hilja('Pole viga, see raud oli niikuinii kulunud. Raudi saab uue.', 'No harm done, that one was worn out anyway. Raudi gets a new one.'),
  ],
  bar: [
    hilja('Valge! Põles ära! Rauast sai tähesadu.', 'White! It has burnt! We have made a shower of stars.'),
    hilja('Ripub nüüd seinal. Küsijale ütlen, et kunst.', 'It goes up on the wall. If anybody asks, it is art.'),
  ],
};
export const ON_ANVIL = {
  first: hilja('Mina koputan väikesega, sina lööd suurega sama palju. Nii räägivad sepad.', 'I tap with the small one, and you strike as often with the big one. That is how smiths talk.'),
  again: hilja('Mina koputan, sina lööd.', 'I tap, you strike.'),
};
export const tapped = (count) => ['Kõks!', 'Tap!'].map((tap) => Array(count).fill(tap).join(' '));
export const HOW_MANY = ['Mitu lööki?', 'How many blows?'];
export const WELL_STRUCK = [
  hilja('Just! Raud kuulab sõna.', 'That is it! The iron does as it is told.'),
  hilja('Ilus. Järve ääres arvatakse, et mul on kellatorn.', 'Lovely. Down at the lake they will think I have a bell tower.'),
  hilja('Nagu kellavärk!', 'Like clockwork!'),
  hilja('Sellise löögi peale tuleb raud ise järele.', 'After a blow like that the iron comes along by itself.'),
  hilja('Kust sa pärit oled? Sellist kätt ei õpita, sellega sünnitakse.', 'Where are you from? One does not learn a hand like that, one is born with it.'),
];
export const MISCOUNTED = [
  hilja('Sepa iga haamrilöök maksab kopika. See oli tasuta.', 'Every blow of a smith’s hammer costs a kopeck, they say. That one was free.'),
  hilja('Umbes nii. Raud lugeda ei oska.', 'Something like that. Iron cannot count.'),
  hilja('Loeme edaspidi valjusti. Mina ka.', 'Next time we shall count aloud. Both of us.'),
  hilja('Alasi ei kaevanud. Järelikult sobis.', 'The anvil has not complained. So it must have been right.'),
];

export const FITTING = {
  up: hilja('Jalg üles, Raudi! … Paremini kui mõni inimene arsti juures.', 'Foot up, Raudi! … Better than some people at the doctor’s.'),
  smoke: hilja('See suits ei tee haiget. Kabi on nagu küüs, ainult suurem.', 'The smoke does not hurt him. A hoof is like a fingernail, only more of it.'),
  nails: hilja('Kuus naela. Seitsmes on õnneks.', 'Six nails. The seventh is for luck.'),
  down: kalju('Kõlks! Neli ühesugust. Talverehvid, ja vahetada ei ole vaja.', 'Clink! Four of the same. Winter tyres, and no need to change them.'),
  paid: hilja('Kes hobust rautab, maksab talle palka, ütles vanaisa. Makstud!', 'To shoe a horse is to pay him his wages, as my grandfather said. Paid!'),
};
export const KEEPS_SHOE = hilja('Raud jääb sinu kätte. Hobune ootab, kabi ootab, mina ka.', 'You keep the shoe. The horse can wait, so can the hoof, and so can I.');

export const NEW_SHOE_WAITS = hilja('Uus raud jääb siia ootama. Vana läks tähtedeks.', 'The new shoe will wait here. The old one has gone to the stars.');

// What comes of a bar, in turn.
export const MADE = {
  hook: [hilja('Konks. Kõik, mis maha kukub, tahaks tegelikult rippuda.', 'A hook. Everything that falls on the floor would really rather hang.')],
  poker: [hilja('Ahjuroop! Sellega saab tuld torkida ja naabrimehele viibata.', 'A poker! For stirring up the fire, and waving at the neighbour.')],
  candle: [hilja('Küünlajalg. Sirge ei ole, aga küünal seda ei ütle.', 'A candlestick. It is not straight, but no candle will tell.')],
};
export const MADE_AGAIN = [
  hilja('Veel üks. Jõulud tulevad igal aastal ja sugulasi on palju.', 'Another one. Christmas comes every year, and I have many relatives.'),
  hilja('See on parem kui eelmine. Eelmisele ma seda ei ütle.', 'Better than the last one. I shall not tell the last one.'),
];

// Old riddles. Whatever is answered is right, if one looks at it long enough.
export const RIDDLES = [
  { asks: ['Puhib ja ähib, aga paigast ei pääse. Kes see on?', 'It puffs and it pants, and it never gets anywhere. What is it?'], answers: [
    { text: ['Lõõts', 'The bellows'], reply: hilja('Õige! Ta on solvunud, et sa kohe ära arvasid.', 'Right! He is offended that you knew at once.') },
    { text: ['Minu auto hanges', 'My car in a snowbank'], reply: hilja('Ka õige. Seda kuuleb siia ära.', 'Right as well. One can hear it from here.') },
    { text: ['Vallavalitsus', 'The council'], reply: hilja('Seda vastust ma ei kuulnud. Aga kirja panen.', 'I did not hear that. I shall write it down, though.') },
  ] },
  { asks: ['Kuus jalga, kaks jälge. Mis see on?', 'Six legs and two tracks. What is it?'], answers: [
    { text: ['Kalju, Raudi ja saan', 'Kalju, Raudi and the sleigh'], reply: hilja('Õige! Neli jalga teeb tööd ja kaks räägib juttu.', 'Right! Four of the legs do the work, and two tell the stories.') },
    { text: ['Kolm suusatajat', 'Three skiers'], reply: hilja('Ka õige, kui nad viisakalt üksteise järel sõidavad.', 'Right as well, if they are polite and keep in line.') },
    { text: ['Sipelgas suuskadel', 'An ant on skis'], reply: hilja('Kuus suuska oleks tal vaja. Mina neid ei tee.', 'He would need six of them. I am not making those.') },
  ] },
  { asks: ['Üks ütleb: suvi on pikk. Teine: talv on pikk. Kolmas: mul on mõlemad. Kes?', 'One says: the summer is long. Another: the winter is long. The third: I get both. Who?'], answers: [
    { text: ['Vanker, regi ja hobune', 'Cart, sleigh and horse'], reply: hilja('Õige! Raudi kuulis ja ohkas.', 'Right! Raudi heard that, and sighed.') },
    { text: ['Sääsk, lumi ja eestlane', 'Mosquito, snow and an Estonian'], reply: hilja('See on parem kui õige vastus.', 'That is better than the right answer.') },
    { text: ['Suverehv, talverehv ja arve', 'Summer tyre, winter tyre and the bill'], reply: hilja('Istu maha. Sa oled palju läbi elanud.', 'Sit down. You have been through a lot.') },
  ] },
  { asks: ['Liha tantsib nelja raudtaldriku peal. Mis see on?', 'Meat is dancing on four iron plates. What is it?'], answers: [
    { text: ['Hobune', 'A horse'], reply: hilja('Õige! Taldrikud on minu tehtud.', 'Right! And I made the plates.') },
    { text: ['Pühapäevane praad', 'The Sunday roast'], reply: hilja('Kui ta tantsib, siis tuleb veel natuke küpsetada.', 'If it is dancing, give it another half hour.') },
    { text: ['Rahvatantsurühm', 'The folk dancers'], reply: hilja('Ütle seda neile endile. Ma vaatan siit eemalt.', 'Tell them that yourself. I shall watch from over here.') },
  ] },
  { asks: ['Karune kahe libeda vahel. Kes see on?', 'A hairy one between two slippery ones. Who is it?'], answers: [
    { text: ['Hobune aiste vahel', 'The horse between the shafts'], reply: hilja('Õige! Aga karune on ta ainult talvel. Suvel on ta lihtsalt ilus.', 'Right! He is only hairy in winter. In summer he is merely handsome.') },
    { text: ['Jaan kahe poliitiku vahel', 'Jaan between two politicians'], reply: hilja('See oli valimiste ajal. Ta ei räägi sellest.', 'That was at the elections. He does not talk about it.') },
    { text: ['Mina kahe jääkonari vahel', 'Me between two patches of ice'], reply: hilja('Liivakast on väravas. Ära häbene.', 'There is a box of sand at the gate. Do not be proud.') },
  ] },
  { asks: ['Tikk-takk lööja, must härg puhuja. Kes need on?', 'One goes tick-tock, and a black ox does the blowing. Who are they?'], answers: [
    { text: ['Sepp ja lõõts', 'The smith and the bellows'], reply: hilja('Õige! Härg tänab. Sepp ka.', 'Right! The ox says thank you. So does the smith.') },
    { text: ['Seinakell ja tuuletõmbus', 'The wall clock and a draught'], reply: hilja('Ka õige. Nii elatakse terve talv.', 'Right as well. That is how one gets through a winter.') },
    { text: ['Minu auto hommikul', 'My car in the morning'], reply: hilja('Too ta siia. Löön korra, siis vaatame.', 'Bring it here. I shall hit it once, and then we shall see.') },
  ] },
];
