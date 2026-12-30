import { RANKS, SUITS } from './deck.js';
import { letterOf } from './cardNames.js';

export const CARD = { width: 176, height: 256, columns: 10, rows: 4 };
const BACK = 9;
const RED = '#b3202a';
const BLACK = '#1b2430';
const PAPER = '#f7f1e1';
const FONT = '"Overpass", Arial, sans-serif';

const LOOKS = [
  { ink: RED, cloth: '#b3202a', pale: '#e9b8a8' },
  { ink: RED, cloth: '#c9732b', pale: '#f0cf9f' },
  { ink: BLACK, cloth: '#2f6a4a', pale: '#b7d0b2' },
  { ink: BLACK, cloth: '#23508e', pale: '#b3c7de' },
];

// Each suit fills a square from -1 to 1.
const OUTLINES = [
  (c) => {
    c.moveTo(0, 0.95);
    c.bezierCurveTo(-0.35, 0.55, -1, 0.15, -1, -0.38);
    c.bezierCurveTo(-1, -1, -0.2, -1.05, 0, -0.42);
    c.bezierCurveTo(0.2, -1.05, 1, -1, 1, -0.38);
    c.bezierCurveTo(1, 0.15, 0.35, 0.55, 0, 0.95);
  },
  (c) => {
    c.moveTo(0, -1);
    c.quadraticCurveTo(0.3, -0.4, 0.76, 0);
    c.quadraticCurveTo(0.3, 0.4, 0, 1);
    c.quadraticCurveTo(-0.3, 0.4, -0.76, 0);
    c.quadraticCurveTo(-0.3, -0.4, 0, -1);
  },
  (c) => {
    for (const [x, y] of [[0, -0.50], [-0.51, 0.17], [0.51, 0.17]]) {
      c.moveTo(x + 0.45, y);
      c.arc(x, y, 0.45, 0, Math.PI * 2);
    }
    stalk(c);
  },
  (c) => {
    c.moveTo(0, -1);
    c.bezierCurveTo(0.3, -0.55, 0.95, -0.2, 0.95, 0.28);
    c.bezierCurveTo(0.95, 0.78, 0.25, 0.80, 0, 0.32);
    c.bezierCurveTo(-0.25, 0.80, -0.95, 0.78, -0.95, 0.28);
    c.bezierCurveTo(-0.95, -0.2, -0.3, -0.55, 0, -1);
    stalk(c);
  },
];

function stalk(c) {
  c.moveTo(0.10, 0);
  c.quadraticCurveTo(0.06, 0.65, 0.38, 0.95);
  c.lineTo(-0.38, 0.95);
  c.quadraticCurveTo(-0.06, 0.65, -0.10, 0);
}

export function drawSuit(c, suit, x, y, size, ink = LOOKS[suit].ink) {
  c.save();
  c.translate(x, y);
  c.scale(size / 2, size / 2);
  c.beginPath();
  OUTLINES[suit](c);
  c.fillStyle = ink;
  c.fill();
  c.restore();
}

export function drawRank(c, rank, size) {
  c.fillStyle = BLACK;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `800 ${size * 0.92}px ${FONT}`;
  c.fillText(letterOf(rank), size / 2, size * 0.56, size);
}

function shape(c, fill, draw) {
  c.beginPath();
  draw(c);
  c.fillStyle = fill;
  c.fill();
}

const oval = (c, fill, x, y, rx, ry, turn = 0) => shape(c, fill, () => c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2));

function eyes(c, y, apart, size) {
  for (const side of [-1, 1]) {
    oval(c, '#16120f', side * apart, y, size, size * 1.15);
    oval(c, '#ffffff', side * apart - size * 0.3, y - size * 0.4, size * 0.32, size * 0.32);
  }
}

function shoulders(c, { cloth, pale }) {
  shape(c, cloth, () => {
    c.moveTo(-54, 76);
    c.quadraticCurveTo(-52, 34, -22, 28);
    c.lineTo(22, 28);
    c.quadraticCurveTo(52, 34, 54, 76);
  });
  for (let x = -44; x <= 44; x += 11) shape(c, pale, () => {
    c.moveTo(x, 60);
    c.lineTo(x + 5, 66);
    c.lineTo(x, 72);
    c.lineTo(x - 5, 66);
  });
}

