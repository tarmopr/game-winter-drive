// What is said over the cards: a line for each guest, for each thing that can happen.
export const SHARED_REMARKS = {
  out: {
    kalju: ['Olen väljas. Esimest korda sel sajandil.', 'I am out. The first time this century.'],
    pastor: ['Käed on tühjad ja süda on kerge.', 'My hands are empty and my heart is light.'],
    leida: ['Valmis. Kudumine ootab.', 'Done. My knitting is waiting.'],
  },
  youAreOut: {
    kalju: ['Näe, läks. Kaardid jättis meile.', 'Off you go. And you left us the cards.'],
    pastor: ['Pääsenud!', 'Saved!'],
    leida: ['Tubli! Kõhn, aga tubli.', 'Well done! Thin, but well done.'],
  },
  slow: {
    kalju: ['Härmakülas pole kiiret. Aga kevad tuleb.', 'There is no rush in Härmaküla. But spring is coming.'],
    urmo: ['Su sessioon aegub kahe minuti pärast.', 'Your session expires in two minutes.'],
    leida: ['Mõtle rahulikult. Kohv jahtub ise.', 'Take your time. The coffee cools by itself.'],
    pastor: ['Kannatlikkus on voorus. Mul on seda umbes pooleks tunniks.', 'Patience is a virtue. I have about half an hour of it.'],
  },
};

