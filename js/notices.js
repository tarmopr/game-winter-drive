// What hangs on the notice board: how it looks, and what it says to whoever reads it.
const DANCERS = { 3: ['3 inimest', 'kolm inimest', 'three people'], 4: ['4 inimest', 'neli inimest', 'four people'] };
const posterWith = (practice, invitesTo) => (lines, estonian, english) => (dancers) => {
  const [written, counted, inEnglish] = DANCERS[dancers];
  return {
    style: 'poster', title: 'TÄNA', lines: ['Loterii. Rahvatants:', `2 paari, ${written}`, practice.written, ...lines], invitesTo,
    reads: [`TÄNA: loterii. Rahvatants: kaks paari, ${counted}. ${practice.estonian}${estonian}`, `TONIGHT: a raffle. Folk dancing: two couples, ${inEnglish}. ${practice.english}${english}`],
  };
};
const alsoTonight = posterWith({ written: 'Kooriproov', estonian: 'Kooriproov. ', english: 'Choir practice. ' }, ['dance', 'song']);
const withoutChoir = posterWith({ written: '', estonian: '', english: '' }, ['dance']);

export const TONIGHT = {
  gingerbread: alsoTonight(['Piparkoogid', 'said eile otsa'], 'Piparkoogid said eile otsa.', 'The gingerbread ran out yesterday.'),
  post: alsoTonight(['Loeng jääb ära:', 'lektor on nohus'], 'Loeng „Kuidas mitte külmetuda“ jääb ära, lektor on nohus.', 'The lecture “How not to catch a cold” is cancelled. The lecturer has a cold.'),
  firewood: alsoTonight(['Kino. Oma halg', 'palun kaasa!'], 'Kino. Oma halg palun kaasa!', 'Also a film. Please bring your own log.'),
  sauerkraut: alsoTonight(['Kokandusring:', 'aknad on lahti'], 'Kokandusringis on kapsas. Aknad on lahti.', 'The cookery club is doing cabbage. The windows will be open.'),
  spruce: alsoTonight(['Ehime kuuse.', 'Redel on kadunud'], 'Ehime kuuse. Redel on kadunud. Kuusk valiti madal.', 'We trim the tree. The ladder is missing. A short tree has been chosen.'),
  sauna: alsoTonight(['Tants algab siis,', 'kui saun lõpeb'], 'Tants algab siis, kui saun lõpeb.', 'The dance begins when the sauna ends.'),
  singers: withoutChoir(['Kooriproov.', 'Koor on kirikus'], 'Kooriproov. Koor on kirikus.', 'Choir practice. The choir is at church.'),
};

export const tonight = (evening, dancers) => TONIGHT[evening](dancers);

const notice = (style, title, lines, estonian, english, more) => ({ style, title, lines, reads: [estonian, english], ...more });

