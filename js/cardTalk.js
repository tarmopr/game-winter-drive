// What is said over the cards: a line for each guest, for each thing that can happen.
export const REMARKS = {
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
    pastor: ['Kannatlikkus on voorus. Mul on seda umbes pool tundi.', 'Patience is a virtue. I have about half an hour of it.'],
  },
  loses: {
    kalju: ['Turakas. Võtan selle jälle enda peale.', 'The turakas. I will take it upon myself again.'],
    pastor: ['Viimased saavad esimesteks. Ma olen sellest rääkinud.', 'The last shall be first. I have spoken about this.'],
    leida: ['Ma lasin teil pääseda. Teil oli raske nädal.', 'I let you all get away. You have had a hard week.'],
  },
};

export const CARD_LINES = {
  invitation: ['Üks koht on vaba. Kas turakat oskad?', 'There is one seat free. Do you know how to play Turakas?'],
  stakes: ['Mängime niisama või raha peale? Turakas maksab igaühele panuse.', 'For fun or for money? The turakas pays everybody else the stake.'],
  collection: { by: 'pastor', says: ['Raha peale? Mina nimetan seda korjanduseks.', 'For money? I prefer to call it a collection.'] },
  teach: [
    { by: 'kalju', says: ['Turakas on lihtne. Võitjat ei ole. On ainult see, kes üle jääb.', 'Turakas is simple. There is no winner. There is only the one who is left over.'] },
    { by: 'leida', says: ['Kaardi lööd üle sama masti kõrgemaga. Või trumbiga.', 'You beat a card with a higher one of its suit. Or with a trump.'] },
    { by: 'pastor', says: ['Kui ei saa, korjad üles. Me kõik oleme vahel üles korjanud.', 'If you cannot, you pick them up. We have all had to, at times.'] },
    { by: 'kalju', says: ['Kes viimasena kaartidega istub, on turakas. Tavaliselt mina.', 'The last one holding cards is the turakas. Usually me.'] },
  ],
  youLose: [
    { by: 'kalju', says: ['Turakas! Tere tulemast klubisse.', 'The turakas! Welcome to the club.'] },
    { by: 'urmo', says: ['Ära muretse, see roll on ajutine. Homme saad õigused tagasi.', 'Do not worry, the role is temporary. You get your rights back tomorrow.'] },
    { by: 'urmo', says: ['Aga turakas kuulab ühe loo lõpuni. Nii on reeglites.', 'But the turakas has to hear one story to its end. Those are the rules.'] },
  ],
  draw: { by: 'pastor', says: ['Viik! Imesid juhtub tihedamini.', 'A draw! Miracles happen more often.'] },
  treat: { by: 'urmo', says: ['Turakas teeb välja. Sulle üks kohuke.', 'The turakas pays. One kohuke for you.'] },
  walksOut: { by: 'kalju', says: ['Kes lahkub, see maksab. Nii on alati olnud.', 'Whoever leaves, pays. It has always been so.'] },
  leaving: { by: 'kalju', says: ['Kaardid ootavad. Nagu meiegi.', 'The cards will wait. So will we.'] },
};
