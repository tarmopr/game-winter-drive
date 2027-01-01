import { damp } from './util.js';

const COMES = 0.9;
const MAP = '#include <color_fragment>';
// Skin is bright and much redder than it is blue or green. Hair, even fair hair, glasses and eyes are not.
const REDDENS = `${MAP}
  float skin = smoothstep(0.24, 0.40, vColor.r) * smoothstep(0.30, 0.48, (vColor.r - vColor.b) / max(vColor.r, 0.01)) * (1.0 - smoothstep(0.61, 0.67, vColor.g / max(vColor.r, 0.01)));
  diffuseColor.rgb *= mix(vec3(1.0), vec3(1.22, 0.50, 0.46), skin * uFlush);`;

// What happens to a face that has been holding its breath.
export class Flush {
  constructor(material) {
    this.pale = material;
    this.amount = { value: 0 };
    this.wanted = 0;
    this.red = material.clone();
    this.red.onBeforeCompile = (shader) => {
      shader.uniforms.uFlush = this.amount;
      shader.fragmentShader = `uniform float uFlush;\n${shader.fragmentShader.replace(MAP, REDDENS)}`;
    };
    this.red.customProgramCacheKey = () => 'flush';
  }

  tint(head) {
    this.change(head, this.pale, this.red);
  }

  washOff(head) {
    this.change(head, this.red, this.pale);
  }

  change(head, from, to) {
    head.traverse((part) => {
      if (part.material === from) part.material = to;
    });
  }

  update(dt) {
    this.amount.value = damp(this.amount.value, this.wanted, COMES, dt);
  }
}
