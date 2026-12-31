import { clamp } from './util.js';
import { v3 } from './sculpt.js';

const ALONG = v3(0, 0, 1);
const [way, pole, elbow] = [v3(), v3(), v3()];

// Two joints that take a paw or a hand to where it wants to be, as far as it reaches. Its pieces are drawn along z.
export class Limb {
  constructor(side, pieces, [upper, fore], part, parent) {
    Object.assign(this, { side, lengths: { upper, fore } });
    [this.upper, this.fore, this.end] = pieces.map((figure) => part(figure, v3(), parent));
  }

  show(isShown) {
    for (const piece of [this.upper, this.fore, this.end]) piece.visible = isShown;
  }

  reach(from, to, elbowSide) {
    const { upper, fore } = this.lengths;
    way.subVectors(to, from);
    const length = clamp(way.length(), Math.abs(fore - upper) + 0.03, upper + fore - 0.002);
    way.normalize();
    pole.copy(elbowSide).addScaledVector(way, -way.dot(elbowSide)).normalize();
    const bend = Math.acos((upper ** 2 + length ** 2 - fore ** 2) / (2 * upper * length));
    elbow.copy(from).addScaledVector(way, Math.cos(bend) * upper).addScaledVector(pole, Math.sin(bend) * upper);
    this.upper.position.copy(from);
    this.upper.quaternion.setFromUnitVectors(ALONG, pole.subVectors(elbow, from).normalize());
    this.end.position.copy(from).addScaledVector(way, length);
    this.fore.position.copy(elbow);
    this.fore.quaternion.setFromUnitVectors(ALONG, pole.subVectors(this.end.position, elbow).normalize());
  }
}
