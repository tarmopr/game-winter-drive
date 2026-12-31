import * as THREE from 'three';
import { villageMaterial } from './lighting.js';
import { textureOf } from './coachwork.js';
import { knit } from './mittenPattern.js';
import { clamp } from './util.js';
import { FairyLights, benchPlace, gardenBench, spruceWreath } from './carOrnaments.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';

const COVER = { halfWidth: 0.985, thickness: 0.014 };
const PIKE_BEHIND_NOSE = 0.23;
const ANTLERS_APART = 0.60;
const ANTLERS_AT = { roof: 1.335, z: 0.10 };
const NOSE_AT = { aboveLamps: 0.037, ahead: 0.09 };
const STITCHES = { across: 78, along: 52, pixels: 12 };
const ANTLER = [0.20, 0.115, 0.055];
const ANTLER_TIP = [0.42, 0.29, 0.17];
const WREATH_AT = { aboveLamps: 0.015, ahead: 0.075, fitsAbovePlate: 0.27, smallest: 0.62, bowHangs: 0.32 };
const NOSE_RED = [0.62, 0.012, 0.010];

const placed = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);

class KnittedCover {
  constructor(figureMaterial) {
    this.geometry = new THREE.PlaneGeometry(1, 1, 40, 30);
    const wool = villageMaterial({ map: textureOf(knit(STITCHES)), roughness: 1, side: THREE.DoubleSide }, { isCar: true, wrap: 0.35, ambient: 1.2 });
    const bobble = new Figure().sculpt(v3(0, 0, 0), ellipsoid(0, 0, 0, 0.034, 0.030, 0.034), [0.78, 0.74, 0.66], { across: 16, down: 12 }).build(figureMaterial);
    this.bobbles = [0, 1, 2, 3].map(() => bobble.clone());
    this.model = new THREE.Group().add(new THREE.Mesh(this.geometry, wool), ...this.bobbles);
  }

  layOver(shape) {
    const { from, to } = shape.bonnet;
    const { position, uv } = this.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      const sideways = u * 2 - 1;
      const z = from + (to - from) * (1 - v);
      const hem = Math.max(Math.abs(sideways) ** 14, (Math.abs(v * 2 - 1)) ** 18);
      const bonnet = shape.deckPoint(z, Math.abs(sideways) * COVER.halfWidth);
      position.setXYZ(i, Math.sign(sideways) * bonnet.x, bonnet.y + COVER.thickness * (1 - 0.8 * hem) + 0.002 * Math.sin(u * 60) * Math.sin(v * 40), z);
    }
    position.needsUpdate = true;
    this.geometry.computeVertexNormals();
    this.geometry.computeBoundingSphere();
    this.bobbles.forEach((bobble, i) => {
      const corner = shape.deckPoint(i < 2 ? from : to, COVER.halfWidth);
      bobble.position.set(corner.x * (i % 2 ? 1 : -1), corner.y + 0.028, corner.z);
    });
  }
}

function antlers(figureMaterial) {
  const figure = new Figure();
  for (const s of [-1, 1]) {
    const at = (out, up, back) => v3(s * (ANTLERS_APART + out), 1.36 + up, 0.10 + back);
    const beam = blend(0.018,
      taperedCapsule(at(0, 0, 0), at(0.05, 0.17, -0.02), 0.021, 0.019),
      taperedCapsule(at(0.05, 0.17, -0.02), at(0.15, 0.36, -0.10), 0.019, 0.015),
      taperedCapsule(at(0.15, 0.36, -0.10), at(0.12, 0.53, -0.12), 0.015, 0.010),
      taperedCapsule(at(0.04, 0.13, -0.02), at(0.03, 0.24, 0.12), 0.015, 0.010),
      taperedCapsule(at(0.09, 0.25, -0.05), at(0.24, 0.33, -0.01), 0.015, 0.010),
      taperedCapsule(at(0.14, 0.35, -0.10), at(0.27, 0.46, -0.14), 0.014, 0.009));
    figure.sculpt(at(0.10, 0.26, -0.03), beam, (p) => mix3(ANTLER, ANTLER_TIP, step01(1.55, 1.85, p.y)), { across: 64, down: 72, reach: 0.6 });
    figure.add(new THREE.BoxGeometry(0.05, 0.022, 0.09), ANTLER, placed(s * 0.612, 1.352, 0.10, 0, 0, -s * 0.35));
  }
  return figure.build(figureMaterial);
}

