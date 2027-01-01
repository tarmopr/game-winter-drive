const DEEDS = {
  kirik: ['Kirikus vilkusid tuled. Õpetaja eitab kõike.', 'The church lights flickered. The pastor denies everything.'],
  pastor: ['Kirikukellad helisesid öösel. Süüdlane sõidab ringi.', 'Church bells rang at night. The culprit is still driving.'],
  hymn: ['Kirikus kõlas uus psalm: pasunale ja mootorile.', 'A new hymn was heard at church, for horn and engine.'],
  deer: ['Metskitsed nägid autot. Autol oli piinlik.', 'Roe deer have seen a car. The car was embarrassed.'],
  fox: ['Rebane ületas teed. Kanadel palutakse valvsad olla.', 'A fox has crossed the road. Hens are asked to stay alert.'],
  hare: ['Jänes võitis auto. Auto nõuab kordusjooksu.', 'Hare beats car. The car demands a rematch.'],
  leap: ['Metsas tehti salto. Hinne: üheksa ja pool.', 'A somersault was performed in the forest. Score: nine and a half.'],
  moose: ['Põder seisis teel. Põder ei kommenteeri.', 'A moose stood on the road. The moose has no comment.'],
  'lynx tracks': ['Lumelt leiti suured jäljed. Kass ütleb, et tema.', 'Large tracks found in the snow. The cat takes the credit.'],
  lynx: ['Ilves lasi end näha. Ilves kahetseb.', 'A lynx let itself be seen. The lynx regrets it.'],
  boot: ['Üle küla lendas saabas. Paariline jäi koju.', 'A boot has flown across the village. Its other half stayed home.'],
  'returned boot': ['Saabas jõudis koju. Mõlemad jalad on soojas.', 'The boot is home. Both feet are warm.'],
  snowman: ['Lumememmelt küsiti teed. Lumememm mõtleb veel.', 'The snowman was asked for directions. It is still thinking.'],
  echo: ['Järv vastas signaalile. Järvel on viimane sõna.', 'The lake answered the horn. The lake has the last word.'],
  tune: ['Küla lõpetas ühe loo. Loo algust otsitakse.', 'The village has finished a tune. Its beginning is being looked for.'],
  virmalised: ['Taevas põlesid tuled. Elektriarvet pole tulnud.', 'There were lights in the sky. No electricity bill so far.'],
  'langev täht': ['Kukkus täht. Tamme Jaan otsib seda lumest.', 'A star has fallen. Jaan at Tamme is looking for it in the snow.'],
  sauna: ['Saunast jooksis keegi lumme. Hanged on kohkunud.', 'Somebody ran out of the sauna. The snowdrifts are shocked.'],
  queasy: ['Järve ääres hingas keegi värsket õhku. Kaks minutit järjest.', 'Somebody was seen taking the air by the lake. For two whole minutes.'],
  doughnut: ['Järvele ilmusid suured ringid. Süüdistatakse ufosid.', 'Large rings have appeared on the lake. UFOs are blamed.'],
  'ice road': ['Jääteel peeti kinni nii vahest kui kiirusest.', 'On the ice road, both the gap and the speed were kept.'],
  pike: ['Haug tõstis pea jääst ja küsis vaikust. Prille kandis ta ise.', 'A pike looked out of the ice and asked for quiet. The glasses were its own.'],
  errands: ['Neli imelikku pakki jõudsid kohale. Keegi ei küsi midagi.', 'Four odd parcels have arrived. Nobody is asking anything.'],
  egg: ['Muna sõitis läbi küla ja jäi terveks. Kana on uhke.', 'An egg crossed the village in one piece. The hen is proud.'],
  vacant: ['Põllul oli üks kolmest vaba. Järjekorda ei tekkinud.', 'One of the three at Põllu was free. No queue has formed.'],
  'hive choir': ['Mesilaste koor pidas proovi. Aldid olid liiga soojad.', 'The bee choir has held a rehearsal. The altos were too warm.'],
  'long johns': ['Nööril tantsisid pikad aluspüksid. Omanik oli sel ajal toas ja kandis teisi.', 'Long johns danced on a washing line. Their owner was indoors at the time, in another pair.'],
  'man in the kennel': ['Lepa talus haugub koer, keda Lepa talul ei ole.', 'A dog is barking at Lepa. Lepa does not have a dog.'],
  'one more jar': ['Nurme keldris loetakse purke. Arv muutub.', 'The jars in the cellar at Nurme are being counted. The number keeps changing.'],
  'milk lorry': ['Piimaauto hilineb. Kolmkümmend aastat ja kakskümmend minutit.', 'The milk lorry is late. By thirty years and twenty minutes.'],
  kratt: ['Ristteel nähti kratti. Kellelgi on reha puudu.', 'A kratt was seen at the crossroads. Somebody is missing a rake.'],
  'lost count': ['Kratt läks numbritega sassi ja alustab uuesti.', 'The kratt has lost count and is starting again.'],
  counting: ['Kratt sai püsiva töö: loeb lumehelbeid.', 'The kratt has found steady work, counting snowflakes.'],
  'pisuhänd': ['Küla kohal lendas tulesaba. Korstnapühkija uurib asja.', 'A tail of fire flew over the village. The chimney sweep is looking into it.'],
  'dropped load': ['Kohati sadas kaupa. Vihmavarjust ei olnud abi.', 'Scattered showers of groceries. Umbrellas were no help.'],
  'third of everything': ['Põllu Ants sai kolmanda. Poes teda ei nähtud.', 'Ants at Põllu has got himself a third one. Nobody saw him at the shop.'],
  'only two': ['Põllu Ants otsib kolmandat. Kaks on tal olemas.', 'Ants at Põllu is looking for a third one. He has two.'],
  midnight: ['Kesköö jõudis kohale õigel ajal.', 'Midnight has arrived on time.'],
  gossip: ['Loomad rääkisid öösel. Meie sõnu nad ei korda.', 'The animals talked last night. They refuse to repeat it to us.'],
  nod: ['Bussipeatuses noogutati. Küla arutab seda nädalaid.', 'A nod was seen at the bus stop. It will be discussed for weeks.'],
  hello: ['Bussipeatuses öeldi tere. Olukord on kontrolli all.', 'Somebody said hello at the bus stop. The situation is under control.'],
  bus: ['Buss tuli. Sõiduplaan oli õige, ainult aasta oli vale.', 'The bus has come. The timetable was right, only the year was wrong.'],
  'pastor ride': ['Õpetaja nägi täna kogudust kiirusega nelikümmend.', 'The pastor saw the parish at forty kilometres an hour tonight.'],
  urmo: ['Kirikukõrtsis küsiti parooli. Parool oli „tere“.', 'The Church Pub asked for a password. The password was ‘hello’.'],
  beer: ['Kõrtsis tõsteti klaas. Koer jäi kaineks.', 'A glass was raised at the pub. The dog stayed sober.'],
  turakas: ['Kõrtsis mängiti turakat. Võitjat ei olnud, nagu ikka.', 'Turakas was played at the pub. As always, there was no winner.'],
  'must notsu': ['Kõrtsis oli tahma rohkem kui ahjus. Süüdi on üks siga.', 'There was more soot in the pub than in its stove. A pig is to blame.'],
  'usun ei usu': ['Kõrtsis räägiti terve õhtu tõtt. Uskugu, kes tahab.', 'Nothing but the truth was told at the pub all evening. Believe it or not.'],
  raffle: ['Rahvamajas loositi. Võitsid kõik. Uurimist ei alustata.', 'There was a raffle at the village hall. Everybody won. There will be no investigation.'],
  'grand prize': ['Rahvamaja peavõit loositi välja. Peavõit jäi rahvamajja.', 'The grand prize of the village hall has been won. It has stayed at the village hall.'],
  'own present': ['Loteriil võideti tagasi oma kingitus. Mõlemad pooled on rahul.', 'Somebody won back their own present at the raffle. Both parties are satisfied.'],
  play: ['Rahvamajas mängiti „Kadunud hapukoort“. Hapukoort otsitakse edasi.', 'The Missing Sour Cream was performed at the village hall. The search for the sour cream goes on.'],
  'prompter did it': ['Rahvamaja varguses tunnistati süüdi suflöör. Ta ei lausunud sõnagi. Ta sosistas.', 'The prompter has been found guilty of the theft at the village hall. The prompter did not say a word. The prompter whispered.'],
  'folk dance': ['Rahvatantsurühm on täis: kaks paari, neli inimest. Naabervald on kade.', 'The folk dancers are complete: two couples, four people. The next parish is jealous.'],
  'twelfth voice': ['Segakooris on nüüd kaksteist häält. Kaheteistkümnes käib neljal jalal.', 'The mixed choir now has twelve voices. The twelfth one goes on four legs.'],
  quiz: ['Rahvamaja mälumängul oli kolm võistkonda ja üks esikoht. Sinna mahtusid kõik.', 'The quiz at the village hall had three teams and one first place. Everybody fitted in.'],
  'sour cream': ['Poes on hapukoort! Üks purk. Müüki see ei tule.', 'There is sour cream at the shop! One jar. It is not for sale.'],
  'right way up': ['Maanteeäärne pood on nüüd püsti. Riiulid vajavad harjumist.', 'The shop by the main road is upright now. The shelves take some getting used to.'],
  'good swap': ['Rändkaupmees vahetas bussi kuke vastu. Kumbki ei kahetse, kukk kaasa arvatud.', 'The travelling trader has swapped his van for a rooster. Nobody has any regrets, and that includes the rooster.'],
  'hat of gold': ['Rehe all vahetati paha tuju kulla vastu. Pank seda kurssi ei kinnita.', 'A bad mood has been exchanged for gold at the threshing barn. The bank does not confirm the rate.'],
  'both legs': ['Rehe all kukkus keegi parrelt. Jalgu loeti kaks. Ülejäänu kohta andmed puuduvad.', 'Somebody fell off a beam at the threshing barn. Two legs were counted. There is no information about the rest.'],
  rooster: ['Mäe Evi sai äratuskella. Kukk on lähemad nädalad vaba.', 'Evi at Mäe has an alarm clock. The rooster has the next few weeks off.'],
  'raudi shod': ['Kadunud hobuseraud on jalas tagasi. Hobune kommentaare ei andnud.', 'The missing horseshoe is back on its hoof. The horse declined to comment.'],
  'white heat': ['Sepikoja kohal nähti tähesadu. Ilmateenistus seda ei lubanud.', 'A shower of stars was seen over the smithy. The weather service had not promised any.'],
  'at the reins': ['Peateel nähti autojuhti ohjadega. Puhumist kontrolliti. Hobune oli kaine.', 'A motorist was seen on the main road with reins in hand. There was a breath test. The horse was sober.'],
  'usual stop': ['Hobune peatus kõrtsi ees omal algatusel. Peremees on üllatunud juba kümnendat aastat.', 'A horse stopped at the pub on its own initiative. This has surprised its owner for ten years now.'],
  'sauna bench': ['Rannasaunas istuti laval. Räägiti tõtt ja natuke juurde.', 'People sat on the bench in the beach sauna. They told the truth, and a little more.'],
  'sauna hens': ['Rannasaunas olla laval istunud kolm kana. Kõik eitavad, ühel on suled suus.', 'Three hens are said to have sat on the bench of the beach sauna. Everybody denies it, one of them with feathers in the mouth.'],
  'last on the bench': ['Rannasaunas peeti kõige kauem vastu autoga. Soomlane läks enne.', 'Whoever came by car lasted longest in the beach sauna. The Finn left first.'],
  'stone carrier': ['Kivi põllul on samas kohas kus eile. Kukk kinnitab.', 'The stone in the field is where it was yesterday. The rooster confirms it.'],
  'early cock': ['Mäe kukk kaebab: keegi laulis enne teda.', 'The rooster at Mäe has complained: somebody crowed before he did.'],
  'boiling well': ['Kaev ajas üle. Heinamaa on nüüd puhas.', 'A well has boiled over. The meadow is now clean.'],
  'car in the sauna': ['Auto käis saunas. Esituled läksid uduseks.', 'A car has been to the sauna. Its headlights steamed up.'],
  slipper: ['Sussi ilmus piparkook. Päkapikud ei vasta kõnedele.', 'Gingerbread was found in a slipper. The elves are not taking calls.'],
  elf: ['Päkapiku töö tehti ära vaikselt ja pimedas.', "The elf's work was done, quietly and in the dark."],
  nakk: ['Kaevuvesi on tavalisest jutukam. Vallavalitsus soovitab keeta.', 'The well water is more talkative than usual. The council advises boiling it.'],
  eksitaja: ['Metsatee oli eile pikem kui tavaliselt.', 'The forest road was longer than usual yesterday.'],
  hiievana: ['Hiies nähti vanameest. Või puud. Arvamused lähevad lahku.', 'An old man was seen in the grove. Or a tree. Opinions differ.'],
  ribbon: ['Hiies on üks lint rohkem. Soov on registreeritud.', 'There is one more ribbon in the grove. The wish has been registered.'],
  'seen home': ['Keegi saadeti läbi metsa koju. Kes saatis, seda viisakas inimene ei küsi.', 'Somebody was walked home through the forest. Polite people do not ask by whom.'],
  bear: ['Karu keeras teise külje. Pool talve on ametlikult läbi.', 'The bear has turned over. Half the winter is officially done.'],
  'walking trees': ['Kolm kuuske ootavad bussi. Mets eitab kõike.', 'Three spruces are waiting for the bus. The forest denies everything.'],
  'bog gives back': ['Raba andis tagasi ühe kummiku. Teist jalga alles oodatakse.', 'The bog has returned one wellington. The other foot is still awaited.'],
  'both boots': ['Soo Urmas käib jälle kahe jalaga. Naabrid harjuvad.', 'Urmas at Soo is walking on both feet again. The neighbours are getting used to it.'],
  'old thirst': ['Leiti õllekann aastast 1703. Õlut ei leitud.', 'A beer jug from 1703 has been found. The beer has not.'],
  'bog ball': ['Raba kohal nähti silda ja kuuldi polkat. Vald kinnitab, et silda seal ei ole.', 'A bridge was seen over the bog, and a polka was heard. The council confirms that there is no bridge.'],
  'grove snow': ['Hiies tuututati. Lund sadas ainult ühele.', 'Somebody honked in the grove. It snowed on one person only.'],
  santa: ['Jõuluvana sõitis küüdiga. Põhjapõdrad on streigis.', 'Santa got a lift. The reindeer are on strike.'],
  'santa at the pub': ['Jõuluvana istus kõrtsis ja jõi kalja. Kõik on järsku väga head olnud.', 'Santa sat in the pub drinking kvass. Everybody has suddenly been very good.'],
  'santa in the sauna': ['Jõuluvana käis saunas. Habe kuivab nädala.', 'Santa has been to the sauna. The beard needs a week to dry.'],
  'tahma-toomas': ['Ukse tagant leiti õlgedest mees. Kohvi ta ei soovinud.', 'A man of straw was found on a doorstep. He did not want coffee.'],
  'two toomases': ['Õues nähti kahte Tahma-Toomast. Üks neist aevastas.', 'Two Tahma-Toomases were seen in a yard. One of them sneezed.'],
  'back again': ['Tahma-Toomas on tagasi seal, kust ta tuli. Keegi ei ole midagi teinud.', 'Tahma-Toomas is back where he came from. Nobody has done anything.'],
  fourteen: ['Reinu parkla on täis. Ükski klient ei ole veel ära sõitnud.', "Rein's car park is full. None of the customers has driven off yet."],
  skittles: ['Lõuna talus mängiti kurni. Kurnid olid pileti ostnud.', 'Skittles were played at Lõuna. The skittles had paid for parking.'],
  vorstipaine: ['Vorstipaine on leitud. Neid on kolm ja õige on igaüks neist.', 'The sausage bender has been found. There are three of them, and each is the proper one.'],
  'no such thing': ['Keegi ütles kõva häälega, et vorstipainet ei ole olemas. Tuleval aastal saadetakse teine.', 'Somebody said aloud that there is no sausage bender. Next year somebody else will be sent.'],
  'straight face': ['Postiljon otsis vorstipainet. Vastaja nägu oli nii tõsine, et rohkem ei küsitud.', 'The postman was looking for a sausage bender. The answer came with such a straight face that no more questions were asked.'],
  'caught it too': ['Külas levib naer. Postiljon kannab selle koju kätte.', 'Laughter is going round the village. The postman delivers it to the door.'],
  'shop van': ['Poe-Vello oli jälle ees. Tee oli jälle taga.', "Vello's shop van was in the way again. So was the road."],
  'last kohuke': ['Viimane kohuke on müüdud. Küla leinab.', 'The last kohuke has been sold. The village is in mourning.'],
  kohuke: ['Autos söödi kohuke. Muri teatas sellest kõigile.', 'A kohuke was eaten in a car. Muri has told everybody.'],
  'shared kohuke': ['Kohuke jagati pooleks. Pooled polnud võrdsed.', 'A kohuke was shared in half. The halves were not equal.'],
  mardid: ['Mardid käisid ära. Vilja saab hea aasta.', 'The mummers have been. It will be a good year for grain.'],
  kadrid: ['Kadrid käisid ära. Lammastele tuleb hea aasta.', 'The kadrid have been. It will be a good year for sheep.'],
  näärisokk: ['Näärisokk puksis autot. Seis on üks null.', 'The New Year goat butted a car. The score is one nil.'],
  'weather report': ['Ilmateade jõudis lõpuni. Kuulajaid oli üks.', 'The weather report has reached its end. It had one listener.'],
  'flag day': ['Lipud heisati. Isegi lumi oli sinimustvalge.', 'The flags are up. Even the snow was blue, black and white.'],
  'longest ride': ['Kivi Linda lina kasvab tänavu pikk.', "Linda's flax will grow tall this year."],
};
const TALLIES = [
  { count: 'honks', from: 12, line: ['Autosignaali kuuldi kaheteistkümnes majas. Keegi ei maganud niikuinii.', 'The horn was heard in twelve houses. Nobody was asleep anyway.'] },
  { count: 'bumps', from: 4, line: ['Üks auto otsib teed. Tee on teises kohas.', 'A car is looking for the road. The road is elsewhere.'] },
  { count: 'breakages', from: 3, line: ['Külas on aedu vähem ja vaateid rohkem.', 'The village has fewer fences and more views.'] },
  { count: 'poles', from: 1, line: ['Üks tänavalamp puhkab. Elektrimees otsib redelit.', 'One street lamp is having a rest. The electrician is looking for the ladder.'] },
  { count: 'rescues', from: 1, line: ['Auto käis kraavis. Kraavis oli rahulik.', 'A car visited the ditch. The ditch was peaceful.'] },
  { count: 'dogDrives', from: 1, line: ['Autot juhtis koer. Tunnistajate sõnul paremini kui omanik.', 'A dog was driving. Better than the owner, say witnesses.'] },
];
const QUIET_NIGHTS = [
  ['Külas ei juhtunud midagi. Arutelu jätkub homme.', 'Nothing happened in the village. The discussion continues tomorrow.'],
  ['Kuuse Leida keetis kohvi. Keegi ei tulnud.', 'Leida at Kuuse made coffee. Nobody came.'],
  ['Saare Helgi kass vaatas aknast välja. Vaatab siiani.', "Helgi's cat looked out of the window. It still does."],
];

