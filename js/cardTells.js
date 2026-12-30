import * as THREE from 'three';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const LASTS = 1.7;

const looksAt = (away) => function* (guest) {
  guest.gaze = guest.root.position.clone().add(away);
  yield* guest.wait(LASTS);
  guest.gaze = null;
};

const looksAside = looksAt(v3(0.5, 1.75, 1.2));

function* hums(guest, sound) {
  sound.hum(guest.pitch * 1.3);
  yield* looksAside(guest);
}

const HAND_AT_MOUSTACHE = { forward: 1.20, out: 0.35, bend: 2.35, inward: 0.80 };

function* strokesMoustache(guest) {
  let passed = 0;
  guest.put(0, () => ({ ...HAND_AT_MOUSTACHE, inward: HAND_AT_MOUSTACHE.inward + 0.09 * Math.sin(passed * 6) }));
  while (passed < LASTS) passed += yield;
  guest.put(0, null);
}

// What gives somebody away, as one reads it and as one sees it. At times it means nothing at all.
export const TELLS = {
  kalju: { says: ['silub vuntse', 'strokes his moustache'], act: strokesMoustache },
  pastor: { says: ['vaatab lakke', 'studies the ceiling'], act: looksAt(v3(0.1, 2.6, 0.9)) },
  leida: { says: ['ümiseb', 'hums a little tune'], act: hums },
};
