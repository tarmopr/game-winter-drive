// What it takes to bring something down, in joules. A car has half its weight times its speed squared.
// Trunks after Dorren and Berger, who broke trees with boulders: the thickness counts more than twice over.
export const trunkStrength = (centimetres, toughness = 1) => toughness * 38.7 * centimetres ** 2.31;

const SPRUCE = 0.9;
const APPLE = 1.3;

export const strengthOfSpruce = (scale) => trunkStrength(10 * scale, SPRUCE);
export const strengthOfAppleTree = (scale) => trunkStrength(11 * scale, APPLE);

export const STRENGTHS = {
  marker: 120,
  snowman: 260,
  mailbox: 900,
  fence: 1700,
  // Only the stones on top. What they lay on stays, and stops the car.
  stoneWall: 16000,
  shelter: 3200,
  woodpile: 5000,
  swing: 2600,
  sign: 1900,
  bench: 2300,
  // An old dry pole, weaker than a living tree of the same thickness.
  pole: 60000,
};
