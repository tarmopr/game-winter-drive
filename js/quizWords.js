// What is said round the questions of the quiz.
const by = (id) => (estonian, english, more) => ({ by: id, says: [estonian, english], ...more });
const [milvi, rein, tiiu, evi] = ['milvi', 'rein', 'tiiu', 'evi'].map(by);

export const PLAY = ['Lähen mälumängule', 'Join the quiz'];
export const PLAY_AGAIN = ['Veel üks voor', 'Another round'];

// Said before the curtain opens.
export const BEFORE = [
  [
    milvi('Mälumäng! Võistkonnas on üks kuni viis inimest. Koer läheb kirja poolena.', 'Quiz night! One to five people to a team. A dog counts as half.'),
    rein('Vastused on ümbrikus. See on kinni pandud 1987. aastal, et keegi ette ei vaataks.', 'The answers are in the envelope. It was sealed in 1987, so that nobody could peek.'),
  ],
  [
    milvi('Kohad sisse! Ümbrik on sama, küsimused on uued.', 'Places, please! Same envelope, new questions.'),
  ],
  [
    rein('Võistkonnad on samad. Võitja ka.', 'The teams are the same. So is the winner.'),
  ],
];

// When it is open. car: what your team is called.
export const TEAMS = {
  first: (car) => [
    milvi(`Täna on kolm võistkonda: Kanad, Mis? ja ${car}.`, `Three teams tonight: The Hens, What? and ${car}.`),
    tiiu('Mis?', 'What?'),
    rein('Nii see kirja läks.', 'And that is how it was written down.'),
  ],
  again: (car) => [milvi(`Kanad, Mis? ja ${car}. Pliiatsid valmis!`, `The Hens, What? and ${car}. Pencils ready!`)],
};

export const LEAVE = ['Mul jäi auto käima', 'I left the engine running'];
export const LEAVES = milvi('Mine, mine. Vastused jäävad ümbrikusse.', 'Off you go. The answers will keep. They have so far.');

const spoken = (text) => text.charAt(0).toLowerCase() + text.slice(1);
export const readsSlips = ({ evi: [hens, inHens], tiiu: [heard, inHeard] }) => milvi(`Kanad: ${spoken(hens)}. Mis?: ${spoken(heard)}.`, `The Hens: ${inHens}. What?: ${inHeard}.`);

export const PROTEST = ['Esitan protesti', 'I protest'];
export const LET_IT_BE = ['Olgu pealegi', 'Let it be'];
export const WITHDRAWS = rein('Protest? … Žürii tõmbub nõupidamisele.', 'A protest? … The jury will withdraw.');
export const DEBATE = ['Laua all käib arutelu. Žüriis on üks liige.', 'There is a debate under the table. The jury has one member.'];
export const UPHELD = rein('Mõmm. … Žürii otsus: rahuldatud. Pliiats on siin, paranda ise.', 'Mmph. … The jury finds: upheld. Here is a pencil. Correct it yourself.');
export const LEFT_AS_IT_IS = rein('Tänan. Ümbrik on tundlik.', 'Thank you. It is a sensitive envelope.');
export const IN_YOUR_HAND = rein('Ümbrikul on sama. Sinu käekirjaga.', 'The envelope agrees. In your handwriting.');

export const RESULT = milvi('Kõigil on neli kringlit. Esikoht: kõik.', 'Four kringels each. First place: everybody.');
// Once somebody knows the rules and may wonder.
export const SECOND_PLACE = rein('Teist kohta välja ei antud. Ei olnud kellelegi anda.', 'No second place was awarded. There was nobody left to give it to.');
export const WHO_WON = tiiu('Mis? Me võitsime? … Kes me oleme?', 'What? We won? … Who are we?');
export const ALL_RIGHT = [
  rein('Mitte ühtegi viga. … Kes sulle seda kõike räägib?', 'Not one mistake. … Who tells you these things?'),
  milvi('Järgmisel aastal oled sa ise küsimustes.', 'Next year you will be in the questions.'),
];
export const PRIZE = evi('Siin on su muna. Hoia sooja.', 'Here is your egg. Keep it warm.');
export const PRIZE_IS_GONE = evi('Muna sa juba said. Kana tahab ka puhata.', 'You have had your egg. The hen needs a rest as well.');
