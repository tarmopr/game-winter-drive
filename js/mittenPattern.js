import { canvasOf } from './coachwork.js';

const WOOL = { ground: '#20386e', light: '#efe9da', accent: '#a51d22' };
const STAR = { along: 52 };

// The eight-petalled star of Estonian mittens, between bands of zigzag.
function mittenPattern(column, row) {
  const band = row % STAR.along;
  if (band < 2 || band >= STAR.along - 2) return WOOL.accent;
  if (band < 4 || band >= STAR.along - 4) return WOOL.light;
  if (band < 11 || band >= STAR.along - 11) {
    const depth = band < 11 ? band - 4 : STAR.along - 5 - band;
    return Math.abs(((column + 3) % 12) - 6) === depth || Math.abs(((column + 3) % 12) - 6) === depth - 1 ? WOOL.accent : WOOL.ground;
  }
  if (band === 11 || band === STAR.along - 12) return column % 2 ? WOOL.light : WOOL.ground;
  const x = Math.abs((column % 26) - 13);
  const y = Math.abs(band - (STAR.along - 1) / 2) | 0;
  if (x === 13) return y % 3 === 1 ? WOOL.accent : WOOL.ground;
  const isPetal = x !== y && Math.min(x, y) >= 1 && Math.max(x, y) <= 9 && x + y <= 12;
  return isPetal ? WOOL.light : x + y === 14 && x < 12 ? WOOL.accent : WOOL.ground;
}

// So many stitches across and along, each drawn as a little V of wool.
export function knit({ across, along, pixels }) {
  const canvas = canvasOf(across * pixels, along * pixels);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0d1420';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.lineCap = 'round';
  ctx.lineWidth = pixels * 0.42;
  for (let row = 0; row < along; row++) {
    for (let column = 0; column < across; column++) {
      const x = (column + 0.5) * pixels;
      const y = row * pixels;
      ctx.strokeStyle = mittenPattern(column, row);
      ctx.beginPath();
      ctx.moveTo(x - pixels * 0.30, y + pixels * 0.05);
      ctx.lineTo(x, y + pixels * 0.95);
      ctx.lineTo(x + pixels * 0.30, y + pixels * 0.05);
      ctx.stroke();
    }
  }
  return canvas;
}