// The soldier is a dog, the lady is a cat, and the king is who you would expect in these woods.
const COURT = {
  11: (c, suit, look) => {
    shoulders(c, look);
    oval(c, '#c98d4e', 0, 2, 33, 34);
    oval(c, '#f4e6cf', 0, 15, 20, 18);
    for (const s of [-1, 1]) oval(c, '#7c4a24', s * 33, 6, 11, 25, s * -0.25);
    shape(c, look.cloth, () => c.roundRect(-37, -44, 74, 30, 13));
    shape(c, '#8c7a66', () => c.roundRect(-41, -28, 82, 19, 9));
    drawSuit(c, suit, 0, -33, 15, '#f7f1e1');
    eyes(c, 0, 13, 4.6);
    oval(c, '#1d1512', 0, 11, 7.5, 5.5);
    oval(c, '#d8596a', 0, 27, 5.5, 8);
    c.strokeStyle = '#1d1512';
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(-11, 20);
    c.quadraticCurveTo(-4, 25, 0, 17);
    c.quadraticCurveTo(4, 25, 11, 20);
    c.stroke();
  },
  12: (c, suit, look) => {
    shoulders(c, look);
    shape(c, look.cloth, () => {
      c.moveTo(0, -48);
      c.bezierCurveTo(52, -48, 50, 22, 12, 40);
      c.lineTo(-12, 40);
      c.bezierCurveTo(-50, 22, -52, -48, 0, -48);
    });
    for (const [x, y] of [[-30, -18], [-20, -34], [0, -41], [20, -34], [30, -18], [-32, 0], [32, 0]]) oval(c, look.pale, x, y, 3.2, 3.2);
    for (const s of [-1, 1]) shape(c, '#8d8f98', () => {
      c.moveTo(s * 9, -22);
      c.lineTo(s * 25, -33);
      c.lineTo(s * 27, -8);
    });
    oval(c, '#8d8f98', 0, 3, 28, 25);
    oval(c, '#eceae6', 0, 13, 15, 12);
    for (const s of [-1, 1]) {
      oval(c, '#cfd66a', s * 11.5, -1, 6.5, 7);
      oval(c, '#16120f', s * 11.5, -1, 2.3, 6);
    }
    shape(c, '#cf7180', () => {
      c.moveTo(-4.5, 7);
      c.lineTo(4.5, 7);
      c.lineTo(0, 12);
    });
    c.strokeStyle = '#4a4a50';
    c.lineWidth = 1.7;
    c.beginPath();
    for (const s of [-1, 1]) {
      c.moveTo(0, 12);
      c.quadraticCurveTo(s * 4, 18, s * 8, 14);
      for (const lift of [-3, 3]) {
        c.moveTo(s * 12, 12 + lift * 0.5);
        c.lineTo(s * 31, 11 + lift * 1.8);
      }
    }
    c.stroke();
    oval(c, '#e6c25a', 0, 43, 6, 6);
  },
  13: (c, suit, look) => {
    shoulders(c, look);
    c.strokeStyle = '#a98a5f';
    c.lineCap = 'round';
    for (const s of [-1, 1]) {
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(s * 12, -26);
      c.quadraticCurveTo(s * 30, -28, s * 40, -40);
      c.stroke();
      c.lineWidth = 7;
      for (const [x, y] of [[28, -58], [41, -63], [54, -56]]) {
        c.beginPath();
        c.moveTo(s * 38, -38);
        c.lineTo(s * x, y);
        c.stroke();
      }
      oval(c, '#a98a5f', s * 41, -44, 11, 8, s * -0.4);
      oval(c, '#5b3d27', s * 29, -14, 13, 6, s * 0.35);
    }
    oval(c, '#5b3d27', 0, -8, 21, 25);
    oval(c, '#6d4b31', 0, 22, 21, 24);
    for (const s of [-1, 1]) oval(c, '#2a1a10', s * 9, 30, 4, 5.5, s * 0.4);
    eyes(c, -8, 12, 4.2);
    shape(c, '#e6b93f', () => {
      c.moveTo(-19, -27);
      c.lineTo(-23, -52);
      c.lineTo(-10, -40);
      c.lineTo(0, -57);
      c.lineTo(10, -40);
      c.lineTo(23, -52);
      c.lineTo(19, -27);
    });
    drawSuit(c, suit, 0, -35, 11, look.ink);
  },
};

// The eight-pointed star that is knitted into mittens.
function star(c, x, y, size, ink) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.fillStyle = ink;
  for (let quarter = 0; quarter < 4; quarter++) {
    c.rotate(Math.PI / 2);
    for (const points of [[[0.03, -0.07], [0.03, -0.5], [0.48, -0.95], [0.48, -0.52]], [[0.07, -0.03], [0.5, -0.03], [0.95, -0.48], [0.52, -0.48]]]) {
      c.beginPath();
      points.forEach(([px, py]) => c.lineTo(px, py));
      c.fill();
    }
  }
  c.restore();
}

function paper(c, fill) {
  shape(c, fill, () => c.rect(0, 0, CARD.width, CARD.height));
}

function corner(c, suit, rank) {
  const text = letterOf(rank);
  c.fillStyle = LOOKS[suit].ink;
  c.textAlign = 'center';
  c.font = `800 56px ${FONT}`;
  c.save();
  c.translate(29, 58);
  c.scale(text.length > 1 ? 0.78 : 1, 1);
  c.fillText(text, 0, 0);
  c.restore();
  drawSuit(c, suit, 29, 84, 34);
}