// Everything there is to say about each of the games on the table. Whoever is left over has lost; nobody ever wins.
export const GAMES = {
  turakas: {
    name: ['Turakas', 'Turakas, the fool'],
    asks: ['Kas turakat oskad?', 'Do you know how to play Turakas?'],
    teach: [
      { by: 'kalju', says: ['Turakas on lihtne. Võitjat ei ole. On ainult see, kes üle jääb.', 'Turakas is simple. There is no winner. There is only the one who is left over.'] },
      { by: 'leida', says: ['Kaardi lööd üle sama masti kõrgemaga. Või trumbiga.', 'You beat a card with a higher one of its suit. Or with a trump.'] },
      { by: 'pastor', says: ['Kui ei saa, korjad üles. Me kõik oleme vahel üles korjanud.', 'If you cannot, you pick them up. We have all had to, at times.'] },
      { by: 'kalju', says: ['Kes viimasena kaartidega istub, on turakas. Tavaliselt mina.', 'The last one holding cards is the turakas. Usually me.'] },
    ],
    remarks: {
      trumped: {
        kalju: ['Trump. Mul oli temast kahju.', 'A trump. I was sorry to see it go.'],
        pastor: ['Abi tuli ülevalt.', 'Help came from above.'],
        leida: ['Oi, kust see nüüd tuli?', 'Oh my, where did that one come from?'],
      },
      takes: {
        kalju: ['Korjan üles. Talvel kulub kõik ära.', 'I will take them. In winter you need everything.'],
        pastor: ['Igaühel on oma rist kanda. Mul on ka ruutu.', 'We all have our cross to bear. I also have diamonds.'],
        leida: ['Võtan koju kaasa.', 'I will take these home with me.'],
      },
      youTake: {
        kalju: ['Nüüd on sul, mida lugeda.', 'Now you have something to read.'],
        pastor: ['Kes palju saab, sellelt palju nõutakse.', 'To whom much is given, of them much is asked.'],
        leida: ['Võta, võta, sul on kasvamise iga.', 'Take them, dear, you are still growing.'],
      },
      beaten: {
        kalju: ['Ei midagi isiklikku.', 'Nothing personal.'],
        pastor: ['Rahu olgu selle lauaga.', 'Peace be with this table.'],
        leida: ['Järgmine, palun.', 'Next, please.'],
      },
    },
    loses: {
      kalju: ['Turakas. Võtan selle jälle enda peale.', 'The turakas. I will take it upon myself again.'],
      pastor: ['Viimased saavad esimesteks. Ma olen sellest rääkinud.', 'The last shall be first. I have spoken about this.'],
      leida: ['Ma lasin teil pääseda. Teil oli raske nädal.', 'I let you all get away. You have had a hard week.'],
    },
    youLose: [
      { by: 'kalju', says: ['Turakas! Tere tulemast klubisse.', 'The turakas! Welcome to the club.'] },
      { by: 'urmo', says: ['Ära muretse, see roll on ajutine. Homme saad õigused tagasi.', 'Do not worry, the role is temporary. You get your rights back tomorrow.'] },
      { by: 'urmo', says: ['Aga turakas kuulab ühe loo lõpuni. Nii on reeglites.', 'But the turakas has to hear one story to its end. Those are the rules.'] },
    ],
  },
  'must notsu': {
    name: ['Must notsu', 'The Black Pig'],
    asks: ['Kas musta notsut oskad?', 'Do you know how to play the Black Pig?'],
    teach: [
      { by: 'kalju', says: ['Must notsu. Kolmkümmend seitse kaarti: kaheksateist paari ja üks siga.', 'The Black Pig. Thirty-seven cards: eighteen pairs and one pig.'] },
      { by: 'leida', says: ['Paarid paned lauale. Siis võtad naabri käest ühe kaardi, selja järgi.', 'Pairs go down on the table. Then you take one from your neighbour, seeing only its back.'] },
      { by: 'pastor', says: ['Puuduta kaarti ja vaata omanikule otsa. Mina, nagu tead, ei varja midagi.', 'Touch a card and look at its owner. I, as you know, hide nothing.'] },
      { by: 'kalju', says: ['Kellele notsu jääb, see saab tahma nina alla. Ahi on seal.', 'Whoever is left with the pig gets soot under the nose. The stove is over there.'] },
    ],
    remarks: {
      gotPig: {
        kalju: ['Hm. Väga hea kaart.', 'Hm. A very good card.'],
        pastor: ['Tere jälle, vana sõber.', 'Hello again, old friend.'],
        leida: ['Oi, kui armas loomake!', 'Oh, what a dear little animal!'],
      },
      youGotPig: {
        kalju: ['Kingitusi ei tagastata.', 'No returns on gifts.'],
        pastor: ['Ma palvetasin, et sa just selle võtaksid. Vaikselt.', 'I was praying you would take that one. Quietly.'],
        leida: ['Ma nii lootsin, et sa selle võtad, kullake.', 'I was so hoping you would take that one, dear.'],
      },
    },
    loses: {
      kalju: ['Vuntsid olid mul juba olemas. Nüüd on need nooremad.', 'I already had a moustache. Now it is a younger one.'],
      pastor: ['Must kuub, must habe, must nina. Vähemalt sobib kokku.', 'Black coat, black beard, black nose. At least it all matches.'],
      leida: ['Kas vuntsid on sirged? Kui juba, siis korralikult.', 'Is the moustache straight? If we do it, we do it properly.'],
    },
    youLose: [
      { by: 'kalju', says: ['Must notsu! Hoia nägu paigal, tahm tuleb.', 'The Black Pig! Hold your face still, here comes the soot.'] },
      { by: 'urmo', says: ['Vuntsid sobivad. Aga ukse avab ikka su vana pilt.', 'The moustache suits you. The door, however, still expects your old face.'] },
    ],
  },
  'usun ei usu': {
    name: ['Usun, ei usu', 'I believe it, I do not'],
    asks: ['Kas „Usun, ei usu“ on tuttav?', 'Have you played I Believe It, I Do Not?'],
    teach: [
      { by: 'kalju', says: ['Kaardid lähevad lauale, selg ülespoole, ja sa ütled, mis need on.', 'Cards go down with their backs up, and you say what they are.'] },
      { by: 'leida', says: ['Võid öelda ka seda, mis need ei ole. Viisakalt.', 'You may also say what they are not. Politely.'] },
      { by: 'pastor', says: ['Järgmine paneb samasuguseid juurde või ei usu. Kes eksis, see korjab kõik üles.', 'The next one adds more of the same, or does not believe it. Whoever was wrong picks it all up.'] },
      { by: 'leida', says: ['Üks kuni neli kaarti korraga. Neli ühesugust lähevad mängust välja.', 'One to four cards at a time. Four of a kind leave the game.'] },
      { by: 'kalju', says: ['Kui keegi saab kaartidest lahti, on mäng läbi. Kelle käes on kõige rohkem kaarte, see jäi üle.', 'When somebody runs out, the game is over. Whoever has the most cards is the one left over.'] },
    ],
    remarks: {
      caught: {
        kalju: ['Numbrid on mul alati segi läinud.', 'I always did mix up my numbers.'],
        pastor: ['Ma ei valetanud. Ma eksisin.', 'I did not lie. I was mistaken.'],
        leida: ['Oi, prillid jäid koju.', 'Oh dear, I left my glasses at home.'],
      },
      honest: {
        kalju: ['Ütlesin ju. Mind ei usu keegi.', 'I did say so. Nobody ever believes me.'],
        pastor: ['Õndsad on need, kes usuvad.', 'Blessed are those who believe.'],
        leida: ['Kuidas sa võisid nii arvata, kullake?', 'How could you think that of me, dear?'],
      },
      youAreCaught: {
        kalju: ['Su kõrvad läksid punaseks.', 'Your ears went red.'],
      },
    },
    loses: {
      kalju: ['Ma uskusin inimesi. Enam ei usu.', 'I used to believe in people. No longer.'],
      pastor: ['Usk jäi alles. Kaardid ka.', 'I have kept the faith. And the cards.'],
      leida: ['Nii palju kaarte! Kui see oleks lõng, saaks salli.', 'So many cards! If this were wool, I would have a scarf.'],
    },
    youLose: [
      { by: 'kalju', says: ['Kõige rohkem kaarte on sinul. Ausad inimesed jäävad alati üle.', 'You have the most cards. Honest people are always left over.'] },
      { by: 'urmo', says: ['Usaldus on hea. Logid on paremad.', 'Trust is good. Logs are better.'] },
    ],
  },
};

export const CARD_LINES = {
  invitation: ['Üks koht on vaba. Mida mängime?', 'There is one seat free. What shall we play?'],
  another: ['Mida nüüd mängime?', 'What shall we play now?'],
  stakes: ['Mängime niisama või raha peale? Kes üle jääb, maksab igaühele panuse.', 'For fun or for money? Whoever is left over pays everybody else the stake.'],
  collection: { by: 'pastor', says: ['Raha peale? Mina nimetan seda korjanduseks.', 'For money? I prefer to call it a collection.'] },
  draw: { by: 'pastor', says: ['Viik! Imesid juhtub tihedamini.', 'A draw! Miracles happen more often.'] },
  treat: { by: 'urmo', says: ['Kaotaja teeb välja. Sulle üks kohuke.', 'The loser pays. One kohuke for you.'] },
  walksOut: { by: 'kalju', says: ['Kes lahkub, see maksab. Nii on alati olnud.', 'Whoever leaves, pays. It has always been so.'] },
  leaving: { by: 'kalju', says: ['Kaardid ootavad. Nagu meiegi.', 'The cards will wait. So will we.'] },
};
