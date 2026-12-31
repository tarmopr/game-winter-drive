import { roads, houses, LAKE, lakeDistance } from './layout.js';

const SIZE = 460;
const VILLAGE = 500;
const NOT_VISITED = '#8fa5bc';
const VISITED = '#ffdf9e';
const GOAL = '#7fd4ff';
const OWN_CAR = { fill: '#fff', edge: '#0b1522' };

const at = (v) => ((v + VILLAGE / 2) / VILLAGE) * SIZE;

// The small round map in the corner. A house nobody has looked in on is only an outline.
export class Chart {
  constructor(canvas) {
    this.ctx = canvas.getContext('2d');
    this.land = this.drawLand();
    this.visited = new Set();
  }

  drawLand() {
    const canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#3d6488';
    ctx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const a = (i / 80) * Math.PI * 2;
      let r = 80;
      while (lakeDistance(LAKE.x + Math.cos(a) * r, LAKE.z + Math.sin(a) * r) > 0) r -= 1;
      ctx.lineTo(at(LAKE.x + Math.cos(a) * r), at(LAKE.z + Math.sin(a) * r));
    }
    ctx.fill();
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const road of [...roads].reverse()) {
      if (road.kind === 'drive' || road.kind === 'track') continue;
      ctx.strokeStyle = road.kind === 'main' ? '#f2f7fc' : '#b3c4d6';
      ctx.lineWidth = road.kind === 'main' ? 7 : 5;
      ctx.setLineDash(road.kind === 'ice' ? [3, 9] : []);
      ctx.beginPath();
      road.samples.forEach((s, i) => (i ? ctx.lineTo(at(s.x), at(s.z)) : ctx.moveTo(at(s.x), at(s.z))));
      if (road.closed) ctx.closePath();
      ctx.stroke();
    }
    return canvas;
  }

  drawHouse({ id, x, z, yaw, length, depth }) {
    const { ctx } = this;
    const outline = [-length * 0.46, -depth * 0.46, length * 0.92, depth * 0.92];
    ctx.save();
    ctx.translate(at(x), at(z));
    ctx.rotate(-yaw);
    if (this.visited.has(id)) {
      ctx.fillStyle = VISITED;
      ctx.fillRect(...outline);
    } else {
      ctx.strokeStyle = NOT_VISITED;
      ctx.lineWidth = 2;
      ctx.strokeRect(...outline);
    }
    ctx.restore();
  }

  drawBus(x, y) {
    const { ctx } = this;
    ctx.fillStyle = '#e0a03a';
    ctx.strokeStyle = '#0b1522';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x - 13, y - 9, 26, 18, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0b1522';
    for (const across of [-9, -2.5, 4]) ctx.fillRect(x + across, y - 5, 5, 6);
  }

  drawLight(x, y) {
    const { ctx } = this;
    const glow = ctx.createRadialGradient(x, y, 1, x, y, 13);
    glow.addColorStop(0, 'rgb(255 226 160 / 1)');
    glow.addColorStop(0.3, 'rgb(255 195 107 / .75)');
    glow.addColorStop(1, 'rgb(255 195 107 / 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 13, y - 13, 26, 26);
  }

  drawGate({ house }, isDone, isNext, clock) {
    const { ctx } = this;
    ctx.beginPath();
    if (isDone) {
      ctx.arc(at(house.x), at(house.z), 12, 0, 7);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffc36b';
      ctx.stroke();
      return;
    }
    ctx.arc(at(house.x), at(house.z), isNext ? 11 + Math.sin(clock * 4) * 1.5 : 8, 0, 7);
    ctx.fillStyle = '#e2463a';
    ctx.globalAlpha = isNext ? 1 : 0.75;
    ctx.fill();
    ctx.globalAlpha = 1;
    if (!isNext) return;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
  }

  drawGoal({ at: { x, z } }, clock) {
    const { ctx } = this;
    const wave = (clock * 0.7) % 1;
    ctx.lineWidth = 11;
    ctx.strokeStyle = '#0b1522';
    ctx.beginPath();
    ctx.arc(at(x), at(z), 20, 0, 7);
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.strokeStyle = GOAL;
    ctx.stroke();
    ctx.globalAlpha = 1 - wave;
    ctx.beginPath();
    ctx.arc(at(x), at(z), 20 + wave * 26, 0, 7);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  drawCar({ x, z, yaw }, { fill, edge }) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(at(x), at(z));
    ctx.rotate(-yaw);
    ctx.fillStyle = fill;
    ctx.strokeStyle = edge;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 15);
    ctx.lineTo(10, -11);
    ctx.lineTo(0, -5);
    ctx.lineTo(-10, -11);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  draw({ car, clock, delivers, gateMarkers, delivered, landmarks, litGates, race, wayfinder: { goal } }, target) {
    const { ctx } = this;
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.drawImage(this.land, 0, 0);
    for (const house of houses) this.drawHouse(house);
    if (delivers) for (const marker of gateMarkers) this.drawGate(marker, delivered.has(marker.house.id), target?.marker === marker, clock);
    for (const { gate } of litGates) this.drawLight(at(gate.x), at(gate.z));
    for (const { x, z, isShown } of landmarks) if (isShown) this.drawBus(at(x), at(z));
    if (goal) this.drawGoal(goal, clock);
    if (race) this.drawCar(race.neighbour.place, { fill: race.neighbour.car.color, edge: '#fff' });
    this.drawCar(car, OWN_CAR);
  }
}
