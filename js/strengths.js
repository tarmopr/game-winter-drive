// What it takes to bring something down, in joules. A car has half its weight times its speed squared.
// Trunks after Dorren and Berger, who broke trees with boulders: the thickness counts more than twice over.
export const trunkStrength = (centimetres, toughness = 1) => toughness * 38.7 * centimetres ** 2.31;

const SPRUCE = 0.9;
const APPLE = 1.3;

export const strengthOfSpruce = (scale) => trunkStrength(10 * scale, SPRUCE);
// An old one, and one that was planted a few years ago.
const APPLE_TRUNKS = [20, 7];
export const strengthOfAppleTree = (scale, variant) => trunkStrength(APPLE_TRUNKS[variant] * scale, APPLE);

export const STRENGTHS = {
  marker: 120,
  snowman: 260,
  // Straw, and a stick behind it.
  strawMan: 150,
  parkingSign: 90,
  // Three children stand behind it.
  snowFort: Infinity,
  mailbox: 900,
  fence: 1700,
  // Only the stones on top. What they lay on stays, and stops the car.
  stoneWall: 16000,
  shelter: 3200,
  woodpile: 5000,
  swing: 2600,
  hedge: 3000,
  lilac: 1600,
  washing: 1300,
  kennel: 3600,
  outhouse: 5200,
  // Four logs as thick as a pole.
  milkStand: 90000,
  // Nobody wakes bees in winter.
  hive: Infinity,
  sign: 1900,
  bench: 2300,
  // An old dry pole, weaker than a living tree of the same thickness.
  pole: 60000,
};
