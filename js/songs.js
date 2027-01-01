// Songs in the old way: eight syllables, four stresses, words that begin alike, and no rhyme. The leader sings a line, and the choir sings it after her.
// notes: for each syllable the pitch, as on a piano where 60 is the middle c. chords: what the others sing below it. swell: how loud it is written, from 0 to 1.
export const SYLLABLES = 8;

const TUNE = [
  { notes: [62, 62, 64, 66, 67, 66, 64, 64], chords: 'D D A D G D A A', swell: [0.30, 0.30, 0.40, 0.50, 0.65, 0.55, 0.40, 0.30] },
  { notes: [67, 67, 66, 64, 66, 64, 62, 62], chords: 'G G D A D A D D', swell: [0.20, 0.20, 0.25, 0.25, 0.30, 0.25, 0.15, 0.10] },
  { notes: [69, 69, 71, 69, 67, 66, 64, 66], chords: 'D D G D e D A b', swell: [0.25, 0.30, 0.40, 0.50, 0.60, 0.70, 0.75, 0.75] },
  { notes: [67, 66, 67, 69, 71, 71, 73, 74], chords: 'G D G D G G A D', swell: [0.55, 0.60, 0.70, 0.75, 0.85, 0.90, 0.95, 1.00] },
];

const song = (...lines) => ({ lines: lines.map(([words, english], i) => ({ ...TUNE[i], chords: TUNE[i].chords.split(' '), syllables: words.split(/(?<=-)| /), english })) });

export const SONGS = [
  song(
    ['Üks-teist häält on mei-e koo-ris,', 'Here we stand, eleven voices,'],
    ['üks jäi ko-ju küt-ma ah-ju.', 'one stayed in to keep the stove lit.'],
    ['Lau-lan lä-bi lu-me-sa-ju,', 'Through the snow we send our singing'],
    ['ku-ni koer ka kaa-sa lau-lab!', 'till the dog joins in the chorus!'],
  ),
  song(
    ['Pann on tu-lel, pe-re oo-tab,', 'Pan is hot, the house is waiting,'],
    ['kook on kuld-ne, kõht on tü-hi.', 'cake is golden, belly empty.'],
    ['Kes see sõi mu kuu-ma koo-gi?', 'Who has eaten up my pancake?'],
    ['Koer see sõi ja kii-tis kok-ka!', 'Dog did. And he praised the cooking!'],
  ),
  song(
    ['Koos-o-lek ei kes-ta kau-a,', 'Meetings never last for ever,'],
    ['kes-tab ai-nult ke-va-de-ni.', 'only till the snow is melting.'],
    ['Pro-to-koll on pikk kui põ-der,', 'Minutes longer than a moose is,'],
    ['all-kir-jaks on koe-ra kä-pad!', 'and the dog has signed in pawprints!'],
  ),
];

const CHORDS = { D: [2, 6, 9], G: [7, 11, 2], A: [9, 1, 4], e: [4, 7, 11], b: [11, 2, 6] };
const LOWEST_BASS = 38;

// The next note of a chord under another one.
function below(note, chord) {
  let pitch = note - 2;
  while (!CHORDS[chord].includes(pitch % 12)) pitch--;
  return pitch;
}

function rootOf(chord) {
  let pitch = LOWEST_BASS;
  while (pitch % 12 !== CHORDS[chord][0]) pitch++;
  return pitch;
}

// What each part sings on one syllable.
export function partsAt({ notes, chords }, syllable) {
  const [soprano, chord] = [notes[syllable], chords[syllable]];
  const alto = below(soprano, chord);
  return { soprano, alto, tenor: below(alto, chord), bass: rootOf(chord) };
}
