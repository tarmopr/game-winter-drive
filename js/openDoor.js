import * as THREE from 'three';
import { HEAD_FROM_BED, WEARS } from './peeker.js';
import { smoothstep } from './util.js';

// In front of the handle, which would stick out of the light otherwise.
const PROUD = 0.085;
const OPENS_IN = 0.55;
const FACE_AT = 1.42;
const STANDS_ASIDE = 0.10;
const GLOW = { color: new THREE.Color(30, 17, 7), up: 1.55, out: 0.55 };

const vertexShader = /* glsl */`
  varying vec2 vAt;
  uniform vec2 size;

  void main() {
    vAt = position.xy * size;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */`
  varying vec2 vAt;
  uniform float open, wears, faces;
  uniform vec2 size;
  uniform vec3 tint;
${HEAD_FROM_BED}
  // A nightshirt down to the shins, two thin legs in slippers, and both hands up in surprise.
  float nightshirt(vec2 p) {
    float down = clamp((-0.30 - p.y) / 0.84, 0.0, 1.0);
    float hem = -1.14 + 0.012 * sin(p.x * 46.0);
    float cloth = max(abs(p.x - 0.01) - mix(0.150, 0.262, pow(down, 0.8)), max(p.y + 0.27, hem - p.y));
    float body = min(cloth, taper(p, vec2(-0.085, -0.335), vec2(0.100, -0.335), 0.082, 0.082));
    for (int i = 0; i < 2; i++) {
      float side = float(i) * 2.0 - 1.0;
      vec2 elbow = vec2(side * 0.290, -0.50);
      body = min(body, taper(p, vec2(side * 0.130, -0.35), elbow, 0.070, 0.056));
      body = min(body, taper(p, elbow, vec2(side * 0.300, -0.23), 0.054, 0.046));
      body = min(body, taper(p, vec2(side * 0.300, -0.20), vec2(side * 0.305, -0.12), 0.034, 0.026));
      body = min(body, taper(p, vec2(side * 0.095, -1.10), vec2(side * 0.095, -1.38), 0.036, 0.028));
      body = min(body, taper(p, vec2(side * 0.095, -1.385), vec2(side * 0.095 - 0.070, -1.395), 0.034, 0.026));
    }
    return body;
  }

  void main() {
    // It opens inwards, hung on the left: what is left of it narrows towards the hinge.
    float leaf = size.x * (0.5 - 0.86 * open);
    if (vAt.x < leaf) {
      if (open < 0.02) discard;
      gl_FragColor = vec4(tint * mix(0.05, 0.40, smoothstep(-0.5 * size.x, leaf, vAt.x)) * open, 1.0);
    } else {
      vec2 p = vec2((vAt.x - ${STANDS_ASIDE.toFixed(2)}) * faces, vAt.y - ${FACE_AT.toFixed(2)});
      float shade = 1.0 - smoothstep(-0.008, 0.010, min(headAndNeck(p, wears), nightshirt(p)));
      vec3 room = mix(vec3(0.95, 0.47, 0.16), vec3(1.55, 0.95, 0.42), smoothstep(0.0, 1.6, vAt.y));
      gl_FragColor = vec4(mix(room, vec3(0.030, 0.016, 0.009), 0.94 * shade), 1.0);
    }
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// A front door that opens by itself for a moment, with a lit room and whoever has got out of bed behind it. The doors of the houses are painted on.
export class OpenDoor {
  constructor(scene) {
    this.uniforms = { open: { value: 0 }, wears: { value: 0 }, faces: { value: 1 }, size: { value: new THREE.Vector2(1, 1) }, tint: { value: new THREE.Color() } };
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
      new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader, fragmentShader }));
    this.mesh.visible = false;
    this.lamp = { position: new THREE.Vector3(), color: GLOW.color, distance: 0 };
    scene.add(this.mesh);
  }

  // looksTo: -1 or 1, on which side of the door there is something to see.
  hangAt(doorway, onHead, looksTo) {
    const { house: { groundY, yaw, entrance: { floor, width, height, tint } } } = doorway;
    const { x, z } = doorway.before(PROUD);
    this.mesh.position.set(x, groundY + floor, z);
    this.mesh.rotation.y = yaw;
    this.mesh.scale.set(width, height, 1);
    this.uniforms.tint.value.setRGB(...tint);
    this.uniforms.size.value.set(width, height);
    this.uniforms.wears.value = WEARS[onHead];
    this.uniforms.faces.value = -looksTo;
    const before = doorway.before(GLOW.out);
    this.lamp.position.set(before.x, groundY + floor + GLOW.up, before.z);
    this.clock = 0;
    this.update(0);
    this.mesh.visible = true;
  }

  update(dt) {
    this.clock += dt;
    this.uniforms.open.value = smoothstep(0, 1, this.clock / OPENS_IN);
  }

  close() {
    this.mesh.visible = false;
  }
}
