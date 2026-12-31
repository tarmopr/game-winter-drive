import { Mummers, MARDID, KADRID } from './mummers.js';
import { NewYearGoat } from './goat.js';
import { PouringLuck } from './pouringLuck.js';
import { FlagDay } from './flagDay.js';
import { SledgeRide } from './sledgeRide.js';
import { soon } from './tailor.js';

const DAY = 86400000;
const SHROVE_TUESDAY_BEFORE_EASTER = 47;
const ANNOUNCED_AFTER = 7;

const onDays = (month, first, last = first) => (date) => date.getMonth() + 1 === month && date.getDate() >= first && date.getDate() <= last;

function easterSunday(year) {
  const century = Math.floor(year / 100);
  const golden = year % 19;
  const epact = (19 * golden + century - Math.floor(century / 4) - Math.floor((century - Math.floor((century + 8) / 25) + 1) / 3) + 15) % 30;
  const weekday = (32 + 2 * (century % 4) + 2 * Math.floor((year % 100) / 4) - epact - (year % 4)) % 7;
  const shift = Math.floor((golden + 11 * epact + 22 * weekday) / 451);
  const position = epact + weekday - 7 * shift + 114;
  return new Date(year, Math.floor(position / 31) - 1, (position % 31) + 1);
}

function isShrovetide(date) {
  const today = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const daysToEaster = Math.round((easterSunday(date.getFullYear()) - today) / DAY);
  return daysToEaster >= SHROVE_TUESDAY_BEFORE_EASTER && daysToEaster <= SHROVE_TUESDAY_BEFORE_EASTER + 2;
}

const HOLIDAYS = [
  { name: 'mardipaev', isOn: onDays(11, 9, 10), title: ['Täna on mardipäev', "St Martin's day: mummers are about"], visitors: { mardipaev: (...village) => new Mummers(...village, MARDID) } },
  { name: 'kadripaev', isOn: onDays(11, 24, 25), title: ['Täna on kadripäev', "St Catherine's day: the kadrid are about"], visitors: { kadripaev: (...village) => new Mummers(...village, KADRID) } },
  { name: 'naarid', isOn: (date) => onDays(12, 28, 31)(date) || onDays(1, 1, 6)(date), title: ['Käes on näärid', 'New Year: mind the goat and the hot tin'], visitors: { naarid: (...village) => new NewYearGoat(...village), 'pouring-luck': (...village) => new PouringLuck(...village) } },
  { name: 'flag-day', isOn: onDays(2, 24), title: ['Head vabariigi aastapäeva!', 'Happy Independence Day!'], visitors: { 'flag-day': (...village) => new FlagDay(...village) } },
  { name: 'vastlapaev', isOn: isShrovetide, title: ['Täna on vastlapäev', 'Shrovetide: the longest slide wins'], visitors: { vastlapaev: (...village) => new SledgeRide(...village) } },
];

export const holidaysOn = (date) => HOLIDAYS.filter(({ isOn }) => isOn(date));

// Knows the real date and brings out whoever visits the village on it. Only today's visitors are ever built.
export class Calendar {
  constructor(scene, application) {
    this.scene = scene;
    this.village = application;
    this.game = application.game;
    this.festivities = [];
    this.built = new Map();
    this.note = document.getElementById('holiday');
    this.picker = document.getElementById('calendar');
    this.picker.addEventListener('change', () => this.celebrate(this.picker.value));
    this.celebrate('today');
  }

  celebrate(choice) {
    for (const festivity of this.festivities) {
      festivity.leave();
      festivity.root.removeFromParent();
    }
    this.holidays = choice === 'today' ? holidaysOn(new Date()) : HOLIDAYS.filter(({ name }) => name === choice);
    this.visitors = new Map(this.holidays.flatMap(({ visitors }) => Object.entries(visitors).map(([name, build]) => [name, this.invite(name, build)])));
    this.festivities = [...this.visitors.values()];
    this.note.textContent = this.holidays.map(({ title: [estonian, english] }) => `${estonian}. ${english}.`).join(' ');
    this.announceAt = ANNOUNCED_AFTER;
    this.clock = 0;
  }

  // Whoever has been here before is not built again.
  invite(name, build) {
    if (!this.built.has(name)) this.built.set(name, soon(() => build(this.scene, this.village)));
    const visitor = this.built.get(name);
    this.scene.add(visitor.root);
    visitor.reset();
    return visitor;
  }

  get out() {
    return this.festivities.flatMap(({ out = [] }) => out);
  }

  get roots() {
    return this.festivities.filter(({ root }) => !root.visible).map(({ root }) => root);
  }

  reset() {
    this.announceAt = ANNOUNCED_AFTER;
    this.clock = 0;
    for (const festivity of this.festivities) festivity.reset();
  }

  save() {
    const visits = Object.fromEntries([...this.visitors].map(([name, visitor]) => [name, visitor.save()]));
    return { day: this.picker.value, ...visits };
  }

  restore({ day, ...saved }) {
    if (day && day !== this.picker.value) {
      this.picker.value = day;
      this.celebrate(day);
    }
    this.announceAt = Infinity;
    for (const [name, visitor] of this.visitors) if (saved[name]) visitor.restore(saved[name]);
  }

  get attraction() {
    for (const { attraction } of this.festivities) if (attraction) return attraction;
    return null;
  }

  get spectacle() {
    return this.festivities.flatMap(({ spectacle = [] }) => spectacle);
  }

  update(dt) {
    this.clock += dt;
    if (this.clock > this.announceAt && this.holidays.length && !this.attraction && !this.game.isTalking && this.game.state === 'driving') {
      this.announceAt = Infinity;
      this.game.say(...this.holidays[0].title, 4.5);
    }
    for (const festivity of this.festivities) festivity.update(dt);
  }

  get deed() {
    return this.festivities.map(({ deed }) => deed).find(Boolean) ?? null;
  }

  hearHorn() {
    return this.festivities.some((festivity) => festivity.hearHorn?.());
  }
}
