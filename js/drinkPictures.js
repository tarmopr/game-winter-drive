import { VESSELS, radiusAt, rimOf } from './vessels.js';
import { drawMat } from './beerMats.js';
import { makeRandom } from './util.js';

const FILLED = 0.84;
const TILT = 0.20;
// Turns the beginning of the name out from behind the glass.
const MAT_LEANS = 0.3;
const hex = (value) => `#${value.toString(16).padStart(6, '0')}`;
const mix = (from, to, share) => `color-mix(in srgb, ${from} ${Math.round((1 - share) * 100)}%, ${to})`;

// The outline of a turned thing seen from slightly above, between two heights.
function silhouette(c, profile, from, to) {
  const heights = [from, ...profile.map(([, y]) => y).filter((y) => y > from && y < to), to];
  const [low, high] = [radiusAt(profile, from), radiusAt(profile, to)];
  c.beginPath();
  for (const y of heights) c.lineTo(radiusAt(profile, y), -y);
  c.ellipse(0, -to, high, high * TILT, 0, 0, -Math.PI, true);
  for (const y of heights.toReversed()) c.lineTo(-radiusAt(profile, y), -y);
  c.ellipse(0, -from, low, low * TILT, 0, Math.PI, 0, true);
}

const across = (c, radius, stops) => {
  const gradient = c.createLinearGradient(-radius, 0, radius, 0);
  for (const [at, colour] of stops) gradient.addColorStop(at, colour);
  return gradient;
};

const oval = (c, y, radius) => {
  c.beginPath();
  c.ellipse(0, -y, radius, radius * TILT, 0, 0, Math.PI * 2);
};

function handle(c, { handle: shape, outer }, colour) {
  if (!shape) return;
  const { from, to, reach, thick } = shape;
  const [low, high] = [radiusAt(outer, from), radiusAt(outer, to)];
  const bow = () => {
    c.beginPath();
    c.moveTo(high - 0.002, -to);
    c.bezierCurveTo(high + reach * 1.25, -to - 0.004, low + reach * 1.25, -from + 0.002, low - 0.002, -from);
  };
  for (const [width, ink] of [[thick * 2, colour(0.45)], [thick * 1.4, colour(0)], [thick * 0.4, colour(-0.6)]]) {
    c.lineWidth = width;
    c.strokeStyle = ink;
    bow();
    c.stroke();
  }
}

function drinkInGlass(c, vessel, { liquid, foam, head, opacity }, random) {
  const { inner } = vessel;
  const floor = inner[0][1];
  const top = floor + (rimOf(vessel)[1] - floor) * FILLED - head;
  const widest = Math.max(...inner.map(([r]) => r));
  const base = hex(liquid);
  c.globalAlpha = 0.45 + 0.55 * opacity;
  c.fillStyle = across(c, widest, [[0, mix(base, '#120602', 0.55)], [0.16, mix(base, '#120602', 0.18)], [0.38, mix(base, '#fff0c0', 0.22)], [0.62, base], [0.88, mix(base, '#120602', 0.28)], [1, mix(base, '#120602', 0.6)]]);
  silhouette(c, inner, floor, top);
  c.fill();
  c.globalAlpha = 1;
  if (opacity < 0.95) for (let i = 0; i < 26; i++) {
    const y = floor + (top - floor) * random();
    const x = (random() * 2 - 1) * radiusAt(inner, y) * 0.8;
    c.fillStyle = `rgb(255 250 225 / ${0.25 + random() * 0.4})`;
    c.beginPath();
    c.arc(x, -y, 0.0004 + random() * 0.0007, 0, 7);
    c.fill();
  }
  if (!head) {
    c.fillStyle = mix(base, '#fff6d8', 0.35);
    oval(c, top, radiusAt(inner, top));
    c.fill();
    return;
  }
  froth(c, vessel, foam, top, top + head, random);
}

function froth(c, { inner }, foam, from, to, random) {
  const base = hex(foam);
  const radius = radiusAt(inner, to);
  c.fillStyle = across(c, radius, [[0, mix(base, '#4a2c10', 0.45)], [0.3, base], [0.7, base], [1, mix(base, '#4a2c10', 0.5)]]);
  silhouette(c, inner, from, to);
  c.fill();
  for (let i = 0; i < 40; i++) {
    c.fillStyle = `rgb(60 34 12 / ${0.05 + random() * 0.13})`;
    c.beginPath();
    c.arc((random() * 2 - 1) * radius * 0.88, -(from + (to - from) * random()), 0.0005 + random() * 0.0010, 0, 7);
    c.fill();
  }
  c.fillStyle = mix(base, '#ffffff', 0.35);
  oval(c, to, radius);
  c.fill();
  for (let i = 0; i < 7; i++) {
    const turn = random() * 7;
    c.beginPath();
    c.ellipse(Math.cos(turn) * radius * 0.6, -to + Math.sin(turn) * radius * TILT * 0.55, radius * 0.28, radius * TILT * 0.42, 0, 0, 7);
    c.fill();
  }
}

