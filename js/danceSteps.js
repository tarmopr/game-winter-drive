// The dance as data. A bar has four steps, two to a beat:
// "<" your left hand on your partner's, ">" your right one, "o" your own two together, "." nothing.
// "~" is a bar in which everybody stands still and the music too, "y" is a bar of your own, "e" repeats it, "w" is a whirl. After "!" the music is over.
export const STEPS_PER_BAR = 4;
const YOUR_BARS = 2;
export const FIGURE_LENGTH = STEPS_PER_BAR * YOUR_BARS;
export const NOTHING = '.';
export const SIGNS = ['<', 'o', '>'];

const WHIRL = 'wwww wwww wwww wwww';
const three = (figure) => [figure, figure, figure].join(' ');

// From one evening to the next the steps change, and the partners stay. beat: how long a step is.
export const ROUNDS = [
  { partner: 'evi', beat: 0.30, steps: [
    `<.>. o... <.>. o... <.>. o.o. <.>. o.o. o.<. o.>. o.<. o.>. ${WHIRL}`,
    `>.<. o... >.<. o... o.o. >.<. o.o. >.<. <.<. >.>. o.o. o... ${WHIRL}`,
    `<.o. >.o. <.o. >.o. <.<. o... >.>. o... <.>. <.>. o.o. o... ${WHIRL}`,
  ] },
  { partner: 'rein', beat: 0.285, steps: [
    `${three('<.>. ooo. <.>. ~~~~')} ${WHIRL}`,
    `${three('o.<. o.>. ooo. ~~~~')} ${WHIRL}`,
    `${three('ooo. <.>. ooo. ~~~~')} ${WHIRL}`,
  ] },
  { partner: 'tiiu', beat: 0.27, steps: [`${three('yyyy yyyy eeee eeee')} ${WHIRL} !o.o. !o.o. !o.o. !o.o.`] },
];

// For whoever keeps Tiiu company when the music is over.
export const ENCORE = { partner: 'tiiu', beat: 0.235, steps: [`<.>. ooo. <.>. ooo. o.<. o.>. <.>. ooo. <>o. <>o. <>o. ooo. ${WHIRL} wwww wwww`] };

const KINDS = { '~': 'silence', y: 'yours', e: 'echo', w: 'whirl' };

export function barsOfDance(steps) {
  return steps.split(' ').map((bar) => {
    const isOver = bar.startsWith('!');
    const signs = isOver ? bar.slice(1) : bar;
    return { kind: isOver ? 'over' : KINDS[signs[0]] ?? 'together', signs: [...signs].map((sign) => (SIGNS.includes(sign) ? sign : NOTHING)) };
  });
}
