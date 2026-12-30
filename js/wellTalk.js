// What is said at a well, and what comes back out of it.
export const WELL_LINES = {
  invitation: ['Kaevuvinn noogutab, kuigi tuult ei ole. Põhjas keegi ohkab.', 'The well sweep nods, though there is no wind. Something sighs at the bottom.'],
  throwCoin: ['Viska münt, 0.10', 'Throw in a coin, 0.10 €'],
  callDown: ['Hüüa kaevu', 'Call down the well'],
  taste: ['Maitse vett', 'Taste the water'],
  leanOver: ['Kummardun kaevu kohale', 'Lean over the well'],
  leaveBe: ['Jäta rahule', 'Leave it be'],
  noCoin: ['Rahakott on tühi. Viskad kaevu nööbi.', 'Your purse is empty. You throw in a button instead.'],
  button: ['Nööp! Seda mul veel ei olnud. Raha viskavad kõik.', 'A button! I did not have one of those. Everybody throws money.'],
  greeting: ['Kes seal koputab? Ah, sina. Mina olen Näkk. Jah, siin ka.', 'Who is knocking? Oh, you. I am the Näkk. Yes, here as well.'],
  midnightKvass: ['Kali! Jõuluööl muutub kaevuvesi tunniks ajaks paremaks. Hommikul ei usu seda keegi.', 'Kvass! On Christmas night the water in a well turns into something better for an hour. Nobody will believe it in the morning.'],
  honksBack: ['Kaev tuututab vastu. Hilinemisega ja oktav madalamalt.', 'The well honks back. A little late, and an octave lower.'],
};

// In turn, for each coin.
export const GIFTS = [
  { says: ['Aitäh! Siin on kohuke. Kuiv. Ära küsi, kuidas.', 'Thank you! Have a kohuke. It is dry. Do not ask how.'], gives: (purse) => purse.add('kohuke') },
  { says: ['Tahad ennustust? Näen lund. Palju lund.', 'Would you like your fortune told? I see snow. A lot of snow.'] },
  { says: ['Siin on su teine sokk. Pesumasinad käivad ka minu juures.', 'Here is your other sock. The washing machines come to me as well.'] },
  { says: ['Selle eest saad raha tagasi. Ausat klienti ma ei peta.', 'You have change coming. I do not cheat an honest customer.'], gives: (purse) => purse.earn(25, 'change from the well') },
  { says: ['Kolm soovi on otsas. Alles on üks soovitus: talverehvid.', 'I am out of three wishes. I have one suggestion left: winter tyres.'] },
];

export const CALLS = [
  { call: ['Halloo!', 'Hello!'], echo: ['Halloo … halloo …', 'Hello … hello …'], answer: ['Kell on palju. Mine magama.', 'Do you know what time it is? Go to bed.'] },
  { call: ['Kes seal on?', 'Who is there?'], echo: ['Kes seal on … on …', 'Who is there … there …'], answer: ['Mina küsisin enne.', 'I asked first.'] },
  { call: ['Sa oled ainult kaja!', 'You are only an echo!'], echo: ['Ainult kaja … kaja …', 'Only an echo … echo …'], answer: ['Tule siia ja ütle seda mulle näkku!', 'Come here and say that to my face!'], inPerson: true },
  { call: ['Auh!', 'Woof!'], echo: ['Auh … auh …', 'Woof … woof …'], answer: ['Näu.', 'Meow.'] },
];