function clearGlass(c, vessel) {
  const { outer } = vessel;
  const [rim, height] = rimOf(vessel);
  const widest = Math.max(...outer.map(([r]) => r));
  silhouette(c, outer, 0, height);
  c.fillStyle = across(c, widest, [[0, 'rgb(225 240 250 / .42)'], [0.07, 'rgb(225 240 250 / .10)'], [0.5, 'rgb(225 240 250 / .03)'], [0.93, 'rgb(225 240 250 / .12)'], [1, 'rgb(225 240 250 / .40)']]);
  c.fill();
  c.lineWidth = 0.0007;
  c.strokeStyle = 'rgb(235 245 252 / .55)';
  c.stroke();
  c.save();
  c.clip();
  for (const [at, width, alpha] of [[-0.66, 0.0060, 0.42], [-0.46, 0.0018, 0.30], [0.74, 0.0030, 0.26]]) {
    c.strokeStyle = `rgb(255 255 255 / ${alpha})`;
    c.lineWidth = width;
    c.beginPath();
    for (let y = height * 0.12; y < height * 0.95; y += 0.004) c.lineTo(radiusAt(outer, y) * at, -y);
    c.stroke();
  }
  c.restore();
  c.lineWidth = 0.0010;
  c.strokeStyle = 'rgb(240 248 255 / .75)';
  oval(c, height, rim);
  c.stroke();
}

const DECOR = {
  flowers: (c, radius, height, trim) => {
    for (const [at, y, size] of [[-0.10, 0.50, 0.0105], [-0.56, 0.38, 0.0070], [0.42, 0.36, 0.0080]]) {
      c.fillStyle = '#4c7a45';
      for (const s of [-1, 1]) {
        c.beginPath();
        c.ellipse(radius * at + s * size * 1.2, -height * y + size * 0.9, size * 0.8, size * 0.3, s * 0.6, 0, 7);
        c.fill();
      }
      c.fillStyle = '#c23b35';
      for (let i = 0; i < 5; i++) {
        c.beginPath();
        c.arc(radius * at + Math.cos(i * 1.257) * size * 0.55, -height * y + Math.sin(i * 1.257) * size * 0.55, size * 0.48, 0, 7);
        c.fill();
      }
      c.fillStyle = trim;
      c.beginPath();
      c.arc(radius * at, -height * y, size * 0.34, 0, 7);
      c.fill();
    }
  },
  waves: (c, radius, height, trim, { reach = radius, sag = radius * TILT } = {}) => {
    c.strokeStyle = trim;
    c.lineWidth = 0.0016;
    for (const y of [0.34, 0.46]) {
      c.beginPath();
      for (let x = -reach; x <= reach; x += 0.001) c.lineTo(x, -height * y + Math.sin(x * 420) * 0.0016 + (1 - (x / reach) ** 2) * sag);
      c.stroke();
    }
  },
};

function solidVessel(c, vessel, { liquid, foam, head }) {
  const { outer, inner, body, trim, decor } = vessel;
  const [rim, height] = rimOf(vessel);
  const widest = Math.max(...outer.map(([r]) => r));
  c.fillStyle = across(c, widest, [[0, mix(body, '#1a120c', 0.5)], [0.25, body], [0.45, mix(body, '#ffffff', 0.3)], [0.75, mix(body, '#1a120c', 0.12)], [1, mix(body, '#1a120c', 0.55)]]);
  silhouette(c, outer, 0, height);
  c.fill();
  c.save();
  c.clip();
  DECOR[decor](c, widest, height, trim);
  c.restore();
  c.fillStyle = mix(body, '#1a120c', 0.45);
  oval(c, height, rim);
  c.fill();
  c.fillStyle = hex(head ? foam : liquid);
  oval(c, height - 0.003, radiusAt(inner, height) * 0.96);
  c.fill();
  c.lineWidth = 0.0024;
  c.strokeStyle = trim;
  oval(c, height, rim);
  c.stroke();
}

// What is painted on a mug or a cup, unrolled: once round it from left to right.
export function paintRound(canvas, { outer, body, trim, decor }) {
  const c = canvas.getContext('2d');
  const height = outer.at(-1)[1];
  const radius = Math.max(...outer.map(([r]) => r));
  const reach = Math.PI * radius;
  c.fillStyle = body;
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.translate(0, canvas.height);
  c.scale(canvas.width / (2 * reach), canvas.height / height);
  for (const at of [0.17, 0.5, 0.83]) {
    c.save();
    c.translate(2 * reach * at, 0);
    DECOR[decor](c, radius, height, trim, { reach: reach / 3 + 0.001, sag: 0 });
    c.restore();
  }
}

// The glass in its true size against the others, in front of its own mat.
export function drawDrink(canvas, drink) {
  const { width, height } = canvas;
  const c = canvas.getContext('2d');
  const vessel = VESSELS[drink.look.vessel];
  const random = makeRandom(drink.id.length * 31 + drink.id.charCodeAt(0));
  c.clearRect(0, 0, width, height);
  const [x, y, radius] = [width - height * 0.42, height * 0.41, height * 0.39];
  c.fillStyle = 'rgb(0 0 0 / .4)';
  c.beginPath();
  c.arc(x + radius * 0.02, y + radius * 0.05, radius * 1.01, 0, 7);
  c.fill();
  c.save();
  c.translate(x, y);
  c.rotate(MAT_LEANS);
  drawMat(c, drink, 0, 0, radius);
  c.restore();

  c.save();
  c.translate(height * 0.24, height * 0.955);
  const scale = height * 4.5;
  c.scale(scale, scale);
  c.fillStyle = 'rgb(0 0 0 / .35)';
  oval(c, -0.002, vessel.outer[0][0] * 1.35);
  c.fill();
  const tone = vessel.isClear
    ? (shade) => (shade > 0 ? 'rgb(200 220 235 / .45)' : shade < 0 ? 'rgb(255 255 255 / .7)' : 'rgb(225 240 250 / .16)')
    : (shade) => mix(vessel.body, shade > 0 ? '#1a120c' : '#ffffff', Math.abs(shade));
  handle(c, vessel, tone);
  if (vessel.isClear) {
    drinkInGlass(c, vessel, drink.look, random);
    clearGlass(c, vessel);
  } else solidVessel(c, vessel, drink.look);
  c.restore();
}
