import { grippingHand } from './villager.js';
import { FLESH, checkedSleeve, leatherApron } from './wardrobe.js';

const [BLUE, PALE] = [[0.105, 0.135, 0.190], [0.215, 0.225, 0.235]];

// Whoever works iron all day has shoulders for it. Her voice never grew to match.
export const SMITHY_PEOPLE = {
  hilja: {
    name: 'Hilja', pitch: 158, scale: [1.09, 1.05, 1.08],
    outfit: {
      hat: 'headscarf', hatColor: [0.42, 0.055, 0.045], hatBand: [0.62, 0.56, 0.46], hair: [0.215, 0.120, 0.055], sleeveShape: checkedSleeve(BLUE, PALE), hand: grippingHand, mitten: FLESH, length: 0, cloth: BLUE, trim: PALE, trousers: [0.060, 0.050, 0.042], belly: 0.030, wear: leatherApron,
      looks: { skin: [0.54, 0.295, 0.205], hair: [0.215, 0.120, 0.055], cut: 'bald', brow: [0.16, 0.095, 0.050], browWeight: 1.05, browLift: 0.002, iris: [0.10, 0.15, 0.17], lips: [0.47, 0.14, 0.11], width: 1.04, jaw: 1.02, nose: 1.02, cheeks: 1.05, smile: 1.5, blush: 0.30 },
    },
  },
};
