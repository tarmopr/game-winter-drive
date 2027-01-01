const SLOW = 2;

const button = document.getElementById('deed');
const [estonian, english] = button.querySelectorAll('b, small');

// The quiet counterpart of the horn: one friendly thing to do, whatever is at hand. A story offers it as deed: { says, does }, and whoever isLookingAtYou comes before whatever lies in the car.
export class Deeds {
  constructor(village) {
    this.village = village;
    this.offered = null;
    button.addEventListener('click', () => {
      button.blur();
      this.do();
    });
  }

  get atHand() {
    const { game, choice, stories, isAtTheWheel } = this.village;
    if (game.state === 'title' || choice.isOpen || game.race) return null;
    if (!isAtTheWheel) return stories.reins.isHeld ? stories.reins.deed : null;
    const everybody = Object.values(stories);
    const first = everybody.find(({ isLookingAtYou }) => isLookingAtYou);
    if (first) return first.deed;
    for (const { deed } of everybody) if (deed) return deed;
    return null;
  }

  update() {
    const deed = this.atHand;
    const offered = deed?.says ?? null;
    if (offered === this.offered) return;
    this.offered = offered;
    button.classList.toggle('on', Boolean(deed));
    if (deed) [estonian.textContent, english.textContent] = deed.says;
  }

  // With nobody else about there is always the dog.
  do() {
    const { choice, passenger, physics } = this.village;
    if (choice.isOpen) {
      choice.press('ArrowDown');
      return;
    }
    const deed = this.atHand;
    if (deed) deed.does();
    else if (Math.hypot(physics.vx, physics.vz) < SLOW) passenger.perform('joy');
  }
}
