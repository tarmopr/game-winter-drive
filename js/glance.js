import { clamp } from './util.js';

const WHOLE_LOOK = 0.34;

// Looks aside while the scene is dragged, as if a hand turned it.
export class Glance {
  constructor(scene) {
    this.aside = 0;
    scene.addEventListener('pointerdown', (event) => {
      this.from = event.clientX;
      scene.setPointerCapture(event.pointerId);
    });
    scene.addEventListener('pointermove', (event) => {
      if (scene.hasPointerCapture(event.pointerId)) this.aside = clamp((this.from - event.clientX) / (scene.clientWidth * WHOLE_LOOK), -1, 1);
    });
    scene.addEventListener('lostpointercapture', () => { this.aside = 0; });
  }
}
