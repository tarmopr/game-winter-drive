const SERIF = 'Georgia, "Times New Roman", serif';
const HAND = '"Snell Roundhand", "Segoe Script", "Bradley Hand", "Dancing Script", cursive';
const SANS = 'Overpass, "Helvetica Neue", Arial, sans-serif';
const PAPER = '#dcd6c6';
const INK = '#1d1a17';
const ARTICLE = 'Pealtnägijate sõnul oli pime ja sadas lund. Muri keeldus kommentaarist. Politsei on kutsutud, aga politsei elab teises külas. Toimetus hoiab silma peal ja jalad soojas.';
const SMALL_ADS = ['OTSIN saabast, vasakut. Parem on olemas. Aino.', 'MÜÜA kohuke. Müüdud. Vello.', 'VAHETAN kukk äratuskella vastu. Kiire! Evi.'];

const today = (options) => new Date().toLocaleDateString('et-EE', options);
const shortDate = () => today({ day: '2-digit', month: '2-digit', year: 'numeric' });

function wrapped(ctx, text, width) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (ctx.measureText(longer).width <= width || !lines.at(-1)) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}

function write(ctx, text, x, y, width, lineHeight) {
  const lines = wrapped(ctx, text, width);
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * lineHeight));
  return y + lines.length * lineHeight;
}

// Largest type that keeps the text within the given number of lines.
function fitType(ctx, text, style, size, width, mostLines) {
  let fitted = size;
  do {
    ctx.font = `${style} ${fitted}px ${SERIF}`;
    fitted *= 0.95;
  } while (wrapped(ctx, text, width).length > mostLines);
  return fitted / 0.95;
}

function tint(ctx, mode, color, x, y, w, h) {
  ctx.globalCompositeOperation = mode;
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
  ctx.globalCompositeOperation = 'source-over';
}

