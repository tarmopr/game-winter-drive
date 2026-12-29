import { makeRandom } from './util.js';

const SPEAKER = 'kärt';
const QUIET_BETWEEN = 26;
const SMALL_TALK_EVERY = 95;
const SYLLABLES = 8;
const PITCH = 104;
const SPEAKS_FOR = 1.6;
const FAST = 17;
const HARD = 3;

const LINES = {
  greeting: [
    ['Tere. Mina olen KÄRT. Ma tean kõike, välja arvatud seda, kuhu me läheme.', 'Hello. I am KÄRT. I know everything except where we are going.'],
    ['Tere jälle. Ma ei igatsenud. Ma lihtsalt lugesin sekundeid.', 'Hello again. I did not miss you. I only counted the seconds.'],
  ],
  bump: [
    ['See oli takistus. Ma mainin seda igaks juhuks.', 'That was an obstacle. I mention it just in case.'],
    ['Kere on terve. Uhkus veidi mõlkis.', 'Bodywork intact. Pride slightly dented.'],
    ['Ma oleksin pidurdanud. Aga keegi ei küsinud.', 'I would have braked. But nobody asked.'],
  ],
  dark: [
    ['Tuled on kustus. Kas me peidame end või säästame?', 'The lights are off. Are we hiding, or saving?'],
    ['Pimedas olen ma ilusam. Aga kraav ka lähemal.', 'I look better in the dark. The ditch is closer, too.'],
  ],
  fast: [
    ['Kiirus on vabatahtlik. Libedus ei ole.', 'Speed is optional. Ice is not.'],
    ['Keegi ei oota nii väga. Ma kontrollisin.', 'Nobody is waiting that eagerly. I checked.'],
  ],
  muri: [
    ['Roolis on koer. Näitajad on paranenud.', 'A dog is at the wheel. The readings have improved.'],
    ['Muri sõidab. Mina vaatan aknast välja.', 'Muri is driving. I shall look out of the window.'],
  ],
  roof: [
    ['Minu katusel on korv. Selleks mind ehitati, öeldi mulle.', 'There is a crate on my roof. This, I was told, is what I was built for.'],
  ],
  quiet: [
    ['Väljas on kümme kraadi külma. Sees on koer.', 'It is ten below outside. Inside, there is a dog.'],
    ['Ma arvutasin välja elu mõtte. See on ahjusoe leib.', 'I have calculated the meaning of life. It is warm bread.'],
    ['Teised autod ei räägi minuga. Ma pean seda viisakuseks.', 'Other cars do not speak to me. I take it as good manners.'],
    ['Järgmise ristmikuni on viis minutit vaikust. Naudi.', 'Five minutes of silence to the next crossing. Enjoy.'],
    ['Mul on turbonupp. See paneb istmesoojenduse tööle.', 'I do have a turbo button. It turns on the seat heating.'],
    ['Kui sa laulad, siis mina ei salvesta. Ausõna.', 'If you sing, I will not record it. Word of honour.'],
  ],
};

// The one car that talks: dry, calm and never in a hurry to do it again.
export class KartTalk {
  constructor({ car, game, sound, physics }, chauffeur) {
    Object.assign(this, { car, game, sound, physics, chauffeur });
    this.random = makeRandom(73);
    this.clock = 0;
    this.nextLine = new Map();
    this.reset();
  }

  reset() {
    this.speaksUntil = 0;
    this.quietUntil = 0;
    this.hasGreeted = false;
    this.wasMuriDriving = false;
    this.wasLit = true;
    this.smallTalkAt = this.clock + SMALL_TALK_EVERY;
  }

  save() {
    return {};
  }

  restore() {
    this.reset();
  }

  get isOnTheRoad() {
    return this.car.car.id === SPEAKER;
  }

  get hasCrate() {
    return this.car.parcels.some((parcel) => parcel.visible);
  }

  hit(impact) {
    if (impact > HARD) this.wants = 'bump';
  }

  update(dt, headlights) {
    this.clock += dt;
    const { uVoice } = this.car.materials.aurora.uniforms;
    const left = this.speaksUntil - this.clock;
    uVoice.value = left > 0 ? 0.55 + 0.45 * Math.sin(this.clock * 23) * Math.sin(this.clock * 9.1) : uVoice.value * Math.exp(-6 * dt);
    if (!this.isOnTheRoad) {
      this.hasGreeted = false;
      this.wants = null;
      return;
    }
    this.notice(headlights);
    if (!this.hasGreeted) this.wants = 'greeting';
    if (!this.wants || this.game.isTalking || this.game.isWrappingUp) return;
    if (!this.hasGreeted || this.clock >= this.quietUntil) this.speak(this.wants);
    this.hasGreeted = true;
    this.wants = null;
  }

  notice(headlights) {
    const isMuriDriving = this.chauffeur().isDriving;
    if (isMuriDriving && !this.wasMuriDriving) this.wants = 'muri';
    else if (this.wasLit && !headlights) this.wants = 'dark';
    else if (!this.wants && Math.hypot(this.physics.vx, this.physics.vz) > FAST) this.wants = 'fast';
    else if (!this.wants && this.clock > this.smallTalkAt) this.wants = this.hasCrate && this.random() < 0.3 ? 'roof' : 'quiet';
    this.wasMuriDriving = isMuriDriving;
    this.wasLit = headlights;
  }

  speak(topic) {
    const turn = this.nextLine.get(topic) ?? 0;
    const lines = LINES[topic];
    this.nextLine.set(topic, turn + 1);
    const [estonian, english] = lines[turn % lines.length];
    this.game.say(`KÄRT: „${estonian}“`, english, 5.5);
    this.sound.synthVoice(SYLLABLES, PITCH);
    this.speaksUntil = this.clock + SPEAKS_FOR;
    this.quietUntil = this.clock + QUIET_BETWEEN;
    this.smallTalkAt = this.clock + SMALL_TALK_EVERY;
  }
}
