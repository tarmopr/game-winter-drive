import { roads, houses, LAKE, lakeDistance } from './layout.js';

const SIZE = 460;
const MIDDLE = SIZE / 2;
const VILLAGE = 500;
// The marks are drawn for a map this wide on the screen, and stay as large on any other.
const DRAWN_FOR = 188;
// Close by, the car points up and sits low: the way ahead matters more than the way behind.
const CLOSE_BY = { carBelow: 78, ownCar: 1.9, next: 1.2, rim: 27, edge: 12 };
const NOT_VISITED = '#8fa5bc';
const VISITED = '#ffdf9e';
const GOAL = '#7fd4ff';
const NEXT_GATE = '#e2463a';
const INK = '#0b1522';
const OWN_CAR = { fill: '#fff', edge: INK };
const ROADS = {
  main: { color: '#f2f7fc', metres: 7.6 },
  lane: { color: '#b3c4d6', metres: 5.4 },
  ice: { color: '#b3c4d6', metres: 5.4, dash: [3.3, 9.8] },
};
// Close by, nothing is as bright as the car, and no road looks like the one to take.
const WAYS_CLOSE_BY = {
  main: { color: '#a9bbce', metres: 7.6 },
  lane: { color: '#8b9fb5', metres: 5.4 },
  ice: { color: '#8b9fb5', metres: 5.4, dash: [3.3, 9.8] },
  drive: { color: '#62768e', metres: 2.6 },
  track: { color: '#62768e', metres: 2.6 },
};
const HOUSES_CLOSE_BY = { plain: '#4b6079', waiting: '#c4453b' };

// The small round map in the corner. A house nobody has looked in on is only an outline.
// It shows as many metres as game.css gives it (--metres): the whole village where there is room, on a phone what is near the car.
export class Chart {
  constructor(canvas) {
    this.ctx = canvas.getContext('2d');
    this.visited = new Set();
    this.point = { x: 0, y: 0 };
    this.show(VILLAGE, DRAWN_FOR);
    new ResizeObserver(([{ contentRect: { width } }]) => {
      if (width) this.show(Number(getComputedStyle(canvas).getPropertyValue('--metres')), width);
    }).observe(canvas);
  }

  show(metres, width) {
    this.mark = DRAWN_FOR / width;
    if (this.metres === metres) return;
    this.metres = metres;
    this.isCloseBy = metres < VILLAGE;
    this.perMetre = SIZE / metres;
    this.land = this.drawLand();
  }

