// Whoever can be raced, by their name among the drivers. eagerness: how much of what the car can do they use, far ahead and far behind.
// wakesAfter: seconds between the bark and the first metre. A line may say how it is said.
export const RIVALS = {
  ants: {
    find: 'beat ants', eagerness: [0.62, 0.93], wakesAfter: 0.45,
    dares: ['Ring ümber küla? Kui see laguneb, on mul veel kaks.', 'Once round the village? If this one falls apart, I have two more.'],
    daresAgain: ['Veel üks ring? Seekord võtan parema käe ka roolile.', 'Another lap? This time I will put the other hand on the wheel as well.'],
    ready: ['Üks ring, pesunöörist pesunöörini. Muri annab stardi.', 'One lap, from washing line to washing line. Muri gives the start.'],
    beaten: ['Õige auto jäi koju. Nagu alati.', 'The right car stayed at home. As always.'],
    wins: ['Teine koht kahe seas on ikkagi hõbe. Palju õnne!', 'Second out of two is still silver. Congratulations!'],
  },
  sirje: {
    find: 'beat sirje', eagerness: [0.68, 0.97], wakesAfter: 0.3,
    dares: ['Üks ring? Jõuluvana arvab niikuinii, et ma olen kodus.', 'One lap? Santa thinks I am at home anyway.'],
    daresAgain: ['Uuesti! Ma ei ole vihane, ainult kiire.', 'Again! I am not angry, only fast.'],
    ready: ['Läheme, kui Muri haugub, mitte varem. Ma tean, milline ma olen.', 'We go when Muri barks, not before. I know what I am like.'],
    beaten: ['Sa sõitsid nagu mina! See ei ole kompliment.', 'You drove just like me! That is not a compliment.'],
    wins: ['Ütlesin ju. Auto sai nime minu järgi.', 'I did tell you. The car was named after me.'],
  },
  heino: {
    find: 'beat heino', eagerness: [0.56, 0.87], wakesAfter: 1.9,
    dares: ['Unes võib. Unes ei saa keegi trahvi.', 'In a dream, why not. Nobody gets a fine in a dream.', 'eyes shut'],
    daresAgain: ['Jälle seesama uni. Olgu, üks ring.', 'That same dream again. All right, one lap.', 'eyes shut'],
    ready: ['Üks ring. Ärata mind, kui Muri haugub.', 'One lap. Wake me when Muri barks.'],
    beaten: ['Ma magasin kogu tee. Muidu oleksin võitnud.', 'I slept the whole way. Otherwise I would have won.'],
    wins: ['Kas ma võitsin? Ära mind ärata.', 'Did I win? Do not wake me.'],
  },
  helgi: {
    find: 'beat helgi', eagerness: [0.53, 0.84], wakesAfter: 0.8,
    dares: ['Mina ja võidu sõitma? Olgu, aga kass ei pea sellest teadma.', 'Me, in a race? Very well, but the cat need not know.'],
    daresAgain: ['Kass sai teada. Kass tahab revanši.', 'The cat found out. The cat wants a rematch.'],
    ready: ['Üks ring, kui Muri haugub. Akendesse vaadata tohib.', 'One lap, when Muri barks. Looking in at the windows is allowed.'],
    beaten: ['Ma pidurdasin kolm korda. Tamme talus põleb tuli!', 'I had to slow down three times. There is a light on at Tamme!'],
    wins: ['Sina vaatasid teed. Mina tean seda peast.', 'You were watching the road. I know it by heart.'],
  },
  ranger: {
    find: 'beat ranger', eagerness: [0.60, 0.91], wakesAfter: 0.6,
    dares: ['Ring ümber küla? Ehk hirmutame põdra välja.', 'Once round the village? We might flush out the moose.'],
    daresAgain: ['Veel üks ring. Mul on tunne, et põder vaatas pealt.', 'One more lap. I have a feeling the moose was watching.'],
    ready: ['Tasa nüüd, üks ring. Läheme, kui Muri haugub.', 'Quiet now, one lap. We go when Muri barks.'],
    beaten: ['Sina said võidu, mina sain jäljed. Enda omad.', 'You got the win, I got some tracks. My own.'],
    wins: ['Võitsin. Põder oleks meist mõlemast möödunud.', 'I won. The moose would have beaten us both.'],
  },
  maie: {
    find: 'beat maie', eagerness: [0.66, 0.98], wakesAfter: 0.5,
    dares: ['Sõidame võidu? Allamäge olen ma päris kiire.', 'Shall we race? Downhill I am really quite fast.'],
    daresAgain: ['Veel üks ring? Vihmavari jääb koju, see kaalub.', 'Another lap? The umbrella stays at home, it weighs me down.'],
    ready: ['Üks ring, kui Muri haugub. Vaata alla, siis sa näed mind.', 'One lap, when Muri barks. Look down, or you will not see me.'],
    beaten: ['Kolmteist hobust, ja üks neist lonkab. Proovi ise!', 'Thirteen horses, and one of them limps. Try it yourself!'],
    wins: ['Lapsevanker võitis! Trepikoda ei usu seda iial.', 'The pram won! The stairwell will never believe it.'],
  },
  rein: {
    find: 'beat rein', eagerness: [0.55, 0.86], wakesAfter: 1.1,
    dares: ['Ring ümber küla? Võitja pargib tasuta. Kaotaja ka, aga ühel kohal.', 'Once round the village? The winner parks for free. The loser too, but on one place.'],
    daresAgain: ['Uuesti? Mu nina on niikuinii juba finišis.', 'Again? My nose is at the finish already, as it is.'],
    ready: ['Üks ring, kui Muri haugub. Tseremoonia jääb ära.', 'One lap, when Muri barks. There will be no ceremony.'],
    beaten: ['Esimees oli teine. Protokolli see ei lähe.', 'The chairman came second. That will not go into the minutes.'],
    wins: ['Esimees on esimene. Selleks ta ongi.', 'The chairman is first. That is what chairmen are for.'],
  },
  linda: {
    find: 'beat linda', eagerness: [0.70, 1.00], wakesAfter: 0.25,
    dares: ['Sõidame ringi? Mul on lapsehoidja kella üheksani.', 'Shall we do a lap? I have a babysitter until nine.'],
    daresAgain: ['Veel üks ring! Lapsed panid sinu peale kommi.', 'One more lap! The children have bet their sweets on you.'],
    ready: ['Üks ring, kui Muri haugub. Kes viimane, see peseb nõud.', 'One lap, when Muri barks. Last one home does the dishes.'],
    beaten: ['Kaotasin. Lapsed tahavad nüüd sinu juurde kolida.', 'I lost. Now the children want to move in with you.'],
    wins: ['Võitsin! Aga koju ma veel ei lähe.', 'I won! But I am not going home yet.'],
  },
};

export const RACE_IT = ['Teeme ringi!', 'Once round, then!'];
export const NOT_NOW = ['Teinekord', 'Some other time'];
export const SAME_CAR = ['Sama autoga ma võidu ei sõida. Pärast ei tea keegi, kumb võitis.', 'I do not race my own car. Afterwards nobody would know which of us had won.'];
export const ROAD_IS_CLEARED = ['Keegi tõmbab pesunööri üle tee', 'Somebody strings a washing line across the road'];
export const BARKS = ['Muri: „Auh!“', 'Muri: “Woof!”'];
export const LET_ME_BY = ['Kas see tee on sul liisitud?', 'Have you leased this road?'];
export const CUT_ACROSS = ['Otse üle põllu? Siis oli see jalutuskäik.', 'Straight across the field? Then it was a stroll.'];
export const LEFT_ALONE = ['Noh, siis sõidan üksi lõpuni. Nii olen vähemalt esimene.', 'Well, then I shall finish it alone. That way I am first, at least.'];
