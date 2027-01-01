import { PAGES as ALBUM_PAGES } from './albumPages.js';
import { DEN, GIANTS_STONE, GROVE, THRESHING_BARN, WELLS, WITCHES_WELL, houses, iceRoad, nearestOnRoad, rinkDistance, sauna } from './layout.js';
import { BOG } from './bogLand.js';
import { GARAGE_PICTURES, OWN_WAYS } from './ownWayPictures.js';
import { RIVALS } from './rivals.js';

const [NEIGHBOURS] = ALBUM_PAGES;
const RACES = Object.values(RIVALS).map(({ find }) => find);
const racesWon = ({ found }) => RACES.filter((find) => found.has(find)).length;
const church = houses.find((house) => house.type === 'church');
const hall = houses.find((house) => house.type === 'hall');
const smithy = houses.find((house) => house.type === 'smithy');
const [tamme, poldu] = ['tamme', 'poldu'].map((name) => houses.find(({ id }) => id === name));
const isWithin = (reach, ...places) => ({ physics }) => places.some(({ x, z }) => Math.hypot(physics.x - x, physics.z - z) < reach);
const isByIceRoad = ({ physics }) => nearestOnRoad(iceRoad, physics.x, physics.z).distance < 30;
const isByLake = ({ physics }) => rinkDistance(physics.x, physics.z) < 60;
const isDriving = ({ game }) => game.state === 'driving';
const hasRoomForStrangers = (village) => isDriving(village) && !village.evenings.carriesPeople;
const hasDelivered = (some) => (village) => isDriving(village) && village.game.progress >= some;
const isCounting = ({ kratt }) => kratt.state === 'counting';
// A special day announces itself, so these hints are only there to be read.
const isOnlyWritten = () => false;

