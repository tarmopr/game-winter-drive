import * as THREE from 'three';
import { houses, obstacles, groundHeight, roadEdge, nearestRoad } from './layout.js';
import { shared, villageMaterial } from './lighting.js';
import { distanceToObstacle } from './colliders.js';
import { Figure } from './sculpt.js';

const MAST = 6.4;
const FLAG = { width: 2.36, height: 1.5 };
const MOST_SWIRL = 0.9;
const NEAR = 24;
const ANSWERS_WITHIN = 45;
const NOTICED = ['Ants: „Lipp on väljas. Nüüd võib päike ka tõusta.“', '“The flag is out. The sun may rise now too.”'];
const ANSWER = ['Terve küla: „Elagu Eesti!“', 'The whole village: “Long live Estonia!”'];

function mastPlace(house) {
  const { x, z, front, right, length, depth } = house;
  const places = [1, -1].flatMap((side) => [3.4, 4.6, 6].flatMap((out) => [0.5, 0.36, 0.62].map((along) => ({ x: x + front.x * (depth / 2 + out) + right.x * side * length * along, z: z + front.z * (depth / 2 + out) + right.z * side * length * along }))));
  return places.find((at) => roadEdge(at.x, at.z) > 0.9 && obstacles.every((o) => distanceToObstacle(o, at.x, at.z) > 0.5));
}

function flagMaterial() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 4, height: 96 });
  const ctx = canvas.getContext('2d');
  ['#1a7fe0', '#060606', '#f4f4f4'].forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, i * 32, 4, 32);
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const waves = {
    vertexPars: 'uniform float uTime;\nfloat flutter(float u, float t) { return sin(u * 7.5 - t * 5.2) + 0.45 * sin(u * 13.0 - t * 7.9 + 1.3); }',
    vertexPosition: 'transformed.z += flutter(uv.x, uTime + modelMatrix[3].x) * 0.055 * sqrt(uv.x);\ntransformed.y -= 0.20 * uv.x * uv.x + 0.02 * flutter(uv.x, uTime + modelMatrix[3].x + 2.0) * uv.x;',
  };
  return villageMaterial({ map, roughness: 0.85, side: THREE.DoubleSide, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.11 }, {
    wrap: 0.5,
    ...waves, silhouette: waves,
    vertexNormal: 'float slope = (flutter(uv.x + 0.02, uTime + modelMatrix[3].x) - flutter(uv.x - 0.02, uTime + modelMatrix[3].x)) * 2.4 * sqrt(uv.x);\nobjectNormal = normalize(vec3(-slope * 0.62, 0.0, 1.0));',
  });
}

// The wind turns around the houses, so that a driver sees the cloth and not its edge.
function flagHeading(x, z, wind) {
  const { tx, tz } = nearestRoad(x, z);
  const blowing = Math.atan2(wind.z, -wind.x);
  const acrossTheRoad = Math.atan2(tx, tz);
  const turn = acrossTheRoad - blowing;
  const nearestFacing = turn - Math.PI * Math.round(turn / Math.PI);
  return blowing + THREE.MathUtils.clamp(nearestFacing, -MOST_SWIRL, MOST_SWIRL);
}

// On 24 February every yard flies the blue, black and white.
export class FlagDay {
  constructor(scene, { physics, game, sound, surprises, passenger, car }) {
    Object.assign(this, { car: physics, game, sound, surprises, passenger });
    this.root = new THREE.Group();
    const paint = villageMaterial({ vertexColors: true, roughness: 0.6 }, { wrap: 0.1 });
    const cloth = flagMaterial();
    const flag = new THREE.PlaneGeometry(FLAG.width, FLAG.height, 26, 6).translate(FLAG.width / 2, 0, 0);
    const wind = shared.uMoonDirection.value;
    this.masts = houses.filter(({ type }) => type !== 'barn').map(mastPlace).filter(Boolean).map(({ x, z }) => {
      const mast = new THREE.Group();
      mast.position.set(x, groundHeight(x, z) - 0.1, z);
      mast.add(new Figure()
        .add(new THREE.CylinderGeometry(0.032, 0.062, MAST, 10).translate(0, MAST / 2, 0), [0.62, 0.63, 0.65])
        .add(new THREE.SphereGeometry(0.075, 14, 10).translate(0, MAST + 0.05, 0), [0.62, 0.42, 0.10]).build(paint));
      const banner = new THREE.Mesh(flag, cloth);
      banner.position.set(0, MAST - FLAG.height / 2 - 0.12, 0);
      banner.rotation.y = flagHeading(x, z, wind);
      mast.add(banner);
      this.root.add(mast);
      return { x, z, r: 0.09, kind: 'post' };
    });
    this.pennant = new THREE.Group();
    this.pennant.add(new Figure().add(new THREE.CylinderGeometry(0.006, 0.009, 0.86, 6).translate(0, 0.43, 0), [0.6, 0.6, 0.6]).build(paint));
    const small = new THREE.Mesh(flag, cloth);
    small.scale.setScalar(0.25);
    small.position.set(0, 0.66, 0);
    small.rotation.y = 0.95;
    this.pennant.add(small);
    this.pennant.position.set(0.70, 1.22, -0.30);
    scene.add(this.root);
    this.carBody = car.body;
    this.reset();
  }

  reset() {
    this.hasNoticed = false;
    this.saluted = -Infinity;
    this.clock = 0;
    this.carBody.add(this.pennant);
    for (const mast of this.masts) {
      this.car.grid.remove(mast);
      this.car.grid.add(mast);
    }
  }

  save() {
    return { hasNoticed: this.hasNoticed };
  }

  restore({ hasNoticed }) {
    this.hasNoticed = hasNoticed;
  }

  leave() {
    this.pennant.removeFromParent();
    for (const mast of this.masts) this.car.grid.remove(mast);
  }

  nearest() {
    return Math.min(...this.masts.map(({ x, z }) => Math.hypot(x - this.car.x, z - this.car.z)));
  }

  update(dt) {
    this.clock += dt;
    if (this.hasNoticed || this.clock < 14 || this.game.isTalking || this.nearest() > NEAR) return;
    this.hasNoticed = true;
    this.game.say(...NOTICED, 4.8);
  }

  hearHorn() {
    if (this.clock - this.saluted < 20 || this.game.isTalking || this.nearest() > ANSWERS_WITHIN) return false;
    this.saluted = this.clock;
    this.surprises.found.add('flag day');
    this.game.say(...ANSWER, 4.5);
    for (const [i, delay] of [0.5, 0.95, 1.2, 1.65].entries()) this.sound.horn({ delay, strength: 0.8 - i * 0.12, far: true });
    this.sound.bell(1.0, 0.7);
    this.passenger.perform('sing');
    return true;
  }
}
