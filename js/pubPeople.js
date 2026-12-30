import { bareHand } from './villager.js';
import { FLESH, folkCostume, cassock, sweater, cardigan, workShirt } from './wardrobe.js';

const WHITE = [0.62, 0.61, 0.58];
const indoors = { hat: 'none', hand: bareHand, mitten: FLESH, length: 0 };

// Everybody in the Church Pub, from behind the bar to the card table.
export const PUB_PEOPLE = {
  urmo: {
    name: 'Urmo', pitch: 104, scale: [1.09, 1.03, 1.06],
    outfit: {
      ...indoors, cloth: WHITE, trim: [0.42, 0.030, 0.030], trousers: [0.030, 0.075, 0.19], wear: folkCostume,
      looks: { skin: FLESH, hair: [0.030, 0.019, 0.013], cut: 'cropped', whiskers: 'trimmed', whiskerColor: [0.060, 0.032, 0.020], iris: [0.11, 0.17, 0.20], browWeight: 1.0, width: 1.07, jaw: 1.12, nose: 1.05, smile: 1.5, blush: 0.35 },
    },
  },
  pastor: {
    name: 'Õpetaja', pitch: 110, scale: [1.05, 1.03, 1.05],
    outfit: {
      ...indoors, cloth: [0.017, 0.017, 0.020], trim: WHITE, trousers: [0.015, 0.015, 0.018], wear: cassock,
      looks: { skin: [0.56, 0.33, 0.245], hair: [0.045, 0.030, 0.022], cut: 'swept', whiskers: 'bushy', whiskerColor: [0.030, 0.021, 0.017], brow: [0.018, 0.012, 0.010], iris: [0.085, 0.040, 0.018], browWeight: 1.45, browLift: -0.001, browCalm: 0.0028, width: 1.09, jaw: 1.12, nose: 1.12, cheeks: 0.9, smile: 1.7, blush: 0.42, lips: [0.46, 0.15, 0.125] },
    },
  },
  kalju: {
    name: 'Kalju', pitch: 86, scale: [1.06, 0.97, 1.08],
    outfit: {
      ...indoors, cloth: [0.075, 0.090, 0.10], trim: [0.52, 0.47, 0.38], belly: 0.055, wear: sweater,
      looks: { skin: [0.51, 0.265, 0.185], hair: [0.33, 0.31, 0.28], cut: 'thinning', whiskers: 'moustache', whiskerColor: [0.36, 0.33, 0.29], brow: [0.30, 0.28, 0.25], browWeight: 1.5, browLift: 0.002, width: 1.06, jaw: 1.12, nose: 1.55, cheeks: 1, smile: -0.4, blush: 0.9 },
    },
  },
  leida: {
    name: 'Leida', pitch: 205, scale: [0.93, 0.93, 0.95],
    outfit: {
      ...indoors, cloth: [0.30, 0.060, 0.065], trim: [0.55, 0.50, 0.43], belly: 0.030, wear: cardigan,
      looks: { skin: [0.54, 0.315, 0.225], hair: [0.50, 0.48, 0.46], cut: 'parted', brow: [0.26, 0.21, 0.17], browWeight: 0.7, browLift: 0.003, iris: [0.10, 0.15, 0.09], lips: [0.45, 0.085, 0.085], width: 0.96, jaw: 0.90, nose: 0.95, cheeks: 0.9, smile: 1.5, blush: 0.7 },
    },
  },
  uno: {
    name: 'Uno', pitch: 96, scale: [1, 1.02, 1],
    outfit: {
      ...indoors, cloth: [0.36, 0.055, 0.045], trim: [0.045, 0.035, 0.035], belly: 0.02, wear: workShirt,
      looks: { skin: [0.48, 0.25, 0.17], hair: [0.26, 0.13, 0.055], cut: 'tousled', whiskers: 'full', whiskerColor: [0.30, 0.135, 0.050], width: 1, nose: 1.2, smile: 0.4, blush: 0.6 },
    },
  },
};
