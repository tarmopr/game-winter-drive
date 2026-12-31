import { makeRandom } from './util.js';

const PER_METRE = 250;

// A farm kitchen as the drama club painted it: with love, with what paint there was, and without a ruler.
export function paintedKitchen(metresWide, metresHigh) {
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(metresWide * PER_METRE), height: Math.round(metresHigh * PER_METRE) });
  const ctx = canvas.getContext('2d');
  ctx.scale(PER_METRE, PER_METRE);
  const random = makeRandom(1998);
  logs(ctx, metresWide, metresHigh, random);
  windowWithCow(ctx, 2.30, 0.80);
  door(ctx, 0.70, metresHigh);
  shelf(ctx, 3.60, 1.02);
  clock(ctx, 4.10, 0.58);
  stove(ctx, 4.78, metresHigh);
  brushMarks(ctx, metresWide, metresHigh, random);
  return canvas;
}

const shape = (ctx, colour, points) => {
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (const point of points) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fill();
};
const round = (ctx, colour, x, y, rx, ry = rx, turn = 0) => {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, turn, 0, 7);
  ctx.fill();
};
const line = (ctx, colour, wide, points) => {
  ctx.strokeStyle = colour;
  ctx.lineWidth = wide;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const point of points) ctx.lineTo(...point);
  ctx.stroke();
};

function logs(ctx, w, h, random) {
  const tall = 0.235;
  for (let row = 0; row * tall < h; row++) {
    const y = row * tall;
    const shade = ctx.createLinearGradient(0, y, 0, y + tall);
    const tone = 30 + random.range(-4, 4);
    shade.addColorStop(0, `hsl(${tone} 46% 47%)`);
    shade.addColorStop(0.35, `hsl(${tone} 50% 55%)`);
    shade.addColorStop(1, `hsl(${tone - 4} 48% 35%)`);
    ctx.fillStyle = shade;
    ctx.fillRect(0, y, w, tall);
    line(ctx, 'rgb(74 42 20 / .8)', 0.016, Array.from({ length: 28 }, (_, i) => [(i / 27) * w, y + 0.006 * Math.sin(i * 1.9 + row)]));
    for (let i = 0; i < 3; i++) {
      const [x, wide] = [random.range(0, w), random.range(0.3, 0.9)];
      line(ctx, 'rgb(96 56 26 / .35)', 0.007, [[x, y + 0.10], [x + wide * 0.5, y + 0.10 + random.range(-0.02, 0.02)], [x + wide, y + 0.105]]);
    }
  }
}

// Midsummer outside, and somebody looking in.
function windowWithCow(ctx, x, y) {
  const [w, h] = [1.10, 0.92];
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, '#5aa4d6');
  sky.addColorStop(1, '#cfe6e4');
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);
  round(ctx, '#f6d23c', x + 0.20, y + 0.20, 0.095);
  for (let i = 0; i < 11; i++) line(ctx, '#f6d23c', 0.014, [[x + 0.20 + Math.cos(i * 0.571) * 0.12, y + 0.20 + Math.sin(i * 0.571) * 0.12], [x + 0.20 + Math.cos(i * 0.571) * 0.165, y + 0.20 + Math.sin(i * 0.571) * 0.165]]);
  shape(ctx, '#7fae4c', [[x, y + 0.66], [x + 0.35, y + 0.55], [x + 0.75, y + 0.63], [x + w, y + 0.54], [x + w, y + h], [x, y + h]]);
  shape(ctx, '#5f9440', [[x, y + 0.76], [x + 0.5, y + 0.72], [x + w, y + 0.78], [x + w, y + h], [x, y + h]]);
  for (const [dx, dy] of [[0.12, 0.70], [0.27, 0.68]]) shape(ctx, '#d8b64a', [[x + dx - 0.055, y + dy + 0.05], [x + dx, y + dy - 0.08], [x + dx + 0.055, y + dy + 0.05]]);
  cow(ctx, x + 0.76, y + 0.60);
  ctx.restore();
  ctx.strokeStyle = '#efe9d8';
  ctx.lineWidth = 0.055;
  ctx.strokeRect(x, y, w, h);
  line(ctx, '#efe9d8', 0.035, [[x + w / 2 - 0.03, y], [x + w / 2 - 0.02, y + h]]);
  for (const [from, to] of [[x - 0.05, x + 0.20], [x + w - 0.20, x + w + 0.05]]) {
    shape(ctx, '#c2483c', [[from, y - 0.05], [to, y - 0.05], [to - (to - x > w / 2 ? 0.03 : 0.09), y + h * 0.62], [from + (to - x > w / 2 ? 0.09 : 0.03), y + h * 0.62]]);
    for (let i = 0; i < 9; i++) round(ctx, '#f0e2c4', from + 0.05 + (i % 3) * 0.075, y + 0.04 + Math.floor(i / 3) * 0.17, 0.015);
  }
  shape(ctx, '#efe9d8', [[x - 0.09, y + h], [x + w + 0.09, y + h + 0.01], [x + w + 0.09, y + h + 0.06], [x - 0.09, y + h + 0.055]]);
}

