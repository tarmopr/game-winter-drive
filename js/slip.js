const panel = document.getElementById('slip');
const [picture, clue, note] = panel.children;

// The slip of paper that comes up when something is crossed off or lands in the album.
export class Slip {
  constructor(game) {
    this.game = game;
    this.until = 0;
  }

  get isShown() {
    return this.game.clock < this.until;
  }

  show({ text, remark, isCrossed = false, photo = null, seconds }) {
    if (this.game.mode.isQuiet) return;
    clue.textContent = text;
    note.textContent = remark;
    panel.classList.toggle('crossed', isCrossed);
    this.attach(photo);
    panel.classList.add('on');
    this.until = this.game.clock + seconds;
  }

  attach(photo) {
    picture.hidden = !photo;
    if (photo) picture.src = photo;
  }

  hide() {
    this.until = 0;
    panel.classList.remove('on');
  }

  update() {
    if (!this.isShown) panel.classList.remove('on');
  }
}
