const panel = document.getElementById('choice');

// Up to three answers to pick from, by finger, mouse, number key or the pad's directions.
export class Choice {
  constructor() {
    this.answers = [];
    panel.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      button.blur();
      this.pick([...panel.children].indexOf(button));
    });
  }

  get isOpen() {
    return this.answers.length > 0;
  }

  ask(answers, onPick) {
    this.answers = answers;
    this.onPick = onPick;
    panel.replaceChildren(...answers.map(([estonian, english], i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.innerHTML = `<kbd>${i + 1}</kbd><span><b lang="et"></b><small></small></span>`;
      button.querySelector('b').textContent = estonian;
      button.querySelector('small').textContent = english;
      return button;
    }));
    panel.classList.add('on');
  }

  pick(index) {
    if (!this.answers[index]) return;
    const { onPick } = this;
    this.close();
    onPick(index);
  }

  close() {
    this.answers = [];
    panel.classList.remove('on');
  }
}
