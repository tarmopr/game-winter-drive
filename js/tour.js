import * as THREE from 'three';
import { roads, nearestOnRoad, groundHeight } from './layout.js';
import { shared } from './lighting.js';
import { clamp, wrapAngle } from './util.js';
import { VIEWS, roadside } from './views.js';

const STARTS_AFTER = 30;
const VIEW_SECONDS = 10;
const MENU_HIDES_AFTER = 6;
const CLOSEST_TO_GROUND = 0.45;
const UPRIGHT_WIDENS = 1.28;
const SUBJECT_ASIDE = 0.17;
const SUBJECT_ABOVE = 0.24;
const KEEPS_RIGHT = 1.2;
const PARKED = { steer: 0, throttle: 0, brake: 0, handbrake: true, look: 0 };
const SPINNING = { ...PARKED, handbrake: false, steer: 1, throttle: 1 };

const prefersStillness = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (id) => document.getElementById(id);
const veil = $('dissolve');

function shuffled(items) {
  const deck = [...items];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// While nobody starts driving, the title screen wanders around the village.
export class Tour {
  constructor(application) {
    this.application = application;
    this.view = null;
    this.deck = [];
    this.waited = 0;
    this.untouched = 0;
    for (const type of ['pointermove', 'pointerdown', 'keydown']) addEventListener(type, (event) => this.noticePlayer(event));
  }

  noticePlayer({ type, target }) {
    this.untouched = 0;
    if (!this.view) this.waited = 0;
    // A button that slides away under a finger would miss the tap.
    if (type === 'pointerdown' && target.closest?.('.actions')) return;
    document.body.classList.remove('gazing');
  }

  // A home view is the title screen's own picture, so the usual title camera takes it.
  get filming() {
    return Boolean(this.view && !this.view.home);
  }

  update(dt) {
    this.untouched += dt;
    if (!this.view) {
      this.waited += prefersStillness.matches ? 0 : dt;
      return;
    }
    this.clock += dt;
    if (this.untouched > MENU_HIDES_AFTER && !document.body.classList.contains('gazing')) this.tuckMenuAway();
  }

  tuckMenuAway() {
    const menu = $('title');
    const heading = menu.querySelector('h1');
    const actions = menu.querySelector('.actions');
    const floor = menu.clientHeight - parseFloat(getComputedStyle(menu).paddingBottom);
    const drop = floor - actions.offsetTop - actions.offsetHeight;
    menu.style.setProperty('--drop', `${drop}px`);
    menu.style.setProperty('--gap', `${actions.offsetTop - heading.offsetTop - heading.offsetHeight - 14}px`);
    document.body.classList.add('gazing');
  }

  // The canvas keeps its picture only until the frame ends, so views change right after drawing.
  afterDrawing() {
    const over = this.view ? this.clock >= VIEW_SECONDS : this.waited >= STARTS_AFTER;
    if (over) this.show(this.nextView());
  }

  nextView() {
    if (!this.deck.length) {
      this.deck = shuffled(VIEWS.filter((view) => view !== this.view && (this.view || !view.home)));
    }
    return this.deck.pop();
  }

  show(view) {
    this.dissolve();
    this.leaveView();
    this.view = view;
    this.clock = 0;
    this.placeCar(view);
    view.prepare?.(this.application);
  }

  placeCar({ drive, park, spin }) {
    const { application } = this;
    const { physics } = application;
    if (spin) {
      application.placeCar(spin.x, spin.z, 0.8);
      Object.assign(physics, { vx: 2, vz: 1.4, yawRate: 2 });
      return;
    }
    if (!drive && !park) {
      application.toStart();
      return;
    }
    const { x, z, heading } = roadside(drive?.from ?? park, KEEPS_RIGHT);
    application.placeCar(x, z, heading);
    if (drive) Object.assign(physics, { vx: Math.sin(heading) * drive.speed, vz: Math.cos(heading) * drive.speed });
  }

  waitFromNow() {
    this.waited = this.untouched = 0;
  }

  leaveView() {
    this.view?.tidy?.(this.application);
    this.application.wildlife.sendAway();
  }

  end() {
    document.body.classList.remove('gazing');
    if (!this.view) return;
    this.leaveView();
    this.view = null;
    this.waited = 0;
    this.application.toStart();
  }

  cut() {
    this.application.render();
    this.dissolve();
  }

  dissolve() {
    const { canvas } = this.application;
    veil.width = canvas.width;
    veil.height = canvas.height;
    veil.getContext('2d').drawImage(canvas, 0, 0);
    veil.getAnimations().forEach((animation) => animation.cancel());
    veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1300, easing: 'ease-in-out' });
  }

  get input() {
    if (this.view?.spin) return SPINNING;
    return this.view?.drive ? this.followRoad() : PARKED;
  }

  followRoad() {
    const { physics } = this.application;
    const speed = Math.hypot(physics.vx, physics.vz);
    const goal = roadside(nearestOnRoad(roads[0], physics.x, physics.z).index + Math.round(5 + speed * 0.75), KEEPS_RIGHT);
    const turn = wrapAngle(Math.atan2(goal.x - physics.x, goal.z - physics.z) - physics.yaw);
    return { ...PARKED, handbrake: false, steer: clamp(turn * 2.6, -1, 1), throttle: speed < this.view.drive.speed ? 0.8 : 0 };
  }

  film(camera, pose, viewport) {
    const share = this.clock / VIEW_SECONDS;
    const eye = this.view.eye(share, pose);
    eye.y = Math.max(eye.y, groundHeight(eye.x, eye.z) + CLOSEST_TO_GROUND);
    const upright = viewport.x < viewport.y;
    camera.fov = Math.min(74, this.view.fov * (upright ? UPRIGHT_WIDENS : 1));
    camera.updateProjectionMatrix();
    camera.up.set(0, 1, 0);
    camera.position.copy(eye);
    camera.lookAt(this.view.aim(share, pose));
    const halfHeight = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // The menu fills the bottom left corner, so the subject moves out of its way.
    if (upright) camera.rotateX(-Math.atan(halfHeight * SUBJECT_ABOVE));
    else camera.rotateY(Math.atan(halfHeight * camera.aspect * SUBJECT_ASIDE));
    camera.updateMatrixWorld();
    shared.uSightline.value.w = 0;
  }
}
