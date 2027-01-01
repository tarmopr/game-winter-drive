import * as THREE from 'three';
import { houses } from './layout.js';
import { villageMaterial } from './lighting.js';
import { Figure } from './sculpt.js';

const [BLACK, GOLD] = [[0.018, 0.020, 0.024], [0.66, 0.45, 0.13]];
const DIAL = { radius: 0.84, y: 8.74, thick: 0.05 };
const SIZE = 0.87;
const TOWER = { z: 9.2, half: 2.4 };
// The fourth side looks at the roof.
const TURNS = [0, Math.PI / 2, -Math.PI / 2];
const HOUR_HAND = { length: 0.44, tail: 0.14, width: 0.100, layer: 0.074 };
const MINUTE_HAND = { length: 0.68, tail: 0.18, width: 0.066, layer: 0.092 };

const church = houses.find(({ type }) => type === 'church');

// A flat blade with a point.
function hand({ length, tail, width, layer }) {
  const outline = [[-width * 0.35, -tail], [width * 0.35, -tail], [width * 0.5, length * 0.7], [0, length], [-width * 0.5, length * 0.7]];
  return new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)))).translate(0, 0, layer);
}

function face() {
  const { radius, thick } = DIAL;
  const figure = new Figure()
    .add(new THREE.CylinderGeometry(radius, radius, thick, 48).rotateX(Math.PI / 2).translate(0, 0, thick / 2), BLACK)
    .add(new THREE.TorusGeometry(radius, 0.036, 6, 48).translate(0, 0, thick), GOLD);
  for (let hour = 0; hour < 12; hour++) {
    const [width, height] = hour % 3 ? [0.042, 0.13] : [0.080, 0.20];
    figure.add(new THREE.BoxGeometry(width, height, 0.012).translate(0, radius - 0.075 - height / 2, thick + 0.006), GOLD, new THREE.Matrix4().makeRotationZ((-hour / 6) * Math.PI));
  }
  return figure.add(hand(HOUR_HAND), GOLD).add(hand(MINUTE_HAND), GOLD)
    .add(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 14).rotateX(Math.PI / 2).translate(0, 0, 0.105), GOLD);
}

// The hands are told from the rest by the layer they lie in, so that three clocks are drawn in one go.
const turnsHands = /* glsl */ `
{
  bool isHand = length(position.xy) < 0.74;
  float turn = isHand && abs(position.z - ${HOUR_HAND.layer}) < 0.004 ? uHands.x : isHand && abs(position.z - ${MINUTE_HAND.layer}) < 0.004 ? uHands.y : 0.0;
  transformed.xy = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * transformed.xy;
}
`;

// The clock on the tower of the church.
export class ChurchClock {
  constructor(scene, time) {
    this.time = time;
    this.hands = { value: new THREE.Vector2() };
    const material = villageMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.2 }, { wrap: 0.15, uniforms: { uHands: this.hands }, vertexPars: 'uniform vec2 uHands;', vertexPosition: turnsHands });
    this.mesh = new THREE.InstancedMesh(face().build(material).geometry, material, TURNS.length);
    TURNS.forEach((turn, i) => this.mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0, DIAL.y, TOWER.z).multiply(new THREE.Matrix4().makeRotationY(turn)).multiply(new THREE.Matrix4().makeTranslation(0, 0, TOWER.half)).scale(new THREE.Vector3(SIZE, SIZE, 1))));
    this.mesh.position.set(church.x, church.groundY, church.z);
    this.mesh.rotation.y = church.yaw;
    scene.add(this.mesh);
  }

  update() {
    const { shown } = this.time;
    this.hands.value.set(shown / 12, shown).multiplyScalar(Math.PI * 2);
  }
}
