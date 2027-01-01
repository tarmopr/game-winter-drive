import * as THREE from 'three';
import { HAND } from './noticePapers.js';

const PIXELS = 1000;
const ROUNDS = 4;
const TITLE = 'MÄLUMÄNG';
const CHALK = '#ece9dd';

// A kringel, as it is drawn by somebody who has done it before.
const KRINGEL = [
  (ctx) => {
    ctx.moveTo(-0.62, 0.52);
    ctx.bezierCurveTo(-0.1, 0.30, 0.55, -0.10, 0.62, -0.42);
    ctx.bezierCurveTo(0.68, -0.86, 0.14, -0.84, 0, -0.38);
  },
  (ctx) => {
    ctx.moveTo(0, -0.38);
    ctx.bezierCurveTo(-0.14, -0.84, -0.68, -0.86, -0.62, -0.42);
    ctx.bezierCurveTo(-0.55, -0.10, 0.1, 0.30, 0.62, 0.52);
  },
  (ctx) => ctx.ellipse(0, -0.12, 0.96, 0.74, 0, 0, Math.PI),
  (ctx) => ctx.ellipse(0, -0.12, 0.96, 0.74, 0, Math.PI, Math.PI * 2),
];

// A school blackboard on which everybody gets the same.
export class QuizBoard {
  constructor(width, height) {
    Object.assign(this, { width, height, strokes: KRINGEL.length });
    this.canvas = Object.assign(document.createElement('canvas'), { width: Math.round(width * PIXELS), height: Math.round(height * PIXELS) });
    this.map = new THREE.CanvasTexture(this.canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 8;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ map: this.map, roughness: 0.9 }));
  }

  // teams: what they are called, from the top.
  wipe(teams) {
    const { canvas: { width: w, height: h }, map } = this;
    const ctx = this.canvas.getContext('2d');
    ctx.fillStyle = '#1f2d27';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgb(220 225 215 / .035)';
    for (let i = 0; i < 26; i++) {
      ctx.save();
      ctx.translate(((i * 0.37) % 1) * w, ((i * 0.61) % 1) * h);
      ctx.rotate(0.5 * Math.sin(i * 2.3));
      ctx.fillRect(-w * 0.18, -h * 0.035, w * 0.36, h * 0.07);
      ctx.restore();
    }
    ctx.fillStyle = ctx.strokeStyle = CHALK;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.font = `700 ${h * 0.135}px ${HAND}`;
    ctx.fillText(TITLE, w / 2, h * 0.13, w * 0.86);
    ctx.lineWidth = h * 0.008;
    ctx.beginPath();
    ctx.moveTo(w * 0.14, h * 0.235);
    ctx.lineTo(w * 0.85, h * 0.225);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = `700 ${h * 0.115}px ${HAND}`;
    teams.forEach((name, team) => ctx.fillText(name, w * 0.06, this.rowOf(team), w * 0.37));
    map.needsUpdate = true;
  }

  rowOf(team) {
    return this.canvas.height * (0.38 + team * 0.235);
  }

  columnOf(round) {
    return this.canvas.width * (0.52 + round * (0.42 / (ROUNDS - 1)));
  }

  // In metres from the middle.
  placeOf(round, team) {
    return { across: (this.columnOf(round) / this.canvas.width - 0.5) * this.width, up: (0.5 - this.rowOf(team) / this.canvas.height) * this.height };
  }

  draw(round, team, stroke) {
    const { canvas: { height: h }, map } = this;
    const ctx = this.canvas.getContext('2d');
    ctx.strokeStyle = CHALK;
    ctx.lineCap = 'round';
    ctx.save();
    ctx.translate(this.columnOf(round), this.rowOf(team) + h * 0.008 * Math.sin(round * 2 + team));
    ctx.scale(h * 0.072, h * 0.072);
    ctx.lineWidth = 0.16;
    ctx.beginPath();
    KRINGEL[stroke](ctx);
    ctx.stroke();
    ctx.restore();
    map.needsUpdate = true;
  }
}
