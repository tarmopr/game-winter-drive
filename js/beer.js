import * as THREE from 'three';
import { VESSELS, radiusAt, rimOf } from './vessels.js';
import { drinkOf } from './drinks.js';
import { paintRound } from './drinkPictures.js';
import { drawMat } from './beerMats.js';

const FULL = 0.86;
const RINGS = 14;
const AROUND = 28;
const GLOWS = 0.35;
const PAINTED = { width: 768, height: 256 };
const UNDER_LAMPS = 0.5;
const MAT = { radius: 0.052, thick: 0.003, pixels: 256, brightness: 0.6 };

const glazed = (colour) => new THREE.Color(colour).multiplyScalar(UNDER_LAMPS);
const point = ([r, y]) => new THREE.Vector2(r, y);
const lathe = (points) => new THREE.LatheGeometry(points.map(point), AROUND);

// Seen edge-on glass is bright, and seen straight through it is hardly there. A foot, a stem and a handle are solid, which the alpha of their vertices tells.
const glassMaterial = new THREE.MeshStandardMaterial({ color: 0xaebfca, vertexColors: true, roughness: 0.12, transparent: true, depthWrite: false, side: THREE.DoubleSide });
glassMaterial.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    float edge = 1.0 - min(1.0, abs(dot(normalize(vViewPosition), normal)));
    diffuseColor.a = mix(0.015 + 0.6 * edge * edge * edge, 0.16 + 0.5 * edge, diffuseColor.a);
    #include <opaque_fragment>`);
};

const SOLID_BELOW = 0.003;
function glassy(shape, solidUpTo) {
  const { position } = shape.attributes;
  const shades = new Float32Array(position.count * 4).fill(1);
  for (let i = 0; i < position.count; i++) shades[i * 4 + 3] = position.getY(i) <= solidUpTo ? 1 : 0;
  shape.setAttribute('color', new THREE.BufferAttribute(shades, 4));
  return new THREE.Mesh(shape, glassMaterial);
}

function clearWall({ outer, inner, handle }) {
  const floor = inner[0][1];
  const wall = glassy(lathe([...outer, ...inner.toReversed(), [0, floor]]), floor - SOLID_BELOW);
  if (handle) wall.add(glassy(handleOf({ outer, handle }), Infinity));
  return wall;
}

function solidWall(vessel) {
  const { outer, inner, body, trim, handle } = vessel;
  const [rim, height] = rimOf(vessel);
  const canvas = Object.assign(document.createElement('canvas'), PAINTED);
  paintRound(canvas, vessel);
  const shape = lathe([[0.0001, 0], ...outer]).rotateY(Math.PI);
  const { position, uv } = shape.attributes;
  for (let i = 0; i < uv.count; i++) uv.setY(i, position.getY(i) / height);
  const map = Object.assign(new THREE.CanvasTexture(canvas), { colorSpace: THREE.SRGBColorSpace, anisotropy: 8 });
  const wall = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ map, color: glazed('#ffffff'), roughness: 0.35 }));
  const lining = new THREE.Mesh(lathe([[0.0001, inner[0][1]], ...inner]), new THREE.MeshStandardMaterial({ color: glazed(body), roughness: 0.4, side: THREE.BackSide }));
  const lip = new THREE.Mesh(new THREE.TorusGeometry(rim - 0.0006, 0.0014, 8, 40).rotateX(Math.PI / 2).translate(0, height, 0), new THREE.MeshStandardMaterial({ color: glazed(trim), roughness: 0.35 }));
  const mug = new THREE.Group().add(wall, lining, lip);
  if (handle) mug.add(new THREE.Mesh(handleOf(vessel), new THREE.MeshStandardMaterial({ color: glazed(body), roughness: 0.35 })));
  return mug;
}

