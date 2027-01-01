// What can be done with a thing on the spot. keeps: it is still there afterwards. brings: how many more come back with it.
const eaten = (says, line, more = {}) => ({ says, line, sound: 'wrapper', ...more });
const forMuri = (line, more = {}) => ({ says: ['Murile', 'For Muri'], line, sound: 'bark', pleasesMuri: true, ...more });
const inTheSnow = { says: ['Panen lumele', 'Leave it on the snow'], outside: 'supper' };

// Everything that fits into a boot. guest: which animal comes for it when it lies on the snow. onlyFor: those who would take it. insideNow: for a thing that keeps changing its name.
export const THINGS = {
  kohuke: {
    name: ['Kohuke', 'A sweet curd bar'], about: ['Säilib seni, kuni keegi vaatab.', 'Keeps for as long as somebody watches it.'], guest: 'hare', cents: 60,
    sold: [['Viimane! Nagu iga päev.', 'The last one! As it is every day.'], ['Leti all oli veel üks viimane.', 'There was one more last one under the counter.'], ['See on nüüd päris viimane. Ausalt.', 'Now this really is the last one. Honestly.']],
    uses: [
      eaten(['Söön ära', 'Eat it'], ['Magus. Vaikne hetk. Muri vaatab.', 'Sweet. A quiet moment. Muri is watching.'], { find: 'kohuke' }),
      forMuri(['Muri pool kadus enne, kui see anti.', "Muri's half was gone before it was offered."], { says: ['Pool Murile', 'Half for Muri'], find: 'shared kohuke' }),
      inTheSnow,
    ],
  },
  tankard: { name: ['Õllekapp', 'A tankard'], about: ['Kaas on kinni, ja see on hea. Saunas osatakse see avada.', 'The lid is shut, which is for the best. In the sauna they know how to open it.'], uses: [] },
  coffee: {
    name: ['Purk kohvi', 'Coffee in a jar'], about: ['Leida keedetud. Lusikas seisab ise püsti.', 'Leida made it. The spoon stands up by itself.'],
    uses: [eaten(['Joon ära', 'Drink it'], ['Nüüd on kõik näha. Ka see, mida ei ole.', 'Now you can see everything. Some of it is even there.'], { sound: 'swallow' })],
  },
  socks: {
    name: ['Villased sokid', 'Wool socks'], about: ['Aino kootud. Mõlemad vasakud.', 'Knitted by Aino. Both of them are left ones.'],
    uses: [{ says: ['Panen jalga', 'Put them on'], line: ['Soe. Eriti vasak jalg.', 'Warm. The left foot especially.'], sound: 'card' }],
  },
  egg: {
    name: ['Muna', 'An egg'], about: ['Evi kanalt. Kanale pole veel öeldud.', 'From one of Evi’s hens. The hen has not been told.'], guest: 'fox',
    uses: [inTheSnow],
  },
  bolt: {
    name: ['Varupolt', 'A spare bolt'], about: ['Antsult, igaks juhuks. Millise juhuks, seda ta ei öelnud.', 'From Ants, just in case. He did not say in case of what.'],
    uses: [{ says: ['Keeran auto külge', 'Screw it onto the car'], line: ['Valmis. Auto on nüüd ühe poldi võrra rohkem auto.', 'Done. It is now one bolt more of a car.'], sound: 'clank' }],
  },
  cone: {
    name: ['Männikäbi', 'A pine cone'], about: ['Unolt. Terve jutt oli „…“', 'From Uno. All he said about it was “…”'],
    uses: [{ says: ['Viskan Murile', 'Throw it for Muri'], line: ['Muri tõi kolm tagasi.', 'Muri brought back three.'], sound: 'bark', pleasesMuri: true, brings: 3, find: 'three cones' }],
  },
  apple: {
    name: ['Õun', 'An apple'], about: ['Sirje keldrist. Sees on veel natuke sügist.', 'From Sirje’s cellar. There is still a bit of autumn in it.'], guest: 'hare',
    uses: [eaten(['Söön ära', 'Eat it'], ['Krõmps. Talv läks hetkeks eest ära.', 'Crunch. For a moment winter stepped aside.'], { sound: 'bite' }), inTheSnow],
  },
  kroon: {
    name: ['Vana kroon', 'An old kroon'], about: ['Õielt. Tema arvates läheb see kohe jälle käibele.', 'From Õie, who thinks it is about to come back.'],
    uses: [{
      says: ['Kull või kiri?', 'Heads or tails?'], sound: 'glass', keeps: true,
      lines: [
        ['Kull. See tähendab: sõida edasi.', 'Heads. That means drive on.'],
        ['Kiri. See tähendab: sõida edasi, aga rahulikult.', 'Tails. That means drive on, but calmly.'],
        ['Serva peal. Muri vaatab mujale.', 'On its edge. Muri looks the other way.'],
      ],
    }],
  },
  carrot: {
    name: ['Porgand', 'A carrot'], about: ['Pool küla porgandeist on kellegi nina.', 'Half the carrots in the village are somebody’s nose.'], guest: 'hare', cents: 20,
    sold: [['Jänesele või lumememmele? Mõlemad käivad siin.', 'For the hare or for the snowman? They both come here.']],
    uses: [eaten(['Söön ära', 'Eat it'], ['Krõmps. Nüüd näed pimedas. Peaaegu.', 'Crunch. Now you can see in the dark. Nearly.'], { sound: 'bite' }), inTheSnow],
  },
  sausage: {
    name: ['Vorstiots', 'The end of a sausage'], about: ['Muri teab, mis siin on. Muri teab seda juba ammu.', 'Muri knows what this is. Muri has known for a while.'], guest: 'fox', cents: 30,
    sold: [['Muri võiks siin tööl käia. Tema vähemalt naeratab.', 'Muri could work here. At least there would be a smile.']],
    uses: [forMuri(['Läinud. Kas see üldse oli olemas?', 'Gone. Was it ever there?']), inTheSnow],
  },
  bloodSausage: {
    name: ['Verivorsti rõngas', 'A ring of blood sausage'], about: ['Kõver, nagu peab. Kuidas, seda ei öelda.', 'Crooked, as it should be. How that is done is not for telling.'], guest: 'fox',
    uses: [eaten(['Söön ära', 'Eat it'], ['Soe, tangune ja jõulud. Aken läks uduseks.', 'Warm, full of barley, and Christmas all over. The windows have misted up.'], { sound: 'bite' }), forMuri(['Läinud. Ring on ikka veel õhus.', 'Gone. The shape of it still hangs in the air.']), inTheSnow],
  },
  mandarin: {
    name: ['Mandariin', 'A mandarin'], about: ['Pool hinnast on lõhn.', 'Half of the price is the smell.'], cents: 40,
    sold: [['Kolm päeva bussis ja ikka rõõmus.', 'Three days on a bus, and still cheerful.']],
    uses: [eaten(['Koorin ära', 'Peel it'], ['Koored taskusse. Auto lõhnab nüüd pühade järele.', 'The peel goes into a pocket. Now the whole car smells of the holidays.'])],
  },
  gingerbread: {
    name: ['Piparkook', 'A gingerbread'], about: ['Pidi tulema siga. Tuli Muri.', 'It was meant to be a pig. It came out as Muri.'], cents: 80,
    sold: [['Mõlemad kõrvad on küljes. Tagasi ma ei võta.', 'Both ears are on. I do not take it back.']],
    uses: [eaten(['Söön ära', 'Eat it'], ['Kõrvad enne. Muri ei tahtnud vaadata.', 'Ears first. Muri chose not to look.'], { sound: 'bite' })],
  },
  candle: {
    name: ['Küünal', 'A candle'], about: ['Üks küünal ja sületäis lumepalle teevad laterna.', 'One candle and an armful of snowballs make a lantern.'], cents: 120,
    sold: [['Pane see põlema sinna, kust keegi koju tuleb.', 'Light it where somebody will be coming home.']],
    uses: [{ says: ['Ehitan lumelaterna', 'Build a snow lantern'], outside: 'lanterns' }],
  },
  sparkler: {
    name: ['Säraküünal', 'A sparkler'], about: ['Põleb minuti. Meeles on kauem.', 'Burns for a minute. Lasts longer than that.'], cents: 150,
    sold: [['Eelmisest aastast. Või järgmisest. Põleb ikka.', 'Last year’s. Or next year’s. It burns all the same.']],
    uses: [{ says: ['Panen põlema', 'Light it'], outside: 'sparkler' }],
  },
  lights: {
    name: ['Tuledekett', 'A string of lights'], about: ['Kellegi värava jaoks. Tagasi seda ei saa ja ei tahagi.', 'For somebody’s gate. You will not get it back, and you will not want to.'], cents: 300,
    sold: [['Lahti harutada tuleb ise. Mina proovisin novembris.', 'You will have to untangle it yourself. I tried in November.'], ['Jälle üks? Küla läheb nii valgeks, et ma pean hakkama pühkima ka taga.', 'Another one? The village is getting so bright that I shall have to sweep the back as well.']],
    uses: [{ says: ['Panen väravale', 'Put them over the gate'], outside: 'gateLights' }],
  },
  cranberries: {
    name: ['Jõhvikad', 'Cranberries'], about: ['Rabast, lume alt. Hapu nägu tuleb tasuta kaasa.', 'From the bog, from under the snow. The sour face comes free.'],
    uses: [
      eaten(['Söön ära', 'Eat them'], ['Hapu. Kõrvad liikusid ise.', 'Sour. My ears moved by themselves.'], { sound: 'bite' }),
      forMuri(['Muri sülitas ühe välja. Siis sõi selle ikka ära.', 'Muri spat one out. Then he ate it after all.']),
    ],
  },
  wellington: {
    name: ['Vasak kummik', 'A left wellington'], about: ['Rabast. Seest kuiv. See teebki kahtlaseks.', 'From the bog. Dry inside, which is the suspicious part.'],
    uses: [{ says: ['Proovin jalga', 'Try it on'], line: ['Parajasti minu number. Kahju, et jalgu on kaks.', 'Just my size. A pity about the other foot.'], sound: 'card', keeps: true }],
  },
  alarm: {
    name: ['Äratuskell', 'An alarm clock'], about: ['Heliseb ainult siis, kui keegi magab.', 'It only rings when somebody is asleep.'],
    uses: [{ says: ['Keeran üles', 'Wind it up'], line: ['Trrrr! Muri on ärkvel. Külas läks kolm tuld põlema.', 'Brrring! Muri is awake. Three lights came on in the village.'], sound: 'alarmClock', keeps: true }],
  },
  bowl: {
    name: ['Savikauss', 'A clay bowl'], about: ['Kustalt, vaeva eest. Kinkida ei soovita, vahetada küll.', 'From Kusta, for helping. Not to be given away, he says. To be swapped.'],
    uses: [{
      says: ['Koputan', 'Knock on it'], sound: 'bowlRings', keeps: true,
      lines: [
        ['Terve. Kumiseb kauem kui kell.', 'Not a crack in it. It rings longer than a clock.'],
        ['Muri kuulis supiaega.', 'Muri heard that as soup time.'],
      ],
    }],
  },
  // Both are only for swapping, so nobody can be given one.
  goldenGrain: { name: ['Kuldtera', 'A grain of gold'], about: ['Nagu muna. Terve küla tahab seda. Ära pahanda.', 'As big as an egg. The whole village will want it. Do not be cross.'], uses: [] },
  bundle: { name: ['Kompsuke', 'Something in a cloth'], about: ['Kes selle sidus, see teab.', 'Whoever tied it knows.'], insideNow: ({ rehepapp }) => rehepapp.bundle, uses: [] },
  rye: {
    name: ['Kott rukist', 'A sack of rye'], about: ['Rehepapilt. Hommikul on see ikka veel rukis.', 'From Rehepapp. In the morning it is still rye.'],
    uses: [{
      says: ['Närin tera', 'Chew a grain'], sound: 'bite', keeps: true,
      lines: [
        ['Kõva nagu kivi. Leib on alles tulemas.', 'Hard as a stone. The bread is still to come.'],
        ['Muri närib kaasa. Muril ei ole tera.', 'Muri is chewing along. Muri has no grain.'],
      ],
    }],
  },
  devilsGold: {
    name: ['Mütsitäis kulda', 'A hatful of gold'], about: ['Läigib. Ja natuke aurab.', 'It shines. It also steams a little.'], onlyFor: ['nurme', 'raudi'],
    uses: [{
      says: ['Vaatan uuesti', 'Look again'], sound: 'sniff', keeps: true,
      lines: [
        ['Hobusepabulad. Soojad.', 'Horse droppings. Warm ones.'],
        ['Kuld! Puhas kuld. Muri hoiab ikkagi eemale.', 'Gold! Pure gold. Muri keeps away all the same.'],
      ],
    }],
  },
  calendar: {
    name: ['Kalender, 1987', 'A calendar, 1987'], about: ['Ajakohane. Umbes iga kümne aasta tagant.', 'Up to date. About once every ten years.'],
    uses: [{
      says: ['Vaatan, mis päev on', 'See what day it is'], sound: 'card', keeps: true,
      lines: [
        ['Kolmapäev. Lepime kokku, et on kolmapäev.', 'Wednesday. Let us agree that it is Wednesday.'],
        ['Punane püha! Muri võtab päeva vabaks.', 'A public holiday! Muri is taking the day off.'],
        ['Siin on kirjas „Vello, 3 rubla“. Vello ei mäleta.', 'It says “Vello, 3 roubles”. Vello does not remember.'],
      ],
    }],
  },
  doily: {
    name: ['Heegeldatud linik', 'A crocheted doily'], about: ['Milvi heegeldatud. Sobib kõige alla ja mitte kuhugi.', 'Crocheted by Milvi. It goes under everything and with nothing.'],
    uses: [{ says: ['Panen armatuurile', 'Put it on the dashboard'], line: ['Auto on nüüd viisakas. Muri ei julge sinna peale hingata.', 'The car is respectable now. Muri does not dare to breathe on it.'], sound: 'card', keeps: true }],
  },
  pigPortrait: {
    name: ['Sea portree', 'A portrait of a pig'], about: ['Soo Urmase siga. Allkiri on ehtne.', 'The pig at Soo. The signature is genuine.'],
    uses: [{
      says: ['Vaatan silma', 'Look it in the eye'], sound: 'oink', keeps: true,
      lines: [
        ['Silmad käivad kaasa. Kärss ka.', 'The eyes follow you round. So does the snout.'],
        ['Muri ja siga vaatasid teineteist kaua. Viik.', 'Muri and the pig looked at each other for a long time. It was a draw.'],
      ],
    }],
  },
  knob: {
    name: ['Pesumasina nupp', 'The knob of a washing machine'], about: ['Peavõit. Ülejäänu ei mahtunud.', 'The grand prize. The rest of it did not fit.'],
    uses: [{
      says: ['Valin programmi', 'Choose a programme'], sound: 'relay', keeps: true,
      lines: [
        ['Programm 1: valge pesu. Väljas juba töötab.', 'Programme 1: whites. It is running already, outside.'],
        ['Programm 4: villased. Muri astus sammu eemale.', 'Programme 4: woollens. Muri took a step back.'],
        ['Programm 7: tsentrifuug. Seda teed järgmises kurvis ise.', 'Programme 7: spin. You will do that one yourself in the next bend.'],
      ],
    }],
  },
  sourCream: {
    name: ['Purk hapukoort', 'A jar of sour cream'], about: ['Päris. Käekiri sildil on Milvi oma: „Rekvisiit“.', 'Real. The label is in Milvi\'s hand: “Prop”.'], guest: 'fox',
    uses: [
      eaten(['Söön lusikaga', 'Eat it with a spoon'], ['Nüüd on hapukoor päriselt kadunud. Vurrud reedavad.', 'Now the sour cream really is missing. The moustache tells all.']),
      forMuri(['Purk on puhas. Puhtam, kui poes oli.', 'The jar is clean. Cleaner than it was in the shop.']),
      inTheSnow,
    ],
  },
  jug: {
    name: ['Õllekann, 1703', 'A beer jug, 1703'], about: ['Keegi peitis selle rappa ja läks kaarti tooma.', 'Somebody hid it in the bog and went to fetch a map.'],
    uses: [{ says: ['Puhun sisse', 'Blow across it'], line: ['Huu. Aidast vastati: huu.', 'Hoo. Something in the barn answered: hoo.'], sound: 'hoot', keeps: true }],
  },
};

// These always lie in the boot. Nobody has ever taken them out.
export const FITTINGS = {
  spare: { name: ['Varuratas', 'The spare wheel'], about: ['Rõhku on. Lootust ka.', 'There is air in it. And hope.'] },
  rope: { name: ['Puksiirköis', 'A tow rope'], about: ['Sellega tõmmati välja traktor. Ja siis tõmbas traktor.', 'It has pulled out a tractor. Then the tractor pulled.'] },
  mitten: { name: ['Üks kinnas', 'One mitten'], about: ['Teine on samuti alles. Keegi ei tea, kus.', 'The other one still exists. Nobody knows where.'] },
};

export const FOR_SALE = ['kohuke', 'sausage', 'carrot', 'mandarin', 'gingerbread', 'candle', 'sparkler', 'lights'];
export const inEuros = (cents) => `${(cents / 100).toFixed(2)} €`;
