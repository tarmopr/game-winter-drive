# Design

What Härmaküla is, so that new things fit in.

## The idea

It is evening in a small Estonian village, the snow is fresh, and you have eight stops to make. The hound Muri sits next to you. The deliveries give you a reason to drive. The village gives you reasons to stop.

The game should feel like a drive home on a winter night with the radio on: warm light in a dark, cold place. It is meant to make somebody smile, not to keep them busy.

| Yes | No |
| --- | --- |
| Something odd happens if you stop, wait, honk or switch off the lights | A marker that tells you to go and do it |
| A failure is a funny line, and you drive on | Game over, retry, a countdown |
| Understatement | Shouting, exclamation marks everywhere, "Awesome!" |
| A thing with a history: a bus lost in 1994 | A generic fantasy quest |
| A small reward you can see on the car or in the village | Points, levels, currency to grind |

## The tools of the player

New things are built from what the driver can already do: **stop, wait, honk, light up, go dark, drive fast or slowly, answer, do something friendly**. That keeps the game playable with two thumbs and lets people discover things by accident. Think twice before adding a button.

**Accidents happen, and are taken with dignity.** What looks as if a car could bring it down, can be brought down, if there is enough speed or weight behind it. Nobody is hurt, nothing is lost: somebody makes a dry remark, the tip may be smaller, and by the next evening it all stands again. Whatever a delivery or a story needs does not fall, and neither does a flag.

**What you own is small, and meant to leave again.** The boot of the car holds what neighbours give and what Maire sells: things to eat, to give away, to put out in the snow. Nothing in it is needed, nothing in it makes the car faster, and the best ones turn into something for others: a light by the road, a full hare. **Money goes the same way.** What costs most is for others and stays to be seen: lights over somebody's gate, a round for the whole pub. Nothing costs so much that anybody has to save up for it, and there is no reward beyond what people say. Every present gets an answer that only this person would give.

**Two maps, two questions.** The small map on a phone answers *which way now?*: what is near the car, turned the way the car looks, the car low so that more of the road ahead fits, and the next stop as a pin at the rim while it is further away. The big map answers *where is everything?*: the whole village, north at the top, always the same. A mark on the small map keeps its size on every screen, and the own car is never smaller than 14 pixels.

**On a small screen everything has its own place.** The thumbs own the lower corners, what is pressed now and then stands at the top, and the middle belongs to the road. A spoken line goes between the sign and the small map, in smaller type on a lower screen, and never over a button. Answers, slips and captions go between the steering and the pedals. Three or four answers need more: on a small phone held sideways they take the room of the steering, because the car stands still, and on a short upright one that of the four small buttons. The pedals always stay, since driving off is an answer too.

The friendly key (Enter) and its button only show up when there is something to do, and say what it is: *say hello*, *knock on the parcel*, *let go of the rope*. The horn is noise, and the village minds.

## What kind of evening

The player picks what comes along: everything, only the round, only the village, only races, or nothing at all. The table is `MODES` in `js/modes.js`.

- **Switched off means that it does not come to you.** It is never gone. Whoever drives to the lake finds the ice, whatever is switched off.
- **Nothing is lost.** The choice can be changed in the pause menu at any time. The round, and whoever was waiting by the road, go on where they were.
- **A newcomer meets the village step by step**: deliveries, Santa and the moose on the first evening, races, the pastor and busier roads on the second, the forest from the third. Nothing says so, nothing is locked, and *Everything* opens it all at once.
- **Finished things can rest**, if the player says so. Then they stop coming, and wait to be visited.
- In the game it is *what shall we do tonight*, never a mode, a level or something unlocked.

The start screen has only buttons, and few of them. Whatever can be chosen stands on a sheet behind one of them, where there is room for a line about the choice and a line about each value. The line says what the player notices, not how it works. Of the keys, only those needed to drive off are on the start screen; the pause menu has them all.

## Humour

Dry, brief and affectionate. People say less than they mean. The joke is in the last word. Nobody is stupid and nobody is mean.

- Leida: „Kass, kas see olid sina?“ / “Cat, was that you?”
- Uncle Ülo, a parcel that talks: „Kas me oleme juba kohal?“ / “Are we there yet?”
- The pike: „Ma tellisin uue lae. Mitte katuseakna.“ / “I ordered a new ceiling. Not a skylight.”
- A well-known truth: two people who say nothing to each other at a bus stop are having a good conversation.