const redNose = (figureMaterial) => new Figure().sculpt(v3(0, 0, 0), ellipsoid(0, 0, 0, 0.082, 0.078, 0.070), NOSE_RED, { across: 30, down: 22 }).build(figureMaterial);

function goldenPike(environment) {
  const gold = villageMaterial({ color: 0xffb63e, metalness: 1, roughness: 0.24, envMapIntensity: 2.4, envMap: environment }, { isCar: true, ambient: 1.4 });
  const body = blend(0.03, ellipsoid(0, 0, 0, 0.024, 0.032, 0.115), ellipsoid(0, 0.003, 0.125, 0.014, 0.012, 0.050));
  const figure = new Figure()
    .sculpt(v3(0, 0, 0), body, [1, 1, 1], { across: 30, down: 40, reach: 0.4 })
    .add(new THREE.ConeGeometry(0.042, 0.075, 4).scale(0.18, 1, 1), [1, 1, 1], placed(0, 0.004, -0.128, Math.PI / 2))
    .add(new THREE.ConeGeometry(0.028, 0.050, 4).scale(0.2, 1, 1), [1, 1, 1], placed(0, 0.038, -0.065, -0.7))
    .add(new THREE.CylinderGeometry(0.006, 0.010, 0.07, 10), [1, 1, 1], placed(0, -0.050, 0))
    .add(new THREE.CylinderGeometry(0.030, 0.036, 0.012, 20), [1, 1, 1], placed(0, -0.080, 0));
  const pike = figure.build(gold);
  pike.rotation.x = -0.12;
  return pike;
}

export class CarExtras {
  constructor(car, environment) {
    this.car = car;
    const { figure } = car.materials;
    const cover = new KnittedCover(figure);
    const horns = antlers(figure);
    const nose = redNose(figure);
    const wreath = spruceWreath(car.bodywork);
    const bench = gardenBench(car.bodywork);
    this.lights = new FairyLights();
    this.models = { cover: [cover.model], antlers: [horns, nose], pike: [goldenPike(environment)], wreath: [wreath], spoiler: [bench] };
    this.everything = [...Object.values(this.models).flat(), this.lights.model];
    for (const model of this.everything) model.visible = false;
    car.body.add(...this.everything);
    car.whenChanged(({ shape, lamps, plate }) => {
      const { aside = 0 } = shape;
      cover.layOver(shape);
      cover.model.position.x = aside;
      const { roof, halfWidths } = shape.cabin;
      const crown = shape.crown ?? { y: roof, z: ANTLERS_AT.z, half: halfWidths[1] };
      horns.position.set(aside, crown.y - ANTLERS_AT.roof, crown.z - ANTLERS_AT.z);
      horns.scale.x = (crown.half + 0.055) / ANTLERS_APART;
      const { y: noseY, z: noseZ } = shape.redNoseAt ?? { y: lamps.y + NOSE_AT.aboveLamps, z: shape.nose + NOSE_AT.ahead };
      nose.position.set(aside, noseY, noseZ);
      // On a low nose it is a smaller one and hangs higher, or the bow would cover the number plate.
      const plateY = plate.front?.y ?? 0;
      const size = clamp((lamps.y - plateY) / WREATH_AT.fitsAbovePlate, WREATH_AT.smallest, 1);
      wreath.scale.setScalar(size);
      const { y, z, lean = 0 } = shape.wreathAt ?? { y: Math.max(lamps.y + WREATH_AT.aboveLamps, plateY + WREATH_AT.bowHangs * size), z: shape.nose + WREATH_AT.ahead };
      wreath.position.set(aside, y, z);
      wreath.rotation.x = lean;
      const benchAt = benchPlace(shape);
      bench.position.set(aside, benchAt.y, benchAt.z);
      bench.rotation.y = benchAt.turn;
      this.lights.hangOn(shape);
      const perch = shape.perchAt ?? shape.nose - PIKE_BEHIND_NOSE;
      this.models.pike[0].position.set(aside, shape.deckPoint(perch, 0).y + 0.088 + COVER.thickness, perch);
    });
  }

  wear(worn) {
    for (const [name, models] of Object.entries(this.models)) for (const model of models) model.visible = worn.has(name);
    this.lights.light(worn.has('lights'));
  }
}
