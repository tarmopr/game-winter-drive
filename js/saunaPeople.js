import { bareHand } from './villager.js';
import { bareShin, sheet } from './wardrobe.js';

const ROSY = [0.56, 0.27, 0.195];
const RUDDY = [0.55, 0.225, 0.165];
const FAIR = [0.60, 0.315, 0.235];
const RED = [0.36, 0.035, 0.030];
const BLUE = [0.030, 0.090, 0.30];
const FELT = [0.36, 0.34, 0.30];

const bathing = (skin, linen, stripe, { shoulder = 0, belly = 0.03, looks, ...rest }) => ({
  cloth: skin, trim: skin, mitten: skin, trousers: linen, belly, hand: bareHand, shin: bareShin(skin), wear: sheet({ linen, stripe, shoulder }), looks: { skin, blush: 1.1, ...looks }, ...rest,
});

// The Saturday company of the beach sauna, wrapped in linen as is proper.
export const SAUNA_PEOPLE = {
  kaja: {
    name: 'Kaja', pitch: 212, scale: [0.97, 0.94, 0.98],
    outfit: bathing(ROSY, [0.58, 0.56, 0.50], RED, {
      hat: 'felt', hatColor: FELT, hatBand: RED,
      looks: { hair: [0.24, 0.10, 0.045], cut: 'parted', brow: [0.18, 0.08, 0.04], browWeight: 0.7, browLift: 0.003, iris: [0.10, 0.17, 0.10], lips: [0.50, 0.10, 0.09], width: 0.98, jaw: 0.92, nose: 0.95, cheeks: 1, smile: 1.6 },
    }),
  },
  ants: {
    name: 'Ants', pitch: 90, scale: [0.95, 1.03, 0.94],
    outfit: bathing(RUDDY, [0.50, 0.47, 0.40], [0.10, 0.20, 0.10], {
      shoulder: 0.62, belly: 0.012, hat: 'felt', hatColor: [0.30, 0.25, 0.18], hatBand: [0.06, 0.15, 0.08],
      looks: { hair: [0.36, 0.34, 0.31], cut: 'thinning', whiskers: 'moustache', whiskerColor: [0.42, 0.40, 0.36], brow: [0.34, 0.32, 0.29], browWeight: 1.4, width: 0.94, jaw: 1.0, nose: 1.6, cheeks: 0.6, smile: 0.2 },
    }),
  },
  pekka: {
    name: 'Pekka', pitch: 116, scale: [1.05, 0.99, 1.05],
    outfit: bathing(FAIR, [0.60, 0.60, 0.60], BLUE, {
      belly: 0.065, hat: 'none',
      looks: { hair: [0.52, 0.39, 0.19], cut: 'cropped', brow: [0.42, 0.31, 0.16], browWeight: 0.8, iris: [0.12, 0.25, 0.42], width: 1.08, jaw: 1.12, nose: 1.1, cheeks: 1, smile: 1.1 },
    }),
  },
};
