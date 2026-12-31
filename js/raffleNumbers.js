import * as THREE from 'three';

const [ACROSS, DOWN, CELL] = [5, 2, { width: 200, height: 290 }];
export const HIGHEST = ACROSS * DOWN;

// All the numbers of the raffle on one sheet of paper, for the cards on the table and for the tickets.
export function numbersSheet() {
  const canvas = Object.assign(document.createElement('canvas'), { width: ACROSS * CELL.width, height: DOWN * CELL.height });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f1e8cd';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  for (let i = 0; i < HIGHEST; i++) {
    const [x, y] = [(i % ACROSS) * CELL.width, Math.floor(i / ACROSS) * CELL.height];
    ctx.strokeStyle = '#8c1f16';
    ctx.lineWidth = 7;
    ctx.strokeRect(x + 13, y + 13, CELL.width - 26, CELL.height - 26);
    ctx.fillStyle = '#8c1f16';
    ctx.font = '700 30px "Overpass", Arial, sans-serif';
    ctx.fillText('LOOS', x + CELL.width / 2, y + 56);
    ctx.fillStyle = '#1d2430';
    ctx.font = '700 172px Georgia, serif';
    ctx.fillText(i + 1, x + CELL.width / 2, y + 222, CELL.width - 44);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// The corners of one number on the sheet: bottom left, bottom right, top right, top left.
export function onSheet(number) {
  const [column, row] = [(number - 1) % ACROSS, Math.floor((number - 1) / ACROSS)];
  const [left, right] = [column / ACROSS, (column + 1) / ACROSS];
  const [top, bottom] = [1 - row / DOWN, 1 - (row + 1) / DOWN];
  return [[left, bottom], [right, bottom], [right, top], [left, top]];
}
