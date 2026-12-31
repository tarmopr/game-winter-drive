import { Sheet, choiceButton } from './sheet.js';
import { recall, remember } from './storage.js';

const $ = (id) => document.getElementById(id);

// Everything that can be set, in words for somebody who has never set anything. The first value is the usual one.
const SETTINGS = [
  {
    id: 'steering', name: 'Steering', about: 'How you turn the car.', isForTouch: true,
    values: [
      { id: 'buttons', name: 'Buttons', about: 'Two arrows: left and right.' },
      { id: 'slide', name: 'Slide bar', about: 'Push a thumb sideways. The further, the sharper.' },
      { id: 'tilt', name: 'Tilt the phone', about: 'Turn the phone like a steering wheel.' },
    ],
  },
  {
    id: 'pedals', name: 'Pedals', about: 'Which thumb holds the gas and the brake. The other one steers.', isForTouch: true,
    values: [
      { id: 'right', name: 'Right thumb', about: 'Steering on the left.' },
      { id: 'left', name: 'Left thumb', about: 'Steering on the right.' },
    ],
  },
  {
    id: 'quality', name: 'Graphics', about: 'How fine the picture is. If the game stutters or the phone gets warm, choose a lower one. The game opens anew, and your round waits.',
    values: [
      { id: 'low', name: 'Low', about: 'The lightest. Best for phones.' },
      { id: 'medium', name: 'Medium', about: 'Sharper, with finer shadows.' },
      { id: 'high', name: 'High', about: 'The finest. For computers and strong phones.' },
    ],
  },
  {
    id: 'battery', name: 'Battery', about: 'Fewer pictures a second keep the phone cool and make the battery last.',
    values: [
      { id: 'normal', name: 'Normal', about: 'The smoothest driving.' },
      { id: 'save', name: 'Save it', about: '30 pictures a second. A little less smooth.' },
    ],
  },
  {
    id: 'frame-rate', name: 'Frame rate', about: 'Small figures in the corner, for finding out why it stutters. Nobody needs them for playing.',
    values: [
      { id: 'hidden', name: 'Hidden', about: 'Nothing but the village.' },
      { id: 'shown', name: 'Shown', about: 'Pictures a second, work for each, and sharpness.' },
    ],
  },
];

// The choices that are remembered from one day to the next. Whoever they concern offers them, and is told of every change.
export class Settings extends Sheet {
  constructor() {
    super($('settings'), document.querySelectorAll('.set'));
    this.offered = new Map();
    this.rows = new Map(SETTINGS.map((setting) => [setting.id, this.row(setting)]));
    $('settings-rows').append(...this.rows.values());
  }

  // Returns what is chosen now, or else the usual.
  offer(id, apply, usual = SETTINGS.find((setting) => setting.id === id).values[0].id) {
    const { values } = SETTINGS.find((setting) => setting.id === id);
    const stored = recall(id);
    const chosen = values.some((value) => value.id === stored) ? stored : usual;
    this.offered.set(id, { chosen, apply });
    this.draw();
    return chosen;
  }

  choose(id, value) {
    const setting = this.offered.get(id);
    if (setting.chosen === value) return;
    this.put(id, value);
    setting.apply(value);
  }

  // Without telling anybody. The remark stands there instead of the explanation.
  put(id, value, remark = null) {
    Object.assign(this.offered.get(id), { chosen: value, remark });
    remember(id, value);
    this.draw();
  }

  row({ name, about, isForTouch }) {
    const row = document.createElement('section');
    row.classList.toggle('for-touch', Boolean(isForTouch));
    row.append(Object.assign(document.createElement('h3'), { textContent: name }), Object.assign(document.createElement('p'), { textContent: about }), document.createElement('div'));
    return row;
  }

  draw() {
    for (const { id, about, values } of SETTINGS) {
      const { chosen, remark } = this.offered.get(id) ?? {};
      const [, text, buttons] = this.rows.get(id).children;
      text.textContent = remark ?? about;
      this.fill(buttons, values.map((value) => choiceButton(value, value.id === chosen, () => this.choose(id, value.id))));
    }
  }
}
