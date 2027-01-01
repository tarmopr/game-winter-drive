// What Muri writes under the picture of a car on its first drive.
export const GARAGE_PICTURES = {
  mossu: { find: 'new mossu', caption: ['Heinad said otsa', 'The hay ran out'] },
  sapakas: { find: 'new sapakas', caption: ['Pagasnik leiti eest', 'The boot turned up in front'] },
  taatsun: { find: 'new taatsun', caption: ['Arvo andis oma nooruse ära', 'Arvo handed over his youth'] },
  sirje: { find: 'new sirje', caption: ['Luba ei küsitud', 'Nobody asked permission'] },
  simman: { find: 'new simman', caption: ['Neljas mees on leitud', 'The fourth man is found'] },
  metsis: { find: 'new metsis', caption: ['Põder ei pannud vastu', 'The moose did not object'] },
  kärt: { find: 'new kärt', caption: ['Tere. Istu ja ära puutu.', 'Hello. Sit down and touch nothing.'] },
  mull: { find: 'new mull', caption: ['Peaaegu mahub taskusse', 'It nearly fits in a pocket'] },
  esimees: { find: 'new esimees', caption: ['Nina jõudis enne kohale', 'The nose arrived first'] },
  viuh: { find: 'new viuh', caption: ['Muri otsib katust', 'Muri is looking for the roof'] },
  kahlaja: { find: 'new kahlaja', caption: ['Paat kuival maal', 'A boat on dry land'] },
  paasik: { find: 'new paasik', caption: ['Liin 94 sai juhi', 'Line 94 has a driver'] },
  jonnipunn: { find: 'new jonnipunn', caption: ['Käivitus kolmandal katsel', 'It started on the third try'] },
  'külgkorv': { find: 'new külgkorv', caption: ['Muri istub esimeses klassis', 'Muri travels first class'] },
  eilne: { find: 'new eilne', caption: ['Homme on jälle eile', 'Tomorrow it will be yesterday again'] },
};

// What each car would like to do once. clue: on its card in the garage, for as long as it has not. seenFrom, ahead and height: where its picture is taken from, how far before the car it aims, and how much has to fit in.
export const OWN_WAYS = {
  'tail first': { car: 'punane', seenFrom: 'behind', caption: ['Saba enne nina', 'Tail before nose'], clue: ['Käsipidur teab, kuidas kitsal teel ühe hingetõmbega ringi pöörata.', 'The handbrake knows how to turn round on a narrow road in one breath.'] },
  'rolls by itself': { car: 'mossu', caption: ['Kütus jäi alles', 'All the petrol is still there'], clue: ['Võta hoog sisse, jalad pedaalidelt ja vaata, kui kaugele ta ise veereb.', 'Get up some speed, feet off the pedals, and see how far it rolls by itself.'] },
  'engine in front': { car: 'sapakas', seenFrom: 'behind', caption: ['Nagu teisedki', 'Just like the others'], clue: ['Korralikul autol on mootor ees. Tagurpidi sõites on temal ka.', 'A proper car has its engine in front. In reverse, so does this one.'] },
  'granddad dances': { car: 'taatsun', caption: ['Taat tantsib', 'Granddad can dance'], clue: ['Taat oskab üht tantsu: saba vasakule, saba paremale ja veel kord.', 'Granddad knows one dance: tail to the left, tail to the right, and once more.'] },
  'folders stayed': { car: 'sirje', caption: ['Mapid jäid istmele', 'The folders stayed on the seat'], clue: ['Ametiauto peatub kuuekümne pealt nii, et mapid ei märkagi.', 'A company car stops from sixty without the folders noticing.'] },
  'accordion asleep': { car: 'simman', caption: ['Lõõts magas edasi', 'The accordion slept on'], clue: ['Taga magab lõõts. Iga järsk liigutus äratab ta.', 'There is an accordion asleep in the back. Any sudden move will wake it.'] },
  'mushroom spot': { car: 'metsis', caption: ['Siin kasvab midagi', 'Something grows here'], clue: ['Ta teab seenekohta. See on kõigist teedest kaugel ja seal seistakse vaikselt.', 'It knows a mushroom spot. It is far from every road, and people stand very still there.'] },
  'no pulse': { car: 'kärt', caption: ['Pulss: null', 'Pulse: zero'], clue: ['„Pidur on neile, kes kahtlevad. Meil on kiire.“', '“Brakes are for those who doubt. We are in a hurry.”'] },
  'all thirteen': { car: 'mull', caption: ['Kõik kolmteist jooksid', 'All thirteen were running'], clue: ['Kolmteist hobust, ja kõik tahavad joosta. Jalg põhja ja sinna see jäägu.', 'Thirteen horses, and all of them want to run. Foot down, and leave it there.'] },
  'motorcade': { car: 'esimees', caption: ['Kõik said lehvitada', 'Everybody had time to wave'], clue: ['Esimees ei sõida. Esimees möödub, nii et kõik jõuavad lehvitada.', 'The Chairman does not drive. He passes, slowly enough for everybody to wave.'] },
  'said its name': { car: 'viuh', caption: ['Viuh!', 'Whoosh!'], clue: ['Ta tahab korra oma nime öelda. Selleks on vaja sirget teed.', 'It would like to say its name once. That takes a straight road.'] },
  'no road': { car: 'kahlaja', caption: ['Teed ei olnudki', 'There never was a road'], clue: ['Ta ei ole kunagi teed vajanud. Las ta näitab, kui kaugele ilma saab.', 'It has never needed a road. Let it show how far it gets without one.'] },
  'line 94': { car: 'paasik', caption: ['Täpselt hiljaks', 'Punctually late'], clue: ['Liin 94: peatusest ring peale ja peatusse tagasi.', 'Line 94: from the stop, all the way round, and back to the stop.'] },
  'argues back': { car: 'jonnipunn', seenFrom: 'side', ahead: 0.9, height: 4.9, caption: ['Pall andis järele', 'The bale gave in'], clue: ['Põllul on silopallid. Nemad on ka jonnakad.', 'There are silage bales in the field. They are stubborn too.'] },
  'basket flies': { car: 'külgkorv', caption: ['Muri lendab', 'Muri flies'], clue: ['Korv on raske, aga mitte iga kurvi jaoks. Paremale keerates vaata Muri nägu.', "The basket is heavy, but not for every bend. When you turn right, watch Muri's face."], height: 3.2 },
  'back in 1987': { car: 'eilne', caption: ['Käisime eile ära', 'We went to yesterday and back'], clue: ['Spidomeetril on üks koht küünelakiga ära märgitud. Sõida täpselt nii kiiresti, mitte rohkem.', 'One spot on the speedometer is marked with nail varnish. Drive exactly that fast, and no faster.'] },
};
