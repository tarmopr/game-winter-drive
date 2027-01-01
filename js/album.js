import * as THREE from 'three';
import { houses, groundHeight } from './layout.js';
import { PAGES, PICTURES } from './albumPages.js';
import { shared } from './lighting.js';
import { recall, remember } from './storage.js';

const WIDTH = 330;
const HEIGHT = 220;
const JPEG_QUALITY = 0.74;
export const PICTURED_AFTER = 0.7;
const SLIP_STAYS = 4;
const FARTHEST_SUBJECT = 70;
const VIEW = { near: 26, wide: 46, subjectHeight: 7 };
// Held a little above the camera and to the side.
const FLASH = { color: new THREE.Color(1, 0.93, 0.82), aside: 0.9, above: 0.7 };

const $ = (id) => document.getElementById(id);
const pictureName = (find) => `picture-${find.replaceAll(' ', '-')}`;
const homes = new Map(houses.map((house) => [house.id, new THREE.Vector3(house.x, groundHeight(house.x, house.z) + (house.type === 'church' ? 7 : 2.2), house.z)]));

// Muri takes a picture whenever something turns up for the first time. The album outlives the round.
export class Album {
  constructor(village, onChange) {
    const { surprises, game, slip } = village;
    Object.assign(this, { game, slip, village, onChange });
    const stored = recall('album');
    this.found = new Set(Array.isArray(stored) ? stored.filter((find) => PICTURES.has(find)) : []);
    this.waiting = [];
    this.cards = new Map();
    $('album-pages').append(...PAGES.map((page) => this.page(page)));
    surprises.found.onAdd = (find) => this.notice(find);
    $('open-album').addEventListener('click', () => this.open());
    $('close-album').addEventListener('click', () => this.close());
    $('album-pages').addEventListener('click', ({ target }) => this.enlarge(target.closest('figure')));
    this.count();
  }

  get size() {
    return this.found.size;
  }

  get tally() {
    return `${this.found.size} of ${PICTURES.size}`;
  }

  page({ title: [estonian, english], pictures }) {
    const page = document.createElement('section');
    page.innerHTML = '<h3><span lang="et"></span> <small></small></h3><div></div>';
    page.querySelector('span').textContent = estonian;
    page.querySelector('small').textContent = english;
    page.lastChild.append(...Object.keys(pictures).map((find) => this.card(find)));
    return page;
  }

  card(find) {
    const { outline } = PICTURES.get(find);
    const card = document.createElement('figure');
    card.innerHTML = `<div><svg viewBox="0 -2 48 36" aria-hidden="true"><path d="${outline}"/></svg></div><figcaption></figcaption>`;
    this.cards.set(find, card);
    this.fill(find);
    return card;
  }

  fill(find) {
    const card = this.cards.get(find);
    const isFound = this.found.has(find);
    const [estonian, english] = PICTURES.get(find).caption;
    card.classList.toggle('found', isFound);
    card.ariaLabel = isFound ? null : 'Not found yet';
    card.tabIndex = isFound ? 0 : -1;
    card.lastChild.replaceChildren(...(isFound ? [Object.assign(document.createElement('b'), { lang: 'et', textContent: estonian }), english] : []));
    const photo = isFound ? recall(pictureName(find)) : null;
    if (photo) card.firstChild.replaceChildren(Object.assign(document.createElement('img'), { src: photo, alt: english }));
  }

  count() {
    $('album-count').textContent = this.tally;
    this.onChange(this.found);
  }

  // Takes in finds from before there was an album.
  admit(finds) {
    for (const find of finds) {
      if (!PICTURES.has(find) || this.found.has(find)) continue;
      this.found.add(find);
      this.fill(find);
    }
    this.count();
  }

  // A find without a picture gets one the next time it turns up.
  notice(find) {
    if (!PICTURES.has(find) || this.waiting.some((shot) => shot.find === find)) return;
    const isNew = !this.found.has(find);
    if (!isNew && recall(pictureName(find))) return;
    this.found.add(find);
    remember('album', [...this.found]);
    this.waiting.push({ find, isNew, at: this.game.clock + PICTURED_AFTER });
    this.fill(find);
    this.count();
  }

  // Called right after the game has drawn, while the canvas still holds the picture.
  afterDrawing() {
    if (this.game.state === 'title' || !this.waiting.length || this.waiting[0].at > this.game.clock) return;
    const { find, isNew } = this.waiting.shift();
    const photo = this.takePicture(find);
    remember(pictureName(find), photo);
    this.fill(find);
    if (!isNew) return;
    if (this.slip.isShown) {
      this.slip.attach(photo);
      return;
    }
    const [estonian, english] = PICTURES.get(find).caption;
    this.slip.show({ text: estonian, remark: `${english}. New in Muri's album.`, photo, seconds: SLIP_STAYS });
  }

