// Whatever is said on the dance floor of the village hall.
const milvi = (estonian, english, more) => ({ by: 'milvi', says: [estonian, english], ...more });
const rein = (estonian, english, more) => ({ by: 'rein', says: [estonian, english], ...more });
const tiiu = (estonian, english, more) => ({ by: 'tiiu', says: [estonian, english], ...more });
const evi = (estonian, english, more) => ({ by: 'evi', says: [estonian, english], ...more });

export const JOIN = ['Tantsin kaasa', 'Join the dance'];
export const JOIN_AGAIN = ['Tantsin veel', 'Dance once more'];
export const NEXT_ROUND = ['Järgmine ring', 'The next round'];
export const ONE_MORE = ['Veel üks tants', 'One more dance'];
export const ENOUGH = ['Tagasi Milvi juurde', 'Back to Milvi'];

// Said while the chairs are pushed back. "gather" is when everybody gets up.
export const BEFORE = [
  [
    milvi('Neljas! Rein, ta on neljas! Lükake toolid eest!', 'A fourth! Rein, we have a fourth! Push the chairs back!'),
    evi('Seni oli üks meist alati paus.', 'Until now one of us was always the pause.', { cue: 'gather' }),
    rein('Kaks paari, neli inimest. Lõpuks klapib aruanne.', 'Two couples, four people. At last a dance I can audit.', { shows: 'other couple' }),
    milvi('Vasak, parem, kokku. Vöö peal on kõik kirjas.', 'Left, right, together. It is all written on the belt.'),
  ],
  [
    milvi('Neli! Juba jälle neli! Ma võtan lõõtsa.', 'Four! Four again! Let me get the accordion.'),
    evi('Ma lasin seeliku laiemaks. Pööre jäi kitsaks.', 'I let my skirt out. The whirl was getting tight.', { cue: 'gather' }),
  ],
  [
    milvi('Toolid eest! Vöö loeb taktid ette.', 'Chairs out of the way! The belt will count for us.'),
    tiiu('Mina olen juba pool tantsu ära tantsinud.', 'I have danced half of it already.', { cue: 'gather' }),
  ],
];
export const MOPS = {
  evi: milvi('Evi asemel tantsib täna mopp. Juhib hästi.', 'The mop is dancing for Evi tonight. It leads well.'),
  rein: milvi('Reinu asemel on mopp. Ka tema ei naerata.', 'The mop is standing in for Rein. It does not smile either.'),
  tiiu: milvi('Tiiu asemel on mopp. Kuuleb sama hästi.', 'The mop is standing in for Tiiu. It hears just as well.'),
};

// By whoever dances the round with you, or by Milvi when that is a mop.
export const ROUND_BEGINS = {
  evi: evi('Kindad võid kätte jätta. Siis ei kuule, kui mööda läheb.', 'Keep your mittens on. Then nobody hears you miss.'),
  rein: rein('Minu ringis on pausid. Pausis ei plaksuta keegi. See on protokollis.', 'My round has pauses. Nobody claps in a pause. It is in the minutes.'),
  tiiu: tiiu('Mina muusikat ei kuule. Näita sina ette, mina teen järele!', 'I cannot hear the music. You show me, and I do it after you!'),
};
export const MILVI_BEGINS = {
  evi: milvi('Mopiga alustame rahulikult. Kindad võid kätte jätta.', 'We start gently, with the mop. You can keep your mittens on.'),
  rein: milvi('See ring on pausidega. Pausis on kõik vait nagu mopp.', 'This round has pauses. In a pause everybody is as quiet as a mop.'),
  tiiu: milvi('Nüüd mõtled sina välja ja meie teeme järele.', 'Now you make it up, and we do it after you.'),
};
export const CLAP_TO_BEGIN = milvi('Plaksuta, kui valmis oled!', 'Clap when you are ready!');

export const SOLO = [
  tiiu('See oli soolo! Nägite?', 'That was a solo! Did you see that?'),
  rein('Protokolli läheb: soolo, üks plaks.', 'For the minutes: one solo, one clap.'),
];
export const PAUSE_KEPT = rein('Paus oli laitmatu. Ma olin liigutatud.', 'An excellent pause. I was moved.');
export const NO_MISTAKES = evi('Mitte ühtegi viga. Kahtlane.', 'Not one mistake. Suspicious.');
export const SOME_OF_YOUR_OWN = [
  evi('Mõni plaks oli sinu oma. Nii need variandid sünnivadki.', 'Some of those were your own. That is how new versions are born.'),
  milvi('Ma ei oska öelda, mis see oli, aga sobis.', 'I cannot tell you what that was, but it fitted.'),
  evi('Siin me läksime lahku ja seal saime jälle kokku.', 'Here we parted, and there we met again.'),
];
// One for each round.
export const STOOD_NICELY = [
  milvi('Sa seisid väga kenasti.', 'You stood very nicely.'),
  milvi('Seisad juba peaaegu taktis.', 'You are already standing almost in time.'),
  milvi('Nüüd on sul seismine peas.', 'Now you can stand it by heart.'),
];

export const MUSIC_IS_OVER = evi('Tiiu, muusika lõppes juba.', 'Tiiu, the music has stopped.');
export const STARTED_LATE = tiiu('Mina alustasin ka hiljem.', 'Well, I started late.');
export const ENCORE_BEGINS = [
  evi('Tiiu, muusika lõppes juba. Ja sina lähed kaasa!', 'Tiiu, the music has stopped. And you are encouraging her!'),
  tiiu('Kiiremini! Ma tahan enne koitu koju jõuda!', 'Faster! I want to be home before dawn!'),
];
export const ENCORE_IS_OVER = [
  tiiu('Nüüd kuulsin isegi mina.', 'Now even I heard that.'),
  milvi('Lõõts vajab puhkust. Mina ka.', 'The accordion needs a rest. So do I.'),
];

export const AFTER = [
  rein('Vana raamat teab seitseteist varianti. See on kaheksateistkümnes.', 'The old book knows seventeen versions. This is the eighteenth.'),
  milvi('Aitäh pillimehele! See olen mina.', 'Thanks to the musician! That is me.'),
];
export const AFTER_AGAIN = [
  [milvi('Aitäh tantsijatele! Toolid võib tagasi panna.', 'Thank you, dancers! The chairs may have the floor again.')],
  [rein('Aruandesse: kaks paari, neli inimest, üks põrand.', 'For the report: two couples, four people, one floor.')],
  [evi('Kanad ei usu mind, kui ma seda räägin.', 'The hens will not believe me when I tell them.')],
];
export const ONE_MORE_QUESTION = ['Kas veel?', 'Once more?'];
