const FONT = '"Overpass", Arial, sans-serif';
export const HAND = '"Bradley Hand", "Segoe Print", "Comic Sans MS", cursive';

// What a notice is written on, and with what.
const STYLES = {
  poster: { ground: '#f1e4c0', ink: '#8c1f16', title: `800 {}px ${FONT}`, text: `700 {}px ${FONT}`, frame: '#8c1f16' },
  typed: { ground: '#ece8dc', ink: '#23262b', title: '700 {}px "Courier New", monospace', text: '700 {}px "Courier New", monospace' },
  handwritten: { ground: '#f2e08e', ink: '#1f3568', title: `700 {}px ${HAND}`, text: `600 {}px ${HAND}` },
  squared: { ground: '#e8ecf0', ink: '#2b3a6a', title: `700 {}px ${HAND}`, text: `600 {}px ${HAND}`, squares: '#b9c8dc' },
};

const TITLE = 0.150;
const TEXT = 0.094;
const PIN = '#b8402c';

// A sheet of paper with a title and a few short lines, held up by one drawing pin.
export const drawPaper = ({ style, title, lines }) => (ctx, w, h) => {
  const { ground, ink, title: titleFont, text: textFont, frame, squares } = STYLES[style];
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, w, h);
  if (squares) {
    ctx.strokeStyle = squares;
    ctx.lineWidth = 1.5;
    for (let at = w / 16; at < Math.max(w, h); at += w / 16) {
      ctx.strokeRect(at, -5, 0.1, h + 10);
      ctx.strokeRect(-5, at, w + 10, 0.1);
    }
  }
  if (frame) {
    ctx.strokeStyle = frame;
    ctx.lineWidth = w * 0.018;
    ctx.strokeRect(w * 0.045, w * 0.045, w * 0.91, h - w * 0.09);
  }
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.font = titleFont.replace('{}', w * TITLE);
  ctx.fillText(title, w / 2, h * 0.23, w * 0.84);
  ctx.font = textFont.replace('{}', w * TEXT);
  const step = (h * 0.62) / Math.max(lines.length, 4);
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.38 + i * step, w * 0.84));
  ctx.fillStyle = PIN;
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.055, w * 0.024, 0, Math.PI * 2);
  ctx.fill();
};