  drawLand() {
    const size = Math.round(VILLAGE * this.perMetre);
    const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
    const ctx = canvas.getContext('2d');
    ctx.scale(this.perMetre, this.perMetre);
    ctx.translate(VILLAGE / 2, VILLAGE / 2);
    ctx.fillStyle = '#3d6488';
    ctx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const a = (i / 80) * Math.PI * 2;
      let r = 80;
      while (lakeDistance(LAKE.x + Math.cos(a) * r, LAKE.z + Math.sin(a) * r) > 0) r -= 1;
      ctx.lineTo(LAKE.x + Math.cos(a) * r, LAKE.z + Math.sin(a) * r);
    }
    ctx.fill();
    ctx.lineJoin = ctx.lineCap = 'round';
    const drawn = this.isCloseBy ? WAYS_CLOSE_BY : ROADS;
    const ways = [...roads].reverse().filter(({ kind }) => drawn[kind]);
    if (this.isCloseBy) for (const road of ways) if (!drawn[road.kind].dash) this.drawWay(ctx, road, { color: INK, metres: drawn[road.kind].metres + 3 });
    for (const road of ways) this.drawWay(ctx, road, drawn[road.kind]);
    return canvas;
  }

  drawWay(ctx, { samples, closed }, { color, metres, dash = [] }) {
    ctx.strokeStyle = color;
    ctx.lineWidth = metres;
    ctx.setLineDash(dash);
    ctx.beginPath();
    for (const { x, z } of samples) ctx.lineTo(x, z);
    if (closed) ctx.closePath();
    ctx.stroke();
  }

  // Where the map lies under its glass: which place, how far down, turned how far.
  lookFrom({ x, z, yaw }) {
    Object.assign(this, this.isCloseBy ? { x, z, down: MIDDLE + CLOSE_BY.carBelow, turn: yaw + Math.PI } : { x: 0, z: 0, down: MIDDLE, turn: 0 });
    this.cos = Math.cos(this.turn) * this.perMetre;
    this.sin = Math.sin(this.turn) * this.perMetre;
  }

  // Always the same object, so a point is only good until the next one is asked for.
  pointOf({ x, z }) {
    const across = x - this.x;
    const along = z - this.z;
    this.point.x = MIDDLE + across * this.cos - along * this.sin;
    this.point.y = this.down + across * this.sin + along * this.cos;
    return this.point;
  }

  isOffTheMap(place) {
    const { x, y } = this.pointOf(place);
    return this.isCloseBy && Math.hypot(x - MIDDLE, y - MIDDLE) > MIDDLE - CLOSE_BY.edge * this.mark;
  }

  // From here on, everything is drawn round a point of the map and as large on the screen as on any other map.
  startMark({ x, y }, turn = 0, size = 1) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.scale(this.mark * size, this.mark * size);
  }

  drawGround() {
    const { ctx, land, perMetre } = this;
    ctx.save();
    ctx.translate(MIDDLE, this.down);
    ctx.rotate(this.turn);
    ctx.drawImage(land, -land.width / 2 - this.x * perMetre, -land.height / 2 - this.z * perMetre);
    ctx.restore();
  }

  drawHouse(house, fill) {
    const { ctx, perMetre } = this;
    const { x, y } = this.pointOf(house);
    const [length, depth] = [house.length * perMetre, house.depth * perMetre];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.turn - house.yaw);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fillRect(-length / 2, -depth / 2, length, depth);
    } else {
      ctx.strokeStyle = NOT_VISITED;
      ctx.lineWidth = 2 * this.mark;
      ctx.strokeRect(-length / 2, -depth / 2, length, depth);
    }
    ctx.restore();
  }

  drawBus(place) {
    const { ctx } = this;
    this.startMark(this.pointOf(place));
    ctx.fillStyle = '#e0a03a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-13, -9, 26, 18, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    for (let across = -9; across < 5; across += 6.5) ctx.fillRect(across, -5, 5, 6);
    ctx.restore();
  }

  drawLight(place) {
    const { ctx } = this;
    this.startMark(this.pointOf(place));
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 13);
    glow.addColorStop(0, 'rgb(255 226 160 / 1)');
    glow.addColorStop(0.3, 'rgb(255 195 107 / .75)');
    glow.addColorStop(1, 'rgb(255 195 107 / 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-13, -13, 26, 26);
    ctx.restore();
  }

  drawGate({ house }, isDone, isNext, clock) {
    const { ctx } = this;
    this.startMark(this.pointOf(house), 0, this.isCloseBy ? CLOSE_BY.next : 1);
    ctx.beginPath();
    ctx.lineWidth = 3;
    if (isDone) {
      ctx.arc(0, 0, 12, 0, 7);
      ctx.strokeStyle = '#ffc36b';
      ctx.stroke();
    } else {
      ctx.arc(0, 0, isNext ? 11 + Math.sin(clock * 4) * 1.5 : 8, 0, 7);
      ctx.fillStyle = NEXT_GATE;
      ctx.globalAlpha = isNext ? 1 : 0.75;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#fff';
      if (isNext) ctx.stroke();
    }
    ctx.restore();
  }

  drawGoal(place, clock) {
    if (this.isOffTheMap(place)) {
      this.drawAtRim(place, GOAL);
      return;
    }
    const { ctx } = this;
    const wave = (clock * 0.7) % 1;
    this.startMark(this.pointOf(place));
    ctx.lineWidth = 11;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, 7);
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.strokeStyle = GOAL;
    ctx.stroke();
    ctx.globalAlpha = 1 - wave;
    ctx.beginPath();
    ctx.arc(0, 0, 20 + wave * 26, 0, 7);
    ctx.stroke();
    ctx.restore();
  }

  drawCar(place, { fill, edge }, size = 1) {
    const { ctx } = this;
    this.startMark(this.pointOf(place), this.turn - place.yaw, size);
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

  drawRival({ place, car: { color } }) {
    if (this.isOffTheMap(place)) this.drawAtRim(place, color);
    else this.drawCar(place, { fill: color, edge: '#fff' });
  }

  // What lies further away than the map waits at its rim, on the line from the car.
  drawAtRim(place, color) {
    const { ctx, point } = this;
    const rim = MIDDLE - CLOSE_BY.rim * this.mark;
    this.pointOf(place);
    const from = this.down - MIDDLE;
    const [across, down] = [point.x - MIDDLE, point.y - this.down];
    const away = Math.hypot(across, down);
    const towards = (from * down) / away;
    const reach = (Math.sqrt(towards ** 2 + rim ** 2 - from ** 2) - towards) / away;
    point.x = MIDDLE + across * reach;
    point.y = this.down + down * reach;
    this.startMark(point, Math.atan2(point.y - MIDDLE, point.x - MIDDLE));
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0.75, -0.75);
    ctx.lineTo(23, 0);
    ctx.closePath();
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  // Close by, whoever still waits has a red house, and only the next one a mark as well.
  drawGates({ gateMarkers, delivered, clock }, next) {
    for (const marker of gateMarkers) {
      const isDone = delivered.has(marker.house.id);
      if (this.isCloseBy && !isDone) this.drawHouse(marker.house, HOUSES_CLOSE_BY.waiting);
      if (marker === next || !this.isCloseBy) this.drawGate(marker, isDone, marker === next, clock);
    }
  }

  draw(game, target) {
    const { car, clock, delivers, landmarks, litGates, race, wayfinder: { goal } } = game;
    const next = target?.marker;
    this.ctx.clearRect(0, 0, SIZE, SIZE);
    this.lookFrom(car);
    this.drawGround();
    const unseen = this.isCloseBy ? HOUSES_CLOSE_BY.plain : null;
    for (const house of houses) this.drawHouse(house, this.visited.has(house.id) ? VISITED : unseen);
    const nextIsAway = next && this.isOffTheMap(next.house);
    if (delivers) this.drawGates(game, nextIsAway ? null : next);
    for (const { gate } of litGates) this.drawLight(gate);
    for (const landmark of landmarks) if (landmark.isShown) this.drawBus(landmark);
    if (nextIsAway && !goal) this.drawAtRim(next.house, NEXT_GATE);
    if (goal) this.drawGoal(goal.at, clock);
    if (race) this.drawRival(race.neighbour);
    this.drawCar(car, OWN_CAR, this.isCloseBy ? CLOSE_BY.ownCar : 1);
  }
}