// Muri's list. A line is done when all its finds have turned up, by default the one it is named after.
// A hint may know a moment that suits it, and when saying it aloud would be of no use.
export const TODO_PAGES = [
  { title: ['Muri mõtted', "Muri's ideas"], tasks: [
    { id: 'pastor', clue: 'Make the pastor lose his temper.', hint: ['Õpetajale meeldib, kui öö on pime ja rahulik.', 'The pastor likes his nights dark and steady.'], suits: isWithin(90, church) },
    { id: 'returned boot', clue: 'Give somebody their boot back.', hint: ['Kui kannatus katkeb, hakkavad asjad lendama. Muri toob need hea meelega tagasi.', 'When patience runs out, things start to fly. Muri likes fetching.'] },
    { id: 'leap', clue: 'Teach an animal to somersault.', hint: ['Metsloomad ei oota valju tervitust.', 'Wild animals never expect a loud hello.'], suits: ({ wildlife }) => wildlife.active.some((animal) => animal.seen) },
    { id: 'tune', clue: 'Let the village finish your tune.', hint: ['Seda koputust teavad kõik. Keegi peab ainult alustama.', 'Everyone knows how that old knock ends. Somebody only has to start it.'] },
    { id: 'sauna', clue: 'Hurry somebody out of the sauna.', hint: ['Rannasaunas on vaikne. Muri arvates liiga vaikne.', 'It is quiet in the beach sauna. Too quiet, thinks Muri.'], suits: isWithin(60, sauna) },
    { id: 'doughnut', clue: 'Bake something on the lake.', hint: ['Seal, kus jää on puhtaks lükatud, lõhnab sõõrikute järele.', 'Where the ice is swept clean, Muri can smell doughnuts.'], suits: isByLake },
    { id: 'ice road', clue: 'Cross the lake and wake nobody.', hint: ['Jääteel on kuldne kesktee kõige halvem tee.', 'On the ice road, the golden middle way is the worst way.'], suits: isByIceRoad },
    { id: 'pike', clue: 'Meet the one who wears glasses.', hint: ['Jäätee all elab keegi, kes ei salli kõhklejaid: ei kiire ega aeglane.', 'Someone under the ice road cannot stand ditherers, neither fast nor slow.'], suits: isByIceRoad },
    { id: 'errands', clue: 'Take four odd things to the right doors.', hint: ['Naabrid saadavad üksteisele kraami. Sul on ju niikuinii sama tee.', 'Neighbours send each other things. Handy that you are going that way.'], isUseful: hasRoomForStrangers },
    { id: 'kratt', clue: 'Build a helper out of junk.', hint: ['Hangedes magab vana kola. Vanaema teadis, mis kolmest asjast kokku saab.', 'Old junk sleeps in the snowbanks. Grandma knew what three pieces make.'] },
    { id: 'counting', clue: 'Give the helper a job for life.', hint: ['Abiline ei tohi tööta jääda. Ristteel tulevad suured mõtted.', 'A helper must never run out of work. Crossroads are good for big ideas.'], suits: ({ kratt }) => kratt.state === 'serving', isUseful: ({ kratt }) => kratt.state === 'serving' },
    { id: 'gossip', clue: 'Listen to those who never speak.', hint: ['Korra aastas, kesköö paiku, on loomadel arvamus. Püsi nende lähedal.', 'Once a year, around midnight, animals have opinions. Stay near them.'], suits: ({ midnight }) => midnight.clock !== null, isUseful: (village) => isDriving(village) && !village.midnight.isOver },
  ] },
  { title: ['Külas', 'In the village'], tasks: [
    { id: 'neighbours', finds: Object.keys(NEIGHBOURS.pictures), clue: 'Look in on all the neighbours.', hint: ['Igas õues ootab keegi. Jäta tuled põlema ja peatu korraks.', 'Somebody is waiting in every yard. Keep your lights on and stop for a moment.'] },
    { id: 'hymn', clue: 'Give the church the first note.', hint: ['Kirik laulab hea meelega kaasa. Autol on ainult üks noot, aga sellest piisab.', 'The church likes to sing along. A car only has one note, but one will do.'], suits: isWithin(90, church) },
    { id: 'snowman', clue: 'Greet the quietest man in the village.', hint: ['Kortermajade juures seisab mees, kes külma ei karda. Kuuleb natuke halvasti.', 'By the flats stands a man who never minds the cold. He is a little hard of hearing.'] },
    { id: 'nod', clue: 'Share a silence at the bus stop.', hint: ['Bussipeatuses ei räägita. Ollakse koos vait ja hoitakse viisakat vahet.', 'Nobody talks at the bus stop. You are silent together, at a polite distance.'] },
    { id: 'hello', clue: 'Break the silence at the bus stop.', hint: ['Mõni avab suu alles siis, kui teda esimesena teretada.', 'Some people only open up when somebody else says hello first.'] },
    { id: 'bus', clue: 'Find out what became of the bus.', hint: ['Mees peatuses teab, kuhu buss jäi. Küsi temalt, aga ära jää esimese vastuse peale pidama.', 'The man at the stop knows where the bus went. Ask him, and do not stop at the first answer.'] },
    { id: 'spare key', clue: 'Wait for a bus, like everybody else.', hint: ['Kui buss jälle sõidab, seisa peatuses ja oota. Lihtsalt oota.', 'Once the bus is running again, stand at the stop and wait. Just wait.'], isUseful: ({ bus }) => bus.memory.isRunning },
    { id: 'shop van', clue: 'Flag down a shop.', hint: ['Kui esimene pakk on käes, ootab Poe-Vello järgmise värava juures.', "Once the first delivery is made, Vello's van waits at the next gate."], isUseful: hasDelivered(1) },
    { id: 'last kohuke', clue: 'Buy the last one on the shelf.', hint: ['Kui Vello teist korda tuleb, on tal alles üksainus kohuke.', 'When Vello comes round again, he has exactly one kohuke left.'], isUseful: hasDelivered(1) },
    { id: 'kohuke', clue: 'Eat something sweet all by yourself.', hint: ['Muri ei ütle midagi. Muri ainult vaatab.', 'Muri will not say a word. Muri will only look.'] },
    { id: 'shared kohuke', clue: 'Share something sweet.', hint: ['Pool kohukest maitseb paremini kui terve. Ütleb Muri.', 'Half a kohuke tastes better than a whole one. So says Muri.'] },
    { id: 'weather report', clue: 'Hear the weather out to the end.', hint: ['Raadio Härmaküla ilmateade on pikk. Kõige tähtsam tuleb lõpus.', 'The weather on Raadio Härmaküla takes its time. The important part comes last.'] },
  ] },
  { title: ['Metsas ja jääl', 'Woods and ice'], tasks: [
    { id: 'crossings', finds: ['deer', 'fox', 'hare'], clue: 'Meet three careless pedestrians.', hint: ['Metskits, rebane ja jänes lähevad üle tee siis, kui neile sobib.', 'A deer, a fox and a hare cross the road whenever it suits them.'] },
    { id: 'moose', clue: 'Give way to the biggest one.', hint: ['Pärast esimest pakki tuleb keegi suurele teele jalutama. Tema ei kiirusta.', 'After the first delivery somebody comes for a walk on the main road. In no hurry at all.'], isUseful: hasDelivered(1) },
    { id: 'moose sat', clue: 'Make somebody sit down in the road.', hint: ['Põdrale ei tuututata. Aga kui siiski …', 'You do not honk at a moose. But if you did …'], isUseful: hasDelivered(1) },
    { id: 'midnight', clue: 'Hear what the dog has to say.', hint: ['Keskööl saavad loomad keele suhu. See lööb siis, kui pool ringi on käidud.', 'At midnight animals find their tongues. It strikes when half the round is done.'], isUseful: isDriving },
    { id: 'egg', clue: 'Be paid with something warm.', hint: ['Kana hüppab autost välja, kui tuju tuleb. Tuututa talle järele.', 'A hen gets out when she feels like it. Honk after her.'], isUseful: hasRoomForStrangers },
    { id: 'echo', clue: 'Ask the lake a question.', hint: ['Järv vastab sama häälega, millega küsitakse. Majade lähedal ta ei julge.', 'The lake answers in the voice you ask it in. Near the houses it is too shy.'], suits: isByLake },
    { id: 'pisuhänd', finds: ['pisuhänd', 'dropped load', 'third of everything', 'only two'], clue: 'Find out why Ants has three of everything.', hint: ['Mõnel ööl lendab tulesaba ikka sama katuse alla. Vaata, kelle, või jää tema teele seisma.', 'Some nights a tail of fire flies home under the same roof. See whose, or stand still in its way.'], suits: ({ stories }) => stories.pisuhand.isOut },
    { id: 'langev täht', clue: 'Make a wish.', hint: ['Selge taevaga kukub vahel mõni täht. Vaata üles.', 'On a clear night a star comes down now and then. Look up.'] },
    { id: 'virmalised', clue: 'See the sky dance.', hint: ['Virmalised käivad põhja pool. Keskööl on nad alati kohal.', 'The northern lights keep to the north. At midnight they never fail to turn up.'] },
    { id: 'tea', finds: ['tea by the fields', 'tea by the church', 'tea by the lake', 'tea by the bog'], clue: 'Drink tea in four quiet places.', hint: ['Neli pinki, neli silti. Kustuta tuled ja pane käed rüppe.', 'Four benches, four signs. Switch off the lights and fold your hands.'] },
    { id: 'nakk', clue: 'Meet somebody who lives in a well.', hint: ['Kaevu visatud münt ei lähe kaduma. Keegi korjab need kokku.', 'A coin thrown into a well is not lost. Somebody collects them.'], suits: isWithin(40, ...WELLS) },
  ] },
  { title: ['Soojas', 'In the warm'], tasks: [
    { id: 'pastor ride', finds: ['pastor ride', 'urmo'], clue: 'Take a thirsty man to the pub.', hint: ['Kiriku lähedal ootab õpetaja küüti. Kuhu, seda ta jutluses ei maini.', 'Near the church the pastor is waiting for a lift. Where to is not in his sermon.'], suits: isWithin(90, church), isUseful: hasDelivered(1) },
    { id: 'beer', clue: 'Raise a glass with Urmo.', hint: ['Kõrtsis on esimene klaas maja poolt. Muri oskab rooli hoida.', "At the pub the first glass is on the house. And Muri can hold a wheel."] },
    { id: 'turakas', clue: 'Find out who the fool is.', hint: ['Kõrtsi kaardilauas on üks koht vaba. Kaotus läheb ka arvesse.', 'One seat is free at the card table in the pub. Losing counts too.'] },
    { id: 'sauna bench', clue: 'Earn a seat on the bench.', hint: ['Saunauksel küsitakse puid. Lauda juures on terve virn.', 'They want firewood at the sauna door. There is a whole stack by the cow barn.'], suits: isWithin(60, sauna) },
    { id: 'sauna hens', clue: 'Stand a round in the heat.', hint: ['Laval maitseb iga jook paremini. Urmo annab kaasa ka.', 'Every drink tastes better on the bench. Urmo also does takeaway.'] },
    { id: 'last on the bench', clue: 'Be the last one sitting.', hint: ['Viska leili, kuni teistele tulevad kodused tööd meelde.', 'Keep throwing water until the others remember things to do at home.'] },
    { id: 'boiling well', clue: "Overheat somebody else's sauna.", hint: ['Soo ja Kivi vahel heinamaal aurab vana kaev. Luudad on korralikult pargitud.', 'In the meadow between Soo and Kivi an old well is steaming. The brooms are neatly parked.'], suits: isWithin(70, WITCHES_WELL) },
    { id: 'evenings', finds: ['gingerbread evening', 'post evening', 'firewood evening', 'sauerkraut evening', 'spruce evening', 'sauna evening', 'singers evening'], clue: 'Live through a whole week.', hint: ['Nädalas on seitse õhtut ja igal oma töö. Pühapäeval lauldakse.', 'A week has seven evenings, and each has its own job. On Sunday there is singing.'] },
    { id: 'card games', finds: ['turakas', 'must notsu', 'usun ei usu'], clue: 'Win or lose at everything there is.', hint: ['Kaardilauas osatakse kolme mängu. Kaotada saab igaühes isemoodi.', 'They know three games at the card table. Each has its own way of losing.'] },
    { id: 'round', clue: 'Pay for everybody.', hint: ['Kui rahakott on raske, aitab Urmo seda kergendada. Tal on selle jaoks kell.', 'When a purse gets heavy, Urmo can help. He has a bell for it.'] },
  ] },
  { title: ['Rahvamajas', 'At the village hall'], tasks: [
    { id: 'raffle', finds: ['rahvamaja', 'raffle'], clue: 'Win something. It is unavoidable.', hint: ['Suure tee ääres on kollane maja, kus iga loos võidab. Loos number üks on tasuta.', 'By the main road stands a yellow house where every ticket wins. The first one is free.'], suits: isWithin(60, hall) },
    { id: 'grand prize', clue: 'Win what nobody can carry.', hint: ['Rahvamaja peavõit loositakse välja siis, kui laud on tühi. Iga õhtu kolm loosi.', 'The grand prize at the village hall comes last, when the table is empty. Three tickets an evening.'], isUseful: ({ album }) => album.found.has('raffle') },
    { id: 'play', clue: 'Whisper, and hear it said aloud.', hint: ['Rahvamajas on suflöör haige. Mida sosistad, seda nad ka ütlevad. Lõppe on viis.', 'The prompter at the village hall is ill. Whatever you whisper, they will say. There are five endings.'], suits: isWithin(60, hall), isUseful: ({ album }) => album.found.has('rahvamaja') },
    { id: 'folk dance', clue: 'Be the fourth of two couples.', hint: ['Rahvamaja teadetetahvlil otsitakse neljandat tantsijat. Kindad võid kätte jätta.', 'The notice board at the village hall is looking for a fourth dancer. You can keep your mittens on.'], suits: isWithin(60, hall), isUseful: ({ album }) => album.found.has('rahvamaja') },
    { id: 'twelfth voice', clue: 'Hold eleven voices in one hand.', hint: ['Rahvamaja koor ootab kedagi, kes juhataks. Taktikepp on kadunud, aga lusikas on alles.', 'The choir at the village hall needs somebody to lead it. The baton is lost, but there is a spoon.'], suits: isWithin(60, hall), isUseful: ({ album, evenings }) => album.found.has('rahvamaja') && evenings.evening.name !== 'singers' },
    { id: 'quiz', clue: 'Come first, like everybody else.', hint: ['Rahvamajas on mälumäng. Vastused on ümbrikus aastast 1987. Küla on vahepeal edasi elanud.', 'There is a quiz at the village hall. The answers were sealed in 1987. The village has moved on since.'], suits: isWithin(60, hall), isUseful: ({ album }) => album.found.has('rahvamaja') },
  ] },
  { title: ['Teel', 'On the road'], tasks: [
    { id: 'window to window', finds: ['three sigulis', 'namesake', 'sleepwalker', 'night patrol', 'moose hunt', 'not a pram', 'two places', 'one seat'], clue: 'Hold up the traffic, all of it.', hint: ['Sinu auto ei ole külas ainus. Jää teele seisma, ja aken keritakse alla.', 'Yours is not the only car in the village. Stop on the road, and a window will be wound down.'] },
    { id: 'at the door', clue: 'Overhear two people being polite.', hint: ['Kes külla sõidab, see koputab ka. Sõida mõnele naabrile järele ja jää värava juurde kuulama.', 'Whoever drives over for a visit also knocks. Follow a neighbour to the gate, and listen.'] },
    { id: 'first race', tally: ({ album }) => [Math.min(1, racesWon(album)), 1], clue: 'Get home before a neighbour does.', hint: ['Peatu vastutulija kõrval ja aja juttu. Mõnel on pärast juttu ettepanek.', 'Stop beside an oncoming car and have a chat. After it, some have a suggestion.'] },
    { id: 'every race', finds: RACES, clue: 'Beat them all to the washing line.', hint: ['Palju naabreid, palju autosid, üks pesunöör. Kes kaotab, võib alati uuesti proovida.', 'Many neighbours, many cars, one washing line. Whoever loses can always have another go.'] },
    { id: 'own ways', finds: Object.keys(OWN_WAYS), clue: 'Drive every car the way it likes.', hint: ['Igal autol on üks asi, mida ta tahaks korra teha. Garaažis on see sildi peal kirjas.', 'Every car has one thing it would like to do. In the garage it says so on the label.'] },
    { id: 'cassettes', finds: ['fiddle tape', 'jaw harp tape', 'choir tape', 'disco tape', 'bagpipe tape'], clue: 'Find five lost songs.', hint: ['Hangedes läigib midagi kahe ümmarguse auguga. Raadio teab, mis sellega teha.', 'Something with two round holes glints in the snowbanks. The radio knows what to do with it.'] },
    { id: 'garage', finds: Object.values(GARAGE_PICTURES).map(({ find }) => find), clue: 'Fill the garage.', hint: ['Iga lina all on auto ja iga sildi peal vihje.', 'There is a car under every sheet, and a hint on every label.'] },
    { id: 'cross on the road', clue: 'See what only a horse can see.', hint: ['Kalju sõidab hobusega ringi. Peatu ja oota teda. Hobune näeb rohkem kui juht.', 'Kalju is out with his horse. Stop, and wait for him. A horse sees more than a driver does.'], isUseful: ({ stories }) => stories.kaljusRide.isOut },
    { id: 'raudi shod', finds: ['horseshoe', 'raudi shod'], clue: 'Put the clink back into a horse.', hint: ['Raudi jookseb: kõlks ja mütsti. Üks raud on tee ääres hanges, ja sepal on tuli üleval.', 'Raudi trots: clink and thud. One shoe is in a snowbank by the road, and the smith has a fire going.'], suits: isWithin(70, smithy) },
    { id: 'at the reins', clue: 'Trade the car for one horsepower.', hint: ['Kui Raudil on neli rauda all, peatu ja oota Kaljut. Ta pole elu sees autoroolis istunud.', 'Once Raudi has four shoes on, stop and wait for Kalju. He has never in his life sat at the wheel of a car.'], isUseful: ({ stories }) => stories.kaljusRide.isOut && stories.lostShoe.whereabouts === 'shod' },
    { id: 'stone carrier', clue: 'Ignore a polite sign.', hint: ['Suure tee ääres põllul on kivi, ja kivi juures silt. Silt ei ütle, kes selle pani.', 'In a field by the main road there is a stone, and by the stone a sign. It does not say who put it there.'], suits: isWithin(70, GIANTS_STONE) },
  ] },
  { title: ['Hoovis', 'In the yards'], tasks: [
    { id: 'vacant', clue: 'Find the one that is free.', hint: ['Põllu Antsul on kolm ust reas ja igaühes süda. Ühes on pime.', 'Ants at Põllu has three doors in a row, and a heart in every one. One of them is dark.'], suits: isWithin(70, poldu) },
    { id: 'hive choir', clue: 'Be polite to a hive.', hint: ['Mesilasi on Kasel ja Metsal. Jää nende juurde seisma ja räägi vaikselt. Mitte mingil juhul ära tuututa.', 'There are bees at Kase and at Metsa. Stop beside them and talk quietly. Whatever you do, do not honk.'] },
    { id: 'long johns', clue: 'Make the washing dance.', hint: ['Pikad aluspüksid külmuvad nööril kangeks, aga rütm jääb jalgadesse. Anna takti.', 'Long johns freeze stiff on the line, but the rhythm stays in the legs. Give them the beat.'] },
    { id: 'behind closed doors', finds: ['man in the kennel', 'one more jar', 'milk lorry'], clue: 'Disturb three busy people.', hint: ['Kuut, kelder ja piimapukk. Kõigis kolmes on keegi, kes sind ei oota ja esimese korraga välja ei tule.', 'A kennel, a cellar and a milk stand. At each of them is somebody who is not expecting you, and not coming out the first time either.'] },
    { id: 'tractor', clue: 'Pull somebody out of a long argument.', hint: ['Tamme Jaan ja tema traktor ei räägi omavahel juba aastaid. Keegi peaks sikutama.', 'Jaan at Tamme and his tractor have not been on speaking terms for years. Somebody ought to give a pull.'], suits: isWithin(70, tamme) },
    { id: 'one ski', clue: 'Bring a grandmother her ski.', hint: ['Ranna sauna juures istub keegi mootorrattal ja ootab jääd. Tema suusk hoiab Kivi õues lippu.', 'By the beach sauna somebody sits on a motorcycle, waiting for the ice. Her ski is holding up a flag in the yard of Kivi.'], isUseful: ({ stories }) => stories.oneSki.isAtBeach },
    { id: 'yesterday', clue: 'Open a door that opens upwards.', hint: ['Vana talu õues ootab keegi üht meest ja üht kirja. Mehe auto on seal juba.', 'In the yard at Vana somebody is waiting for a man and for a letter. The car of the man is there already.'], isUseful: ({ stories }) => stories.yesterdaysCar.isThere },
    { id: 'hot water', clue: 'Wake a big sleeper with ten litres.', hint: ['Lepa õues magab teki all keegi, kes ärkab ainult sooja vee peale. Asta teab, kust seda saab.', 'In the yard at Lepa somebody is asleep under a quilt and only wakes up for hot water. Asta knows where to get it.'], isUseful: ({ stories }) => stories.astasLorry.isThere },
    { id: 'by the lorryload', finds: ['milk delivered', 'potatoes'], clue: 'Deliver what no boot can hold.', hint: ['Jaani piimapukil ootavad kannud ja Lepa keldris kartulid. Kumbki ei mahu pagasnikusse.', 'Cans are waiting on the milk stand at Tamme, and potatoes in the cellar at Lepa. Neither fits in a boot.'], isUseful: ({ car }) => car.car.id === 'kolhoosnik' },
    { id: 'good swap', finds: ['right way up', 'good swap'], clue: 'Swap a bowl until it crows.', hint: ['Maantee ääres on pood külili. Kaupmees raha ei võta, aga kõik on millegi vastu vahetatav.', 'By the main road there is a shop lying on its side. The trader takes no money, but everything can be swapped for something.'], isUseful: ({ stories }) => stories.kustasShop.isThere },
    { id: 'hat of gold', clue: 'Hand over your bad mood.', hint: ['Maantee lähedal pekstakse öösel vilja. Koote on kolm, mees on üks. Sõida sisse, väravad on lahti.', 'Not far from the main road somebody is threshing at night. Three flails, but only one man. Drive in, the gates are open.'], suits: isWithin(110, THRESHING_BARN) },
    { id: 'gate lights', clue: 'Hang lights over a dark gate.', hint: ['Poe-Mairel on letil terve pesa tulukesi. Pimedaid väravaid on külas küll.', 'Maire has a whole nest of little lights on her counter. There is no shortage of dark gates.'] },
  ] },
  { title: ['Abiks ikka', 'Every little helps'], tasks: [
    { id: 'memories', finds: ['lanterns by the sign', 'snow hound', 'street lights', 'bird table', 'muri road', 'snow castle', 'lanterns by the lake', 'village swing'], clue: 'Give the village a memory.', hint: ['Iga lõpetatud ring jätab külla midagi uut. Sõida mööda ja vaata.', 'Every finished round leaves something new in the village. Drive past and look.'] },
    { id: 'letter from 1987', finds: ['postman', 'cure', 'letter from 1987', 'answer'], clue: 'Help an answer on its way.', hint: ['Postiljon sõidab rattaga ja nina on tal kinni. Kohv, muna või villased sokid on ennegi imet teinud.', 'The postman is out on his bicycle with his nose shut. Coffee, an egg or wool socks have worked wonders before.'] },
    { id: 'present', clue: 'Give something away.', hint: ['Peatu kellegi juures ja tee pagasnik lahti. Edasi teab käsi ise.', 'Stop beside somebody and open the boot. Your hand will know the rest.'] },
    { id: 'burbot', clue: 'Get a cat the supper it ordered.', hint: ['Järvel istub keegi augu ääres, kass kõrval. Luts võtab öösel, aga mitte leiba.', 'Somebody sits by a hole in the lake, with a cat. The burbot bite at night, but not on bread.'], suits: isByLake, isUseful: ({ stories }) => stories.iceFishing.isOut },
    { id: 'own lantern', clue: 'Leave a light on for somebody.', hint: ['Küünal ja sületäis lumepalle. Rohkem üks latern ei vajagi.', 'A candle and an armful of snowballs. A lantern needs nothing more.'] },
  ] },
  { title: ['Sügaval metsas', 'Deep in the woods'], tasks: [
    { id: 'hiievana', clue: 'Wake somebody who looks like a tree.', hint: ['Metsas on kivi, mis ei ole kunagi tühi. Jäta sinna midagi ja oota, kes köhatab.', 'There is a stone in the woods that is never empty. Leave something on it, and wait for a cough.'], suits: isWithin(90, GROVE) },
    { id: 'ribbon', clue: 'Hang a wish on a branch.', hint: ['Ühel vanal oksal on lindid. Seal on ruumi veel ühele.', 'An old branch wears ribbons. It has room for one more.'], suits: isWithin(90, GROVE) },
    { id: 'seen home', clue: 'Be walked home. Do not ask by whom.', hint: ['Sõida rahulikult läbi pika metsa. Keegi hallis kasukas käib samal ajal samas suunas.', 'Drive calmly through the long forest. Somebody in a grey coat tends to be going the same way.'] },
    { id: 'bear', clue: 'Help somebody turn over in his sleep.', hint: ['Metsa ääres on lume sees auk, mis hingab. Seal norib keegi äratust. Ühte.', 'By the forest road there is a hole in the snow that breathes. It could do with a wake-up call. One.'], suits: isWithin(90, DEN) },
    { id: 'snow supper', finds: ['hare supper', 'fox supper'], clue: 'Feed two guests with no manners.', hint: ['Pane kohuke või vorstiots lumele, kustuta tuled ja ole tasa. Üks armastab magusat, teine mitte.', 'Lay a kohuke or the end of a sausage on the snow, lights off, and hush. One of them has a sweet tooth, the other has not.'] },
    { id: 'walking trees', clue: 'Find out where three trees are going.', hint: ['Kolmel väikesel kuusel on king jalas ja ühel pael lahti. Aita, ja vaata siis kaua mujale.', 'Three small spruces wear shoes, and one has a lace undone. Help, and then look the other way for a good while.'] },
    { id: 'lynx tracks', clue: 'Read what is written in the snow.', hint: ['Kolmes kohas läheb üle suure tee jälgede rida. Peatu ja vaata lähemalt.', 'In three places a line of tracks crosses the main road. Stop and take a closer look.'] },
    { id: 'lynx', clue: 'Find out who wrote it.', hint: ['Loe kõik kolm rida ühe ööga läbi. Siis ole vait ja ära liiguta.', 'Read all three lines in one night. Then be quiet and do not move.'] },
    { id: 'bog berries', clue: 'Pick something red in the snow.', hint: ['Lepa ja Soo vahel läheb läänepoolselt teelt talitee rappa. Üks mätas seal punastab.', 'A winter road leaves the western lane for the bog, by Soo. One tussock out there is blushing.'], suits: isWithin(120, BOG) },
    { id: 'bog gives back', clue: 'Get back what somebody else lost.', hint: ['Rabas on vesi, mis ei jäätu. Tuututa viisakalt ja anna talle aega.', 'There is water in the bog that never freezes. Honk politely, and give it time.'], suits: isWithin(60, BOG) },
    { id: 'bog ball', clue: 'Dance where there is no floor.', hint: ['Raba kohal hõljuvad tulukesed. Kustuta enda omad ja sõida sinna, kuhu üks neist ees läheb.', 'Small lights hover over the bog. Put out your own, and follow the one that goes ahead.'], suits: isWithin(120, BOG) },
    { id: 'eksitaja', clue: 'Get lost on a road you know.', hint: ['Kui mets hakkab korduma, tee midagi, mida mets ei oota.', 'When the forest starts to repeat itself, do something it does not expect.'], isUseful: hasDelivered(3) },
  ] },
  { title: ['Jõuluajal', 'At Christmas'], tasks: [
    { id: 'slipper', clue: 'Leave something on a windowsill.', hint: ['Kui aknalaual seisab suss, tule hiilides. Ilma tuledeta.', 'Where a slipper stands on the windowsill, creep up. Without lights.'] },
    { id: 'elf', clue: "Work an elf's whole night shift.", hint: ['Viis sussi ühe ööga. Ükski ei tohi tühjaks jääda.', 'Five slippers in one night. None may stay empty.'] },
    { id: 'santa', clue: "Finish somebody's poem.", hint: ['Tänavalaterna all seisab punases kasukas mees ja otsib riime.', 'Under a street lamp a man in a red coat is looking for rhymes.'], isUseful: (village) => hasRoomForStrangers(village) && hasDelivered(2)(village) },
    { id: 'santa in the sauna', clue: 'Give Santa an evening off.', hint: ['Ka jõuluvana tahab kord aastas sooja saada. Rannasaun köeb.', 'Even Santa wants to be warm once a year. The beach sauna is hot.'], isUseful: (village) => hasRoomForStrangers(village) && hasDelivered(2)(village) },
    { id: 'santa at the pub', clue: 'Show Santa where the locals sit.', hint: ['Jõuluvana ütleb, et tahab sauna. Aga nina on tal kõrtsi poole.', 'Santa says he wants the sauna. But his nose points to the pub.'], isUseful: (village) => hasRoomForStrangers(village) && hasDelivered(2)(village) },
    { id: 'tahma-toomas', clue: 'Pass on a man made of straw.', hint: ['Vahel istub tagaistmel keegi, keda sa ei kutsunud. Ukse juurde viiakse ta siis, kui tuled on kustus ja pakk ammu üle antud.', 'Sometimes there is somebody in the back whom you did not invite. He goes to a door when your lights are out, and the parcel is long delivered.'], isUseful: hasRoomForStrangers },
    { id: 'fourteen', clue: "Fill Rein's car park.", hint: ['Üks koht on Reinu juures veel vaba. Kellest sa tagaistmelt lahti ei saa, see mahub sinna.', 'Rein has one place left. Whoever you cannot get rid of from your back seat would fit into it.'], isUseful: (village) => hasRoomForStrangers(village) && village.album.found.has('tahma-toomas') },
    { id: 'vorstipaine', clue: 'Help somebody bend a sausage.', hint: ['Leida vorstid on paja sees sirged. Riista on külas igaühel, ja igaüks teab, kellel see on.', 'The sausages in Leida’s pot are straight. There is a tool for that, and everybody knows who has it.'], isUseful: hasRoomForStrangers },
  ] },
  { title: ['Imed ja pühad', 'Wonders and feasts'], tasks: [
    { id: 'lost count', clue: "Spoil somebody's sums.", hint: ['Kes helbeid loeb, seda ei tohi segada. Kõige vähem signaaliga.', 'Never disturb somebody who is counting snowflakes. Least of all with a horn.'], suits: isCounting, isUseful: isCounting },
    { id: 'mardid', clue: 'Answer a beggar in a fur coat.', hint: ['Mardid käivad 10. novembril. Avalehe kalendriga saab kaubelda.', "St Martin's mummers come on 10 November. The calendar on the start screen is open to bargaining."], isUseful: isOnlyWritten },
    { id: 'kadrid', clue: 'Answer a beggar dressed in white.', hint: ['Kadrid käivad 25. novembril. Kalender ei pahanda, kui ette keerad.', "St Catherine's mummers come on 25 November. The calendar on the start screen does not mind being turned."], isUseful: isOnlyWritten },
    { id: 'näärisokk', clue: 'Make peace with a goat.', hint: ['Näärisokk käib ringi aastavahetuse paiku. Temaga tasub viisakas olla.', 'The New Year goat is about when the year turns. It pays to be polite.'], isUseful: isOnlyWritten },
    { id: 'poured luck', clue: 'Have your luck poured.', hint: ['Näärite ajal seisab keegi tee ääres ahju, ämbri ja voodilinaga. Õnn on kulbis.', 'At New Year somebody stands by the road with a stove, a bucket and a bed sheet. The luck is in the ladle.'], isUseful: isOnlyWritten },
    { id: 'longest ride', clue: 'Send a sledge much too far.', hint: ['Vastlapäeval seisab Linda kelguga tee ääres. Mida pikem liug, seda pikem lina.', 'At Shrovetide Linda stands by the road with her sledge. The longer the slide, the taller the flax.'], isUseful: isOnlyWritten },
    { id: 'flag day', clue: 'Salute the flag.', hint: ['24. veebruaril on lipud väljas. Auto tervitab signaaliga.', 'On 24 February the flags are out. A car salutes with its horn.'], isUseful: isOnlyWritten },
  ] },
];

export const TODO_TASKS = TODO_PAGES.flatMap(({ tasks }) => tasks);
