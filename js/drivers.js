import { CARS } from './cars.js';
import { SINGERS } from './choir.js';

// One from the garage, with a number plate and perhaps a colour of its own.
function carOf(id, text, paints) {
  const car = CARS.find((candidate) => candidate.id === id);
  return { ...car, paints: paints ?? car.paints, plate: { ...car.plate, text } };
}

// Who else drives about the village: from which house, in what, how fast, and to whom. An errand to one's own house is a drive once round the village.
// setsOutDark: metres driven before the lamps go on. treadsSoftly: how loud they are about doors, from 0 to 1. A line may say how it is said. toOwner: what they say to somebody who drives the very same car.
export const DRIVERS = [
  {
    id: 'ants', name: 'Ants', home: 'poldu', hasSpareCars: true, find: 'three sigulis', pitch: 118, cruises: 9, errands: ['vana', 'nurme', 'kuuse', 'oja'],
    car: carOf('punane', '333 ANT', [0xc9b27a, 0x1f4a2c, 0x1d3f7a]),
    outfit: { cloth: [0.07, 0.11, 0.17], trim: [0.04, 0.06, 0.10], hat: 'beanie', hatColor: [0.30, 0.22, 0.10], hatBand: [0.08, 0.18, 0.34], beard: [0.13, 0.08, 0.05], belly: 0.08 },
    lines: [
      ['See siin on teine. Esimene on kodus, kolmas on igaks juhuks.', 'This is the second one. The first is at home, and the third is just in case.'],
      ['Kolm autot, üks numbrimärk. Keegi ei ole veel kurtnud.', 'Three cars, one number plate. Nobody has complained yet.'],
      ['Kolm autot ja üks juht. Seda viga ma veel parandan.', 'Three cars and one driver. I am still working on that.'],
    ],
    toOwner: ['Näe, neljas!', 'Look, a fourth one!'],
    note: ['Läksin külla. Võti on kolmanda lillepoti all.', 'Gone visiting. The key is under the third flowerpot.'],
  },
  {
    id: 'sirje', name: 'Sirje', home: 'pihla', find: 'namesake', pitch: 208, cruises: 10.5, errands: ['kuuse', 'mae', 'oja'],
    car: carOf('sirje', '112 SRJ', [0x2f7480]),
    outfit: SINGERS.pihla,
    lines: [
      ['Ei, auto sai nime minu järgi. Mitte vastupidi.', 'No, the car was named after me. Not the other way round.'],
      ['Kui sa jõuluvana näed, ütle, et ma olin hea laps. Kiirusest ära räägi.', 'If you see Santa, tell him I have been a good child. Leave out the speeding.'],
      ['Otsin korstnapühkijat. Küsisin juba kahelt lumememmelt.', 'I am looking for the chimney sweep. I have already asked two snowmen.'],
    ],
    toOwner: ['Kaks Sirjet ühel teel! Siin on nüüd kitsas.', 'Two Sirjes on one road! It is getting crowded.'],
    note: ['Jõuluvana! Tulen kohe. Korsten on ummistunud, kasuta ust.', 'Santa! Back soon. The chimney is blocked, use the door.'],
  },
  {
    id: 'heino', name: 'Heino', home: 'lepa', find: 'sleepwalker', pitch: 104, cruises: 7.5, errands: ['korts'], setsOutDark: 70, treadsSoftly: 0.3,
    car: carOf('mossu', '000 ZZZ', [0x2f4a3a]),
    outfit: SINGERS.lepa,
    lines: [
      ['Tasa! Ma magan praegu.', 'Shh! I am asleep right now.', 'eyes shut'],
      ['Tuled panen põlema alles kurvi taga. Naine ärkab valguse peale.', 'I only switch the lights on after the bend. Light wakes my wife.'],
      ['Kui keegi küsib, siis sa nägid mind unes.', 'If anybody asks, you saw me in a dream.'],
    ],
    toOwner: ['Sama auto? Siis said sina ka tulema.', 'The same car? So you got away as well.'],
    note: ['Tasa! Heino magab.', 'Quiet! Heino is asleep.'],
  },
  {
    id: 'helgi', name: 'Helgi', home: 'saare', find: 'night patrol', pitch: 196, cruises: 5.5, errands: ['saare'],
    car: carOf('taatsun', '123 KES', [0x8a8f86]),
    outfit: SINGERS.saare,
    lines: [
      ['Ma ei piilu. Ma sõidan. Aknast on lihtsalt nii vähe näha.', 'I am not spying. I am driving. One simply sees so little from a window.'],
      ['Kass jäi koju. Keegi peab ju telefoni vastu võtma.', 'The cat stayed at home. Somebody has to answer the telephone.'],
      ['Täna on külas kõik korras. Kahju.', 'Everything is in order in the village tonight. What a pity.'],
    ],
    toOwner: ['Kaks ühesugust autot. Kass ajab need nüüd segi.', 'Two cars alike. Now the cat will mix them up.'],
    note: ['Olen ära. Kass näeb kõike.', 'I am out. The cat sees everything.'],
  },
  {
    id: 'ranger', name: 'Metsavaht', home: 'ait', find: 'moose hunt', pitch: 92, cruises: 7, errands: ['metsa', 'soo', 'jarve'],
    car: carOf('metsis', '404 PDR'),
    outfit: { cloth: [0.085, 0.115, 0.055], trim: [0.055, 0.075, 0.040], hat: 'ushanka', hatColor: [0.075, 0.095, 0.050], hatBand: [0.20, 0.15, 0.10], beard: [0.34, 0.32, 0.29], scarf: [[0.33, 0.12, 0.05], [0.11, 0.09, 0.05]] },
    lines: [
      ['Sa põtra ei ole näinud? Suur, pruun, neli jalga.', 'You have not seen a moose? Big, brown, four legs.'],
      ['Läksin jälgi mööda. Kilomeeter hiljem tulid minu enda jäljed vastu.', 'I followed the tracks. After a kilometre I met my own coming back.'],
      ['Kahekümne aastaga olen näinud kolme. Kaks olid kännud.', 'In twenty years I have seen three. Two of them were tree stumps.'],
    ],
    toOwner: ['Minu auto! … Ei, minu oma on siin. Unusta ära.', 'That is my car! … No, mine is here. Forget it.'],
  },
  {
    id: 'maie', name: 'Maie', home: 'korterid', find: 'not a pram', pitch: 187, cruises: 7, errands: ['mae', 'kuuse'],
    car: carOf('mull', '007 KRT', [0xc79a35]),
    outfit: SINGERS.korterid,
    lines: [
      ['See ei ole lapsevanker. Lapsevankril on neli korralikku ratast.', 'It is not a pram. A pram has four proper wheels.'],
      ['Uks on ees. Kui ma sõidan ninaga vastu seina, siis seal ma ka elan.', 'The door is in front. If I park with my nose to a wall, that is where I live.'],
      ['Ta mahub postkastide alla. Majakoosolek lubas, aga ainult suvel.', 'It fits under the letterboxes. The house meeting allowed it, but only in summer.'],
    ],
    toOwner: ['Kaks mulli! Ära liiga lähedale tule, lähevad katki.', 'Two bubbles! Do not come too close, or they will burst.'],
  },
  {
    id: 'rein', name: 'Rein', home: 'lounatalu', find: 'two places', pitch: 101, cruises: 6.5, errands: ['vana', 'metsa'],
    car: carOf('esimees', '002 KOH', [0x08080a]),
    outfit: { cloth: [0.040, 0.040, 0.050], trim: [0.025, 0.025, 0.030], hat: 'ushanka', hatColor: [0.050, 0.038, 0.030], hatBand: [0.11, 0.080, 0.055], beard: [0.28, 0.17, 0.09], belly: 0.10, scarf: [[0.52, 0.49, 0.42], [0.30, 0.045, 0.050]] },
    lines: [
      ['Parkla omanik pargib tasuta. Kahel kohal.', 'The owner of the car park parks for free. On two places.'],
      ['Rentisin selle 1994. aastal pulmaks. Keegi ei ole tagasi küsinud.', 'I hired it for a wedding in 1994. Nobody has asked for it back.'],
      ['Ma keeran ringi. Alustasin eelmisel talvel.', 'I am turning round. I started last winter.'],
    ],
    toOwner: ['Teine esimees? Siis tuleb koosolek.', 'A second chairman? Then there has to be a meeting.'],
    note: ['Olen pulmas. Kelle omas, seda veel ei tea.', 'I am at a wedding. I do not know whose yet.'],
  },
  {
    id: 'linda', name: 'Linda', home: 'kivi', find: 'one seat', pitch: 190, cruises: 11, errands: ['kivi', 'nurme', 'soo'],
    car: carOf('viuh', '003 LPS', [0xb01c14]),
    outfit: { cloth: [0.24, 0.12, 0.20], trim: [0.14, 0.07, 0.12], mitten: [0.50, 0.36, 0.08], hat: 'helmet', hatColor: [0.62, 0.60, 0.55], hatBand: [0.45, 0.05, 0.04], hair: [0.42, 0.24, 0.08], scarf: [[0.55, 0.42, 0.10], [0.24, 0.12, 0.20]] },
    lines: [
      ['Kolm last, üks iste. Selles ongi kogu mõte.', 'Three children, one seat. That is the whole point.'],
      ['Üks ring ümber küla on peaaegu kaks minutit vaikust.', 'Once round the village is nearly two minutes of quiet.'],
      ['Värvi valisid lapsed. Punane pidi kiirem olema.', 'The children chose the colour. They had heard that red is faster.'],
    ],
    toOwner: ['Ära lastele ütle, et neid on kaks!', 'Do not tell the children that there are two of them!'],
    note: ['Läksin korraks vaikust kuulama. Lapsed on Leida juures.', "Gone to listen to the quiet for a bit. The children are at Leida's."],
  },
];
