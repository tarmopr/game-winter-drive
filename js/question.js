const STAYS = 60;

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

  // Somebody else may be asking just now, a look into the boot takes the answers away, and a honk the question.
  insist() {
    if (!this.asked) return;
    const { says, answers, onPick } = this.asked;
    if (this.choice.isOpen) {
      if (this.choice.answers === answers && !this.game.isTalking) this.game.say(...says, STAYS);
      return;
    }
    this.game.say(...says, STAYS);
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