function cow(ctx, x, y) {
  const red = '#8f3f22';
  shape(ctx, red, [[x - 0.10, y + 0.08], [x + 0.40, y + 0.02], [x + 0.40, y + 0.40], [x - 0.02, y + 0.40]]);
  for (const s of [-1, 1]) {
    line(ctx, '#e9dfc4', 0.024, [[x + s * 0.075, y - 0.115], [x + s * 0.125, y - 0.155], [x + s * 0.120, y - 0.205]]);
    round(ctx, red, x + s * 0.155, y - 0.055, 0.062, 0.030, s * 0.35);
  }
  round(ctx, red, x, y, 0.110, 0.150);
  round(ctx, '#f0e6d2', x, y - 0.02, 0.040, 0.120);
  round(ctx, '#dba08c', x, y + 0.115, 0.085, 0.060);
  for (const s of [-1, 1]) {
    round(ctx, '#5a2a1c', x + s * 0.034, y + 0.115, 0.013, 0.018);
    round(ctx, '#f7f2e4', x + s * 0.062, y - 0.040, 0.026, 0.030);
    round(ctx, '#14100c', x + s * 0.052, y - 0.034, 0.013, 0.017);
  }
  line(ctx, '#5a2a1c', 0.009, [[x - 0.045, y + 0.146], [x, y + 0.158], [x + 0.045, y + 0.146]]);
}

// Nobody recognised it, so it had to be labelled.
function door(ctx, x, floor) {
  const [w, h] = [0.86, 1.84];
  const top = floor - h;
  shape(ctx, '#4d6f5c', [[x, top + 0.03], [x + w, top], [x + w + 0.02, floor], [x - 0.02, floor]]);
  for (const [dy, tall] of [[0.18, 0.60], [0.95, 0.68]]) {
    ctx.strokeStyle = '#33503f';
    ctx.lineWidth = 0.022;
    ctx.strokeRect(x + 0.13, top + dy, w - 0.26, tall);
  }
  line(ctx, '#e8dfc6', 0.05, [[x - 0.03, floor], [x - 0.02, top - 0.01], [x + w + 0.02, top - 0.035], [x + w + 0.045, floor]]);
  round(ctx, '#d8a83c', x + 0.10, top + 0.87, 0.030);
  ctx.save();
  ctx.translate(x + w / 2, top + 0.50);
  ctx.rotate(-0.06);
  ctx.fillStyle = '#efe6cc';
  ctx.fillRect(-0.17, -0.08, 0.34, 0.16);
  ctx.fillStyle = '#7c2018';
  ctx.font = '800 0.13px "Overpass", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('UKS', 0, 0.008);
  ctx.restore();
}

function shelf(ctx, x, y) {
  shape(ctx, '#6b3f20', [[x - 0.06, y + 0.30], [x + 0.78, y + 0.26], [x + 0.78, y + 0.31], [x - 0.06, y + 0.35]]);
  for (let i = 0; i < 3; i++) {
    const [px, py] = [x + 0.11 + i * 0.25, y + 0.185 - i * 0.012];
    round(ctx, '#e9e4d4', px, py, 0.105);
    round(ctx, '#3f66a0', px, py, 0.080);
    round(ctx, '#e9e4d4', px, py, 0.066);
    for (let leaf = 0; leaf < 6; leaf++) round(ctx, i === 1 ? '#b8402f' : '#3f66a0', px + Math.cos(leaf * 1.047) * 0.032, py + Math.sin(leaf * 1.047) * 0.032, 0.015);
  }
  for (const [i, colour] of ['#b8402f', '#d8a83c', '#4d7f6a'].entries()) {
    const cx = x + 0.10 + i * 0.25;
    line(ctx, '#3c2412', 0.008, [[cx, y + 0.34], [cx, y + 0.40]]);
    shape(ctx, colour, [[cx - 0.055, y + 0.39], [cx + 0.055, y + 0.39], [cx + 0.045, y + 0.50], [cx - 0.045, y + 0.50]]);
    line(ctx, colour, 0.014, [[cx + 0.05, y + 0.41], [cx + 0.085, y + 0.43], [cx + 0.05, y + 0.47]]);
  }
}

