import { shuffled } from './util.js';

// What somebody learns by paying their own bills. The right answer comes first.
export const QUESTIONS = [
  { asks: ['Võtsid pangast laenu. Mida pank sinult lisaks tagasi tahab?', 'You took out a loan. What does the bank want back on top of it?'], answers: [['Intressi', 'Interest'], ['Viisakat kirja', 'A polite letter'], ['Pastaka', 'Its pen'], ['Kommi', 'Sweets']] },
  { asks: ['Lint tuli kassetist välja. Millega kerid tagasi?', 'The tape has come out of the cassette. What do you wind it back with?'], answers: [['Pliiatsiga', 'A pencil'], ['Laadijaga', 'A charger'], ['Fööniga', 'A hairdryer'], ['Rakendusega', 'An app']] },
  { asks: ['Palgalehel on bruto ja neto. Kumb su kontole jõuab?', 'A payslip says gross and net. Which one reaches your account?'], answers: [['Neto. See väiksem', 'Net. The smaller one'], ['Bruto. See suurem', 'Gross. The bigger one'], ['Mõlemad', 'Both'], ['Kumbki jõuab pühapäeval', 'Either, on Sundays']] },
  { asks: ['Üürid korteri. Mis on tagatisraha?', 'You rent a flat. What is the deposit?'], answers: [['Raha, mida loodad veel näha', 'Money you hope to see again'], ['Naabri taskuraha', "The neighbour's pocket money"], ['Lifti pilet', 'A ticket for the lift'], ['Trahv lõbu eest', 'A fine for having fun']] },
  { asks: ['Mis on kindlustuses omavastutus?', 'In insurance, what is the excess?'], answers: [['See osa, mille maksad ise', 'The part you pay yourself'], ['Liiga palju lund', 'Too much snow'], ['Hea käitumise punkt', 'A point for good behaviour'], ['Teine auto', 'The other car']] },
  { asks: ['Magasid sõbra diivanil. Mis hommikul valutab?', "You slept on a friend's sofa. What hurts in the morning?"], answers: [['Selg. Kolm päeva', 'My back. For three days'], ['Mitte midagi', 'Nothing at all'], ['Diivan', 'The sofa'], ['Kodutöö', 'My homework']] },
  { asks: ['Käendasid sõbra laenu ja sõber kadus. Kes maksab?', "You guaranteed a friend's loan, and the friend is gone. Who pays?"], answers: [['Mina', 'I do'], ['Sõbra ema', "The friend's mum"], ['Kool', 'The school'], ['Jõuluvana', 'Santa']] },
  { asks: ['Kes peab korteriühistu koosolekul kõige pikema kõne?', 'Who speaks longest at the meeting of the flat owners?'], answers: [['See, kellel on katuse asi', 'The one with a matter about the roof'], ['Esimees', 'The chairman'], ['Mitte keegi, seal on lõbus', 'Nobody, it is good fun'], ['Koer', 'The dog']] },
];
const HOW_MANY = 2;

export const AGE_LINES = {
  asks: ['Enne letti väike vormistus. Kas sa kaheksateist oled?', 'A small formality before the bar. Are you eighteen?'],
  doubts: ['Seda ütlevad kõik. Kaks turvaküsimust, audiitor nõuab.', 'They all say that. Two security questions. The auditor insists.'],
  grown: ['Kinnitatud. Seda teab ainult see, kes ise arveid maksab. Rohkem ma ei küsi.', 'Confirmed. Only somebody who pays their own bills knows that. I will not ask again.'],
  wrong: ['Palju õnne, sa oled veel noor! Leti all on kali, kõige külmem külas.', 'Congratulations, you are still young! There is kvass under the bar, the coldest in the village.'],
  honest: ['Aus vastus! Selle eest saad kõige külmema kalja.', 'An honest answer! For that you get the coldest kvass.'],
};
export const AGE_ANSWERS = { yes: ['Olen küll', 'I am'], notYet: ['Veel mitte', 'Not yet'], afterAll: ['Olen ikkagi täiskasvanu', 'I am a grown-up after all'] };

export const securityQuestions = () => shuffled(QUESTIONS).slice(0, HOW_MANY).map(({ asks, answers }) => ({ asks, answers: shuffled(answers.map((text, i) => ({ text, isRight: i === 0 }))) }));
