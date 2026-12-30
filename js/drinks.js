// Everything Urmo pours. Strength is in per cent: how much of the way home belongs to Muri depends on it.
export const DRINKS = [
  {
    id: 'pilku', strength: 4.2, cents: 120, name: ['Pilku', 'The Glance'],
    about: ['Pilsner. Heida korraks pilk ja klaas on tühi.', 'A pilsner. One glance, and the glass is empty.'],
    look: { vessel: 'pint', liquid: 0xe0a01c, foam: 0xfff6e2, head: 0.026, opacity: 0.84 }, mat: { paper: '#d9a22b', ink: '#1f3550', emblem: 'eye' },
  },
  {
    id: 'heinaline', strength: 2.2, cents: 80, name: ['Heinaline', 'The Haymaker'],
    about: ['Lahja õlu. Joo, kui palju tahad, niita tuleb ikka.', 'Small beer. Drink all you like, the hay still needs cutting.'],
    look: { vessel: 'pint', liquid: 0xe8bd4a, foam: 0xfffaee, head: 0.016, opacity: 0.74 }, mat: { paper: '#7f9a4a', ink: '#24310f', emblem: 'scythe' },
  },
  {
    id: 'udu', strength: 4.8, cents: 140, name: ['Udu järvel', 'Fog on the Lake'],
    about: ['Nisuõlu. Läbi ei näe, aga teine kallas on kuskil seal.', 'A wheat beer. You cannot see through it, but the far shore is in there somewhere.'],
    look: { vessel: 'tall', liquid: 0xe6b257, foam: 0xffffff, head: 0.034, opacity: 0.97 }, mat: { paper: '#a9bccb', ink: '#21384e', emblem: 'fog' },
  },
  {
    id: 'rukis', strength: 5.0, cents: 140, name: ['Lind rukkis', 'The Bird in the Rye'],
    about: ['Rukkiõlu. Lind karjub terve öö. Sina ka, kui kaks võtad.', 'A rye beer. The bird shouts all night. After two of these, so do you.'],
    look: { vessel: 'pint', liquid: 0xb5661a, foam: 0xf6e4c2, head: 0.024, opacity: 0.90 }, mat: { paper: '#c98b3a', ink: '#3b2110', emblem: 'bird' },
  },
  {
    id: 'kask', strength: 4.6, cents: 130, name: ['Kask ei küsinud', 'The Birch Did Not Ask'],
    about: ['Kasemahlaõlu. Kask andis mahla ja ei küsinud, milleks.', 'Birch sap beer. The birch gave its sap and did not ask what for.'],
    look: { vessel: 'pint', liquid: 0xe9cf7c, foam: 0xffffff, head: 0.018, opacity: 0.70 }, mat: { paper: '#e9e4d4', ink: '#2b332c', emblem: 'birch' },
  },
  {
    id: 'amm', strength: 4.0, cents: 150, name: ['Ämma naeratus', "Mother-in-Law's Smile"],
    about: ['Hapuõlu jõhvikatega. Hapu, aga viisakas.', 'A sour beer with cranberries. Sour, but polite.'],
    look: { vessel: 'goblet', liquid: 0xc23a3a, foam: 0xf7cfcf, head: 0.018, opacity: 0.86 }, mat: { paper: '#b8364a', ink: '#f6e6da', emblem: 'smile' },
  },
  {
    id: 'kadakas', strength: 5.2, cents: 140, name: ['Kadakane jutt', 'A Prickly Remark'],
    about: ['Kadakaõlu. Lõhnab nagu saun. Vihelda sellega ei tohi.', 'Juniper beer. It smells like the sauna. You may not whisk yourself with it.'],
    look: { vessel: 'pint', liquid: 0xb98a24, foam: 0xf7ecc8, head: 0.020, opacity: 0.92 }, mat: { paper: '#3e6b52', ink: '#e9ecd2', emblem: 'juniper' },
  },
  {
    id: 'vaikus', strength: 5.6, cents: 140, name: ['Kalju vaikus', "Kalju's Silence"],
    about: ['Tume õlu. Ei ütle midagi, aga jääb kauaks lauda.', 'A dark beer. It says nothing, but it stays at the table for a long time.'],
    look: { vessel: 'seidel', liquid: 0x4a1f0a, foam: 0xe2c79a, head: 0.026, opacity: 0.97 }, mat: { paper: '#6b4a35', ink: '#f0e2c6', emblem: 'moustache' },
  },
  {
    id: 'suits', strength: 5.8, cents: 150, name: ['Suitsusaun', 'The Smoke Sauna'],
    about: ['Suitsuõlu. Nagu sink, mis käis laval ja jäi rahule.', 'A smoked beer. Like a ham that has been to the sauna and liked it.'],
    look: { vessel: 'seidel', liquid: 0x7a3410, foam: 0xe9d2a8, head: 0.024, opacity: 0.95 }, mat: { paper: '#8d8f8e', ink: '#1d1c1b', emblem: 'sauna' },
  },
  {
    id: 'unistus', strength: 6.2, cents: 190, name: ['Linnamehe unistus', "The Townsman's Dream"],
    about: ['Väga humalane õlu. Lõhnab greibi ja üüri järele.', 'A very hoppy ale. It smells of grapefruit and rent.'],
    look: { vessel: 'goblet', liquid: 0xe08a24, foam: 0xfff0d4, head: 0.022, opacity: 0.95 }, mat: { paper: '#e07b39', ink: '#262b45', emblem: 'town' },
  },
  {
    id: 'palgapaev', strength: 6.6, cents: 170, name: ['Päkapiku palgapäev', "The Elf's Payday"],
    about: ['Jõuluõlu. Piparkook, apelsin ja kerge kahetsus.', 'A Christmas beer. Gingerbread, orange and mild regret.'],
    look: { vessel: 'goblet', liquid: 0x8a2c10, foam: 0xf0d9b0, head: 0.022, opacity: 0.94 }, mat: { paper: '#a8272b', ink: '#f7e7c1', emblem: 'elf' },
  },
  {
    id: 'naaber', strength: 7.4, cents: 160, name: ['Naabri oma', "The Neighbour's Own"],
    about: ['Koduõlu, keetmata ja sogane. Kumb naaber, seda ei räägita.', 'Home beer, unboiled and cloudy. Nobody will say which neighbour.'],
    look: { vessel: 'mug', liquid: 0xd9b25a, foam: 0xf7efd2, head: 0.010, opacity: 0.98 }, mat: { paper: '#4c7fa8', ink: '#f4efe0', emblem: 'house' },
  },
  {
    id: 'oovaht', strength: 8.5, cents: 210, name: ['Öövaht', 'The Night Watchman'],
    about: ['Porter. Nii must, et Urmo vaatab lambiga, kas klaas on täis.', 'A porter. So dark that Urmo needs a lamp to see whether the glass is full.'],
    look: { vessel: 'goblet', liquid: 0x160806, foam: 0xb98a55, head: 0.024, opacity: 0.99 }, mat: { paper: '#1c2436', ink: '#f2c766', emblem: 'lantern' },
  },
  {
    id: 'mesilane', strength: 9.5, cents: 220, name: ['Mesilase puhkus', "The Bee's Holiday"],
    about: ['Mõdu. Mesilane töötas terve suve. Nüüd on sinu kord.', 'Mead. The bee worked all summer. Now it is your turn.'],
    look: { vessel: 'clay', liquid: 0xe0951a, foam: 0xf6dc9a, head: 0, opacity: 0.80 }, mat: { paper: '#e9b93c', ink: '#3a2408', emblem: 'bee' },
  },
  {
    id: 'kraav', strength: 11, cents: 260, name: ['Kolm meest kraavis', 'Three Men in a Ditch'],
    about: ['Odravein, õllede vanaisa. Klaas on kolmele. Neljas hoiab laternat.', 'Barley wine, the grandfather of beers. One glass serves three. The fourth holds the lantern.'],
    look: { vessel: 'goblet', liquid: 0x7d2a0a, foam: 0xe6c591, head: 0.010, opacity: 0.93 }, mat: { paper: '#5a6f8c', ink: '#f3f3ee', emblem: 'hats' },
  },
  {
    id: 'kvass', strength: 0, cents: 40, name: ['Vanaema kali', "Grandmother's Kvass"],
    about: ['Leivast tehtud. Võib juua ja sõita. Vanaema mõõtis üle.', 'Made of bread. You may drink it and drive. Grandmother measured it. Twice.'],
    look: { vessel: 'pint', liquid: 0x3a1608, foam: 0xd8b98a, head: 0.020, opacity: 0.96 }, mat: { paper: '#b98a55', ink: '#3a1f0c', emblem: 'loaf' },
  },
  {
    id: 'mahl', strength: 0, cents: 50, name: ['Kevad pudelis', 'Bottled Spring'],
    about: ['Kasemahl. Maitseb nagu vesi, mis teab midagi.', 'Birch sap. It tastes like water that knows something.'],
    look: { vessel: 'small', liquid: 0xdfe6cf, foam: 0xffffff, head: 0, opacity: 0.42 }, mat: { paper: '#9cc27a', ink: '#1f3a1c', emblem: 'leaf' },
  },
  {
    id: 'morss', strength: 0, cents: 60, name: ['Soo saladus', 'The Secret of the Bog'],
    about: ['Jõhvikajook. Kust marjad korjati, seda soo ei räägi. Leida ka mitte.', 'Cranberry drink. The bog will not say where the berries came from. Neither will Leida.'],
    look: { vessel: 'small', liquid: 0xb3121f, foam: 0xf0a8a0, head: 0, opacity: 0.80 }, mat: { paper: '#efe3cf', ink: '#8c1420', emblem: 'berries' },
  },
  {
    id: 'mote', strength: 0, cents: 100, isForGrownUps: true, name: ['Kaine mõte', 'A Sober Thought'],
    about: ['Alkoholivaba õlu. Nagu õlu, aga homme mäletad.', 'Alcohol-free beer. Just like beer, except that you remember it.'],
    look: { vessel: 'pint', liquid: 0xe4b03a, foam: 0xfffaee, head: 0.022, opacity: 0.78 }, mat: { paper: '#f2ead6', ink: '#2f5f7c', emblem: 'bulb' },
  },
];

// Not on the menu until everything else has been tasted.
export const SECRET_DRINK = {
  id: 'koerakarv', strength: 0, cents: 30, name: ['Koera karv', 'Hair of the Dog'],
  about: ['Muri enda pruulitud. Alkoholivaba, sest keegi peab ju sõitma. Üks karv on sees.', "Muri's own brew. No alcohol, because somebody has to drive. Contains one hair."],
  look: { vessel: 'mug', liquid: 0xb7702a, foam: 0xfff3da, head: 0.022, opacity: 0.94 }, mat: { paper: '#c98d4e', ink: '#24160c', emblem: 'paw' },
};

const byId = new Map([...DRINKS, SECRET_DRINK].map((drink) => [drink.id, drink]));

// A tankard filled before there was a menu holds plain beer.
export const drinkOf = (id) => byId.get(id) ?? DRINKS[0];
export const isStrong = ({ strength }) => strength > 0;
export const isForYoung = (drink) => !isStrong(drink) && !drink.isForGrownUps;
