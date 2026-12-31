// Something to choose from, over the start screen or the pause menu.
export class Sheet {
  constructor(root, openers) {
    this.root = root;
    for (const opener of openers) opener.addEventListener('click', () => this.open(opener));
    root.querySelector('.done').addEventListener('click', () => this.close());
  }

  get isOpen() {
    return this.root.classList.contains('on');
  }

  open(opener) {
    this.opener = opener;
    this.root.classList.add('on');
    document.body.classList.add('at-sheet');
    this.draw();
    [...this.root.querySelectorAll('[aria-pressed=true]')].find((button) => button.checkVisibility()).focus();
  }

  close() {
    this.root.classList.remove('on');
    document.body.classList.remove('at-sheet');
    this.opener.focus();
  }

  // Whoever walks through with the arrow keys stays on the same button.
  fill(list, buttons) {
    const at = [...list.children].indexOf(document.activeElement);
    list.replaceChildren(...buttons);
    list.children[at]?.focus();
  }
}

export function choiceButton({ name, about }, isOn, onPress) {
  const button = Object.assign(document.createElement('button'), { type: 'button' });
  button.setAttribute('aria-pressed', isOn);
  button.append(Object.assign(document.createElement('b'), { textContent: name }), Object.assign(document.createElement('small'), { textContent: about }));
  button.addEventListener('click', onPress);
  return button;
}
