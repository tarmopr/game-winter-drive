import * as THREE from 'three';
import { groundHeight, WORLD_HALF } from './layout.js';
import { distanceToObstacle } from './colliders.js';
import { shared } from './lighting.js';
import { clamp } from './util.js';
import { isTouchScreen } from './phone.js';
import { PRINTS } from './prints.js';

const REACH = 45;
const NEAREST = 1.1;
const FARTHEST = 40;
const LOWEST_EYE = 0.25;
const WALKS = 5;
const TURNS = 0.0052;
const PITCHES = [-0.55, 1.45];
const HALF_FILM_HEIGHT = 12;
const LENSES = [16, 100];
const PHOTO_PIXELS = isTouchScreen ? 2.8e6 : 5e6;
const SMALLEST_PRINT = 1500;
const SAYS_COPIED_FOR = 1800;
const WALK_KEYS = { KeyW: 'ahead', ArrowUp: 'ahead', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyE: 'up', KeyQ: 'down' };

const $ = (id) => document.getElementById(id);
const radians = THREE.MathUtils.degToRad;

const canCopyPictures = Boolean(globalThis.ClipboardItem && navigator.clipboard?.write);

// The village stands still while the player walks around it with a camera.
export class PhotoMode {
  constructor(application) {
    this.village = application;
    this.isOpen = false;
    this.print = PRINTS[0];
    this.held = new Set();
    this.fingers = new Map();
    this.target = new THREE.Vector3();
    this.screen = $('photo-view');
    this.bind();
  }