// Always five to twelve. The play begins at seven.
function clock(ctx, x, y) {
  round(ctx, '#5a3118', x, y, 0.165);
  round(ctx, '#f2ead2', x, y, 0.135);
  for (let hour = 0; hour < 12; hour++) round(ctx, '#2a1a10', x + Math.sin(hour * 0.5236) * 0.112, y - Math.cos(hour * 0.5236) * 0.112, hour % 3 ? 0.006 : 0.011);
  line(ctx, '#2a1a10', 0.016, [[x, y], [x - 0.012, y - 0.065]]);
  line(ctx, '#2a1a10', 0.011, [[x, y], [x - 0.050, y - 0.090]]);
}

// The fire is paint as well. It has never gone out.
function stove(ctx, x, floor) {
  const [iron, wall] = ['#24211f', '#e2dbc7'];
  shape(ctx, wall, [[x + 0.74, 0], [x + 1.16, 0], [x + 1.17, floor - 0.86], [x + 0.72, floor - 0.86]]);
  shape(ctx, '#e9e3d2', [[x, floor - 0.86], [x + 1.15, floor - 0.90], [x + 1.17, floor], [x - 0.02, floor]]);
  for (let row = 0; row < 12; row++) {
    const y = 0.10 + row * 0.145;
    line(ctx, 'rgb(150 138 112 / .55)', 0.008, [[x + 0.74, y], [x + 1.16, y - 0.008]]);
    const joint = x + (row % 2 ? 0.88 : 1.02);
    line(ctx, 'rgb(150 138 112 / .55)', 0.008, [[joint, y], [joint, y + 0.14]]);
  }
  shape(ctx, iron, [[x - 0.05, floor - 0.90], [x + 1.17, floor - 0.94], [x + 1.17, floor - 0.86], [x - 0.05, floor - 0.82]]);
  shape(ctx, iron, [[x + 0.42, floor - 0.72], [x + 0.98, floor - 0.73], [x + 0.98, floor - 0.28], [x + 0.42, floor - 0.27]]);
  for (const [dx, tall, colour] of [[0.52, 0.24, '#d8451c'], [0.66, 0.35, '#e87a22'], [0.80, 0.29, '#d8451c'], [0.89, 0.20, '#e87a22'], [0.60, 0.17, '#f7c93e'], [0.74, 0.21, '#f7c93e']]) shape(ctx, colour, [[x + dx - 0.07, floor - 0.30], [x + dx - 0.03, floor - 0.30 - tall * 0.55], [x + dx, floor - 0.30 - tall], [x + dx + 0.04, floor - 0.30 - tall * 0.5], [x + dx + 0.07, floor - 0.30]]);
  shape(ctx, '#3c5f86', [[x + 0.40, floor - 1.12], [x + 0.70, floor - 1.13], [x + 0.68, floor - 0.90], [x + 0.42, floor - 0.89]]);
  shape(ctx, '#3c5f86', [[x + 0.42, floor - 1.02], [x + 0.30, floor - 1.12], [x + 0.33, floor - 1.14], [x + 0.43, floor - 1.08]]);
  round(ctx, '#2c4866', x + 0.55, floor - 1.125, 0.155, 0.028);
  round(ctx, iron, x + 0.55, floor - 1.165, 0.022);
  for (const dx of [0.30, 0.37]) line(ctx, 'rgb(255 255 255 / .8)', 0.022, Array.from({ length: 9 }, (_, i) => [x + dx + 0.028 * Math.sin(i * 1.3), floor - 1.20 - i * 0.042]));
}

function brushMarks(ctx, w, h, random) {
  for (let i = 0; i < 900; i++) {
    const [x, y, long] = [random.range(0, w), random.range(0, h), random.range(0.05, 0.22)];
    line(ctx, random() < 0.5 ? 'rgb(255 240 210 / .05)' : 'rgb(40 20 8 / .055)', random.range(0.008, 0.024), [[x, y], [x + long, y + random.range(-0.012, 0.012)]]);
  }
}
