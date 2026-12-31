import { bareHand } from './villager.js';
import { FLESH, cardigan, sweater } from './wardrobe.js';

const indoors = { hat: 'none', hand: bareHand, mitten: FLESH, length: 0 };

// Who runs the raffle at the village hall, and who came to see it.
export const HALL_PEOPLE = {
  milvi: {
    name: 'Milvi', pitch: 192, scale: [0.95, 0.95, 0.96],
    outfit: {
      ...indoors, cloth: [0.075, 0.150, 0.070], trim: [0.55, 0.47, 0.32], trousers: [0.055, 0.050, 0.060], belly: 0.028, wear: cardigan,
      looks: { skin: [0.55, 0.32, 0.24], hair: [0.150, 0.020, 0.030], cut: 'permed', brow: [0.13, 0.045, 0.035], browWeight: 0.75, browLift: 0.004, iris: [0.09, 0.15, 0.10], lips: [0.50, 0.070, 0.075], width: 0.97, jaw: 0.92, nose: 1.0, cheeks: 1, smile: 1.7, blush: 0.6 },
    },
  },
  rein: {
    name: 'Rein', pitch: 101, scale: [1.06, 1.0, 1.08],
    outfit: {
      ...indoors, cloth: [0.040, 0.042, 0.052], trim: [0.58, 0.56, 0.52], trousers: [0.030, 0.030, 0.036], belly: 0.070, wear: cardigan,
      looks: { skin: [0.53, 0.285, 0.20], hair: [0.25, 0.150, 0.080], cut: 'thinning', whiskers: 'full', whiskerColor: [0.27, 0.165, 0.090], brow: [0.21, 0.13, 0.07], browWeight: 1.35, browCalm: 0.002, iris: [0.10, 0.12, 0.15], width: 1.08, jaw: 1.10, nose: 1.25, cheeks: 1, smile: 0.2, blush: 0.5 },
    },
  },
  tiiu: {
    name: 'Tiiu', pitch: 220, scale: [0.93, 0.89, 0.93],
    outfit: {
      ...indoors, cloth: [0.17, 0.19, 0.36], trim: [0.42, 0.41, 0.48], trousers: [0.09, 0.08, 0.13], belly: 0.030, wear: cardigan, hat: 'kerchief', hatColor: [0.44, 0.07, 0.06], hatBand: [0.55, 0.46, 0.36], hair: [0.46, 0.44, 0.42],
      looks: { skin: [0.54, 0.31, 0.225], hair: [0.46, 0.44, 0.42], cut: 'bald', brow: [0.34, 0.31, 0.28], browWeight: 0.7, browLift: 0.005, iris: [0.12, 0.17, 0.22], lips: [0.44, 0.13, 0.11], width: 0.95, jaw: 0.86, nose: 1.15, cheeks: 0.9, smile: 1.4, blush: 0.7 },
    },
  },
  evi: {
    name: 'Evi', pitch: 198, scale: [0.96, 0.96, 0.96],
    outfit: {
      ...indoors, cloth: [0.36, 0.27, 0.11], trim: [0.46, 0.10, 0.07], trousers: [0.12, 0.08, 0.06], belly: 0.018, wear: sweater,
      looks: { skin: [0.56, 0.33, 0.24], hair: [0.22, 0.12, 0.06], cut: 'parted', brow: [0.15, 0.085, 0.045], browWeight: 0.8, browLift: 0.002, iris: [0.10, 0.075, 0.035], lips: [0.48, 0.12, 0.10], width: 0.95, jaw: 0.92, nose: 0.95, cheeks: 0.7, smile: 1.2, blush: 0.6 },
    },
  },
};