  bind() {
    const { screen } = this;
    screen.addEventListener('pointerdown', (event) => {
      screen.setPointerCapture(event.pointerId);
      this.fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    });
    screen.addEventListener('pointermove', (event) => this.fingers.has(event.pointerId) && this.drag(event));
    for (const type of ['pointerup', 'pointercancel']) screen.addEventListener(type, (event) => this.fingers.delete(event.pointerId));
    screen.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.approach(Math.exp(clamp(event.deltaY, -120, 120) * 0.0016));
    }, { passive: false });
    screen.addEventListener('contextmenu', (event) => event.preventDefault());
    $('photo-lens').addEventListener('input', ({ target }) => {
      this.lens = Number(target.value);
      this.isStale = true;
    });
    $('photo-frame').addEventListener('click', () => this.changePrint());
    $('photo-shoot').addEventListener('click', () => this.shoot());
    for (const id of ['photo-done', 'photo-exit']) $(id).addEventListener('click', () => this.close());
    $('photo-again').addEventListener('click', () => this.putAway());
    $('photo-save').addEventListener('click', () => this.save());
    $('photo-share').addEventListener('click', () => this.share());
    $('photo-copy').addEventListener('click', () => this.copy());
    $('photo-copy').hidden = !canCopyPictures;
    addEventListener('keyup', ({ code }) => this.held.delete(WALK_KEYS[code]));
    addEventListener('blur', () => this.held.clear());
    addEventListener('resize', () => { this.isStale = true; });
  }

  press(event) {
    const { code, target, repeat } = event;
    if (WALK_KEYS[code] && !target.matches?.('input')) {
      event.preventDefault();
      this.held.add(WALK_KEYS[code]);
    }
    if (repeat) return;
    if (code === 'Escape' || code === 'KeyF') {
      if (this.photo) this.putAway();
      else this.close();
    }
    if (code === 'KeyC') this.changePrint();
    if (code === 'Space' && !target.matches?.('button')) this.shoot();
  }

  open() {
    const { village } = this;
    if (this.isOpen || village.game.state === 'title') return;
    this.returnsToPause = village.halted;
    village.setHalted(true);
    this.isOpen = true;
    document.body.classList.add('posing');
    this.frameCar(village.camera, village.pose);
    this.changePrint(PRINTS[0]);
    this.isStale = true;
    this.screen.focus();
    this.run();
  }

  close() {
    this.isOpen = false;
    this.putAway();
    this.held.clear();
    this.fingers.clear();
    document.body.classList.remove('posing');
    if (this.returnsToPause) this.village.updateCamera(0, {});
    else this.village.setHalted(false);
    this.village.render();
  }

  // Starts from the picture the player was looking at.
  frameCar(camera, pose) {
    const away = camera.position.distanceTo(new THREE.Vector3(pose.x, pose.y + 0.9, pose.z));
    const forward = camera.getWorldDirection(new THREE.Vector3());
    this.distance = clamp(away, NEAREST, FARTHEST);
    this.target.copy(camera.position).addScaledVector(forward, this.distance);
    this.yaw = Math.atan2(-forward.x, -forward.z);
    this.pitch = Math.asin(clamp(-forward.y, -1, 1));
    this.lens = clamp(HALF_FILM_HEIGHT / Math.tan(radians(camera.fov / 2)), ...LENSES);
    $('photo-lens').value = this.lens;
  }

  eye() {
    const { target, yaw, pitch, distance } = this;
    const eye = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(distance).add(target);
    eye.y = Math.max(eye.y, groundHeight(eye.x, eye.z) + LOWEST_EYE);
    return eye;
  }

  isAllowed() {
    const { x, z } = this.eye();
    const { pose, physics } = this.village;
    if (Math.max(Math.abs(x), Math.abs(z)) > WORLD_HALF - 4 || Math.hypot(this.target.x - pose.x, this.target.z - pose.z) > REACH) return false;
    return physics.grid.near(x, z).every((o) => o.kind !== 'house' || distanceToObstacle(o, x, z) > 0.25);
  }

  // Changes the view, unless that would put the camera inside a house or too far away.
  adjust(change) {
    const { yaw, pitch, distance } = this;
    const target = this.target.clone();
    change();
    if (!this.isAllowed()) Object.assign(this, { yaw, pitch, distance, target });
    this.isStale = true;
  }

  approach(factor) {
    this.adjust(() => { this.distance = clamp(this.distance * factor, NEAREST, FARTHEST); });
  }

  drag({ pointerId, clientX, clientY }) {
    const finger = this.fingers.get(pointerId);
    const dx = clientX - finger.x;
    const dy = clientY - finger.y;
    if (this.fingers.size === 1) {
      this.adjust(() => {
        this.yaw -= dx * TURNS;
        this.pitch = clamp(this.pitch + dy * TURNS, ...PITCHES);
      });
    } else {
      const other = [...this.fingers].find(([id]) => id !== pointerId)[1];
      const before = Math.hypot(finger.x - other.x, finger.y - other.y);
      const after = Math.hypot(clientX - other.x, clientY - other.y);
      this.approach(clamp(before / Math.max(after, 1), 0.8, 1.25));
      const scale = (this.distance / innerHeight) * 0.5;
      this.walk(-dx * scale, 0, dy * scale);
    }
    Object.assign(finger, { x: clientX, y: clientY });
  }

  walk(right, ahead, up) {
    this.adjust(() => {
      const { target, yaw } = this;
      target.x += Math.cos(yaw) * right - Math.sin(yaw) * ahead;
      target.z += -Math.sin(yaw) * right - Math.cos(yaw) * ahead;
      target.y = clamp(target.y + up, groundHeight(target.x, target.z) + 0.1, groundHeight(target.x, target.z) + 22);
    });
  }

  run() {
    let last = performance.now();
    const loop = (now) => {
      if (!this.isOpen) return;
      requestAnimationFrame(loop);
      if (!this.village.pacer.isDue(now)) return;
      const step = Math.min(0.05, (now - last) / 1000) * WALKS;
      last = now;
      const has = (direction) => (this.held.has(direction) ? step : 0);
      if (this.held.size) this.walk(has('right') - has('left'), has('ahead') - has('back'), has('up') - has('down'));
      if (this.isStale) this.preview();
    };
    requestAnimationFrame(loop);
  }

  aim() {
    const { camera } = this.village;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(HALF_FILM_HEIGHT / this.lens));
    camera.updateProjectionMatrix();
    camera.up.set(0, 1, 0);
    camera.position.copy(this.eye());
    camera.lookAt(this.target);
    camera.updateMatrixWorld();
    shared.uSightline.value.w = 0;
    this.village.renderStill();
  }

  develop(ctx, width, height, source) {
    const place = (x, y, w, h) => {
      const share = Math.min(source.width / w, source.height / h);
      const [cropWidth, cropHeight] = [w * share, h * share];
      ctx.drawImage(source, (source.width - cropWidth) / 2, (source.height - cropHeight) / 2, cropWidth, cropHeight, x, y, w, h);
    };
    ctx.imageSmoothingQuality = 'high';
    this.print.paint(ctx, width, height, place, this.village.news.headline);
  }

  preview() {
    this.isStale = false;
    this.aim();
    const { canvas } = this.village;
    const { screen, print } = this;
    screen.width = canvas.width;
    screen.height = canvas.height;
    const ctx = screen.getContext('2d');
    if (!print.aspect) {
      this.develop(ctx, screen.width, screen.height, canvas);
      return;
    }
    const density = screen.height / innerHeight;
    const room = { width: screen.width - 32 * density, height: screen.height - (this.toolsHeight() + 28) * density };
    const width = Math.round(Math.min(room.width, room.height * print.aspect));
    const height = Math.round(width / print.aspect);
    const sheet = Object.assign(document.createElement('canvas'), { width, height });
    this.develop(sheet.getContext('2d'), width, height, canvas);
    ctx.fillStyle = '#0a111b';
    ctx.fillRect(0, 0, screen.width, screen.height);
    ctx.drawImage(sheet, Math.round((screen.width - width) / 2), Math.round((room.height - height) / 2 + 16 * density));
  }

  toolsHeight() {
    return $('photo-tools').getBoundingClientRect().height + 16;
  }

  changePrint(print = PRINTS[(PRINTS.indexOf(this.print) + 1) % PRINTS.length]) {
    this.print = print;
    $('photo-frame-name').textContent = print.name;
    this.isStale = true;
  }

  async shoot() {
    if (this.photo) return;
    const { village, print } = this;
    const { x: across, y: down } = village.viewport;
    village.resize(Math.min(4, Math.sqrt(PHOTO_PIXELS / (across * down))));
    this.aim();
    const { canvas } = village;
    const aspect = print.aspect ?? canvas.width / canvas.height;
    const width = Math.round(Math.max(SMALLEST_PRINT, Math.min(canvas.width, canvas.height * aspect)));
    const paper = Object.assign(document.createElement('canvas'), { width, height: Math.round(width / aspect) });
    this.develop(paper.getContext('2d'), paper.width, paper.height, canvas);
    village.resize();
    this.isStale = true;
    this.photo = paper;
    const blob = await new Promise((resolve) => { paper.toBlob(resolve, 'image/jpeg', 0.92); });
    if (this.photo !== paper) return;
    this.file = new File([blob], `harmakula-${new Date().toISOString().slice(0, 10)}.jpg`, { type: 'image/jpeg' });
    this.address = URL.createObjectURL(blob);
    $('photo-result').src = this.address;
    $('photo-share').hidden = !navigator.canShare?.({ files: [this.file] });
    document.body.classList.add('has-photo');
    $('photo-save').focus();
  }

  putAway() {
    this.photo = null;
    this.labelCopy('Copy');
    document.body.classList.remove('has-photo');
    if (!this.address) return;
    $('photo-result').removeAttribute('src');
    URL.revokeObjectURL(this.address);
    this.address = null;
  }

  save() {
    Object.assign(document.createElement('a'), { href: this.address, download: this.file.name }).click();
  }

  labelCopy(text) {
    clearTimeout(this.copyLabelTimer);
    $('photo-copy').textContent = text;
  }

  // Clipboards take pictures as PNG only.
  async copy() {
    const png = new Promise((resolve) => { this.photo.toBlob(resolve, 'image/png'); });
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      this.labelCopy('Copied');
    } catch {
      this.labelCopy('Not allowed');
    }
    this.copyLabelTimer = setTimeout(() => this.labelCopy('Copy'), SAYS_COPIED_FOR);
  }

  async share() {
    try {
      await navigator.share({ files: [this.file], title: 'Härmaküla' });
    } catch (error) {
      if (error.name !== 'AbortError') this.save();
    }
  }
}
