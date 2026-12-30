const DIRECTIONS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const PRESSES = ['Enter', 'Space'];
const CONTROLS = 'button, select, a[href], [tabindex="0"]';
const ASIDE_COUNTS = { alongRow: 24, betweenRows: 6 };
const SCROLL_STEP = 140;

const knowsOpenLists = CSS.supports('selector(:open)');
const centre = ({ left, right, top, bottom }) => [(left + right) / 2, (top + bottom) / 2];
const gap = (from, to, low, high) => Math.max(0, to[low] - from[high], from[low] - to[high]);

// Moves through whichever menu lies on top with the arrow keys. Enter or space presses, escape goes back.
export class MenuKeys {
  // Each menu: isOpen(), root, first, and if there is a way back, back(). A menu that covers the game also keeps all other keys to itself.
  constructor(menus) {
    this.menus = menus;
    this.listOpenedFrom = null;
    for (const type of ['change', 'focusout']) addEventListener(type, () => { this.listOpenedFrom = null; });
  }

  get top() {
    return this.menus.find((menu) => menu.isOpen());
  }

  // Returns whether the key was meant for a menu.
  press(event) {
    const { top } = this;
    if (!top) return false;
    const { code, target } = event;
    const direction = DIRECTIONS[code];
    if (this.isChoosingFromList(target)) {
      if (code === 'Escape' || code === 'Enter') this.listOpenedFrom = null;
      return true;
    }
    if (top.press?.(code)) event.preventDefault();
    else if (code === 'Escape' && top.back) event.repeat || top.back();
    else if (direction && !top.scrollsByItself) {
      event.preventDefault();
      this.move(top, direction);
    } else if (PRESSES.includes(code) && target.matches?.('select, figure')) {
      event.preventDefault();
      if (target.matches('select')) this.openList(target);
      else target.click();
    } else return Boolean(top.coversGame);
    return true;
  }

  isChoosingFromList(target) {
    if (!target.matches?.('select')) return false;
    return knowsOpenLists ? target.matches(':open') : this.listOpenedFrom === target;
  }

  // Browsers do not open a list for a page inside another page. There every press takes the next line.
  openList(list) {
    try {
      list.showPicker();
      this.listOpenedFrom = list;
    } catch {
      list.selectedIndex = (list.selectedIndex + 1) % list.length;
      list.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  move({ root, first, scroller }, direction) {
    const controls = [...root.querySelectorAll(CONTROLS)].filter((control) => !control.disabled && control.checkVisibility({ visibilityProperty: true }));
    const current = controls.find((control) => control === document.activeElement);
    const next = current ? this.nearest(controls, current, direction) : controls.find((control) => control === first) ?? controls[0];
    if (next) next.focus();
    else scroller?.scrollBy({ top: direction[1] * SCROLL_STEP });
  }

  nearest(controls, current, [dx, dy]) {
    const from = current.getBoundingClientRect();
    const [fromX, fromY] = centre(from);
    let best = null;
    let shortest = Infinity;
    for (const control of controls) {
      const to = control.getBoundingClientRect();
      const [x, y] = centre(to);
      const ahead = (x - fromX) * dx + (y - fromY) * dy;
      if (control === current || ahead < 4) continue;
      const aside = dx ? gap(from, to, 'top', 'bottom') : gap(from, to, 'left', 'right');
      if (dx && aside > from.height) continue;
      const nudge = Math.abs(dx ? y - fromY : x - fromX) * 0.05;
      const length = ahead + aside * (dx ? ASIDE_COUNTS.alongRow : ASIDE_COUNTS.betweenRows) + nudge;
      if (length < shortest) [best, shortest] = [control, length];
    }
    return best;
  }
}
