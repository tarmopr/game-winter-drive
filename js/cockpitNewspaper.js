import * as THREE from 'three';
import { canvasOf, textureOf } from './coachwork.js';
import { NEWSPAPER } from './prints.js';

const SPREAD = { width: 0.31, height: 0.25, fold: 0.24 };
const PIXELS = 1240;

// The picture on the front page: whoever is at the wheel tonight.
function dogAtTheWheel(ctx, x, y, w, h) {
  const at = (u, v) => [x + u * w, y + v * h];
  const filled = (colour, draw) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    draw();
    ctx.fill();
  };
  const round = (u, v, radius) => ctx.arc(...at(u, v), radius * h, 0, Math.PI * 2);
  filled('#3c4048', () => ctx.rect(x, y, w, h));
  filled('#e8e6e0', () => round(0.86, 0.20, 0.07));
  filled('#c9ccd0', () => ctx.rect(...at(0, 0.74), w, h * 0.26));
  filled('#1c1d20', () => ctx.roundRect(...at(0.12, 0.52), w * 0.76, h * 0.26, h * 0.05));
  filled('#1c1d20', () => ctx.roundRect(...at(0.27, 0.24), w * 0.42, h * 0.34, h * 0.07));
  filled('#b9b4a4', () => ctx.roundRect(...at(0.31, 0.30), w * 0.34, h * 0.22, h * 0.03));
  filled('#1c1d20', () => ctx.ellipse(...at(0.42, 0.42), h * 0.075, h * 0.085, 0, 0, Math.PI * 2));
  filled('#1c1d20', () => ctx.ellipse(...at(0.385, 0.45), h * 0.030, h * 0.085, 0.2, 0, Math.PI * 2));
  filled('#eeeae0', () => ctx.ellipse(...at(0.462, 0.445), h * 0.070, h * 0.034, 0.1, 0, Math.PI * 2));
  for (const u of [0.29, 0.73]) {
    filled('#0d0d0e', () => round(u, 0.78, 0.095));
    filled('#8d8f92', () => round(u, 0.78, 0.045));
  }
}

// What the passenger reads while Muri drives: tonight's news of the village, over both pages.
export class Newspaper {
  constructor(bodywork) {
    this.canvas = canvasOf(PIXELS, Math.round((PIXELS * SPREAD.height) / SPREAD.width));
    this.texture = textureOf(this.canvas);
    const pages = new THREE.PlaneGeometry(SPREAD.width, SPREAD.height, 2, 1);
    const { position } = pages.attributes;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      position.setXYZ(i, x * Math.cos(SPREAD.fold), position.getY(i), Math.abs(x) * Math.sin(SPREAD.fold));
    }
    pages.computeVertexNormals();
    this.mesh = new THREE.Mesh(pages, bodywork.inside({ map: this.texture, roughness: 0.9 }));
  }

  print(headline) {
    if (this.headline === headline) return;
    this.headline = headline;
    const ctx = this.canvas.getContext('2d');
    NEWSPAPER.paint(ctx, this.canvas.width, this.canvas.height, (...frame) => dogAtTheWheel(ctx, ...frame), headline);
    this.texture.needsUpdate = true;
  }
}