function handleOf({ outer, handle }) {
  const { from, to, reach, thick } = handle;
  const [low, high] = [radiusAt(outer, from), radiusAt(outer, to)];
  const bow = new THREE.CubicBezierCurve3(...[[high - 0.002, to], [high + reach * 1.25, to + 0.004], [low + reach * 1.25, from - 0.002], [low - 0.002, from]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  return new THREE.TubeGeometry(bow, 18, thick, 10);
}

const walls = new Map();
function wallOf(name) {
  if (!walls.has(name)) {
    const vessel = VESSELS[name];
    const wall = vessel.isClear ? clearWall(vessel) : solidWall(vessel);
    if (vessel.isClear) wall.traverse((part) => { part.renderOrder = 2; });
    walls.set(name, wall);
  }
  return walls.get(name).clone();
}

// A glass, a mug or a cup of whatever Urmo pours. Its level runs from 0 to 1.
export class DrinkGlass {
  constructor(id) {
    const { liquid, foam, head, opacity, vessel } = drinkOf(id).look;
    this.root = new THREE.Group();
    this.vessel = VESSELS[vessel];
    this.head = head;
    this.liquid = new THREE.Mesh(new THREE.LatheGeometry(Array.from({ length: RINGS + 1 }, (_, i) => new THREE.Vector2(1, i)), AROUND), new THREE.MeshStandardMaterial({ color: liquid, emissive: new THREE.Color(liquid).multiplyScalar(GLOWS * GLOWS), roughness: 0.12, transparent: true, opacity }));
    this.top = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.985, 1, AROUND), new THREE.MeshStandardMaterial(head ? { color: foam, roughness: 0.9 } : { color: liquid, roughness: 0.08 }));
    this.liquid.renderOrder = 1;
    this.surface = 0;
    this.root.add(this.liquid, this.top, wallOf(vessel));
    this.level = 1;
  }

  set level(share) {
    this.share = share;
    const { inner } = this.vessel;
    const [floor, rim] = [inner[0][1], rimOf(this.vessel)[1]];
    const surface = this.surface = floor + Math.max(0.0005, (rim - floor) * FULL * share);
    this.liquid.visible = this.top.visible = share > 0.02;
    const { position } = this.liquid.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const y = floor + ((surface - floor) * (i % (RINGS + 1))) / RINGS;
      const turn = (Math.floor(i / (RINGS + 1)) / AROUND) * Math.PI * 2;
      const r = radiusAt(inner, y) * 0.99;
      position.setXYZ(i, Math.sin(turn) * r, y, Math.cos(turn) * r);
    }
    position.needsUpdate = true;
    this.liquid.geometry.computeVertexNormals();
    this.liquid.geometry.computeBoundingSphere();
    const foam = Math.max(0.0008, this.head * Math.min(1, 0.25 + share));
    const r = radiusAt(inner, surface + foam) * 0.985;
    this.top.scale.set(r, foam, r);
    this.top.position.y = surface + foam / 2;
  }

  get level() {
    return this.share;
  }
}

// The mat of a drink, to stand it on.
export class BeerMat {
  constructor() {
    const { radius, thick, pixels, brightness } = MAT;
    this.canvas = Object.assign(document.createElement('canvas'), { width: pixels, height: pixels });
    this.picture = Object.assign(new THREE.CanvasTexture(this.canvas), { colorSpace: THREE.SRGBColorSpace, anisotropy: 8 });
    const paper = (map) => new THREE.MeshStandardMaterial({ map, color: new THREE.Color().setScalar(brightness), roughness: 0.9 });
    this.root = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, thick, 40).translate(0, thick / 2, 0).rotateY(Math.PI / 2), [paper(null), paper(this.picture), paper(null)]);
    this.root.receiveShadow = true;
    this.root.visible = false;
  }

  get height() {
    return MAT.thick;
  }

  show(drink) {
    const middle = MAT.pixels / 2;
    this.canvas.getContext('2d').clearRect(0, 0, MAT.pixels, MAT.pixels);
    drawMat(this.canvas.getContext('2d'), drink, middle, middle, middle);
    this.picture.needsUpdate = true;
    this.root.visible = true;
  }
}
