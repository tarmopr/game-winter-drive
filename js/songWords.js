// Whatever is said at the choir practice.
const by = (id) => (estonian, english, more) => ({ by: id, says: [estonian, english], ...more });
const [milvi, rein, tiiu, evi, aino, jaan, heino, ants, helgi, maie, sirje] = ['milvi', 'rein', 'tiiu', 'evi', 'aino', 'jaan', 'heino', 'ants', 'helgi', 'maie', 'sirje'].map(by);

export const LEAD = ['Juhatan koori', 'Lead the choir'];
export const LEAD_AGAIN = ['Juhatan veel', 'Lead them again'];
export const ONE_MORE = ['Veel üks laul', 'One more song'];
export const ONE_MORE_QUESTION = ['Veel üks? Hääled on nüüd soojad.', 'One more? We have only just warmed up.'];
export const ENOUGH = ['Tänaseks aitab', 'That will do for tonight'];
export const ONLY_LOOKING = ['Ma ainult vaatasin', 'I was only looking'];

// Said before the curtain opens.
export const BEFORE = [
  [
    milvi('Sul on käsi! Näita. … Sobib.', 'You have a hand! Show me. … That will do.'),
    milvi('Meid on üksteist. Kui mina juhatan, laulab kümme. Kui mina laulan, ei juhata keegi.', 'There are eleven of us. If I lead, ten sing. If I sing, nobody leads.'),
    milvi('Taktikepp on kadunud. Võta puulusikas.', 'The baton is lost. Take the wooden spoon.'),
  ],
  [
    milvi('Lusikas on pestud. Lähme!', 'The spoon has been washed. Off we go!'),
  ],
  [
    milvi('Täna on uued sõnad. Viis on vana, selle me juba oskame.', 'New words tonight. The tune is the old one, we know that already.'),
  ],
];
// When the curtain is open, and the first time only.
export const TWELVE_ARE_NEEDED = [
  rein('Laulupeole on vaja kaksteist häält. Kirjutasin, et üks on teel.', 'The song festival wants twelve voices. I wrote back that the twelfth is on the way.'),
  milvi('Laulupeole on vaja kaksteist häält. Rein kirjutas, et üks on teel.', 'The song festival wants twelve voices. Rein wrote back that the twelfth is on the way.'),
];
export const MOPS = {
  one: milvi('Üks on täna ära. Tema asemel laulab mopp. Puhtalt, aga vaikselt.', 'One of us is away tonight. A mop is standing in. It sings in tune, but quietly.'),
  several: milvi('Mõni on täna ära. Nende asemel laulavad mopid. Puhtalt, aga vaikselt.', 'Some of us are away tonight. The mops are standing in. They sing in tune, but quietly.'),
};

export const WARM_UP = milvi('Kõigepealt hääled lahti. Tõsta käsi, hoia üleval ja liiguta. Meie tuleme järele.', 'First we warm up. Hand up, keep it up, and move it. We come after you.');
export const SOMETHING_OUTSIDE = [
  rein('Väljas on tuul.', 'That is only the wind.'),
  milvi('Väljas on tuul.', 'That is only the wind.'),
];
export const WARM = [
  evi('Minu kanad teevad sama häält, kui munevad.', 'My hens make that noise when they lay.'),
  ants('Mina olin juba soe.', 'I was warm already.'),
  helgi('Kass läks akna alt ära.', 'The cat has left the window.'),
];
export const AINO_BEGINS = aino('Mina laulan rea ette, kullakesed. Siis ootame kätt.', 'I sing the line first, my dears. Then we wait for the hand.');
export const WAITING = [
  maie('Kõik on kohal. Tõsta käsi ja hoia üleval!', 'Everybody is here. Hand up, and keep it up!'),
  ants('Ma võin nii seista maini.', 'I can stand like this until May.'),
];

// Whoever goes on alone when the hand comes down too soon.
export const ALONE = [
  heino('Ma kontrollisin kaja.', 'I was checking the echo.'),
  heino('Mina olen alati natuke ees. Või taga.', 'I am always a little ahead. Or behind.'),
];
export const SNEAKS_A_BREATH = [
  jaan('See ei olnud hingetõmme. See oli ohe.', 'That was not a breath. That was a sigh.'),
  jaan('Bass hingab, millal tahab.', 'A bass breathes when he likes.'),
];
export const TIIU_IS_LAST = tiiu('Mis? Kas läbi?', 'What? Is it over?');

// After the last note, which somebody outside went on holding.
export const TWELVE = {
  withRein: [
    rein('Üks, kaks … üksteist. Kaksteist.', 'One, two … eleven. Twelve.'),
    sirje('Kaksteist? Kes seal väljas laulab?', 'Twelve? Who is that singing outside?'),
    jaan('Koer. Noot oli puhas.', 'The dog. It was in tune.'),
    rein('Nimi: Muri. Hääl: alt. Amet: valvur. Kirjas.', 'Name: Muri. Voice: alto. Occupation: guard. Entered.'),
    tiiu('Ma ütlesin kohe, et altidest on puudu!', 'I said all along that we were short of altos!'),
    milvi('Laulupidu, me tuleme! Ära talle veel ütle, et proovid kestavad maini.', 'Song festival, here we come! Do not tell him yet that the rehearsals go on until May.'),
  ],
  withoutRein: [
    milvi('Üks, kaks … üksteist. Kaksteist!', 'One, two … eleven. Twelve!'),
    sirje('Kaksteist? Kes seal väljas laulab?', 'Twelve? Who is that singing outside?'),
    jaan('Koer. Noot oli puhas.', 'The dog. It was in tune.'),
    milvi('Nimi: Muri. Hääl: alt. Rein kirjutab homme puhtalt ümber.', 'Name: Muri. Voice: alto. Rein will make a fair copy tomorrow.'),
    tiiu('Ma ütlesin kohe, et altidest on puudu!', 'I said all along that we were short of altos!'),
  ],
};
export const AFTER_AGAIN = [
  [milvi('Ja Muri jälle täpselt lõpus. Mõni õpib selle alles pensionil.', 'And Muri came in exactly at the end again. Some only learn that when they retire.')],
  [aino('Muri hoidis nooti kauem kui bassid.', 'Muri held that note longer than the basses.'), jaan('Tal on nelja jala tugi.', 'He has four legs to stand on.')],
];

// What they make of how loud you had it. Whoever is out tonight leaves it to Milvi.
const orMilvi = (line) => [line, { ...line, by: 'milvi' }];
export const HOW_IT_WAS = {
  written: orMilvi(aino('Täpselt nii, nagu tikitud. Ristpiste ei valeta.', 'Exactly as embroidered. Cross-stitch never lies.')),
  level: orMilvi(maie('Kõik ühe hooga, nagu lumesahk.', 'All in one go, like a snow plough.')),
  loud: orMilvi(helgi('Seda kuuldi ka naabervallas.', 'They heard that in the next parish.')),
  soft: orMilvi(sirje('Nii vaikselt, et mina kuulsin ennast.', 'So quiet that I could hear myself.')),
  moving: orMilvi(aino('Tõusis ja vajus nagu pärmitaigen. Ilus!', 'It rose and sank like yeast dough. Lovely!')),
};
