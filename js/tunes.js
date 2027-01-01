const SEMITONES = { c: -9, d: -7, e: -5, f: -4, g: -2, a: 0, b: 2 };
const CHORDS = { D: ['d3', 'f#4', 'a4'], A: ['a2', 'e4', 'g4'], G: ['g2', 'd4', 'b3'], C: ['c3', 'e4', 'g3'], Am: ['a2', 'e4', 'c4'], F: ['f2', 'c4', 'a3'], Bb: ['b&2', 'd4', 'b&3'], Gm: ['g2', 'd4', 'b&3'], Dm: ['d3', 'a3', 'f4'], E: ['e2', 'b3', 'g#4'] };

// "." holds the note before it and "-" is a rest. A "&" lowers a note by half a tone.
export const KANNEL_WALTZ = {
  title: ['Õhtu Härmakülas', 'An evening in Härmaküla'], instrument: 'kannel', beat: 0.37, repeats: 2,
  melody: 'd5 f#5 a5 | b5 a5 f#5 | g5 e5 g5 | f#5 . . | e5 g5 b5 | a5 g5 e5 | f#5 d5 e5 | d5 . . | a5 . f#5 | g5 . e5 | f#5 . d5 | e5 . a4 | d5 f#5 a5 | b5 g5 e5 | f#5 e5 c#5 | d5 . .',
  chords: 'D D A D A A D D D A D A D G A D',
};
export const MURI_POLKA = {
  title: ['Muri polka', "Muri's polka"], instrument: 'accordion', beat: 0.205, repeats: 2,
  melody: 'g4 b4 d5 b4 | c5 e5 d5 - | b4 d5 g5 d5 | e5 d5 b4 - | c5 c5 e5 c5 | b4 b4 d5 b4 | a4 c5 b4 a4 | g4 b4 g4 - | d5 g5 g5 f#5 | e5 g5 d5 - | c5 e5 e5 d5 | b4 d5 g4 - | d5 g5 g5 f#5 | e5 a5 g5 e5 | d5 c5 a4 f#4 | g4 g4 g4 -',
  chords: 'G C G G C G D G G C C G G Am D G',
};
export const BARN_WALTZ = {
  title: ['Labajalg kahele saapale', 'A waltz for two boots'], instrument: 'accordion', beat: 0.33, repeats: 2,
  melody: 'f4 a4 c5 | d5 . c5 | b&4 g4 b&4 | a4 . . | g4 b&4 d5 | c5 . a4 | g4 a4 e4 | f4 . . | c5 . a5 | g5 f5 d5 | b&4 . g5 | f5 e5 c5 | a4 c5 f5 | d5 b&4 g4 | a4 g4 e4 | f4 . .',
  chords: 'F Bb Gm F Gm F C F F Bb Gm C F Bb C F',
};

export const SLOW_SNOW = {
  title: ['Lumi ei kiirusta', 'The snow is in no hurry'], instrument: 'kannel', beat: 0.55, repeats: 2,
  melody: 'e5 . g5 | a5 . g5 | e5 . d5 | c5 . . | d5 . e5 | g5 . e5 | d5 . . | d5 . - | e5 . g5 | c6 . b5 | a5 . g5 | e5 . . | f5 . e5 | d5 . g4 | c5 . . | c5 . -',
  chords: 'C F C C G C G G C Am F C F G C C',
};
export const OWL_WALTZ = {
  title: ['Öökulli valss', "The owl's waltz"], instrument: 'kannel', beat: 0.48, repeats: 2,
  melody: 'a4 . e5 | d5 . c5 | b4 . d5 | c5 . a4 | f4 . a4 | c5 . b4 | a4 . g#4 | a4 . . | c5 . e5 | a5 . g5 | f5 . d5 | e5 . . | d5 . f5 | e5 . c5 | b4 . g#4 | a4 . .',
  chords: 'Am Dm G Am F F E Am C Am Dm C Dm Am E Am',
};
export const SNOW_TANGO = {
  title: ['Lumitango', 'Snow tango'], instrument: 'tango', beat: 0.25, repeats: 2,
  melody: 'd5 . . c#5 d5 . f5 . | e5 . . d5 c5 . . . | b&4 . . a4 b&4 . d5 . | a4 . . . . . - - | g4 . . a4 b&4 . d5 . | c5 . . b&4 a4 . f4 . | e4 . . f4 g4 . c#5 . | d5 . . . . . - -',
  chords: 'Dm C Gm Dm Gm F A Dm',
};
export const OTHER_TANGO = {
  title: ['Se toinen tango', 'The other tango'], instrument: 'tango', beat: 0.24, repeats: 2,
  melody: 'e5 . e5 f5 e5 . c5 . | d5 . . c5 b4 . . . | d5 . d5 e5 d5 . b4 . | c5 . . b4 a4 . . . | a5 . . g5 f5 . e5 . | d5 . f5 . e5 . . . | d5 . c5 . b4 . g#4 . | a4 . . . . . - -',
  chords: 'Am G G Am F C E Am',
};