Running jokes, to be used sparingly: the shop is out of sour cream, the cat knows everything, Kalju did it better in his day, Ants has three of whatever it is, somebody has been waiting since 1987.

## Language

- Each line is a pair: `['Estonian', 'English']`. Estonian comes first and is larger.
- Estonian must be natural and correct: check cases, compound words and õ, ä, ö, ü. Write the joke in Estonian first.
- English is not a translation but the same joke told by a dry narrator.
- Quotation marks: „…“ in Estonian, “…” in English.
- Short: it is read while driving. Two sentences at most.
- Some words stay Estonian in English too: *kratt, näkk, eksitaja, kohuke, leil, simman*. The situation explains them.
- Buttons and menus are in English, in sentence case, without a full stop.

## Folklore

Use real folklore and treat it as an ordinary part of village life. Creatures are neighbours with strange habits, never monsters.

| Who | In the tradition | Here |
| --- | --- | --- |
| Kratt | A helper made of junk, brought alive at a crossroads, who must always have work | Made of a rake, a bucket and a sauna whisk. Is given the job of counting snowflakes. |
| Pisuhänd | Black itself, with a fiery tail. Carries grain, milk or herring from the neighbours to its own household, in and out by the hole under the ridge, and is paid in porridge. Flies low with a heavy load, and drops it when somebody undoes their buttons. | Works for Ants, who has three of everything and prefers not to ask. Nobody is robbed of anything that matters: buns, potatoes, left socks. |
| Eksitaja | Leads people in circles in the forest | Loops the road until you do something unexpected |
| Näkk | Lures people into water | Lives in the wells, collects coins and gives odd things back |
| Muri at midnight | Animals speak on Christmas night | Has opinions about your driving. All other animals join in, and the wells turn to kvass. |
| Päkapikk | An elf who fills the slipper on the windowsill in December | That is you, with the headlights off |
| Tahma-Toomas | Around St Thomas’s day, 21 December, or as the year turned, people made a man of straw and rags and left him at a neighbour's door at night, often with a note. Whoever found him had to pass him on unseen. His name means soot and dirt: whoever kept him was the untidy one. One farmyard is said to have had fourteen of them at once. | Somebody has put him into your car. You carry him to a door on tiptoe and stand like a scarecrow when the window lights up. Whoever is caught becomes the second one. Nobody is ever called untidy, and everybody has a good word for him. The fourteen of the story stand in Rein's yard, who charges them for parking. Nothing there moves as long as somebody looks: one sees what has changed, never how. The walk is the one place where one presses and holds to go on foot: it is a game of statues, and letting go is the point of it. That is why whoever stands still at the beginning is told how, which the village does not do otherwise. |
| The sausage bender | When the blood sausages were boiled for Christmas, a child, a farmhand or a guest who did not know any better was sent to the next farm for the tool that bends them. Nobody has such a thing: a sausage is crooked because the gut is. The neighbour kept a straight face, packed a lump of wood, an oven rake or a horse collar into a sack, and sent the errand on to the next one. | Leida sends you, on your first Christmas with a pot in the yard. What the neighbours lend is as useless as it always was. The joke is on everybody: those beside the pot were all sent for it once, and whoever does not fall for it gets a sausage as well. Once you know, the postman is sent, and it is your turn to keep a straight face. He is not made a fool of: he has known all along. The English says *sausage bender*, and nobody in the game ever explains what it is before the end. |
| Hiis and hiievana | A sacred grove. Nobody breaks a twig there, a stone takes small offerings, ribbons are tied to a tree, and horses were led past in hobbles. | An oak that bangs in the frost, and an old man behind it who mistakes himself for a tree. Any gift will do, and the ribbon stays. The handbrake counts as hobbles. |
| The wolf | Nobody said his name aloud, for fear of calling him closer: hundreds of polite ones were used instead. He walked travellers home and kept worse company away. | Runs beside a calm driver through the long forest and sits down where it ends. Everybody calls him *somebody*. Whoever uses the real word is looked at from all sides. The list, the album and the paper never use it. |
| Taliharjapäev | On 14 January the bear turns over in his den, and half the winter is over | He turns over when you honk, feels about for the alarm clock, and then puts out a sign |
| Trees that walk | Three trees went for a walk, a lace came undone, the other two waited, and they never got going again | Three small spruces in *pastlad*, one with a lace undone, on their way to the bus |
| The bog that keeps things | A priest's treasure sank there, and only two beer jugs were dug up again. Whatever falls in is kept for ever. | It answers a polite horn with a burp, and gives back a left wellington and a jug from 1703 |
| Will-o'-the-wisps | Bluish flames over the bog in the weeks before Christmas. They lead people astray. | Go out when headlights fall on them. With yours off, one goes ahead, and politely waits when you stop. |
| Sookuningas | The king of the bogs: crowned, like a frog. He lifted the bog of Pusu and rowed it through the sky to its place. Where he holds court, creatures as black as soot and shaped like oven forks dance on a bridge in a great light, and in the morning there is no bridge. | Has rowed this bog here in three nights and is tired. His musician fell out on the way, so your radio has to do. Rows it one metre further before he goes. |
| A horse that will not go on | A *kurivaim*, an evil spirit, stands in its way, and only the horse can see it. Make a cross on the road in front of it and the spirit is gone. | Raudi stops, and snow settles for a moment on somebody who is not there. The ruts are one track, your car makes the other. Whoever makes none sees it get bored in the end. |
| Rehepapp | He heats the kiln of the threshing barn and threshes at night, black with soot, and is the one man who gets the better of the Old Devil: not by force, but because the other never asks the right question. The Devil flees from the wolves up onto the beams, and his legs hang down. A hat with a hole over a pit is never full of gold. | Takes your bad mood as a pledge, so that nothing can annoy you, and the one on the beam loses his bet. Outside somebody howls; nobody says who. What was gold in the evening is something else in the morning. |
| A swap that gets worse and worse | Somebody comes home with nothing and is asked: not cross? | Seventeen neighbours swap, every time for something less. The worse, the better. The account at the end tells what you really did. |
| The giant who carries stones | Most of the big boulders in the fields were thrown or dropped by a giant. He carries one in his apron to build something, or to throw at the church, the cock crows, the apron strings snap, and there it lies, with the marks of his fingers. | Shows a small person with a bad back how to lift, in his apron. The strings snap at the first cock, and a horn is as good as one. Nobody explains him. |
| The well that boils over | When much water runs under the ground, a well in the north boils over and floods the meadow. They say that witches have a sauna down there and beat each other with whisks. | You help: three buckets on hot stones, and it boils over with leaves, steam and a lost whisk. Then somebody pulls the plug. Nobody is ever seen. |
| Mardid and kadrid | Mummers in November, dark and white | Ask to be let into the car, set you a riddle and wish you luck either way |
| Rahvamaja | Built by the villagers themselves, for plays, choirs, dances and lotteries where the neighbours give the prizes | Everybody wins, because the neighbours gave too much. The grand prize has never left the building. The drama club has rehearsed the same play for 26 years, and nobody knows it by heart. Whatever the prompter whispers is right, because nobody remembers how it should go. |
| Folk dance | One of the best known dances has seventeen old versions in print. Nearly everybody believes that its claps are ancient; a teacher arranged them for the stage in the 1950s. Skirts are striped, each parish has its own. | Two couples, three people, until you come. Nobody counts mistakes: whatever you clap is version eighteen. The one pause in which nobody may clap is there to be clapped in. Tune, steps and words are our own. |
| Choir and song festival | Since 1869 choirs from every parish gather to sing together, tens of thousands at a time, and rehearse all winter for it. The old songs are older still: eight syllables to a line, words that begin alike, no rhyme. One sings the line, the others sing it after her, and come in on her last two syllables. | Eleven want to go and need twelve. You lead with a wooden spoon. Nothing counts your mistakes: a hand that falls too soon leaves one bass singing alone, and he was checking the echo. The twelfth voice is a dog, entered as alto. Tune and words are our own, in the old metre. |
| Quiz evening (mälumäng) | Villages play in teams all winter, in the hall, the library or the pub, with silly team names, answers on slips and something to eat on the table. The jury's word is final until somebody protests. | Every answer is accepted, and the reason is the joke. Knowing something is answered, never counted. The only one who can be wrong is the envelope, which is older than most of the answers. |
| Näärisokk | The New Year goat | Butts the car for luck |
| Õnnevalamine | On the night the year turns, molten tin (once lead) goes into cold water. The lump, or its shadow by candlelight, tells the year: a ship means travel. Everybody argues about what it is. | Tiiu pours by the road. The shadow on her sheet is never quite clear, the driver says what it is, and that decides the year. No answer is wrong, except the ladle: that one is in her hand. |
| Vastlapäev | Shrovetide: whoever slides farthest gets the longest flax | Tow Linda's sledge |

