const SIDE_BY_SIDE = 3;
// On a sign this small the two would always lie on top of each other.
const GAP_SHOWS = 4;
const NOT_YET_THERE = 0.98;

const $ = (id) => document.getElementById(id);
const percent = (share) => `${Math.min(1, Math.max(0, share)) * 100}%`;

function wordsFor(name, lead) {
  const metres = Math.round(Math.abs(lead));
  if (metres < SIDE_BY_SIDE) return 'Side by side';
  return lead > 0 ? `You are ${metres} m ahead` : `${name} is ${metres} m ahead`;
}

// In place of the road sign while somebody races: who is ahead, and how much of the lap is left.
export class RaceSign {
  begin({ car: { color } }) {
    document.body.classList.add('racing', 'lining-up');
    $('race-info').textContent = 'Go when Muri barks';
    for (const id of ['race-own', 'race-theirs']) $(id).style.left = 0;
    $('race-theirs').style.background = color;
  }

  go() {
    document.body.classList.remove('lining-up');
  }

  show({ who: { name } }, own, theirs, lead) {
    $('race-info').textContent = wordsFor(name, lead);
    $('race-own').style.left = percent(own);
    $('race-theirs').style.left = percent(theirs >= 1 ? 1 : Math.min(NOT_YET_THERE, own + (theirs - own) * GAP_SHOWS));
  }

  hide() {
    document.body.classList.remove('racing', 'lining-up');
  }
}
