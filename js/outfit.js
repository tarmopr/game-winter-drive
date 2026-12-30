import { CarExtras } from './carExtras.js';
import { recall, remember } from './storage.js';

// What the car can wear. after: how many lines of Muri's list have to be crossed off first.
// takes: the places a piece needs, so two that need the same place are never worn together.
// seenFrom: where to stand to see it best, in radians from straight ahead of the car.
export const PIECES = [
  { name: 'cover', after: 3, takes: ['bonnet'], seenFrom: 0.5, label: 'Knitted cover', line: ['Muri kudus kapotile sooja katte.', 'Muri has knitted a warm cover for the bonnet.'] },
  { name: 'antlers', after: 6, takes: ['roof', 'grille'], seenFrom: 0.5, label: 'Antlers', line: ['Autole kasvasid sarved. Ja nina.', 'The car has grown antlers. And a nose.'] },
  { name: 'paint', after: 9, takes: ['skin'], seenFrom: 0.8, label: 'Paint', line: ['Tamme Jaan leidis kuurist värvi.', 'Jaan at Tamme found some paint in the shed.'] },
  { name: 'pike', after: 12, takes: ['nose'], seenFrom: 0.7, label: 'Golden pike', line: ['Haug saatis kuldse sugulase.', 'The pike has sent you a golden relative.'] },
  { name: 'wreath', after: 15, takes: ['grille'], seenFrom: 0.35, label: 'Spruce wreath', line: ['Saare Helgi punus autole pärja. Aknast silmi pööramata.', 'Helgi at Saare has made the car a wreath, without once looking away from her window.'] },
  { name: 'lights', after: 18, takes: ['eaves'], seenFrom: 0.8, label: 'Fairy lights', line: ['Põllu Ants andis jõulutuled. Tal on neid kolmed.', 'Ants at Põllu has given you his fairy lights. He has three sets.'] },
  { name: 'potatoes', after: 22, takes: ['hitch'], seenFrom: 2.3, label: 'Potatoes', line: ['Nurme Kalju laenas käru. Kartulid olid juba peal.', 'Kalju at Nurme has lent you his trailer. The potatoes came with it.'] },
  { name: 'skirt', after: 26, takes: ['skin'], seenFrom: 1.1, label: 'Skirt stripes', line: ['Vana Õie leidis kirstust seelikuriide. Jätkub tervele autole.', 'Õie at Vana found some skirt cloth in her chest. It goes all the way round the car.'] },
  { name: 'spoiler', after: 30, takes: ['tail'], seenFrom: 2.5, label: 'Spoiler', line: ['Tamme Jaan ehitas autole tiiva. Enne oli see aiapink.', 'Jaan at Tamme has built you a spoiler. It used to be a garden bench.'] },
  { name: 'pig', after: 34, takes: ['hitch'], seenFrom: 2.2, label: 'Pig', line: ['Soo Urmase siga tahab maailma näha.', 'The pig from Soo would like to see the world.'] },
  { name: 'flag', after: 38, takes: ['skin'], seenFrom: 0.9, label: 'Blue, black, white', line: ['Sinine, must ja valge. Kalju tõusis püsti.', 'Blue, black and white. Kalju stood up when he saw it.'] },
  { name: 'wheel', after: 42, takes: ['hitch'], seenFrom: 2.0, label: 'Spinning wheel', line: ['Kuuse Leida pani voki kärru. Sina sõidad, lõng valmib.', 'Leida at Kuuse has put her spinning wheel on the trailer. You drive, it spins.'] },
  { name: 'mittens', after: 46, takes: ['skin', 'bonnet'], seenFrom: 0.9, label: 'Mitten pattern', line: ['Muri ei osanud kudumist lõpetada. Nüüd on terve auto kinnas.', 'Muri did not know how to stop knitting. The whole car is a mitten now.'] },
  { name: 'barrel', after: 50, takes: ['hitch'], seenFrom: 2.4, label: 'Sauna', line: ['Ranna Kaja pani sauna ratastele. Leili saab sõidu ajal.', 'Kaja at Ranna has put a sauna on wheels. It steams as you go.'] },
  { name: 'gold', after: 58, takes: ['skin'], seenFrom: 0.8, label: 'Gold', line: ['Nimekiri täis, auto kullast. Muri lihvis ise.', 'The list is full and the car is made of gold. Muri polished it himself.'] },
];
// The last thing there was to earn before the car had a wardrobe.
const EARNED_BEFORE_WARDROBE = 12;
const MANY = ['Autol on nüüd terve riidekapp.', 'The car has a whole wardrobe now. You will find it in the pause menu.'];
const PAINT = PIECES.find(({ name }) => name === 'paint');
const needsSamePlace = (one, other) => one !== other && one.takes.some((place) => other.takes.includes(place));