const FIDDLE_REINLENDER = {
  title: ['Viiul ja lumelabidas', 'Fiddle and snow shovel'], instrument: 'fiddle', beat: 0.225, repeats: 2,
  melody: 'a4 . c5 e5 | d5 c5 b4 . | g4 . b4 d5 | c5 b4 a4 . | a4 c5 e5 a5 | g5 e5 d5 e5 | d5 b4 g4 b4 | a4 . a4 - | e5 . e5 a5 | g5 e5 c5 . | d5 . d5 g5 | e5 d5 c5 . | f5 . e5 d5 | c5 d5 e5 c5 | b4 c5 b4 g#4 | a4 . a4 -',
  chords: 'Am G G Am Am C G Am Am C G C F Am E Am',
};
const JAW_HARP = {
  title: ['Parmupill külma käes', 'Jaw harp in the cold'], instrument: 'jawHarp', beat: 0.185, repeats: 4,
  melody: 'd5 . f#5 a5 | f#5 e5 d5 . | d5 . f#5 a5 | d6 . a5 . | a5 a5 f#5 a5 | f#5 e5 f#5 . | e5 . f#5 e5 | d5 . d5 .',
  chords: 'D D D D D D D D',
};
const CHOIR_PRACTICE = {
  title: ['Kooriproov keldris', 'Choir practice in the cellar'], instrument: 'humming', beat: 0.60, repeats: 1,
  melody: 'a4 . b&4 | c5 . . | b&4 . a4 | g4 . . | f4 . g4 | a4 . c5 | b&4 . g4 | a4 . . | c5 . d5 | c5 . a4 | b&4 . c5 | b&4 . g4 | a4 . f4 | g4 . e4 | f4 . . | f4 . .',
  chords: 'F F Gm C F F Gm F F F Gm Gm F C F F',
};
const WINTER_DISCO = {
  title: ['Talvedisko 1986', 'Winter disco 1986'], instrument: 'synthesizer', beat: 0.235, repeats: 3,
  melody: 'd5 . d5 f5 . e5 d5 . | c5 . c5 e5 . d5 c5 . | b&4 . b&4 d5 . c5 b&4 . | a4 . c#5 e5 . . . - | a5 . g5 f5 . e5 f5 . | g5 . f5 e5 . d5 e5 . | f5 . e5 d5 . c5 d5 . | c#5 . e5 a5 . . . -',
  chords: 'Dm C Bb A Dm C Bb A',
};
const BAGPIPE_FOR_A_SEAL = {
  title: ['Torupillilugu hülgele', 'A bagpipe tune for a seal'], instrument: 'bagpipe', beat: 0.20, repeats: 2,
  melody: 'd5 . b4 d5 | e5 d5 b4 a4 | g4 a4 b4 d5 | a4 . a4 . | d5 . b4 d5 | e5 d5 b4 a4 | g4 b4 a4 f#4 | g4 . g4 . | b4 d5 g5 d5 | e5 g5 d5 b4 | c5 e5 d5 b4 | a4 . a4 . | b4 d5 g5 d5 | e5 d5 b4 a4 | g4 b4 a4 f#4 | g4 . g4 .',
  chords: 'G G G G G G G G G G G G G G G G',
};

// For seven oven forks and a frog.
export const BOG_POLKA = {
  title: ['Raba polka', 'The bog polka'], instrument: 'accordion', beat: 0.20, repeats: 2,
  melody: 'a4 a4 c5 e5 | d5 c5 a4 - | g4 g4 b4 d5 | c5 b4 a4 - | a4 c5 e5 a5 | g5 e5 c5 - | d5 d5 b4 g4 | a4 e4 a4 - | e5 a5 g5 e5 | d5 e5 c5 - | d5 g5 e5 d5 | b4 c5 a4 - | c5 e5 d5 c5 | b4 d5 g4 - | a4 c5 b4 g#4 | a4 e4 a4 -',
  chords: 'Am Am G Am Am C G Am Am C G Am C G E Am',
};

