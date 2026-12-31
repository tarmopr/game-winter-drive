import { Sheet, choiceButton } from './sheet.js';
import { recall, remember } from './storage.js';

const $ = (id) => document.getElementById(id);

const RESTARTS = 'The game restarts when you press Done. Your round is kept.';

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
    id: 'quality', name: 'Graphics', about: 'How fine the picture is. Choose a lower one if the game stutters or gets the phone warm.', restarts: true,
    values: [
      { id: 'low', name: 'Low', about: 'The lightest. Best for phones.' },
      { id: 'medium', name: 'Medium', about: 'Sharper, with finer shadows.' },
      { id: 'high', name: 'High', about: 'The finest. For computers and strong phones.' },
    ],
  },
  {
    id: 'battery', name: 'Battery', about: 'Fewer pictures a second make less heat, and the battery lasts.',
    values: [
      { id: 'normal', name: 'Normal', about: 'The smoothest driving.' },
      { id: 'save', name: 'Save it', about: '30 pictures a second. A little less smooth.' },
    ],
  },
  {
    id: 'frame-rate', name: 'Speed figures', about: 'Small numbers in the corner that help to find out why a game stutters.',
    values: [
      { id: 'hidden', name: 'Off', about: 'Nothing but the village.' },
      { id: 'shown', name: 'On', about: 'How many pictures a second, how much work each one is, and how sharp.' },
    ],
  },
];

// The choices that are remembered from one day to the next. Whoever they concern offers them, and is told of every change.
export class Settings extends Sheet {
  constructor() {
    super($('settings'), document.querySelectorAll('.set'));
    this.offered = new Map();
    this.restart = null;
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
    const { restarts } = SETTINGS.find((one) => one.id === id);
    setting.usedNow ??= setting.chosen;
    this.put(id, value, restarts && value !== setting.usedNow ? RESTARTS : null);
    if (!restarts) setting.apply(value);
    else this.restart = value === setting.usedNow ? null : () => setting.apply(value);
  }

  close() {
    super.close();
    this.restart?.();
    this.restart = null;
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
      text.classList.toggle('remark', Boolean(remark));
      this.fill(buttons, values.map((value) => choiceButton(value, value.id === chosen, () => this.choose(id, value.id))));
    }
  }
}
