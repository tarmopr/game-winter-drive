import * as THREE from 'three';
import { clamp, lerp, smoothstep } from './util.js';
import { AT_EASE } from './villager.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const TAKES = 3.5;
const DOOR = { opens: [0, 0.75], shuts: [2.72, 3.24] };
const TURNS = [0.45, 1.35];
const RISES = [1.15, 2.15];
const STEPS_ASIDE = [2.05, 2.75];
const LEANS = 0.62;
const FEET = [{ side: 1, lifts: [0.55, 1.20] }, { side: -1, lifts: [0.80, 1.45] }];
const [FEET_APART, PEDALS, OVER_THE_SILL] = [0.095, { y: 0.36, z: 0.62 }, 0.20];
const FEET_LET_GO_AT = 2.1;
const ORDINARY_HALF_WIDTH = 0.775;

const LETS_GO_BEFORE = 0.12;
const RESTS_ON_KNEE = { forward: 0.50, out: 0.06, bend: 0.45 };
const HOLDS_FRAME = { forward: 0.9, out: 0.35, bend: 0.7 };

// Sideways out of the driver's door, on a car as wide as it is.
// angle: how far the door opens. turns: how far one turns to get out. edge, upright and clear: where one sits, stands up and steps aside to.
// Without a door one climbs: up is how much higher the edge is than the seat, and over how much higher still one gets on the way there.
function besideTheSeat({ seats: { ahead }, shape }) {
  const wider = shape.plan.halfWidth - ORDINARY_HALF_WIDTH;
  const place = (x, z) => ({ x: x + wider, z: z + ahead });
  return { angle: 1.18, turns: Math.PI / 2, edge: { ...place(0.50, 0), up: 0, over: 0 }, upright: place(1.16, 0.02), clear: place(1.32, -0.70) };
}

const during = ([from, to], t) => smoothstep(from, to, t);

// How somebody gets out of the driver's seat, as a film that is also shown backwards. All places are those of the coach.
export class Boarding {
  constructor(model, person) {
    Object.assign(this, { model, person });
    const { x, y, z } = person.root.position;
    this.seat = { x, y, z, size: person.root.scale.x };
    this.ground = -model.coachRoot.position.y;
    this.doorway = model.car.doorway ?? besideTheSeat(model.car);
  }

  get hasDoor() {
    return this.doorway.angle > 0;
  }

  // Where one stands once the door is shut.
  get beside() {
    const { x, z } = this.doorway.clear;
    return this.model.coachRoot.localToWorld(v3(x, this.ground, z));
  }

  get behindCar() {
    const { shape } = this.model.car;
    return this.model.coachRoot.localToWorld(v3(this.doorway.clear.x, this.ground, shape.tail - 0.55));
  }

  get heading() {
    return this.model.root.rotation.y;
  }

  show(t, dt) {
    const { seat, ground, person, doorway: { angle, turns, edge, upright, clear } } = this;
    for (const { hip } of person.legs) hip.visible = true;
    const [turned, risen, aside] = [TURNS, RISES, STEPS_ASIDE].map((span) => during(span, t));
    this.model.openDoor(angle * during(DOOR.opens, t) * (1 - during(DOOR.shuts, t)));

    const out = during([RISES[0] - 0.05, RISES[1] - 0.25], t);
    const alongCoach = (axis) => lerp(lerp(lerp(seat[axis], edge[axis], turned), upright[axis], out), clear[axis], aside);
    const sitsAt = seat.y + edge.up * turned + edge.over * Math.sin(Math.PI * turned);
    person.placeAt(alongCoach('x'), lerp(sitsAt, ground, risen), alongCoach('z'), turns * turned * (1 - aside));
    person.root.scale.setScalar(lerp(seat.size, 1, risen));

    const bow = Math.sin(Math.PI * clamp((t - TURNS[0]) / (RISES[1] - TURNS[0]), 0, 1));
    const isShutting = this.hasDoor && t > DOOR.shuts[0] - 0.35 && t < DOOR.shuts[1] - LETS_GO_BEFORE;
    const isMoving = t > TURNS[0] && t < RISES[1];
    person.wanted = { sit: 1 - risen, lean: 0.02 + LEANS * bow, nod: 0.2 * bow, arms: isShutting ? [AT_EASE.arms[0], person.reachFor(1, this.model.door.corner)] : isMoving ? [RESTS_ON_KNEE, HOLDS_FRAME] : AT_EASE.arms };
    Object.assign(person.now, { sit: person.wanted.sit, lean: person.wanted.lean });
    person.update(dt, aside > 0 && aside < 1 ? 1 : 0);
    if (t < FEET_LET_GO_AT) this.plantFeet(t);
  }

  // One foot after the other, over the sill and down into the snow.
  plantFeet(t) {
    const { person, seat, ground, doorway: { turns, upright, stepsOver = OVER_THE_SILL }, model: { car, coachRoot } } = this;
    person.root.updateWorldMatrix(true, true);
    FEET.forEach(({ side, lifts }, i) => {
      const moved = during(lifts, t);
      const lift = stepsOver * Math.sin(Math.PI * moved);
      const [aside, along] = [side * FEET_APART * Math.cos(turns), -side * FEET_APART * Math.sin(turns)];
      const target = v3(lerp(seat.x + side * FEET_APART, upright.x + aside, moved), lerp(PEDALS.y, ground + 0.02, moved) + lift, lerp(PEDALS.z + car.seats.ahead, upright.z + along, moved));
      person.stepOn(i, coachRoot.localToWorld(target));
    });
  }
}
