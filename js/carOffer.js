const INTO_GARAGE = ['Las ootab garaažis', 'Let it wait in the garage'];
const STAYS_OPEN_FOR = 60;

// Somebody gives their car away and asks at once: drive off in it, or have it brought to the garage.
// says: a line in the voice of the owner. leave: what happens to the one that stands here.
export class CarOffer {
  constructor(village, { id, lines, quoted, says, berth, leave }) {
    Object.assign(this, { village, id, lines, quoted, says, berth, leave, isOpen: false });
  }

  // The car counts as earned before its owner has found the words.
  holdBackNews() {
    this.village.garage.heldBack = this.id;
  }

  // With somebody else's cart on the hook it can only go to the garage.
  make() {
    const { village: { trailer, game, choice, indoors }, lines } = this;
    if (trailer.isHitched) {
      this.sendToGarage();
      return;
    }
    this.isOpen = true;
    game.say(...this.quoted(lines.takeIt), STAYS_OPEN_FOR);
    choice.ask([lines.climbAboard, INTO_GARAGE], (index) => {
      this.isOpen = false;
      if (index === 0) indoors.behindCurtain(lines.behindCurtain, () => this.climbAboard());
      else this.sendToGarage();
    });
  }

  sendToGarage() {
    this.village.garage.heldBack = null;
    this.says(this.lines.bringsIt);
  }

  withdraw() {
    this.village.garage.heldBack = null;
    if (!this.isOpen) return;
    const { choice, game } = this.village;
    this.isOpen = false;
    choice.close();
    game.messageUntil = 0;
  }

  // Whoever drives off without an answer has given one.
  driveOff() {
    this.withdraw();
    this.sendToGarage();
  }

  climbAboard() {
    const { village, id, lines } = this;
    const { x, z, yaw } = this.berth();
    this.leave();
    village.garage.heldBack = null;
    village.garage.handOver(id);
    village.placeCar(x, z, yaw);
    this.says(lines.takesYourCar);
  }
}