function stamp(ctx, x, y, w) {
  const h = w * 1.22;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.035);
  ctx.fillStyle = '#f3efe4';
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-out';
  const teeth = 9;
  for (let i = 0; i <= teeth; i++) for (const [cx, cy] of [[(i / teeth) * w, 0], [(i / teeth) * w, h], [0, (i / teeth) * h], [w, (i / teeth) * h]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.032, 0, 7);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#23456f';
  ctx.fillRect(w * 0.1, h * 0.09, w * 0.8, h * 0.66);
  ctx.fillStyle = '#e8eef5';
  ctx.fillRect(w * 0.1, h * 0.56, w * 0.8, h * 0.19);
  ctx.fillStyle = '#b3202a';
  ctx.beginPath();
  ctx.roundRect(w * 0.2, h * 0.47, w * 0.6, h * 0.12, w * 0.03);
  ctx.roundRect(w * 0.32, h * 0.38, w * 0.34, h * 0.12, w * 0.04);
  ctx.fill();
  ctx.fillStyle = '#14181f';
  for (const cx of [0.32, 0.68]) {
    ctx.beginPath();
    ctx.arc(w * cx, h * 0.59, w * 0.065, 0, 7);
    ctx.fill();
  }
  ctx.font = `800 ${w * 0.135}px ${SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText('EESTI', w * 0.1, h * 0.9);
  ctx.textAlign = 'right';
  ctx.fillText('2 pk', w * 0.9, h * 0.9);
  ctx.restore();
}

function postmark(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.22);
  ctx.strokeStyle = ctx.fillStyle = 'rgb(20 22 34 / .8)';
  ctx.lineWidth = r * 0.055;
  for (const radius of [r, r * 0.66]) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, 7);
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.font = `700 ${r * 0.235}px ${SANS}`;
  ctx.fillText(shortDate(), 0, r * 0.08);
  [...'HÄRMAKÜLA'].forEach((letter, i) => {
    ctx.save();
    ctx.rotate((i - 4) * 0.33);
    ctx.fillText(letter, 0, -r * 0.755);
    ctx.restore();
  });
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    for (let s = 0; s <= 24; s++) ctx.lineTo(-r * 1.1 - (s / 24) * r * 1.9, (i - 1.5) * r * 0.36 + Math.sin(s * 0.8) * r * 0.075);
    ctx.stroke();
  }
  ctx.restore();
}

// Each print is painted in its own pixels: "place" puts the picture into a rectangle of it.
export const PRINTS = [
  { name: 'Plain', paint: (ctx, w, h, place) => place(0, 0, w, h) },
  {
    name: 'Postcard', aspect: 1.5,
    paint: (ctx, w, h, place) => {
      const edge = h * 0.045;
      // The stamp's teeth are cut out of its own layer.
      const sticker = Object.assign(document.createElement('canvas'), { width: Math.ceil(h * 0.24), height: Math.ceil(h * 0.28) });
      stamp(sticker.getContext('2d'), h * 0.02, h * 0.01, h * 0.18);
      ctx.fillStyle = '#f5f1e8';
      ctx.fillRect(0, 0, w, h);
      place(edge, edge, w - edge * 2, h - edge * 2);
      tint(ctx, 'soft-light', 'rgb(255 214 160 / .28)', edge, edge, w - edge * 2, h - edge * 2);
      const shade = ctx.createLinearGradient(0, h * 0.68, 0, h - edge);
      shade.addColorStop(0, 'rgb(8 14 26 / 0)');
      shade.addColorStop(1, 'rgb(8 14 26 / .6)');
      ctx.fillStyle = shade;
      ctx.fillRect(edge, h * 0.68, w - edge * 2, h * 0.32 - edge);
      ctx.fillStyle = '#fff6e2';
      ctx.shadowColor = 'rgb(8 14 26 / .8)';
      ctx.shadowBlur = h * 0.02;
      ctx.font = `700 ${h * 0.115}px ${HAND}`;
      ctx.fillText('Tervitusi Härmakülast!', edge + h * 0.045, h * 0.885, w - edge * 2 - h * 0.09);
      ctx.shadowBlur = 0;
      ctx.drawImage(sticker, w - edge - h * 0.265, edge + h * 0.03);
      postmark(ctx, w - edge - h * 0.265, edge + h * 0.20, h * 0.092);
    },
  },
  {
    name: 'Snapshot', aspect: 0.85,
    paint: (ctx, w, h, place) => {
      const edge = w * 0.06;
      const side = w - edge * 2;
      ctx.fillStyle = '#efebe1';
      ctx.fillRect(0, 0, w, h);
      place(edge, edge, side, side);
      tint(ctx, 'soft-light', 'rgb(255 190 120 / .42)', edge, edge, side, side);
      tint(ctx, 'lighten', 'rgb(44 34 52)', edge, edge, side, side);
      ctx.fillStyle = '#28344e';
      ctx.textAlign = 'center';
      ctx.font = `700 ${w * 0.074}px ${HAND}`;
      ctx.fillText(`Muri ja mina, ${shortDate()}`, w / 2, h - (h - side - edge) * 0.38, side);
      ctx.textAlign = 'left';
    },
  },
  {
    name: 'Newspaper', aspect: 1.32,
    paint: (ctx, w, h, place, [estonian, english]) => {
      const edge = h * 0.045;
      const inner = w - edge * 2;
      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = ctx.strokeStyle = INK;
      ctx.textAlign = 'center';
      ctx.font = `700 ${h * 0.098}px ${SERIF}`;
      ctx.fillText('Härmaküla Sõnumid', w / 2, h * 0.118);
      ctx.fillRect(edge, h * 0.142, inner, h * 0.004);
      ctx.font = `${h * 0.023}px ${SERIF}`;
      ctx.fillText(`${today({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}   ·   Hind: üks piparkook   ·   Ilmub, kui midagi juhtub`, w / 2, h * 0.172, inner);
      ctx.fillRect(edge, h * 0.184, inner, h * 0.002);
      ctx.textAlign = 'left';
      const size = fitType(ctx, estonian, '700', h * 0.082, inner, 2);
      ctx.font = `700 ${size}px ${SERIF}`;
      const top = write(ctx, estonian, edge, h * 0.184 + size * 1.08, inner, size * 1.08) - size * 0.62;
      const pictureWidth = inner * 0.67;
      const pictureHeight = h - top - edge;
      place(edge, top, pictureWidth, pictureHeight);
      tint(ctx, 'saturation', '#808080', edge, top, pictureWidth, pictureHeight);
      tint(ctx, 'soft-light', 'rgb(255 255 255 / .30)', edge, top, pictureWidth, pictureHeight);
      tint(ctx, 'multiply', PAPER, edge, top, pictureWidth, pictureHeight);
      tint(ctx, 'lighten', INK, edge, top, pictureWidth, pictureHeight);
      const column = edge + pictureWidth + h * 0.032;
      const columnWidth = w - edge - column;
      const type = h * 0.0265;
      ctx.fillStyle = INK;
      ctx.font = `italic 700 ${type}px ${SERIF}`;
      let y = write(ctx, english, column, top + type * 0.85, columnWidth, type * 1.24);
      ctx.font = `${type * 0.94}px ${SERIF}`;
      y = write(ctx, ARTICLE, column, y + type * 0.5, columnWidth, type * 1.24);
      for (const advertisement of SMALL_ADS) {
        if (y + type * 4 > h - edge) break;
        ctx.fillRect(column, y - type * 0.4, columnWidth, h * 0.0016);
        y = write(ctx, advertisement, column, y + type * 1.05, columnWidth, type * 1.24);
      }
    },
  },
  { name: 'Cinema', aspect: 2.39, paint: (ctx, w, h, place) => place(0, 0, w, h) },
];
