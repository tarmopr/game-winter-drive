import { bareHand } from './villager.js';
import { FLESH, cardigan, sweater, workShirt } from './wardrobe.js';

const indoors = { hat: 'none', hand: bareHand, mitten: FLESH, length: 0 };

// Neighbours who come to the village hall only to sing. In winter clothes they are in choir.js.
export const SONG_PEOPLE = {
  aino: {
    name: 'Aino', pitch: 196, home: 'kase', scale: [0.95, 0.94, 0.95],
    outfit: {
      ...indoors, cloth: [0.23, 0.050, 0.045], trim: [0.52, 0.46, 0.36], belly: 0.024, wear: cardigan,
      looks: { skin: [0.56, 0.33, 0.24], hair: [0.56, 0.54, 0.51], cut: 'parted', brow: [0.33, 0.29, 0.25], browWeight: 0.65, browLift: 0.005, iris: [0.11, 0.18, 0.24], lips: [0.47, 0.12, 0.10], width: 0.97, jaw: 0.88, nose: 0.92, cheeks: 1.1, smile: 1.5, blush: 0.6 },
    },
  },
  helgi: {
    name: 'Helgi', pitch: 196, home: 'saare', scale: [0.93, 0.95, 0.94],
    outfit: {
      ...indoors, cloth: [0.055, 0.150, 0.095], trim: [0.50, 0.44, 0.34], belly: 0.014, wear: sweater,
      looks: { skin: [0.54, 0.31, 0.23], hair: [0.34, 0.23, 0.13], cut: 'permed', brow: [0.20, 0.13, 0.08], browWeight: 0.8, browLift: 0.006, iris: [0.10, 0.10, 0.05], lips: [0.50, 0.08, 0.09], width: 0.93, jaw: 0.86, nose: 1.2, cheeks: 0.6, smile: 0.9, blush: 0.4 },
    },
  },
  maie: {
    name: 'Maie', pitch: 187, home: 'korterid', scale: [1.0, 0.95, 1.02],
    outfit: {
      ...indoors, cloth: [0.19, 0.090, 0.26], trim: [0.52, 0.49, 0.46], belly: 0.050, wear: cardigan,
      looks: { skin: [0.55, 0.32, 0.235], hair: [0.36, 0.38, 0.47], cut: 'permed', brow: [0.22, 0.20, 0.22], browWeight: 0.7, browLift: 0.004, iris: [0.10, 0.14, 0.20], lips: [0.54, 0.07, 0.11], width: 1.04, jaw: 1.0, nose: 0.95, cheeks: 1.3, smile: 1.4, blush: 0.7 },
    },
  },
  sirje: {
    name: 'Sirje', pitch: 208, home: 'pihla', scale: [0.94, 0.97, 0.94],
    outfit: {
      ...indoors, cloth: [0.085, 0.160, 0.31], trim: [0.58, 0.55, 0.47], belly: 0.010, wear: sweater,
      looks: { skin: [0.57, 0.335, 0.245], hair: [0.54, 0.40, 0.20], cut: 'parted', brow: [0.36, 0.26, 0.14], browWeight: 0.7, browLift: 0.003, iris: [0.10, 0.19, 0.30], lips: [0.50, 0.11, 0.11], width: 0.96, jaw: 0.90, nose: 0.9, cheeks: 0.9, smile: 1.6, blush: 0.5 },
    },
  },
  jaan: {
    name: 'Jaan', pitch: 82, home: 'tamme', scale: [1.08, 1.02, 1.08],
    outfit: {
      ...indoors, cloth: [0.10, 0.12, 0.15], trim: [0.44, 0.42, 0.38], belly: 0.070, wear: sweater,
      looks: { skin: [0.50, 0.265, 0.19], hair: [0.42, 0.40, 0.37], cut: 'thinning', whiskers: 'bushy', whiskerColor: [0.44, 0.42, 0.39], brow: [0.34, 0.32, 0.29], browWeight: 1.4, browLift: 0.001, iris: [0.10, 0.15, 0.18], width: 1.09, jaw: 1.10, nose: 1.3, cheeks: 1.1, smile: 0.9, blush: 0.55 },
    },
  },
  heino: {
    name: 'Heino', pitch: 104, home: 'lepa', scale: [1.05, 0.99, 1.06],
    outfit: {
      ...indoors, cloth: [0.28, 0.19, 0.075], trim: [0.060, 0.045, 0.035], belly: 0.045, wear: workShirt,
      looks: { skin: [0.53, 0.28, 0.20], hair: [0.16, 0.095, 0.050], cut: 'cropped', whiskers: 'full', whiskerColor: [0.20, 0.115, 0.058], brow: [0.12, 0.075, 0.040], browWeight: 1.2, browLift: -0.001, iris: [0.10, 0.075, 0.035], width: 1.05, jaw: 1.05, nose: 1.15, cheeks: 1, smile: 1.2, blush: 0.6 },
    },
  },
  ants: {
    name: 'Ants', pitch: 118, home: 'poldu', scale: [0.96, 1.03, 0.95],
    outfit: {
      ...indoors, cloth: [0.50, 0.47, 0.40], trim: [0.10, 0.20, 0.11], belly: 0.012, wear: cardigan,
      looks: { skin: [0.55, 0.30, 0.215], hair: [0.36, 0.34, 0.31], cut: 'thinning', whiskers: 'moustache', whiskerColor: [0.42, 0.40, 0.36], brow: [0.34, 0.32, 0.29], browWeight: 1.4, width: 0.94, jaw: 1.0, nose: 1.6, cheeks: 0.6, smile: 0.4, blush: 0.6 },
    },
  },
};
