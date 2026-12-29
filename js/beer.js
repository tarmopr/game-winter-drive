import * as THREE from 'three';

const HEIGHT = 0.155;
const RADIUS = 0.041;
const FOAM = 0.022;
const DRINKS = {
  beer: { liquid: 0xd07a12, glow: 0x5a2a02, foam: 0xfff4dc, opacity: 0.90 },
  kvass: { liquid: 0x3a1608, glow: 0x140601, foam: 0xd8b98a, opacity: 0.96 },
};

const glassMaterial = new THREE.MeshStandardMaterial({ color: 0x56626a, roughness: 0.05, transparent: true, opacity: 0.15, depthWrite: false, side: THREE.DoubleSide });
const outline = [[0, 0.004], [RADIUS * 0.80, 0.004], [RADIUS * 0.84, 0.012], [RADIUS * 0.90, HEIGHT * 0.45], [RADIUS, HEIGHT]];
const glassShape = new THREE.LatheGeometry([[0, 0], [RADIUS * 0.84, 0], [RADIUS * 0.90, 0.010], [RADIUS * 0.96, HEIGHT * 0.45], [RADIUS * 1.06, HEIGHT], [RADIUS * 1.0, HEIGHT]].map(([r, y]) => new THREE.Vector2(r, y)), 28);

// A half-litre glass. Its level runs from 0 to 1.
export class DrinkGlass {
  constructor(kind = 'beer') {
    this.root = new THREE.Group();
    const { liquid, glow, foam, opacity } = DRINKS[kind];
    this.liquid = new THREE.Mesh(new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r * 0.99, y)), 28), new THREE.MeshStandardMaterial({ color: liquid, emissive: glow, roughness: 0.12, transparent: true, opacity }));
    this.top = new THREE.Mesh(new THREE.CylinderGeometry(RADIUS * 0.97, RADIUS * 0.95, 1, 28), new THREE.MeshStandardMaterial({ color: foam, roughness: 0.9 }));
    const glass = new THREE.Mesh(glassShape, glassMaterial);
    glass.renderOrder = 2;
    this.liquid.renderOrder = 1;
    this.root.add(this.liquid, this.top, glass);
    this.level = 1;
  }

  set level(share) {
    this.share = share;
    const filled = Math.max(0.0001, share * 0.86);
    this.liquid.visible = this.top.visible = share > 0.02;
    this.liquid.scale.set(1, filled, 1);
    const foam = FOAM * Math.min(1, 0.25 + share);
    this.top.scale.set(0.86 + 0.14 * filled, foam, 0.86 + 0.14 * filled);
    this.top.position.y = HEIGHT * filled + foam / 2;
  }

  get level() {
    return this.share;
  }
}