// Somebody in the village wants something. It hangs there until that has been found.
export const WANTED = [
  notice('handwritten', 'Rahvatants', ['otsib neljandat.', 'Oskus ei ole', 'tähtis. Jalad on.', 'Milvi'], 'RAHVATANTS otsib neljandat. Oskus ei ole tähtis. Jalad on. Milvi.', 'FOLK DANCERS seek a fourth. Skill does not matter. Feet do. Milvi.', { until: 'folk dance', invitesTo: ['dance'] }),
  notice('typed', 'Segakoor', ['11 häält,', 'vaja on 12.', 'Kes juhatab?', 'Milvi'], 'SEGAKOOR: üksteist häält, vaja on kaksteist. Kes juhatab? Milvi.', 'MIXED CHOIR: eleven voices, twelve needed. Who will lead us? Milvi.', { until: 'twelfth voice', invitesTo: ['song'], notOn: 'singers' }),
  notice('handwritten', 'Näitering', ['otsib suflööri,', 'publikut ja', 'hapukoort.', 'Milvi'], 'NÄITERING otsib suflööri, publikut ja hapukoort. Milvi.', 'THE DRAMA CLUB is looking for a prompter, an audience and some sour cream. Milvi.', { until: 'play' }),
  notice('handwritten', 'Vahetan', ['kuke', 'äratuskella vastu', 'Endiselt kiire!', 'Evi'], 'VAHETAN kuke äratuskella vastu. Endiselt kiire! Evi.', 'WILL SWAP: a rooster for an alarm clock. Still urgent! Evi.', { until: 'rooster' }),
  notice('squared', 'Vahetan', ['äratuskella', 'kausi vastu.', 'Ei kuule nagunii.', 'Tiiu'], 'VAHETAN äratuskella kausi vastu. Ei kuule nagunii. Tiiu Ojalt.', 'WILL SWAP: an alarm clock for a bowl. I cannot hear it anyway. Tiiu at Oja.', { until: 'good swap' }),
  notice('handwritten', 'Ostan', ['paha tuju.', 'Igas koguses.', 'Maksan kullas.', 'Rehepapp'], 'OSTAN paha tuju. Igas koguses. Maksan kullas. Rehepapp.', 'WANTED: bad moods. Any amount. I pay in gold. Rehepapp at the threshing barn.', { until: 'hat of gold' }),
  notice('squared', 'Kadunud', ['suusk, üks', 'Nähtud Kivi õues,', 'lipp otsas', 'Leena'], 'KADUNUD: üks suusk. Nähtud Kivi õues, lipp otsas. Leena, ranna sauna juures.', 'LOST: one ski. Last seen in the yard of Kivi, with a flag on it. Leena, by the beach sauna.', { until: 'one ski' }),
  notice('handwritten', 'Oodatakse', ['meest, kes jättis', 'siia auto.', '1987. Kohvi on.', 'Õie'], 'OODATAKSE meest, kes jättis siia auto. 1987. Kohvi on. Õie, Vana talu.', 'WAITING for the man who left his car here. 1987. There is coffee. Õie at Vana.', { until: 'yesterday' }),
  notice('typed', 'Vaikust!', ['Metsa ääres', 'magab keegi.', 'Äratada tohib', 'üks kord.'], 'VAIKUST! Metsa ääres magab keegi. Äratada tohib üks kord. Metsavaht.', 'QUIET, PLEASE! Somebody is asleep by the forest. You may wake him once. The forest ranger.', { until: 'bear' }),
  notice('handwritten', 'Müüa', ['traktor.', 'Ei käivitu.', 'Või siis ei müü.', 'Jaan'], 'MÜÜA traktor. Ei käivitu. Või siis ei müü. Tamme Jaan.', 'FOR SALE: a tractor. Does not start. Or else not for sale. Jaan at Tamme.', { until: 'tractor' }),
  notice('typed', 'Post hilineb', ['Nina on kinni.', 'Kohv ja sokid', 'on teretulnud.', 'Postiljon'], 'POST HILINEB. Nina on kinni. Kohv ja villased sokid on teretulnud. Postiljon.', 'THE POST IS LATE. My nose is shut. Coffee and wool socks are welcome. The postman.', { until: 'cure' }),
  notice('squared', 'Pime värav?', ['Tulukesed on poes.', 'Lahti harutad', 'ise.', 'Maire'], 'PIME VÄRAV? Tulukesed on poes. Lahti harutad ise. Maire.', 'A DARK GATE? The shop has little lights. You do the untangling. Maire.', { until: 'gate lights' }),
  notice('handwritten', 'Kass otsib', ['kala.', 'Järvel, augu ääres.', 'Omanik ei saa', 'aru.'], 'KASS OTSIB kala. Järvel, augu ääres. Omanik ei saa aru.', 'CAT SEEKS fish. On the lake, by the hole. The owner does not understand.', { until: 'burbot' }),
  notice('squared', 'Jõhvikaid on', ['Kohta ma ei ütle.', 'Raba. Oi.', '', 'Urmas'], 'JÕHVIKAID ON. Kohta ma ei ütle. Raba. Oi. Soo Urmas.', 'THERE ARE CRANBERRIES. I shall not say where. The bog. Oh. Urmas at Soo.', { until: 'bog berries' }),
  notice('typed', 'Leitud', ['kassett hangest.', 'Kaotatud jälle', 'hange.'], 'LEITUD kassett hangest. Kaotatud jälle hange.', 'FOUND: a cassette in a snowbank. Lost again: in a snowbank.', { until: 'fiddle tape' }),
];

export const ALWAYS_THERE = [
  notice('typed', 'Redel', ['Kes võttis redeli,', 'see tulgu alla.', '', 'Rein'], 'Kes võttis redeli, see tulgu alla. Rein.', 'Whoever took the ladder: please come down. Rein.'),
  notice('typed', 'Laulukoor', ['Meil on tenor.', 'Ta teab seda.', '', 'Bassid'], 'LAULUKOOR. Meil on tenor. Ta teab seda. Bassid.', 'THE CHOIR. We have a tenor. He knows it. The basses.'),
  notice('squared', 'Klaver', ['Palun klaverit', 'mitte toita.', '', 'Juhatus'], 'Palun klaverit mitte toita. Juhatus.', 'Please do not feed the piano. The committee.'),
  notice('typed', 'Koosolek', ['algab siis,', 'kui eelmine', 'lõpeb.', 'Rein'], 'KOOSOLEK algab siis, kui eelmine lõpeb. Rein.', 'THE MEETING will begin when the last one ends. Rein.'),
  notice('handwritten', 'Leitud', ['teine kinnas.', 'Ootan esimest.'], 'LEITUD teine kinnas. Ootan esimest.', 'FOUND: the other mitten. Waiting for the first one.'),
  notice('typed', 'Tähelepanu', ['Sellele tahvlile', 'ei tohi midagi', 'kinnitada!'], 'TÄHELEPANU! Sellele tahvlile ei tohi midagi kinnitada!', 'ATTENTION! Nothing may be pinned to this board!'),
];

// It looks for teams first, and then it is its own result.
const LOOKS_FOR_TEAMS = notice('handwritten', 'Mälumäng', ['Võistkonnas 1–5', 'inimest. Koer läheb', 'kirja poolena.', 'Milvi'], 'MÄLUMÄNG. Võistkonnas üks kuni viis inimest. Koer läheb kirja poolena. Milvi.', 'QUIZ NIGHT. Teams of one to five. A dog counts as half. Milvi.', { invitesTo: ['quiz'] });
const RESULTS = notice('typed', 'Mälumäng', ['I koht: kõik', 'II koht: –', 'Uus voor:', 'täna'], 'MÄLUMÄNG. Esimene koht: kõik. Teine koht: ei antud välja. Uus voor: täna.', 'QUIZ NIGHT. First place: everybody. Second place: not awarded. Next round: tonight.', { invitesTo: ['quiz'] });

export const aboutQuiz = (quizzes) => (quizzes ? RESULTS : LOOKS_FOR_TEAMS);
