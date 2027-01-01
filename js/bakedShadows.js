import { bakeMoonShadow, bakeLampShadows } from './lighting.js';

const LAMP_REACH = 24;
const TREES_WITHIN = 42;

// Shadows of everything that stands still. They are drawn once, and again only around a spot where something has gone.
export class BakedShadows {
  constructor(renderer, scene, lights, { moon, lamp }, { movers, trees }) {
    Object.assign(this, { renderer, scene, movers, trees });
    this.standing = new Set(scene.children);
    this.waiting = [];
    this.withoutMovers(() => {
      this.redrawMoon = bakeMoonShadow(renderer, scene, Math.min(moon, renderer.capabilities.maxTextureSize));
      this.redrawLamp = bakeLampShadows(renderer, scene, lights, lamp);
    });
    this.lamps = lights.streetLamps;
  }

  withoutMovers(draw) {
    const hidden = this.scene.children.filter((object) => object.visible && (!this.standing.has(object) || this.movers.includes(object)));
    for (const object of hidden) object.visible = false;
    draw();
    for (const object of hidden) object.visible = true;
  }

  changedAt(point, reach) {
    if (reach) this.waiting.push({ point, reach });
  }

  // One spot a frame, so that a whole fence going down does not hold up the picture.
  update() {
    const spot = this.waiting.shift();
    if (!spot) return;
    const { point, reach } = spot;
    this.trees.gather(point, TREES_WITHIN);
    this.withoutMovers(() => {
      this.redrawMoon(point, reach);
      for (const lamp of this.lamps) if (lamp.position.distanceTo(point) < LAMP_REACH) this.redrawLamp(lamp);
    });
  }
}
