// One question with its answers. It stays until somebody answers it or drives off.
export class Question {
  constructor({ game, choice }) {
    Object.assign(this, { game, choice, asked: null });
  }

  get isOpen() {
    return this.asked !== null;
  }

  ask(says, answers, onPick) {
    this.asked = { says, answers, onPick };
    this.insist();
  }

  // Somebody else may be asking just now, and a look into the boot takes the answers away.
  insist() {
    if (!this.asked || this.choice.isOpen) return;
    const { says, answers, onPick } = this.asked;
    this.game.say(...says, 60);
    this.choice.ask(answers, (index) => {
      this.asked = null;
      this.game.messageUntil = 0;
      onPick(index);
    });
  }

  withdraw() {
    if (this.asked && this.choice.answers === this.asked.answers) {
      this.choice.close();
      this.game.messageUntil = 0;
    }
    this.asked = null;
  }
}
