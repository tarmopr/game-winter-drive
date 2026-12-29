import * as THREE from 'three';
import { CARD, BACK_CELL, EDGE_CELL, cellOf } from './cardFaces.js';
import { smoothstep } from './util.js';

const WIDTH = 0.115;
export const HEIGHT = WIDTH * (CARD.height / CARD.width);
export const THICK = 0.0009;
const ROUNDED = 0.0065;
const FLIES = 0.42;
const PAPER_UNDER_LAMP = 0.26;

const fromTop = ([column, row]) => [column, CARD.rows - 1 - row];

// A thin card: the face turned to +z, the back to -z, and a paper edge.
function cardGeometry() {
  const outline = new THREE.Shape();
  const [w, h, r] = [WIDTH / 2, HEIGHT / 2, ROUNDED];
  outline.moveTo(-w + r, -h).lineTo(w - r, -h).quadraticCurveTo(w, -h, w, -h + r).lineTo(w, h - r).quadraticCurveTo(w, h, w - r, h);
  outline.lineTo(-w + r, h).quadraticCurveTo(-w, h, -w, h - r).lineTo(-w, -h + r).quadraticCurveTo(-w, -h, -w + r, -h);
  const rim = outline.getPoints(4).slice(0, -1);
  const parts = { position: [], normal: [], uv: [], ownCell: [], isFace: [] };
  const put = (x, y, z, normal, cell, isFace, mirrored = false) => {
    parts.position.push(x, y, z);
    parts.normal.push(...normal);
    parts.uv.push(0.5 + ((mirrored ? -x : x) / WIDTH) * 0.99, 0.5 + (y / HEIGHT) * 0.99);
    parts.ownCell.push(...fromTop(cell));
    parts.isFace.push(isFace);
  };
  for (let i = 1; i < rim.length - 1; i++) {
    for (const p of [rim[0], rim[i], rim[i + 1]]) put(p.x, p.y, THICK / 2, [0, 0, 1], BACK_CELL, 1);
    for (const p of [rim[0], rim[i + 1], rim[i]]) put(p.x, p.y, -THICK / 2, [0, 0, -1], BACK_CELL, 0, true);
  }
  rim.forEach((a, i) => {
    const b = rim[(i + 1) % rim.length];
    const normal = new THREE.Vector3(b.y - a.y, a.x - b.x, 0).normalize().toArray();
    for (const [p, side] of [[a, -1], [b, -1], [b, 1], [a, -1], [b, 1], [a, 1]]) put(p.x, p.y, (side * THICK) / 2, normal, EDGE_CELL, 0);
  });
  const geometry = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['ownCell', 2], ['isFace', 1]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(parts[name], size));
  return geometry;
}

function cardMaterial(sheet, anisotropy) {
  const map = Object.assign(new THREE.CanvasTexture(sheet), { colorSpace: THREE.SRGBColorSpace, anisotropy });
  const material = new THREE.MeshStandardMaterial({ map, color: new THREE.Color().setScalar(PAPER_UNDER_LAMP), roughness: 0.7 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 cell;\nattribute vec2 ownCell;\nattribute float isFace;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = (uv + mix(ownCell, cell, isFace)) / vec2(${CARD.columns}.0, ${CARD.rows}.0);`);
  };
  return material;
}

const matrix = new THREE.Matrix4();
const FULL_SIZE = new THREE.Vector3(1, 1, 1);

// The whole deck as one mesh. Cards are sent to places, and fly there in an arc.
export class PlayingCards {
  constructor(sheet, deck, anisotropy) {
    const geometry = cardGeometry();
    geometry.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(deck.flatMap((card) => fromTop(cellOf(card)))), 2));
    this.mesh = new THREE.InstancedMesh(geometry, cardMaterial(sheet, anisotropy), deck.length);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.cards = deck.map(() => ({ position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), flight: null }));
  }

  put(index, { position, quaternion }) {
    const card = this.cards[index];
    card.position.copy(position);
    card.quaternion.copy(quaternion);
    card.flight = null;
    this.write(index);
  }

  send(index, to, { delay = 0, seconds = FLIES, arc = 0.10 } = {}) {
    const card = this.cards[index];
    card.flight = { from: { position: card.position.clone(), quaternion: card.quaternion.clone() }, to, passed: -delay, seconds, arc };
  }

  write(index) {
    const { position, quaternion } = this.cards[index];
    this.mesh.setMatrixAt(index, matrix.compose(position, quaternion, FULL_SIZE));
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  update(dt) {
    this.cards.forEach((card, index) => {
      const { flight } = card;
      if (!flight) return;
      flight.passed += dt;
      if (flight.passed < 0) return;
      const t = Math.min(1, flight.passed / flight.seconds);
      const k = smoothstep(0, 1, t);
      card.position.lerpVectors(flight.from.position, flight.to.position, k);
      card.position.y += flight.arc * Math.sin(Math.PI * k);
      card.quaternion.slerpQuaternions(flight.from.quaternion, flight.to.quaternion, k);
      if (t === 1) card.flight = null;
      this.write(index);
    });
  }
}