// What the village has noticed tonight, newest first. The radio reads it out and the newspaper prints it.
export class News {
  constructor({ surprises, evenings }) {
    Object.assign(this, { surprises, evenings });
    this.reset();
  }

  reset() {
    this.counts = { honks: 0, bumps: 0, rescues: 0, deliveries: 0, dogDrives: 0, breakages: 0, poles: 0 };
    this.readOut = new Set();
    this.quietNights = 0;
  }

  count(what) {
    this.counts[what]++;
  }

  get lines() {
    const deeds = [...this.surprises.found].reverse().map((find) => DEEDS[find]).filter(Boolean);
    const tallies = TALLIES.filter(({ count, from }) => this.counts[count] >= from).map(({ line }) => line);
    const tonight = this.counts.deliveries ? [this.evenings.evening.news] : [];
    return [...deeds, ...tallies, ...tonight];
  }

  get headline() {
    return this.lines[0] ?? QUIET_NIGHTS[0];
  }

  // Each piece of news is read out once; after that nothing ever happens here.
  bulletin(length) {
    const fresh = this.lines.filter((line) => !this.readOut.has(line)).slice(0, length);
    for (const line of fresh) this.readOut.add(line);
    return fresh.length ? fresh : [QUIET_NIGHTS[this.quietNights++ % QUIET_NIGHTS.length]];
  }
}
