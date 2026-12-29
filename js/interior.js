import * as THREE from 'three';
import { Kit } from './kit.js';
import { shared } from './lighting.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// Rooms hang high above the village, out of reach of its fog and its headlights.
export const ABOVE_VILLAGE = 60;

const flameVertex = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const flameFragment = /* glsl */ `
uniform sampler2D uNoise; uniform float uTime, uSeed, uVigour;
varying vec2 vUv;
void main() {
  vec2 q = vec2((vUv.x - 0.5) * 2.0, vUv.y);
  float t = uTime * 0.9 + uSeed * 7.3;
  float sway = (texture2D(uNoise, vec2(uSeed * 0.31, q.y * 0.30 - t * 0.42)).g - 0.5) * q.y * 0.9;
  float lick = texture2D(uNoise, vec2(q.x * 0.22 + uSeed, q.y * 0.26 - t * 0.55)).g * 0.65 + texture2D(uNoise, vec2(q.x * 0.55 - uSeed, q.y * 0.6 - t * 0.95)).b * 0.35;
  float body = 1.0 - abs(q.x + sway) * mix(1.05, 2.9, q.y) - q.y * mix(1.15, 0.75, uVigour);
  float heat = smoothstep(0.05, 0.75, body + (lick - 0.5) * 1.25);
  heat *= smoothstep(0.0, 0.06, vUv.y);
  vec3 color = mix(vec3(0.9, 0.12, 0.01), vec3(1.7, 0.62, 0.10), smoothstep(0.1, 0.6, heat));
  color = mix(color, vec3(2.6, 1.7, 0.7), smoothstep(0.55, 1.0, heat));
  gl_FragColor = vec4(color * heat * 1.5, heat);
}`;

// A room with ordinary lamps, seen from fixed places. Everything in it stands on y = 0 of its root.
export class Interior {
  constructor(village) {
    this.village = village;
    this.scene = new THREE.Scene();
    this.root = new THREE.Group();
    this.root.position.y = ABOVE_VILLAGE;
    this.scene.add(this.root);
    this.kit = new Kit().setFrame(0, 0, 0, 0);
    this.lamps = [];
    this.fires = [];
    this.materials = this.makeMaterials(village.materials);
  }

  makeMaterials(outdoors) {
    const textured = (name, roughness = 0.82) => {
      const { map, normalMap, normalScale } = outdoors[name];
      return new THREE.MeshStandardMaterial({ map, normalMap, normalScale, roughness, vertexColors: true });
    };
    const plain = (roughness, metalness = 0) => new THREE.MeshStandardMaterial({ roughness, metalness, vertexColors: true });
    return {
      ...Object.fromEntries(['boardV', 'boardH', 'log', 'logEnds', 'brick', 'plaster', 'stone'].map((name) => [name, textured(name)])),
      varnish: textured('boardH', 0.28),
      paint: plain(0.55),
      cloth: plain(0.95),
      polish: plain(0.12),
      metal: plain(0.26, 0.9),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
      figure: plain(0.78),
    };
  }

  // How dark the corners are.
  get contactShade() {
    return 1;
  }

  add(object, x = 0, y = 0, z = 0) {
    object.position.set(x, y, z);
    this.root.add(object);
    return object;
  }

  pointLight(x, y, z, color, power, distance = 9) {
    return this.add(new THREE.PointLight(color, power, distance, 2), x, y, z);
  }

  // The one lamp of the room whose shadows can be seen.
  shadowLight(x, y, z, [tx, ty, tz], color, power, { angle = 1.15, softness = 5, distance = 9, size = 1024 } = {}) {
    const light = this.add(new THREE.SpotLight(color, power, distance, angle, 0.7, 2), x, y, z);
    this.add(light.target, tx, ty, tz);
    light.castShadow = true;
    light.shadow.mapSize.set(size, size);
    light.shadow.radius = softness;
    light.shadow.bias = -0.0006;
    light.shadow.normalBias = 0.02;
    light.shadow.camera.near = 0.25;
    return light;
  }

  // A soft halo in the air round a lamp.
  halo(x, y, z, color) {
    this.lamps.push({ position: v3(x, y + ABOVE_VILLAGE, z), color: new THREE.Color(...color) });
  }

  fire(x, y, z, width, height, yaw, tongues = 3) {
    for (let i = 0; i < tongues; i++) {
      const uniforms = { uNoise: shared.uNoise, uTime: shared.uTime, uSeed: { value: 0.37 + i * 0.61 }, uVigour: { value: 0.5 } };
      const material = new THREE.ShaderMaterial({ uniforms, vertexShader: flameVertex, fragmentShader: flameFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const share = tongues === 1 ? 0 : i / (tongues - 1) - 0.5;
      const flame = this.add(new THREE.Mesh(new THREE.PlaneGeometry(width * (0.75 - Math.abs(share) * 0.5), height * (1 - Math.abs(share) * 0.5)).translate(0, height * (0.5 - Math.abs(share) * 0.25), 0), material), x + Math.cos(yaw) * share * width * 0.55, y, z - Math.sin(yaw) * share * width * 0.55);
      flame.rotation.y = yaw + share * 0.5;
      flame.layers.set(1);
      this.fires.push(uniforms);
    }
  }

  picture(canvas, x, y, z, width, height, yaw, { brightness = 1, isLit = false } = {}) {
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    const Material = isLit ? THREE.MeshBasicMaterial : THREE.MeshStandardMaterial;
    const picture = this.add(new THREE.Mesh(new THREE.PlaneGeometry(width, height), new Material({ map: texture, color: new THREE.Color().setScalar(brightness) })), x, y, z);
    picture.rotation.y = yaw;
    return picture;
  }

  // Walls facing the room, given its corners.
  wall(material, [x0, z0], [x1, z1], from, to, color) {
    this.kit.quad(material, v3(x0, from, z0), v3(x1, from, z1), v3(x1, to, z1), v3(x0, to, z0), color);
  }

  floorAndCeiling(material, [x0, z0], [x1, z1], y, color, isCeiling = false) {
    const corners = [v3(x0, y, z1), v3(x1, y, z1), v3(x1, y, z0), v3(x0, y, z0)];
    if (isCeiling) corners.reverse();
    const [width, depth] = [(x1 - x0) / 1.6, (z1 - z0) / 1.6];
    this.kit.quad(material, ...corners, color, isCeiling ? [[0, depth], [width, depth], [width, 0], [0, 0]] : [[0, 0], [width, 0], [width, depth], [0, depth]]);
  }

  // Puts the furniture in place, then lets the room light itself: what the lamps make bright, shines back on everything.
  settle(reflectionsFrom) {
    const furniture = this.kit.finish(this.root, this.materials);
    furniture.traverse((part) => {
      if (!part.isMesh || part.material === this.materials.glow) return;
      part.castShadow = part.receiveShadow = true;
    });
    this.scene.updateMatrixWorld(true);
    const { renderer } = this.village;
    const generator = new THREE.PMREMGenerator(renderer);
    const from = v3(...reflectionsFrom).setY(reflectionsFrom[1] + ABOVE_VILLAGE);
    this.scene.environment = generator.fromScene(this.scene, 0.03, 0.05, 30, { position: from }).texture;
    generator.dispose();
  }

  castShadowsOf(root) {
    root.traverse((part) => {
      if (part.isMesh) part.castShadow = part.receiveShadow = true;
    });
  }
}
