// What each neighbour finds in a pocket, in cents, what is said about it, and what goes into the boot.
const TIPS = {
  kuuse: [80, 'and coffee in a jar', 'coffee'],
  kase: [50, 'and wool socks', 'socks'],
  tamme: [20, 'and some advice'],
  saare: [50, 'from the cat'],
  nurme: [50, 'in very old coins'],
  mae: [30, 'and an egg', 'egg'],
  poldu: [40, 'and a spare bolt', 'bolt'],
  korterid: [80, 'from the whole building'],
  oja: [60, 'knotted in a hanky'],
  metsa: [5, 'and a pine cone', 'cone'],
  ranna: [70, 'still warm'],
  lounatalu: [60, 'after parking'],
  jarve: [50, 'that smells of fish'],
  pihla: [40, 'and an apple', 'apple'],
  lepa: [100, 'do not tell his wife'],
  soo: [30, 'slightly damp'],
  kivi: [50, 'from the piggy bank'],
  vana: [6, 'one kroon, good as new', 'kroon'],
  kirik: [0, 'A blessing. No change.'],
};
const WITHHELD = {
  mailbox: 'No tip. It is a mailbox fund now.',
  fence: 'No tip. Planks cost money.',
  appleTree: 'No tip. It was a good tree.',
  hedge: 'No tip. The hedge is watching.',
  stoneWall: 'No tip. Stones are heavy.',
  woodpile: 'No tip. Wood does not stack itself.',
  washing: 'No tip. It was in a shirt pocket.',
  outhouse: 'No tip. You know why.',
  kennel: 'No tip. The dog said no.',
  lilac: 'No tip. Ask again in June.',
  milkStand: 'No tip. Three cans to straighten.',
  swing: 'No tip. It went into the new swing.',
  strawMan: 'No tip. Parking fines.',
  parkingSign: 'No tip. Numbers cost extra.',
};

// A tip for every delivery, unless the car has been through the fence.
export class Tips {
  constructor({ purse, breakables, errands }) {
    Object.assign(this, { purse, breakables, errands });
  }

  give({ id }) {
    const damage = this.breakables.forgiveAt(id);
    const extra = this.errands.collectReward();
    if (damage) {
      this.purse.earn(0, WITHHELD[damage]);
      return;
    }
    const [cents, note, thing] = TIPS[id];
    if (thing) this.purse.add(thing);
    this.purse.earn(cents + extra, note);
  }
}
