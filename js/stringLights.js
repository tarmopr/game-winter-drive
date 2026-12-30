import * as THREE from 'three';
import { MAX_GROUPS } from './lighting.js';

// The ends of the branches that a string of lights touches on its way round a tree, from the top down.
export function lightString(ends, height) {
  const turns = 8;
  const steps = 150;
  const free = new Set(ends);
  const string = [];
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const h = height * (0.94 - 0.80 * t ** 0.82);
    const angle = t * turns * Math.PI * 2;
    let best = null;
    let bestMiss = 0.5;
    for (const p of free) {
      const turn = Math.atan2(p.z, p.x) - angle;
      const miss = Math.abs(p.y - h) + Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) * Math.hypot(p.x, p.z) * 0.8;
      if (miss < bestMiss) {
        bestMiss = miss;
        best = p;
      }
    }
    if (!best) continue;
    free.delete(best);
    string.push(best);
  }
  return string;
}

const groupGlowVertex = /* glsl */ `
attribute vec3 bulb; varying vec3 vGlow; varying vec3 vFacing; uniform float uGroupLevel[${MAX_GROUPS}];
void main() {
  float level = uGroupLevel[int(bulb.x)];
  float on = smoothstep(bulb.y * 0.8, bulb.y * 0.8 + 0.2, level);
  vec4 centre = viewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
  float grow = max(1.0, -centre.z * GROW);
  vGlow = vec3(1.0, 0.63, 0.27) * bulb.z * (UNLIT + on) / (grow * grow * 0.6 + 0.4);
  vFacing = normalize((viewMatrix * instanceMatrix * vec4(normal, 0.0)).xyz);
  vec3 offset = (viewMatrix * instanceMatrix * vec4(position, 0.0)).xyz;
  gl_Position = projectionMatrix * vec4(centre.xyz + offset * grow * max(on, SHOWN_OFF), 1.0);
}`;

// Each instance has three figures in `bulb`: whose level it follows, when its turn comes, from 0 to 1, and how bright it is.
export function groupGlowMaterial(defines, levels) {
  return new THREE.ShaderMaterial({
    defines, uniforms: { uGroupLevel: levels }, vertexShader: groupGlowVertex,
    fragmentShader: 'varying vec3 vGlow; varying vec3 vFacing; void main() { float core = CORE * pow(max(vFacing.z, 0.0), 4.0); gl_FragColor = vec4(vGlow * (0.5 + core) + vGlow.r * vec3(0.0, 0.18, 0.30) * core, 1.0); }',
  });
}

export const bulbMaterial = (levels) => groupGlowMaterial({ GROW: '0.075', UNLIT: '0.0', SHOWN_OFF: '0.0', CORE: '1.6' }, levels);
