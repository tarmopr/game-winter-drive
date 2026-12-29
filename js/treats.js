const DRIVES_ON_AT = 2.5;
const LINE_STAYS = 4.6;

const PLANS = [
  { answer: ['Söön kohe ära', 'Eat it now'], line: ['Magus. Vaikne hetk. Muri vaatab.', 'Sweet. A quiet moment. Muri is watching.'], find: 'kohuke', perform: 'perk', isEaten: true },
  { answer: ['Pool Murile', 'Half for Muri'], line: ['Muri pool kadus enne, kui see anti.', "Muri's half was gone before it was offered."], find: 'shared kohuke', perform: 'joy', isEaten: true },
  { answer: ['Hoian alles', 'Keep it for later'], line: ['Taskusse. Kellelgi võib seda rohkem vaja olla.', 'Into the pocket. Somebody may need it more.'], perform: 'perk', isEaten: false },
];

// What to do with a kohuke once there is one.
export class Treats {
  constructor({ physics, game, sound, surprises, passenger, choice, purse }) {
    Object.assign(this, { car: physics, game, sound, surprises, passenger, choice, purse });
    this.reset();
  }

  reset() {
    this.isUndecided = this.isAsking = false;
  }

  save() {
    return null;
  }

  receive() {
    this.purse.addKohuke();
    this.sound.wrapper();
    this.isUndecided = true;
  }

  update() {
    if (this.isUndecided && !this.game.isTalking && !this.choice.isOpen) this.ask();
    if (!this.isAsking || Math.hypot(this.car.vx, this.car.vz) < DRIVES_ON_AT) return;
    this.isAsking = false;
    this.choice.close();
  }

  ask() {
    this.isUndecided = false;
    this.isAsking = true;
    this.choice.ask(PLANS.map(({ answer }) => answer), (index) => this.settleOn(PLANS[index]));
  }

  settleOn({ line, find, perform, isEaten }) {
    this.isAsking = false;
    if (isEaten) {
      this.purse.takeKohuke();
      this.sound.wrapper();
    }
    if (find) this.surprises.found.add(find);
    this.passenger.perform(perform);
    this.game.say(...line, LINE_STAYS);
  }
}
