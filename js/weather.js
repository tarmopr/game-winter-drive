import * as THREE from 'three';
import { shared } from './lighting.js';
import { skyEvents } from './sky.js';
import { damp } from './util.js';

const CHANGES_AT = 0.055;
const WISHES_COME_AT = 0.22;
const STAYS_QUIET = 3;
const SETTLED_WITHIN = 0.002;
const AURORA_ON_SNOW = new THREE.Color(0.002, 0.030, 0.013);
const colour = (r, g, b) => new THREE.Color(r, g, b);
const DARK = colour(0, 0, 0);

// Fog and haze are shares of light lost per metre. Flakes are a share of all that the machine can draw.
const CLEAR = {
  haze: 0, fog: 0, overcast: 0, dawn: 0, glow: DARK, flakes: 0.34, flakeSize: 1, drift: new THREE.Vector3(0.35, -1.0, 0.16), gale: 0,
  moon: shared.uMoonColor.value.clone(), up: shared.uSkyUp.value.clone(), side: shared.uSkySide.value.clone(), ground: shared.uGroundBounce.value.clone(),
};
const SNOWFALL = {
  haze: 0.0105, fog: 0, overcast: 1, dawn: 0, glow: DARK, flakes: 1, flakeSize: 2.6, drift: new THREE.Vector3(1.25, -1.55, 0.55), gale: 1,
  moon: colour(0.060, 0.076, 0.110), up: colour(0.058, 0.074, 0.112), side: colour(0.046, 0.057, 0.084), ground: colour(0.040, 0.050, 0.076),
};
const FOG = {
  haze: 0.0022, fog: 0.040, overcast: 0.45, dawn: 0, glow: DARK, flakes: 0.05, flakeSize: 1, drift: new THREE.Vector3(0.06, -0.55, 0.04), gale: -0.6,
  moon: colour(0.085, 0.112, 0.170), up: colour(0.056, 0.076, 0.124), side: colour(0.046, 0.060, 0.094), ground: colour(0.038, 0.050, 0.080),
};
const BLUE_DAWN = {
  haze: 0.0006, fog: 0.004, overcast: 0, dawn: 0.72, glow: colour(0.060, 0.022, 0.014), flakes: 0.10, flakeSize: 1, drift: new THREE.Vector3(0.12, -0.6, 0.08), gale: -0.3,
  moon: colour(0.080, 0.105, 0.160), up: colour(0.150, 0.215, 0.375), side: colour(0.135, 0.170, 0.270), ground: colour(0.110, 0.145, 0.235),
};
const MORNING = {
  ...BLUE_DAWN, fog: 0.002, dawn: 1, glow: colour(0.62, 0.26, 0.09), flakes: 0.06,
  moon: colour(0.036, 0.048, 0.074), up: colour(0.190, 0.262, 0.430), side: colour(0.170, 0.205, 0.315), ground: colour(0.170, 0.205, 0.300),
};

// Midnight strikes after the fourth delivery and wants stars.
const NIGHT = [
  { from: 0, sky: CLEAR },
  { from: 2, sky: SNOWFALL, name: 'snow', lines: [['Laia lund sajab.', 'Snow is coming down in broad flakes.']] },
  { from: 4, sky: CLEAR },
  { from: 5, sky: FOG, name: 'fog', lines: [['Udu nagu hernesupp. Ainult suitsukoot on puudu.', 'Fog like pea soup. Only the smoked pork is missing.']] },
  { from: 7, sky: BLUE_DAWN, name: 'dawn', lines: [['Läheb valgeks. Kell on vist juba üheksa.', 'It is getting light. It must be nine already.'], ['Kella kolmeks on jälle pime.', 'It will be dark again by three.']] },
  { from: 8, sky: MORNING, name: 'dawn' },
];

const BROUGHT = { snow: SNOWFALL, clear: CLEAR };

// The weather follows the round, so a saved night comes back under the same sky.
export class Weather {
  constructor({ game, sound, snowfall, stories, relightReflections }) {
    Object.assign(this, { game, sound, snowfall, stories, relightReflections });
    this.settle();
  }

  get stage() {
    const delivered = this.game.state === 'title' ? 0 : this.game.delivered.size;
    return NIGHT.findLast(({ from }) => delivered >= from);
  }

  get name() {
    return this.stage.name ?? 'clear';
  }

  // For a while it is not up to the round.
  bring(name, seconds) {
    this.brought = { sky: BROUGHT[name], left: seconds };
  }

  settle() {
    this.brought = null;
    const { sky } = this.stage;
    this.now = Object.fromEntries(Object.entries(sky).map(([key, value]) => [key, value.clone?.() ?? value]));
    this.announced = this.stage;
    this.remarks = [];
    this.show();
  }

  update(dt) {
    if (this.brought && (this.brought.left -= dt) < 0) this.brought = null;
    const { sky } = this.brought ?? this.stage;
    const share = damp(0, 1, this.brought ? WISHES_COME_AT : CHANGES_AT, dt);
    for (const [key, wanted] of Object.entries(sky)) {
      if (wanted.clone) this.now[key].lerp(wanted, share);
      else this.now[key] += (wanted - this.now[key]) * (Math.abs(wanted - this.now[key]) < SETTLED_WITHIN * Math.abs(wanted) ? 1 : share);
    }
    this.show();
    this.remark(dt);
  }

  show() {
    const { haze, fog, overcast, dawn, glow, moon, up, side, ground, gale } = this.now;
    shared.uHaze.value = haze + this.stories.eksitaja.haze;
    shared.uFog.value = fog;
    shared.uOvercast.value = overcast;
    shared.uDawn.value = dawn;
    shared.uMoonColor.value.copy(moon);
    shared.uSunriseGlow.value.copy(glow);
    shared.uSkyUp.value.copy(up);
    shared.uSkySide.value.copy(side);
    shared.uGroundBounce.value.copy(ground);
    const aurora = skyEvents.uAurora.value * (1 - overcast) * (1 - dawn);
    shared.uSkyUp.value.r += AURORA_ON_SNOW.r * aurora;
    shared.uSkyUp.value.g += AURORA_ON_SNOW.g * aurora;
    shared.uSkyUp.value.b += AURORA_ON_SNOW.b * aurora;
    this.snowfall.fall(this.now);
    this.sound.gale = gale;
    this.relightReflections(dawn);
  }

  remark(dt) {
    if (this.stage !== this.announced) {
      this.announced = this.stage;
      this.remarks = [...(this.stage.lines ?? [])];
      this.quiet = 0;
    }
    if (!this.remarks.length) return;
    this.quiet = this.game.isTalking ? 0 : this.quiet + dt;
    if (this.quiet < STAYS_QUIET) return;
    this.quiet = 0;
    this.game.say(...this.remarks.shift(), 5);
  }
}
