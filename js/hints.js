const HELPS_NEARBY_AFTER = 110;
const HELPS_ANYWHERE_AFTER = 240;
const STAYS = 7;
const DRIVING_FASTER_THAN = 1;

// Says a hint from Muri's list aloud when nothing new has turned up for a while, each of them once.
export class Hints {
  constructor(village) {
    this.village = village;
    this.told = new Set();
    this.quiet = 0;
    this.discoveries = 0;
  }

  update(dt) {
    const { game, surprises, physics, chauffeur, choice, todo, passenger, mode } = this.village;
    if (!mode.has('hints')) return;
    const discoveries = surprises.found.size + game.delivered.size;
    if (discoveries !== this.discoveries) {
      this.discoveries = discoveries;
      this.quiet = 0;
    }
    const isDriving = Math.hypot(physics.vx, physics.vz) > DRIVING_FASTER_THAN && !chauffeur.isDriving;
    if (!isDriving) return;
    this.quiet += dt;
    if (this.quiet < HELPS_NEARBY_AFTER || game.isTalking || game.race || choice.isOpen) return;

    const useful = todo.unfinished.filter((task) => !this.told.has(task.id) && todo.isPossible(task));
    const suited = useful.find(({ suits }) => suits?.(this.village));
    const task = suited ?? (this.quiet > HELPS_ANYWHERE_AFTER ? useful[0] : null);
    if (!task) return;

    this.told.add(task.id);
    this.quiet = 0;
    passenger.perform('perk');
    game.say(...task.hint, STAYS);
  }
}
