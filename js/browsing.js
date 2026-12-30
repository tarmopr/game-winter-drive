import * as THREE from 'three';

const TAP_MOVES_AT_MOST = 12;

// Going through things one by one, in the boot or at a counter. A place says which there are, and how each is described.
export class Browsing {
  constructor(village) {
    this.village = village;
    this.ray = new THREE.Raycaster();
    this.listenForTaps(village.canvas);
  }

  listenForTaps(canvas) {
    let from = null;
    canvas.addEventListener('pointerdown', ({ clientX, clientY }) => { from = this.isBrowsing ? [clientX, clientY] : null; });
    canvas.addEventListener('pointerup', ({ clientX, clientY }) => {
      if (!from || !this.isBrowsing || Math.hypot(clientX - from[0], clientY - from[1]) > TAP_MOVES_AT_MOST) return;
      const { left, top, width, height } = canvas.getBoundingClientRect();
      this.ray.setFromCamera(new THREE.Vector2((clientX - left) / width * 2 - 1, 1 - (clientY - top) / height * 2), this.village.camera);
      const id = this.room.touchedBy(this.ray.ray);
      if (id) this.lookAt(id);
    });
  }

  get isBrowsing() {
    return this.village.thingsCard.host === this;
  }

  beginBrowsing(id) {
    this.village.thingsCard.open(this, this.leaves);
    this.chosen = null;
    this.lookAt(id);
  }

  step(direction) {
    const { stock } = this;
    this.lookAt(stock[(stock.indexOf(this.chosen) + direction + stock.length) % stock.length]);
  }

  lookAt(id) {
    if (id !== this.chosen) this.village.sound.card();
    this.chosen = id;
    this.room.pickUp(id);
    this.describe();
  }

  describe() {
    this.village.thingsCard.show({ ...this.about(this.chosen), isAlone: this.stock.length < 2 });
  }

  press(code) {
    if (!this.isBrowsing) return false;
    const { thingsCard } = this.village;
    if (code === 'ArrowLeft' || code === 'KeyA') this.step(-1);
    else if (code === 'ArrowRight' || code === 'KeyD') this.step(1);
    else if (code === 'ArrowUp' || code === 'KeyW') thingsCard.move(-1);
    else if (code === 'ArrowDown' || code === 'KeyS') thingsCard.move(1);
    else if (code === 'Enter' || code === 'Space') thingsCard.move(0);
    else if (code === 'Escape' || code === this.key) this.goOut();
    else return false;
    return true;
  }

  hurry() {}
}