function face(c, suit, rank) {
  const { width, height } = CARD;
  const look = LOOKS[suit];
  paper(c, PAPER);
  c.save();
  c.translate(width / 2, height / 2);
  if (COURT[rank]) {
    shape(c, look.pale, () => c.roundRect(-44, -78, 88, 156, 10));
    c.save();
    c.beginPath();
    c.roundRect(-44, -78, 88, 156, 10);
    c.clip();
    c.scale(0.92, 0.92);
    COURT[rank](c, suit, look);
    c.restore();
  } else if (rank === 14) {
    star(c, 0, 0, 62, look.pale);
    drawSuit(c, suit, 0, 0, 64);
  } else drawSuit(c, suit, 0, 0, 72);
  c.restore();
  corner(c, suit, rank);
  c.save();
  c.translate(width, height);
  c.rotate(Math.PI);
  corner(c, suit, rank);
  c.restore();
}

// Muddy, pleased with itself, and without a partner.
function blackPig(c) {
  const { width, height } = CARD;
  paper(c, PAPER);
  c.save();
  c.translate(width / 2, height / 2);
  shape(c, '#e3a13c', () => c.roundRect(-74, -112, 148, 224, 12));
  c.save();
  c.beginPath();
  c.roundRect(-74, -112, 148, 224, 12);
  c.clip();
  oval(c, '#f3cf7d', 0, -30, 62, 62);
  oval(c, '#5a3a22', 0, 112, 104, 34);
  c.translate(0, 8);
  c.scale(1.18, 1.18);
  const [hide, light, dark] = ['#25222a', '#3d3843', '#121015'];
  oval(c, hide, 0, 62, 50, 40);
  for (const s of [-1, 1]) {
    shape(c, dark, () => {
      c.moveTo(s * 14, -36);
      c.quadraticCurveTo(s * 22, -70, s * 48, -60);
      c.quadraticCurveTo(s * 50, -30, s * 34, -12);
    });
    shape(c, '#8f5a66', () => {
      c.moveTo(s * 24, -34);
      c.quadraticCurveTo(s * 28, -54, s * 42, -52);
      c.quadraticCurveTo(s * 43, -34, s * 33, -20);
    });
  }
  oval(c, hide, 0, 0, 43, 41);
  for (const s of [-1, 1]) oval(c, light, s * 25, 13, 13, 11);
  eyes(c, -10, 16, 4.8);
  c.strokeStyle = dark;
  c.lineWidth = 3;
  c.lineCap = 'round';
  c.beginPath();
  for (const s of [-1, 1]) {
    c.moveTo(s * 9, -20);
    c.lineTo(s * 23, -23);
  }
  c.moveTo(-17, 28);
  c.quadraticCurveTo(0, 41, 17, 28);
  c.stroke();
  oval(c, '#b8707d', 0, 13, 19, 14);
  oval(c, '#cf8b95', -1, 10, 15, 8);
  for (const s of [-1, 1]) oval(c, '#4a2029', s * 7, 13, 3.4, 5.2);
  for (const [x, y, r] of [[-30, -20, 4], [30, 34, 5], [-20, 46, 6], [34, -2, 3]]) oval(c, '#5a3a22', x, y, r, r * 0.8);
  c.restore();
  c.fillStyle = '#25222a';
  c.textAlign = 'center';
  c.font = `800 25px ${FONT}`;
  for (const turn of [0, Math.PI]) {
    c.save();
    c.rotate(turn);
    c.fillText('NOTSU', 0, -88);
    c.restore();
  }
  c.restore();
}

function back(c) {
  const { width, height } = CARD;
  paper(c, PAPER);
  shape(c, '#1f3f74', () => c.roundRect(9, 9, width - 18, height - 18, 10));
  for (const y of [48, 128, 208]) {
    star(c, width / 2, y, 34, '#f1e7d0');
    for (const x of [18, width - 18]) star(c, x + (x < 50 ? 8 : -8), y, 13, '#c8463c');
  }
  for (const y of [88, 168]) for (let x = 24; x < width - 16; x += 16) shape(c, '#c8463c', () => {
    c.moveTo(x, y - 6);
    c.lineTo(x + 6, y);
    c.lineTo(x, y + 6);
    c.lineTo(x - 6, y);
  });
}

// The whole deck on one sheet: a row for each suit, with the back, the colour of the edge and the pig in the last column.
export function drawDeck() {
  const { width, height, columns, rows } = CARD;
  const sheet = Object.assign(document.createElement('canvas'), { width: width * columns, height: height * rows });
  const c = sheet.getContext('2d');
  const at = (column, row, draw) => {
    c.save();
    c.translate(column * width, row * height);
    c.beginPath();
    c.rect(0, 0, width, height);
    c.clip();
    draw();
    c.restore();
  };
  SUITS.forEach((_, suit) => RANKS.forEach((rank, column) => at(column, suit, () => face(c, suit, rank))));
  at(BACK, 0, () => back(c));
  at(BACK, 1, () => paper(c, '#d9ceb4'));
  at(BACK, 2, () => blackPig(c));
  return sheet;
}

export const cellOf = ({ suit, rank }) => (suit === null ? [BACK, 2] : [rank - RANKS[0], suit]);
export const BACK_CELL = [BACK, 0];
export const EDGE_CELL = [BACK, 1];