// For two legs without anybody in them.
export const LONG_JOHNS_POLKA = {
  title: ['Aluspükste polka', 'The long johns polka'], instrument: 'accordion', beat: 0.19, repeats: 1,
  melody: 'd5 d5 b4 d5 | g5 - f#5 - | e5 e5 c5 e5 | d5 - - - | c5 c5 a4 c5 | b4 - d5 - | a4 b4 c5 f#4 | g4 - d4 - | g5 f#5 e5 d5 | e5 - c5 - | f#5 e5 d5 c5 | d5 - b4 - | c5 e5 a4 c5 | b4 d5 g4 b4 | a4 d5 f#4 a4 | g4 - g5 -',
  chords: 'G G C G D G D G C C D G Am G D G',
};

// For two couples with three people in them. Its bars are told apart by ear, because somebody has to dance to them.
export const POLKA_FOR_A_PAIR_AND_A_HALF = {
  title: ['Pooleteise paari polka', 'A polka for a pair and a half'], instrument: 'accordion', beat: 0.30, repeats: 1,
  melody: 'g5 e5 c5 e5 | g5 a5 g5 - | f5 d5 b4 d5 | f5 g5 f5 - | e5 c5 g4 c5 | f5 a5 g5 f5 | e5 d5 c5 b4 | c5 c5 c5 - | a5 a5 f5 a5 | g5 . e5 c5 | f5 f5 d5 f5 | e5 . c5 - | c5 e5 g5 e5 | a5 f5 c6 a5 | g5 e5 d5 b4 | c5 g4 c5 -',
  chords: 'C C G G C F G C F C G C C F G C',
};

export const TAPES = [
  { find: 'fiddle tape', tune: FIDDLE_REINLENDER, label: [0.62, 0.45, 0.12], says: ['Kassett! „Viiul. Üle mitte lindistada.“', 'A cassette! “Fiddle. Do not record over.”'] },
  { find: 'jaw harp tape', tune: JAW_HARP, label: [0.16, 0.38, 0.20], says: ['Kassett! „Parmupill, 90 minutit.“', 'A cassette! “Jaw harp, 90 minutes.”'] },
  { find: 'choir tape', tune: CHOIR_PRACTICE, label: [0.60, 0.58, 0.52], says: ['Kassett! „Kooriproov. Bassid jäid jälle hiljaks.“', 'A cassette! “Choir practice. The basses were late again.”'] },
  { find: 'disco tape', tune: WINTER_DISCO, label: [0.62, 0.10, 0.34], says: ['Kassett! „Talvedisko 1986. Emale mitte näidata.“', 'A cassette! “Winter disco 1986. Do not show Mum.”'] },
  { find: 'bagpipe tape', tune: BAGPIPE_FOR_A_SEAL, label: [0.15, 0.30, 0.55], says: ['Kassett! „Torupill. Naabrid palusid lõpetada.“', 'A cassette! “Bagpipe. The neighbours asked me to stop.”'] },
];

function frequencyOf(name) {
  const accidental = name.includes('#') ? 1 : name.includes('&') ? -1 : 0;
  return 440 * 2 ** ((SEMITONES[name[0]] + accidental) / 12 + Number(name.at(-1)) - 4);
}

export function barsOf({ melody, chords }) {
  const names = chords.split(' ');
  return melody.split('|').map((bar, i) => {
    const beats = bar.trim().split(/\s+/);
    const notes = beats.flatMap((name, start) => {
      if (name === '.' || name === '-') return [];
      const held = beats.slice(start + 1).findIndex((next) => next !== '.');
      return [{ start, length: 1 + (held < 0 ? beats.length - start - 1 : held), frequency: frequencyOf(name) }];
    });
    return { beats: beats.length, notes, chord: CHORDS[names[i]].map(frequencyOf) };
  });
}

// The tape has been put in the wrong way round.
export function playedBackwards({ melody, chords, ...tune }, title) {
  const turnRound = (bar) => (bar.trim().match(/\S+(?:\s+\.)*/g) ?? []).reverse().join(' ');
  return { ...tune, title, melody: melody.split('|').map(turnRound).reverse().join(' | '), chords: chords.split(' ').reverse().join(' ') };
}

export const secondsOf = (tune) => barsOf(tune).reduce((sum, { beats }) => sum + beats, 0) * tune.beat * tune.repeats;