*Vanapagan* is talked about in the sauna, where his joke turns the guests into hens for a while. In the threshing barn he shows two legs, and that is all anybody ever gets to see. Not used yet: *libahunt*, *hingedeaeg* and *kiigelaulud*.

## The village

Eighteen neighbours, a pastor, an innkeeper, a manager of the village hall who retired long ago, a shopkeeper with a rival, a bus driver without a bus, and everybody who comes round on special days. [VILLAGE.md](VILLAGE.md) lists them all with their character, their homes and what happens there.

Houses, roads, wells and the lake are laid out in `js/layout.js`. Before you invent somebody new, look whether one of them would do. The village is small, and everybody knows everybody.

**Muri** is a hound who sits in the front, looks at whatever is interesting, and can drive. Muri says very little: a word when taking the wheel, a hint now and then, and rather more at midnight.

**Urmo** stands behind the bar with a gentle face, a high, soft hairline and an old folk waistcoat. He is hospitable and tells long stories with short endings. Keep him kind. He asks for your age because the law does, and makes a joke of it. Whoever is too young gets the coldest kvass in the village and misses nothing on the list.

**The pastor** has a warm, round face, dark hair combed up from the forehead and a full beard. He is patient company, never a target.

## How it looks

- Blue night, warm windows. Warm light always means people.
- Snow does the work: soft edges, blue shadows, glints. Snow lies on roofs, not on walls.
- Realistic light and materials, slightly simplified shapes. No outlines, no cartoon colours, no low-poly look.
- Estonian details over generic Nordic ones: log and vertical board walls, a block of flats, wells with a sweep, birch, spruce and pine. **Birches have no leaves in winter.**
- Things stand on the ground, and whatever looks solid is solid.
- The interface is quiet: small, see-through, and gone when it is not needed. The road stays visible.