// Keeps in mind what the car has been given and what it wears.
export class Outfit {
  constructor({ car, trailer }, environment) {
    Object.assign(this, { car, trailer });
    const worn = recall('extras');
    this.worn = { ...worn };
    this.paints = recall('paints') ?? { punane: this.worn.paint ?? 0 };
    this.earned = recall('outfit-lines') ?? (worn ? EARNED_BEFORE_WARDROBE : 0);
    this.extras = new CarExtras(car, environment);
    car.whenChanged(() => this.dress());
  }

  // A new piece is put on at once if its place is free. Returns what there is to say about whatever has come since the last time.
  earn(lines) {
    const fresh = PIECES.filter(({ after }) => after > this.earned && after <= lines);
    this.earned = lines;
    remember('outfit-lines', lines);
    const isOvergrown = fresh.length > 2;
    if (!isOvergrown) for (const piece of fresh) if (!PIECES.some((other) => this.isOn(other) && needsSamePlace(piece, other))) this.putOn(piece);
    this.dress();
    return isOvergrown ? [MANY] : fresh.map(({ line }) => line);
  }

  isUnlocked({ after }) {
    return this.earned >= after;
  }

  get unlocked() {
    return PIECES.filter((piece) => this.isUnlocked(piece));
  }

  get locked() {
    return PIECES.filter((piece) => !this.isUnlocked(piece));
  }

  // Until Jaan finds his paint, every car wears the colour it came in.
  // Counts round and round, so 0 is always that colour.
  colourOf({ id, paints }) {
    return this.isUnlocked(PAINT) ? (this.paints[id] ?? 0) % paints.length : 0;
  }

  isOn(piece) {
    if (!this.isUnlocked(piece)) return false;
    return piece === PAINT ? this.colourOf(this.car.car) > 0 && !this.wearsOver(PAINT) : Boolean(this.worn[piece.name]);
  }

  wearsOver(piece) {
    return this.unlocked.some((other) => needsSamePlace(piece, other) && this.worn[other.name]);
  }

  putOn(piece) {
    for (const other of PIECES) if (needsSamePlace(piece, other)) this.worn[other.name] = false;
    if (piece === PAINT) this.paints[this.car.car.id] = this.colourOf(this.car.car) || 1;
    else this.worn[piece.name] = true;
  }

  // Every car has several tins of paint, so pressing that one again opens the next tin.
  toggle(piece) {
    const isOn = this.isOn(piece);
    if (!isOn) this.putOn(piece);
    else if (piece === PAINT) this.paints[this.car.car.id] = this.colourOf(this.car.car) + 1;
    else this.worn[piece.name] = false;
    this.dress();
  }

  dress() {
    const worn = new Set(this.unlocked.filter((piece) => this.isOn(piece)).map(({ name }) => name));
    this.extras.wear(worn);
    this.car.paint(this.car.car.paints[this.colourOf(this.car.car)]);
    this.car.putOnCoat(worn);
    this.trailer.load(worn);
    remember('extras', this.worn);
    remember('paints', this.paints);
  }
}
