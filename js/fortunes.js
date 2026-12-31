// What the tin may turn into: rods of [x, y, x, y, radius, radius], about as wide as from -1 to 1. None of them is quite clear, so whoever looks decides what it is, and that decides the year. Tiiu does not take every answer.
export const FORTUNES = [
  { rods: [[-0.50, -0.45, 0.45, -0.45, 0.36, 0.34], [0, -0.30, 0.04, 0.72, 0.12, 0.07], [0.05, 0.50, 0.36, -0.10, 0.10, 0.20], [0.50, -0.40, 0.96, 0.18, 0.16, 0.10], [0.96, 0.20, 0.98, 0.26, 0.13, 0.12], [1.00, 0.24, 1.22, 0.18, 0.07, 0.03], [-0.62, -0.42, -0.98, 0.05, 0.13, 0.08], [-0.98, 0.05, -0.72, 0.36, 0.08, 0.09]], seen: [
    { as: ['Laev', 'A ship'], means: ['Laev! Sõidad kaugele. Vähemalt poeni.', 'A ship! You will travel far. As far as the shop, at least.'] },
    { as: ['Kohvikann', 'A coffee pot'], means: ['Kohvikann! Leida juba ootab.', 'A coffee pot! Leida is waiting already.'] },
    { as: ['Kukk', 'A rooster'], means: ['Kukk! Hakkad vara tõusma. Sinult ei küsita.', 'A rooster! You will be getting up early. Nobody will ask you.'] },
  ] },
  { rods: [[0.02, -0.82, 0, -0.10, 0.25, 0.15], [0, -0.14, -0.55, 0.16, 0.14, 0.12], [-0.55, 0.16, -0.88, 0.66, 0.11, 0.06], [-0.50, 0.16, -0.42, 0.82, 0.10, 0.06], [0, -0.12, 0.52, 0.12, 0.14, 0.12], [0.52, 0.12, 0.92, 0.58, 0.11, 0.06], [0.48, 0.14, 0.46, 0.76, 0.10, 0.06], [0, -0.10, 0.03, 0.62, 0.11, 0.06]], seen: [
    { as: ['Põder', 'A moose'], means: ['Põder! Keegi otsib sind kakskümmend aastat.', 'A moose! Somebody will look for you for twenty years.'] },
    { as: ['Puu', 'A tree'], means: ['Puu! Seisad kindlalt. Ära ainult tee peal seisa.', 'A tree! You will stand firm. Just not in the road.'] },
    { as: ['Kahvel', 'A fork'], means: ['Kahvel! Tuleb sülti. Palju sülti.', 'A fork! There will be meat jelly. A lot of meat jelly.'] },
  ] },
  { rods: [[-0.32, 0, 0.36, 0.04, 0.54, 0.48], [-0.50, -0.30, -0.66, -0.86, 0.17, 0.08], [0.50, 0.30, 0.66, 0.70, 0.17, 0.05], [0.20, 0.40, 0.22, 0.76, 0.16, 0.05], [-0.70, 0.20, -0.96, 0.30, 0.18, 0.12], [0.60, -0.20, 0.92, -0.34, 0.20, 0.10]], seen: [
    { as: ['Põrsas', 'A piglet'], means: ['Põrsas! Tuleb rasvane aasta. Põrsal mitte.', 'A piglet! It will be a fat year. Not for the piglet.'] },
    { as: ['Saaremaa', 'The island of Saaremaa'], means: ['Saaremaa! Praam läks just ära.', 'Saaremaa! The ferry has just left.'] },
    { as: ['Kass', 'A cat'], means: ['Kass! Tuleb rahulik aasta. Kassil.', 'A cat! It will be a quiet year. For the cat.'] },
  ] },
  { rods: [[-0.40, 0, 0.46, 0.04, 0.34, 0.17], [-0.50, 0, -1.18, -0.06, 0.17, 0.08], [0.50, 0.05, 0.92, 0.36, 0.17, 0.11], [0.50, 0.03, 0.94, -0.28, 0.17, 0.10], [0.50, 0.04, 0.78, 0.04, 0.17, 0.14], [0.10, 0.20, 0.36, 0.44, 0.16, 0.07]], seen: [
    { as: ['Haug', 'A pike'], means: ['Haug! Iga kord, kui sellest räägid, on ta suurem.', 'A pike! Every time you tell of it, it will be bigger.'] },
    { as: ['Luud', 'A broom'], means: ['Luud! Pühi trepp puhtaks. Õnn tuleb uksest.', 'A broom! Sweep the step. Luck comes in by the door.'] },
    { as: ['Kannel', 'A zither'], means: ['Kannel! Mõni naaber hakkab harjutama.', 'A zither! One of the neighbours will take up practising.'] },
  ] },
  { rods: [...Array.from({ length: 8 }, (_, i) => [-0.52 + 0.36 * Math.cos(i * Math.PI / 4), 0.36 * Math.sin(i * Math.PI / 4), -0.52 + 0.36 * Math.cos((i + 1) * Math.PI / 4), 0.36 * Math.sin((i + 1) * Math.PI / 4), 0.12 + 0.02 * (i % 3), 0.12 + 0.02 * ((i + 1) % 8 % 3)]), [-0.16, 0, 0.96, 0.04, 0.12, 0.10], [0.62, 0, 0.62, -0.38, 0.11, 0.09], [0.90, 0, 0.92, -0.30, 0.11, 0.08]], seen: [
    { as: ['Võti', 'A key'], means: ['Võti! Leiad selle kevadel. Lume alt.', 'A key! You will find it in spring. Under the snow.'] },
    { as: ['Pudeliavaja', 'A bottle opener'], means: ['Avaja! Urmo tervitab.', 'A bottle opener! Urmo sends his regards.'] },
    { as: ['Kulp', 'A ladle'], means: ['Kulp? Kulp on minu käes. Vaata uuesti.', 'A ladle? The ladle is in my hand. Look again.'], isRefused: true },
  ] },
  { rods: [[0, -0.16, 0.02, 0.32, 0.55, 0.28], [-0.56, -0.50, 0.58, -0.48, 0.22, 0.20], [0.02, 0.50, 0.10, 0.96, 0.13, 0.05], [0, -0.70, 0.02, -0.92, 0.15, 0.13]], seen: [
    { as: ['Kell', 'A bell'], means: ['Kell? Varsti kaksteist. Miks sa küsid?', 'A bell? So that is what is ringing. I was blaming my ears.'] },
    { as: ['Sibul', 'An onion'], means: ['Sibul! Natuke nuttu, aga supp tuleb hea.', 'An onion! A few tears, but a good soup.'] },
    { as: ['Müts', 'A hat'], means: ['Müts! Pane pähe. Külm on.', 'A hat! Put it on. It is cold.'] },
  ] },
];

// For whom one may pour, what of it reaches her ears, and what she says while the water hisses.
export const WISHERS = [
  { id: 'driver', says: ['Mulle', 'For me'], heard: ['Sulle. Vala rahulikult! … Ah, mina ju valan.', 'For you. Pour steadily! … Oh, I am the one pouring.'], hushes: ['Nüüd vait! Tina kuulab.', 'Quiet now! The tin is listening.'] },
  { id: 'muri', says: ['Murile', 'For Muri'], heard: ['Kurile? … Ah, Murile! Tema ei ole üldse kuri.', 'For the furry one? … Ah, for Muri! Well, that too.'], hushes: ['Koera õnn tuleb ruttu. Eest ära!', 'A dog’s luck comes at a run. Out of the way!'] },
  { id: 'car', says: ['Autole', 'For the car'], heard: ['Antsule? … Ah, autole! Sellel läheb õnne vaja.', 'For Carl? … Ah, for the car! That one needs luck.'], hushes: ['Valan paksema. Autol on raske õnn.', 'I pour a thick one. A car needs heavy luck.'] },
];