  subject(find) {
    const { village } = this;
    const { camera, attraction, spectacle, pose } = village;
    const nearest = spectacle.filter(({ distance = 0 }) => distance < FARTHEST_SUBJECT)[0];
    return homes.get(find) ?? village.keepsakes.placeOf(find) ?? village.evenings.placeOf(find) ?? village.stories.cassettes.placeOf(find) ?? village.stories.lostShoe.placeOf(find) ?? village.stories.ownWays.placeOf(find) ?? village.stories.grove.placeOf(find) ?? village.stories.greyOne.placeOf(find) ?? village.stories.sleeper.placeOf(find) ?? village.stories.walkingTrees.placeOf(find) ?? village.stories.ball.placeOf(find) ?? village.stories.pisuhand.placeOf(find) ?? village.stories.toomas.placeOf(find) ?? village.stories.carPark.placeOf(find) ?? village.stories.sausages.placeOf(find) ?? village.stories.yards.placeOf(find) ?? attraction ?? (nearest ? new THREE.Vector3(nearest.x, groundHeight(nearest.x, nearest.z) + 0.8, nearest.z) : new THREE.Vector3(pose.x, pose.y + 0.9, pose.z).lerp(camera.position, -0.4));
  }

  // Turns the camera to the subject for one hidden frame and puts everything back before anyone sees it.
  takePicture(find) {
    const { village } = this;
    const { camera, renderer } = village;
    if (village.indoors.room) return this.develop(renderer.domElement);
    const { position, quaternion, fov } = camera.clone();
    const lampBefore = { position: shared.uVanLampPosition.value.clone(), color: shared.uVanLampColor.value.clone() };
    if (!village.stories.quietStops.isResting) this.aimAt(this.subject(find));
    village.renderStill();
    const photo = this.develop(renderer.domElement);
    shared.uVanLampPosition.value.copy(lampBefore.position);
    shared.uVanLampColor.value.copy(lampBefore.color);
    camera.position.copy(position);
    camera.quaternion.copy(quaternion);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    village.render();
    return photo;
  }

  // subject: a point, and with it a viewpoint, the height of what has to fit in, and the strength of a flash, where the usual ones will not do.
  aimAt(subject) {
    const { camera } = this.village;
    if (subject.viewpoint) camera.position.copy(subject.viewpoint);
    const distance = camera.position.distanceTo(subject);
    camera.lookAt(subject);
    const fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan((subject.height ?? VIEW.subjectHeight) / 2 / distance)), VIEW.near, VIEW.wide);
    const cutOff = Math.max(1, WIDTH / HEIGHT / camera.aspect);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * cutOff));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    if (!subject.flash) return;
    shared.uVanLampPosition.value.set(FLASH.aside, FLASH.above, 0).applyMatrix4(camera.matrixWorld);
    shared.uVanLampColor.value.copy(FLASH.color).multiplyScalar(subject.flash);
  }

  develop(source) {
    const paper = Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT });
    const share = Math.min(source.width / WIDTH, source.height / HEIGHT);
    const [width, height] = [WIDTH * share, HEIGHT * share];
    const ctx = paper.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, (source.width - width) / 2, (source.height - height) / 2, width, height, 0, 0, WIDTH, HEIGHT);
    return paper.toDataURL('image/jpeg', JPEG_QUALITY);
  }

  get isOpen() {
    return document.body.classList.contains('leafing');
  }

  open() {
    document.body.classList.add('leafing');
    $('close-album').focus();
  }

  close() {
    this.enlarge(null);
    document.body.classList.remove('leafing');
    $('open-album').focus();
  }

  // While a picture is large, the arrow keys leaf through the others, and escape puts it back.
  press(code) {
    const pictures = [...this.cards.values()].filter((card) => card.classList.contains('found'));
    const at = pictures.findIndex((card) => card.classList.contains('large'));
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[code];
    if (at < 0 || (!step && code !== 'Escape')) return false;
    if (!step) {
      this.enlarge(null);
      return true;
    }
    const next = pictures.at((at + step) % pictures.length);
    this.enlarge(next);
    next.focus();
    return true;
  }

  enlarge(card) {
    const wasLarge = card?.classList.contains('large');
    for (const other of this.cards.values()) other.classList.remove('large');
    if (card?.classList.contains('found') && !wasLarge) card.classList.add('large');
  }
}
