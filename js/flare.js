import * as THREE from 'three';

function drawFalloff() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const ctx = canvas.getContext('2d');
  const soft = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  soft.addColorStop(0, 'rgba(255,255,255,1)');
  soft.addColorStop(0.12, 'rgba(255,255,255,0.45)');
  soft.addColorStop(0.28, 'rgba(255,255,255,0.13)');
  soft.addColorStop(0.55, 'rgba(255,255,255,0.03)');
  soft.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = soft;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

let falloff;

// A point of light with a soft edge that always faces the camera. It starts dark.
export function makeFlare() {
  falloff ??= drawFalloff();
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: falloff, color: 0x000000, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  sprite.layers.set(1);
  return sprite;
}
