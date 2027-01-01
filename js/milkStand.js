import { MILK_LORRY } from './yardWords.js';

const FIND = 'milk lorry';
const PORTRAIT = { out: 4.6, aside: 1.6, up: 1.9, at: 1.35, height: 2.6, flash: 6 };

// Three cans have waited here for thirty years, and so has Jaan.
export class MilkStand {
  constructor(scene, village, spots, yards) {
    Object.assign(this, { village, yards });
  }

  reset() {}

  hearHorn({ house, honks, things }) {
    if (honks > 2 || this.yards.isOut(house)) return false;
    const jaan = this.yards.ownerOf(house);
    if (honks === 2) {
      this.yards.tell(jaan, MILK_LORRY.again);
      return true;
    }
    this.village.surprises.blinkPorch(house);
    this.village.sound.clank();
    this.yards.tell(jaan, ...MILK_LORRY.arrives);
    this.yards.discover(FIND, this.yards.portraitOf(things[0], PORTRAIT));
    return true;
  }

  get attraction() {
    return null;
  }

  update() {}
}
