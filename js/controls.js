import { clamp } from './util.js';

const SLIDE_DEAD_ZONE = 0.06;
const SLIDE_CURVE = 1.4;
const FULL_TILT = 24;
const TILT_DEAD_ZONE = 1.5;
const TILT_ANSWERS_WITHIN = 1500;
const STEERINGS = ['buttons', 'slide', 'tilt'];

const $ = (id) => document.getElementById(id);
const radians = (degrees) => (degrees * Math.PI) / 180;

const beyond = (value, deadZone) => Math.sign(value) * Math.max(0, Math.abs(value) - deadZone);

// How far the screen is turned like a steering wheel, in degrees, positive to the left.
export function wheelAngle({ beta, gamma }, screenAngle) {
  const upX = -Math.cos(radians(beta)) * Math.sin(radians(gamma));
  const upY = Math.sin(radians(beta));
  const rightX = Math.cos(radians(screenAngle));
  const rightY = -Math.sin(radians(screenAngle));
  return (Math.asin(clamp(upX * rightX + upY * rightY, -1, 1)) * 180) / Math.PI;
}

export class TouchControls {
  constructor({ settings, onHorn, onLights, onNoTilt }) {
    Object.assign(this, { settings, onNoTilt, left: 0, right: 0, slide: 0, tilt: 0, throttle: 0, brake: 0, handbrake: false, lookBack: false, feelsTilt: false });
    this.hold('t-left', (on) => { this.left = on ? 1 : 0; });
    this.hold('t-right', (on) => { this.right = on ? 1 : 0; });
    this.hold('t-go', (on) => { this.throttle = on ? 1 : 0; });
    this.hold('t-stop', (on) => { this.brake = on ? 1 : 0; });
    this.hold('t-hand', (on) => { this.handbrake = on; });
    this.hold('t-back', (on) => { this.lookBack = on; });
    $('t-horn').addEventListener('pointerdown', onHorn);
    $('t-lights').addEventListener('click', onLights);
    this.bindSlide();
    this.readTilt = this.readTilt.bind(this);
    this.steerWith(settings.offer('steering', (steering) => {
      this.steerWith(steering);
      this.listenForTilt();
    }));
    this.holdPedalsWith(settings.offer('pedals', (thumb) => this.holdPedalsWith(thumb)));
  }

  get steer() {
    return clamp(this.left - this.right + this.slide + this.tilt, -1, 1);
  }

  hold(id, apply) {
    const element = $(id);
    const set = (value) => (event) => {
      event.preventDefault();
      apply(value);
      element.classList.toggle('held', value);
    };
    // Touch keeps a finger tied to the button it landed on; letting go lets it slide to the next one.
    element.addEventListener('pointerdown', (event) => {
      element.releasePointerCapture(event.pointerId);
      set(true)(event);
    });
    element.addEventListener('pointerenter', (event) => event.buttons && set(true)(event));
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) element.addEventListener(type, set(false));
  }

  bindSlide() {
    const track = $('t-slide');
    const follow = (event) => {
      const { left, width, height } = track.getBoundingClientRect();
      const travel = (width - height) / 2;
      const across = clamp((event.clientX - left - width / 2) / travel, -1, 1);
      track.style.setProperty('--knob', `${across * travel}px`);
      const push = Math.abs(beyond(across, SLIDE_DEAD_ZONE)) / (1 - SLIDE_DEAD_ZONE);
      this.slide = -Math.sign(across) * push ** SLIDE_CURVE;
    };
    const letGo = () => {
      this.slide = 0;
      track.style.setProperty('--knob', '0px');
      track.classList.remove('held');
    };
    track.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      track.setPointerCapture(event.pointerId);
      track.classList.add('held');
      follow(event);
    });
    track.addEventListener('pointermove', (event) => track.hasPointerCapture(event.pointerId) && follow(event));
    track.addEventListener('lostpointercapture', letGo);
  }

  holdPedalsWith(thumb) {
    document.body.classList.toggle('left-handed', thumb === 'left');
  }

  steerWith(steering) {
    this.steering = steering;
    this.left = this.right = this.slide = this.tilt = 0;
    for (const choice of STEERINGS) document.body.classList.toggle(`steers-with-${choice}`, choice === steering);
  }

  // An iPhone asks its owner about motion only inside a tap.
  async listenForTilt() {
    if (this.steering !== 'tilt' || this.feelsTilt) return;
    const answer = await globalThis.DeviceOrientationEvent?.requestPermission?.().catch(() => 'denied');
    if (answer === 'denied') {
      this.giveUpTilt();
      return;
    }
    addEventListener('deviceorientation', this.readTilt);
    setTimeout(() => this.feelsTilt || document.hidden || this.giveUpTilt(), TILT_ANSWERS_WITHIN);
  }

  readTilt(event) {
    if (event.beta === null || event.gamma === null) return;
    this.feelsTilt = true;
    if (this.steering !== 'tilt') return;
    const turned = beyond(wheelAngle(event, screen.orientation?.angle ?? 0), TILT_DEAD_ZONE);
    this.tilt = clamp(turned / (FULL_TILT - TILT_DEAD_ZONE), -1, 1);
  }

  giveUpTilt() {
    if (this.steering !== 'tilt') return;
    this.settings.put('steering', 'buttons', 'This phone does not share its tilt, so the buttons are back.');
    this.steerWith('buttons');
    this.onNoTilt();
  }
}
