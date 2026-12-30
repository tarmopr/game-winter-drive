const FONT = '"Overpass", Arial, sans-serif';

const fill = (c, draw) => {
  c.beginPath();
  draw(c);
  c.fill();
};
const line = (c, width, draw) => {
  c.lineWidth = width;
  c.beginPath();
  draw(c);
  c.stroke();
};
const path = (...points) => (c) => points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
const oval = (x, y, rx, ry = rx, turn = 0) => (c) => c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
const mirrored = (draw) => {
  for (const side of [-1, 1]) draw(side);
};
const cutOut = (c, paper, draw) => {
  const { fillStyle, strokeStyle } = c;
  c.fillStyle = c.strokeStyle = paper;
  draw();
  Object.assign(c, { fillStyle, strokeStyle });
};

// Linocuts of one colour, each in a square from -1 to 1. What is cut away shows the paper.
const EMBLEMS = {
  eye: (c, paper) => {
    fill(c, (p) => {
      p.moveTo(-0.95, 0.08);
      p.quadraticCurveTo(0, -0.85, 0.95, 0.08);
      p.quadraticCurveTo(0, 0.85, -0.95, 0.08);
    });
    cutOut(c, paper, () => fill(c, (p) => {
      p.moveTo(-0.72, 0.08);
      p.quadraticCurveTo(0, -0.58, 0.72, 0.08);
      p.quadraticCurveTo(0, 0.60, -0.72, 0.08);
    }));
    fill(c, oval(0.05, 0.03, 0.31));
    cutOut(c, paper, () => fill(c, oval(-0.05, -0.07, 0.09)));
    line(c, 0.09, (p) => [-0.62, -0.32, 0, 0.32, 0.62].forEach((x) => {
      p.moveTo(x * 0.95, -0.50 + x * x * 0.55);
      p.lineTo(x * 1.25, -0.80 + x * x * 0.60);
    }));
  },
  scythe: (c) => {
    line(c, 0.10, path([-0.62, 0.86], [0.30, -0.78]));
    line(c, 0.08, path([-0.33, 0.34], [-0.08, 0.46]));
    line(c, 0.08, path([0.02, -0.28], [0.26, -0.16]));
    fill(c, (p) => {
      p.moveTo(0.36, -0.86);
      p.bezierCurveTo(-0.30, -1.02, -0.80, -0.62, -0.92, -0.10);
      p.bezierCurveTo(-0.62, -0.52, -0.22, -0.66, 0.24, -0.62);
    });
    line(c, 0.06, (p) => [[0.34, 0.1], [0.50, 0.3], [0.66, 0.0], [0.82, 0.25]].forEach(([x, lean]) => {
      p.moveTo(x, 0.86);
      p.quadraticCurveTo(x, 0.4, x + lean * 0.3, 0.05);
    }));
  },
  fog: (c, paper) => {
    fill(c, oval(0.18, -0.30, 0.42));
    cutOut(c, paper, () => fill(c, oval(0.34, -0.38, 0.34)));
    [[-0.95, 0.30, -0.02], [-0.60, 0.92, 0.22], [-0.90, 0.55, 0.46], [-0.45, 0.70, 0.70]].forEach(([from, to, y]) => line(c, 0.10, (p) => {
      p.moveTo(from, y);
      p.bezierCurveTo(from + 0.4, y - 0.13, to - 0.4, y + 0.13, to, y);
    }));
    fill(c, path([-0.72, -0.06], [-0.62, -0.42], [-0.42, -0.10]));
  },
  bird: (c, paper) => {
    fill(c, (p) => {
      p.moveTo(-0.80, 0.30);
      p.bezierCurveTo(-0.62, -0.10, -0.20, -0.18, 0.02, -0.30);
      p.bezierCurveTo(0.04, -0.72, 0.46, -0.78, 0.54, -0.50);
      p.lineTo(0.94, -0.72);
      p.lineTo(0.62, -0.36);
      p.lineTo(0.94, -0.22);
      p.lineTo(0.52, -0.22);
      p.bezierCurveTo(0.50, 0.30, 0.20, 0.52, -0.20, 0.46);
      p.bezierCurveTo(-0.46, 0.42, -0.60, 0.34, -0.80, 0.30);
    });
    cutOut(c, paper, () => {
      fill(c, oval(0.36, -0.50, 0.06));
      for (const x of [-0.42, -0.22, -0.02]) line(c, 0.05, path([x, 0.06], [x + 0.10, 0.24]));
    });
    line(c, 0.06, path([-0.16, 0.44], [-0.10, 0.84], [0.06, 0.84]));
    line(c, 0.06, path([0.08, 0.42], [0.20, 0.84], [0.36, 0.84]));
    line(c, 0.05, path([-0.62, 0.86], [-0.70, 0.45]));
    for (const y of [-0.62, -0.42, -0.22, -0.02]) mirrored((s) => fill(c, oval(-0.70 + s * 0.09, y + 0.05, 0.055, 0.12, s * 0.4)));
  },
  birch: (c, paper) => {
    fill(c, path([-0.30, 0.95], [-0.24, -0.95], [0.18, -0.95], [0.26, 0.95]));
    cutOut(c, paper, () => {
      fill(c, path([-0.22, 0.95], [-0.16, -0.95], [0.10, -0.95], [0.18, 0.95]));
    });
    for (const [x, y, w] of [[-0.18, -0.70, 0.18], [0.10, -0.46, -0.16], [-0.19, -0.18, 0.22], [0.13, 0.44, -0.20], [-0.21, 0.68, 0.16]]) fill(c, path([x, y - 0.05], [x + w, y], [x, y + 0.06]));
    line(c, 0.10, path([0.14, 0.02], [0.56, 0.14]));
    fill(c, (p) => {
      p.moveTo(0.58, 0.30);
      p.quadraticCurveTo(0.76, 0.58, 0.58, 0.66);
      p.quadraticCurveTo(0.40, 0.58, 0.58, 0.30);
    });
    line(c, 0.05, path([-0.24, -0.62], [-0.70, -0.92]));
    fill(c, oval(-0.74, -0.70, 0.13, 0.19, 0.4));
  },
  smile: (c, paper) => {
    fill(c, (p) => {
      p.moveTo(-0.72, 0.10);
      p.bezierCurveTo(-0.95, -0.95, 0.95, -0.95, 0.72, 0.10);
      p.bezierCurveTo(0.62, 0.55, 0.32, 0.80, 0, 0.80);
      p.bezierCurveTo(-0.32, 0.80, -0.62, 0.55, -0.72, 0.10);
    });
    fill(c, path([-0.10, 0.76], [-0.46, 0.98], [0, 0.90], [0.46, 0.98], [0.10, 0.76]));
    cutOut(c, paper, () => {
      fill(c, oval(0, 0.12, 0.50, 0.54));
    });
    mirrored((s) => line(c, 0.06, oval(s * 0.22, 0.00, 0.16)));
    line(c, 0.06, path([-0.06, 0], [0.06, 0]));
    mirrored((s) => fill(c, oval(s * 0.22, 0.02, 0.045)));
    line(c, 0.07, (p) => {
      p.moveTo(-0.24, 0.32);
      p.quadraticCurveTo(0, 0.52, 0.26, 0.28);
    });
    cutOut(c, paper, () => mirrored((s) => fill(c, oval(s * 0.34, -0.54, 0.06))));
  },
  juniper: (c) => {
    line(c, 0.07, (p) => {
      p.moveTo(-0.10, 0.95);
      p.quadraticCurveTo(-0.05, 0.10, 0.10, -0.90);
    });
    for (let i = 0; i < 11; i++) {
      const y = 0.70 - i * 0.145;
      const x = -0.07 + i * 0.016;
      const reach = 0.62 - i * 0.035;
      mirrored((s) => line(c, 0.055, path([x, y], [x + s * reach, y - 0.30])));
    }
    for (const [x, y] of [[-0.36, 0.28], [0.34, 0.06], [-0.26, -0.30], [0.40, 0.52]]) fill(c, oval(x, y, 0.13));
  },
  moustache: (c, paper) => {
    mirrored((s) => fill(c, (p) => {
      p.moveTo(0, -0.18);
      p.bezierCurveTo(s * 0.30, -0.52, s * 0.62, -0.18, s * 0.70, 0.10);
      p.bezierCurveTo(s * 0.76, 0.30, s * 0.92, 0.26, s * 0.98, 0.06);
      p.bezierCurveTo(s * 1.06, 0.62, s * 0.32, 0.66, 0, 0.14);
    }));
    cutOut(c, paper, () => mirrored((s) => [0.18, 0.34, 0.50].forEach((x) => line(c, 0.035, (p) => {
      p.moveTo(s * x, -0.14);
      p.quadraticCurveTo(s * (x + 0.10), 0.12, s * (x + 0.16), 0.26);
    }))));
    fill(c, oval(0, -0.42, 0.17, 0.22));
  },
  sauna: (c, paper) => {
    fill(c, path([-0.80, 0.80], [-0.80, 0.10], [-0.95, 0.10], [0, -0.42], [0.95, 0.10], [0.80, 0.10], [0.80, 0.80]));
    cutOut(c, paper, () => {
      fill(c, path([-0.16, 0.80], [-0.16, 0.26], [0.18, 0.26], [0.18, 0.80]));
      for (const y of [0.28, 0.46, 0.64]) mirrored((s) => line(c, 0.04, path([s * 0.30, y], [s * 0.80, y])));
    });
    line(c, 0.12, (p) => {
      p.moveTo(0.06, 0.20);
      p.bezierCurveTo(-0.34, -0.10, 0.46, -0.44, 0.10, -0.62);
      p.bezierCurveTo(-0.16, -0.76, 0.22, -0.86, 0.36, -0.96);
    });
  },
  town: (c, paper) => {
    fill(c, path([-0.92, 0.82], [-0.92, -0.10], [-0.52, -0.10], [-0.52, -0.62], [-0.10, -0.62], [-0.10, 0.10], [0.14, 0.10], [0.14, -0.90], [0.34, -0.90], [0.34, -0.72], [0.56, -0.72], [0.56, 0.28], [0.92, 0.28], [0.92, 0.82]));
    cutOut(c, paper, () => {
      for (const [x, y] of [[-0.80, 0.08], [-0.66, 0.34], [-0.80, 0.34], [-0.42, -0.44], [-0.26, -0.44], [-0.42, -0.18], [-0.26, 0.34], [0.22, -0.52], [0.38, -0.52], [0.22, -0.26], [0.38, 0.26], [0.70, 0.46]]) fill(c, path([x, y], [x + 0.09, y], [x + 0.09, y + 0.14], [x, y + 0.14]));
    });
    fill(c, oval(0.76, -0.48, 0.15));
  },
  elf: (c, paper) => {
    fill(c, (p) => {
      p.moveTo(-0.52, -0.12);
      p.bezierCurveTo(-0.46, -0.62, -0.16, -0.96, 0.22, -0.90);
      p.bezierCurveTo(0.62, -0.84, 0.84, -0.56, 0.86, -0.22);
      p.bezierCurveTo(0.66, -0.50, 0.50, -0.52, 0.42, -0.50);
      p.bezierCurveTo(0.48, -0.40, 0.50, -0.26, 0.50, -0.12);
    });
    fill(c, oval(0.86, -0.10, 0.13));
    fill(c, (p) => p.roundRect(-0.64, -0.16, 1.26, 0.20, 0.10));
    fill(c, (p) => {
      p.moveTo(-0.56, 0.10);
      p.bezierCurveTo(-0.62, 0.62, -0.26, 0.92, -0.01, 1.00);
      p.bezierCurveTo(0.24, 0.92, 0.60, 0.62, 0.54, 0.10);
    });
    cutOut(c, paper, () => {
      fill(c, (p) => p.roundRect(-0.34, 0.10, 0.66, 0.20, 0.08));
      fill(c, oval(-0.01, 0.32, 0.15));
      line(c, 0.05, (p) => { p.moveTo(-0.16, 0.58); p.quadraticCurveTo(-0.01, 0.68, 0.14, 0.58); });
    });
    for (const x of [-0.18, 0.16]) fill(c, oval(x, 0.20, 0.05));
  },
  house: (c, paper) => {
    fill(c, path([-0.62, 0.84], [-0.62, -0.06], [-0.80, -0.06], [0, -0.80], [0.80, -0.06], [0.62, -0.06], [0.62, 0.84]));
    fill(c, path([0.32, -0.46], [0.32, -0.86], [0.52, -0.86], [0.52, -0.26]));
    cutOut(c, paper, () => {
      c.font = `800 1.05px ${FONT}`;
      c.textAlign = 'center';
      c.fillText('?', 0, 0.66);
    });
  },
  lantern: (c, paper) => {
    line(c, 0.07, (p) => p.arc(0, -0.56, 0.30, Math.PI, 0));
    fill(c, path([-0.40, -0.40], [-0.16, -0.66], [0.16, -0.66], [0.40, -0.40]));
    fill(c, (p) => p.roundRect(-0.36, -0.38, 0.72, 0.96, 0.05));
    fill(c, (p) => p.roundRect(-0.46, 0.58, 0.92, 0.16, 0.05));
    cutOut(c, paper, () => fill(c, (p) => p.roundRect(-0.25, -0.28, 0.50, 0.76, 0.04)));
    fill(c, (p) => {
      p.moveTo(0, -0.18);
      p.bezierCurveTo(0.26, 0.12, 0.16, 0.38, 0, 0.38);
      p.bezierCurveTo(-0.16, 0.38, -0.22, 0.12, 0, -0.18);
    });
    mirrored((s) => [[-0.30, -0.12], [0.10, 0], [0.50, 0.12]].forEach(([y, rise]) => line(c, 0.055, path([s * 0.56, y], [s * 0.86, y + rise]))));
  },
  bee: (c, paper) => {
    mirrored((s) => {
      fill(c, oval(s * 0.46, -0.28, 0.40, 0.21, s * -0.5));
      cutOut(c, paper, () => fill(c, oval(s * 0.46, -0.28, 0.31, 0.13, s * -0.5)));
    });
    fill(c, oval(0, 0.26, 0.34, 0.56));
    fill(c, oval(0, -0.44, 0.22));
    cutOut(c, paper, () => {
      for (const y of [0.06, 0.30, 0.54]) line(c, 0.09, (p) => {
        p.moveTo(-0.34, y);
        p.quadraticCurveTo(0, y + 0.10, 0.34, y);
      });
      mirrored((s) => fill(c, oval(s * 0.09, -0.47, 0.045)));
    });
    mirrored((s) => line(c, 0.045, (p) => {
      p.moveTo(s * 0.08, -0.62);
      p.quadraticCurveTo(s * 0.12, -0.86, s * 0.30, -0.88);
    }));
  },
  hats: (c) => {
    for (const [x, y, turn] of [[-0.58, 0.16, -0.22], [0.04, -0.08, 0.05], [0.62, 0.18, 0.26]]) {
      c.save();
      c.translate(x, y);
      c.rotate(turn);
      fill(c, (p) => p.roundRect(-0.36, -0.06, 0.72, 0.12, 0.06));
      fill(c, (p) => {
        p.moveTo(-0.22, -0.02);
        p.bezierCurveTo(-0.24, -0.52, 0.24, -0.52, 0.22, -0.02);
      });
      c.restore();
    }
    line(c, 0.09, (p) => {
      p.moveTo(-0.98, 0.12);
      p.bezierCurveTo(-0.80, 0.56, -0.40, 0.42, 0, 0.44);
      p.bezierCurveTo(0.40, 0.46, 0.80, 0.56, 0.98, 0.12);
    });
    for (const [x, y] of [[-0.70, -0.66], [-0.24, -0.78], [0.34, -0.72], [0.78, -0.50], [-0.40, 0.76], [0.36, 0.78], [0, 0.66]]) fill(c, oval(x, y, 0.055));
  },
  loaf: (c, paper) => {
    fill(c, (p) => {
      p.moveTo(-0.92, 0.42);
      p.bezierCurveTo(-1.02, -0.50, 1.02, -0.50, 0.92, 0.42);
      p.quadraticCurveTo(0, 0.62, -0.92, 0.42);
    });
    cutOut(c, paper, () => {
      for (const x of [-0.46, 0, 0.46]) line(c, 0.08, path([x - 0.12, 0.12], [x + 0.14, -0.18]));
    });
    for (const x of [-0.36, 0, 0.36]) line(c, 0.06, (p) => {
      p.moveTo(x, -0.44);
      p.bezierCurveTo(x - 0.16, -0.60, x + 0.16, -0.72, x, -0.90);
    });
  },
  leaf: (c, paper) => {
    fill(c, (p) => {
      p.moveTo(-0.08, -0.92);
      p.bezierCurveTo(0.62, -0.56, 0.72, 0.10, 0.20, 0.42);
      p.bezierCurveTo(-0.40, 0.50, -0.78, 0.02, -0.08, -0.92);
    });
    cutOut(c, paper, () => {
      line(c, 0.05, path([-0.06, -0.72], [0.12, 0.38]));
      for (const y of [-0.38, -0.12, 0.14]) mirrored((s) => line(c, 0.04, path([0.02 + y * 0.12, y], [0.02 + s * 0.32, y - 0.20])));
    });
    line(c, 0.07, path([0.12, 0.36], [0.20, 0.62]));
    fill(c, (p) => {
      p.moveTo(-0.42, 0.40);
      p.quadraticCurveTo(-0.18, 0.80, -0.42, 0.90);
      p.quadraticCurveTo(-0.66, 0.80, -0.42, 0.40);
    });
  },
  berries: (c, paper) => {
    line(c, 0.06, (p) => {
      p.moveTo(-0.90, -0.50);
      p.quadraticCurveTo(0, -0.95, 0.90, -0.44);
    });
    for (const [x, y, r] of [[-0.44, 0.22, 0.30], [0.16, 0.44, 0.33], [0.58, -0.04, 0.26]]) {
      line(c, 0.045, path([x, y], [x * 0.5, -0.70]));
      fill(c, oval(x, y, r));
      cutOut(c, paper, () => fill(c, oval(x - r * 0.36, y - r * 0.36, r * 0.18)));
    }
    for (const [x, y, turn] of [[-0.62, -0.42, 0.5], [-0.14, -0.52, -0.3], [0.34, -0.50, 0.6]]) fill(c, oval(x, y, 0.20, 0.08, turn));
  },
  bulb: (c, paper) => {
    fill(c, oval(0, -0.18, 0.50));
    fill(c, path([-0.28, 0.14], [0.28, 0.14], [0.20, 0.46], [-0.20, 0.46]));
    for (const y of [0.52, 0.66]) fill(c, (p) => p.roundRect(-0.21, y, 0.42, 0.09, 0.04));
    fill(c, oval(0, 0.82, 0.10, 0.06));
    cutOut(c, paper, () => line(c, 0.06, path([-0.14, 0.34], [-0.22, -0.16], [-0.06, 0.02], [0.02, -0.20], [0.10, 0.02], [0.24, -0.16], [0.14, 0.34])));
    mirrored((s) => [[-0.62, -0.18], [-0.18, 0], [0.22, 0.14]].forEach(([y, rise]) => line(c, 0.065, path([s * 0.66, y], [s * 0.94, y + rise]))));
  },
  paw: (c) => {
    fill(c, (p) => {
      p.moveTo(0, 0.00);
      p.bezierCurveTo(0.44, 0.00, 0.66, 0.52, 0.42, 0.70);
      p.bezierCurveTo(0.24, 0.84, 0.14, 0.68, 0, 0.68);
      p.bezierCurveTo(-0.14, 0.68, -0.24, 0.84, -0.42, 0.70);
      p.bezierCurveTo(-0.66, 0.52, -0.44, 0.00, 0, 0.00);
    });
    mirrored((s) => {
      fill(c, oval(s * 0.22, -0.40, 0.17, 0.26, s * 0.12));
      fill(c, oval(s * 0.64, -0.04, 0.15, 0.23, s * 0.45));
    });
    line(c, 0.035, (p) => {
      p.moveTo(-0.90, 0.80);
      p.bezierCurveTo(-0.50, 1.02, 0.30, 0.62, 0.92, 0.90);
    });
  },
};

// A round mat with the picture in the middle and the name along the rim.
export function drawMat(c, { name: [estonian], mat: { paper, ink, emblem } }, x, y, radius) {
  c.save();
  c.translate(x, y);
  c.scale(radius, radius);
  c.fillStyle = paper;
  fill(c, oval(0, 0, 1));
  c.fillStyle = c.strokeStyle = ink;
  c.lineCap = c.lineJoin = 'round';
  line(c, 0.028, oval(0, 0, 0.93));
  c.save();
  c.scale(0.52, 0.52);
  EMBLEMS[emblem](c, paper);
  c.restore();
  writeAround(c, estonian.toUpperCase());
  c.restore();
}

function writeAround(c, text) {
  c.font = `800 0.19px ${FONT}`;
  c.textAlign = 'center';
  const letters = [...text];
  const widths = letters.map((letter) => c.measureText(letter).width + 0.030);
  const along = widths.reduce((sum, width) => sum + width, 0) / 0.70;
  let turn = -along / 2;
  letters.forEach((letter, i) => {
    turn += widths[i] / 0.70 / 2;
    c.save();
    c.rotate(turn);
    c.fillText(letter, 0, -0.70);
    c.restore();
    turn += widths[i] / 0.70 / 2;
  });
}