## How it sounds

Everything is synthesised in the browser; there are no sound files. The music is original: kannel waltzes, accordion polkas, one Finnish tango from across the gulf. The radio has news about what you did tonight.

## The cars

Eighteen cars, one of them a tractor, one a lorry, one a boat, one a motorcycle and one a wheel short, each a nod to something that stood in Estonian yards, garages, paddocks or boatsheds, always under a village name and without badges. Each is earned by a deed that fits it, is described by a dry sentence, and drives differently. A new car must differ in how it drives, not only in how it looks. Its character comes from weight, power, wheelbase, height, driven axle and where the engine sits: [CARS.md](CARS.md) explains the physics and describes each car. Each also has one thing it would like to do once. It is a wish on a card, never a task on the screen: no counter, no clock, no word when it fails, except from an accordion.

## What the car wears

Fifteen pieces, each from somebody in the village, so that a car tells whom its driver has met. They are made of what a village has: skirt cloth, a mitten pattern, a garden bench, a pig. The stripes and the mitten stars follow the way such things are made and copy no real pattern. Everything is worn by choice, and nothing makes a car better.

## Before you add something

Study the real thing first, and work as [QUALITY.md](QUALITY.md) describes. Then ask:

- Can it be found by accident, and does it make sense afterwards?
- Is it funny or warm the third time too?
- What happens if the player ignores it, honks at it, or drives through it?
- Is it a main accomplishment or a side one? Muri's list has the main, general ones, such as driving all cars or winning all races. The album has a picture for every single one: every car unlocked, every race won. See [AGENTS.md](../AGENTS.md#every-accomplishment-gets-its-place).
- Does it stay out of the way of the delivery?
- Would somebody from Võru nod at it?
