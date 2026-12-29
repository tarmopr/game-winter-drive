import { KANNEL_WALTZ, MURI_POLKA, BARN_WALTZ, SLOW_SNOW, OWL_WALTZ, SNOW_TANGO, OTHER_TANGO } from './tunes.js';

const ANNOUNCER = { pitch: 150, pace: 0.15 };
const FORECASTER = { pitch: 96, pace: 0.30 };
const NEWSREADER = { pitch: 205, pace: 0.125 };
const OWL_HOST = { pitch: 112, pace: 0.21, level: 0.6 };
const FAR_HOST = { pitch: 128, pace: 0.115 };
const line = (estonian, english, pause = 1.2, effect = null) => ({ estonian, english, pause, effect });

const STATION = { voice: ANNOUNCER, lines: [line('Siin Härmaküla raadio. Saatja on laudas.', 'This is Radio Härmaküla. The transmitter is in the barn.')] };
const ADVERTISEMENT = { voice: ANNOUNCER, lines: [
  line('Reklaam! Poe-Vello auto toob kõik koju.', "Advertisement! Vello's shop van brings everything home."),
  line('Kohukesi ei ole.', 'There is no kohuke.', 1.6),
] };
const SLOW_WEATHER = { voice: FORECASTER, find: 'weather report', lines: [
  line('Tere … õhtust.', 'Good … evening.', 1.8),
  line('Siin … ilm.', 'This is … the weather.', 2.2),
  line('Täna … oli ilm.', 'Today … there was weather.', 2.4),
  line('Vabandust. Vale paber.', 'Sorry. Wrong page.', 2.2, 'paper'),
  line('Öösel … on pime.', 'At night … it will be dark.', 2.4),
  line('Temperatuur … on.', 'The temperature … is.', 2.4),
  line('Miinus …', 'Minus …', 3.6),
  line('… ma vaatan aknast.', '… let me look out of the window.', 3.2, 'window'),
  line('Külm.', 'Cold.', 2.2),
  line('Homme … sama.', 'Tomorrow … the same.', 2.2),
  line('Ilm … on lõppenud.', 'The weather … has ended.', 1.4),
] };
const SLOWER_WEATHER = { voice: FORECASTER, find: 'weather report', lines: [
  line('Ilm … jätkub.', 'The weather … continues.', 2.4),
  line('Tuul … on põhjast.', 'The wind … is from the north.', 2.4),
  line('Või lõunast. Kaart on tagurpidi.', 'Or the south. The map is upside down.', 2.4, 'paper'),
  line('Libedust … esineb.', 'Ice … occurs.', 2.2),
  line('Esines … ka eile.', 'It also occurred … yesterday.', 2.6),
  line('Päike tõuseb …', 'The sun will rise …', 3.4),
  line('… kevadel.', '… in spring.', 2.2),
  line('Aitäh … kannatuse eest.', 'Thank you … for your patience.', 1.4),
] };
// "Valge" means both white and light.
const OUT_OF_THE_WINDOW = {
  clear: line('Taevas … on üleval.', 'The sky … is up.', 2.4),
  snow: line('Sajab … midagi valget.', 'Something white … is falling.', 2.4),
  fog: line('Nähtavus … ma ei näe.', 'Visibility … I cannot see it.', 2.4),
  dawn: line('Väljas on valge. Ei … see on lumi.', 'It is light outside. No … that is the snow.', 2.4),
};
const NEWS_OPENS = line('Külauudised. Loeb Vana talu Õie.', 'The village news, read by Õie at Vana.');
const NEWS_CLOSES = line('Need olid uudised. Helistage, kui midagi juhtub.', 'That was the news. Do call if anything happens.');

// The forecaster does look out of the window, just before saying goodbye.
const forecast = ({ lines, ...report }, weather) => ({ ...report, lines: [...lines.slice(0, -1), OUT_OF_THE_WINDOW[weather.name], lines.at(-1)] });

const owl = (...lines) => ({ voice: OWL_HOST, lines });
const far = (...lines) => ({ voice: FAR_HOST, lines });

const HARMAKULA = {
  id: 'harmakyla', name: 'Raadio Härmaküla', about: 'News, weather and polka from the barn', frequency: 98.4, hiss: 0.012,
  songs: [KANNEL_WALTZ, MURI_POLKA, BARN_WALTZ],
  programme: (radio) => [
    () => radio.talk(STATION),
    () => radio.nextSong(),
    () => radio.talk(forecast(SLOW_WEATHER, radio.application.weather)),
    () => radio.nextSong(),
    () => radio.talk({ voice: NEWSREADER, lines: [NEWS_OPENS, ...radio.news.bulletin(3).map((words) => line(...words, 1.5)), NEWS_CLOSES] }),
    () => radio.talk(ADVERTISEMENT),
    () => radio.nextSong(),
    () => radio.talk(forecast(SLOWER_WEATHER, radio.application.weather)),
  ],
};

const OWL = {
  id: 'owl', name: 'Öökulli raadio', about: 'Slow kannel for those still awake', frequency: 91.2, hiss: 0.007,
  songs: [SLOW_SNOW, OWL_WALTZ],
  programme: (radio) => [
    () => radio.talk(owl(line('Siin Öökulli raadio. Räägime tasa.', 'This is Owl Radio. We keep our voices down.', 2))),
    () => radio.nextSong(),
    () => radio.talk(owl(line('Kõik tähtis on tehtud. Ülejäänu teeme homme.', 'Everything important is done. The rest can be tomorrow.', 2.4))),
    () => radio.nextSong(),
    () => radio.talk(owl(line('Huu-huu.', 'Hoo-hoo.', 1.6), line('See oli meie peatoimetaja.', 'That was our editor-in-chief.', 2))),
    () => radio.nextSong(),
    () => radio.talk(owl(line('Kes veel ärkvel on, pangu puid ahju.', 'If you are still up, put a log in the stove.', 2.4), line('Üks. Mitte kaks.', 'One. Not two.', 2))),
    () => radio.nextSong(),
  ],
};

// Heard from over the sea, so it comes and goes. The announcer speaks Finnish.
const ACROSS_THE_GULF = {
  id: 'gulf', name: 'Üle lahe', about: 'Tango from Finland, when the wind is right', frequency: 104.7, hiss: 0.03, fades: true,
  songs: [SNOW_TANGO, OTHER_TANGO],
  programme: (radio) => [
    () => radio.talk(far(line('Hyvää iltaa. Ja nyt tango.', 'Good evening. And now, a tango.'))),
    () => radio.nextSong(),
    () => radio.talk(far(line('Se oli tango.', 'That was a tango.', 1.8), line('Seuraavaksi tango.', 'Next, a tango.'))),
    () => radio.nextSong(),
    () => radio.talk(far(line('Moni on kysynyt: miksi aina tango?', 'Many have asked: why always a tango?', 1.8), line('Hyvä kysymys. Tango.', 'A good question. A tango.'))),
    () => radio.nextSong(),
  ],
};

export const STATIONS = [OWL, HARMAKULA, ACROSS_THE_GULF];
