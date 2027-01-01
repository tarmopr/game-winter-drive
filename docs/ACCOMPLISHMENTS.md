# Accomplishments

Everything that can be found, earned or unlocked in Härmaküla, how a player gets it, and how to test it. **This page is one big spoiler.**

The names in the first columns are the ones in the code. `tests/docs.mjs` fails when a find, a line of Muri's list or a car is missing here.

## Test one quickly

Serve the repository (`python3 -m http.server 8000`), open http://localhost:8000 in a **private window**, so that your own album stays as it is, and paste this into the browser console:

```js
const { find, begin, deliver, drive, park, pass, shortcuts } = await import('/tests/shortcuts.js');
```

| Command | What it does |
| --- | --- |
| `await find('pike')` | Starts a fresh round, plays that accomplishment in fast motion and answers `true` when it turned up. Works for every find below. |
| `shortcuts` | Lists all the names. |
| `await begin('post')` | A fresh evening: `gingerbread`, `post`, `firewood`, `sauerkraut`, `spruce`, `sauna` or `singers`. |
| `deliver(4)` | Makes the next four deliveries. |
| `drive('metsis')` | Puts any car on the road, earned or not. |
| `park(149, 50)` | Puts the car at a place (x, z). |
| `pass(30)` | Lets 30 seconds go by. |

The shortcuts only skip the way there. What sets the accomplishment off is the game's own code, so a `true` means that it still works. The folder `tests/` is not deployed, so this needs the local copy.

All of them at once, without a browser window: `npm test accomplishments-1 accomplishments-2` in `tests/`.

To play one by hand on the live site, use the **How** column and these from the console:

| Command | What it does |
| --- | --- |
| `localStorage.clear()` | Forgets everything: album, list, cars, money. Run `harmakyla.game.state = 'title'` first, or the open round is saved again on reload. |
| `harmakyla.placeCar(x, z, yaw)` | Moves the car. |
| `harmakyla.game.deliver(harmakyla.game.target.marker.house)` | Makes the next delivery. |
| `harmakyla.purse.earn(500, '')` | Five euros. |
| `harmakyla.purse.add('candle')` | Something for the boot. The names are in `js/things.js`. |
| `harmakyla.stories.calendar.celebrate('mardipaev')` | Another day: `kadripaev`, `naarid`, `flag-day`, `vastlapaev` or `today`. |

A **sample** is a point along a road, roughly one per metre: `(await import('./js/layout.js')).roads[0].samples[762]` gives its `x` and `z`. Road 0 is the main road, road 1 the lane in the west.

## Muri's album (256)

A picture is taken when something turns up for the first time. The album outlives the round.

The big map (**N**, or a click on the small one) marks every house, corner, bench and well: not seen yet, something still to find, or nothing left there. It counts the houses you have looked in on, a red flag marks where a delivery is waiting, and for what is still missing it repeats the clue from Muri's list. Picking a place points the arrow of the sign there and rings it on the small map, until the car arrives or the button lets it go. Deliveries on the way still count.

### Neighbours (Naabrid, 20)

Any evening, any number of times. Keep the headlights on: a dark car in a yard with a slipper is left alone.

| Find | In the album | How |
| --- | --- | --- |
| `kuuse` | Leida pakub kohvi<br>Coffee with Leida | Stop in the yard of Leida and wait a moment. |
| `kase` | Aino uks<br>Aino's door | Stop in the yard of Aino and wait a moment. |
| `tamme` | Jaani lumelabidas<br>Jaan's snow shovel | Stop in the yard of Jaan and wait a moment. |
| `kauplus` | Hapukoor on otsas<br>Out of sour cream | Stop in front of the shop, where Poe-Maire sweeps the step. |
| `saare` | Helgi kass teab kõike<br>Helgi's cat knows everything | Stop in the yard of Helgi and wait a moment. |
| `nurme` | Kalju on noorem<br>Kalju is younger | Stop in the yard of Kalju and wait a moment. |
| `mae` | Kanad magasid<br>The hens were asleep | Stop in the yard of Evi and wait a moment. |
| `poldu` | Antsul on kolm<br>Ants has three | Stop in the yard of Ants and wait a moment. |
| `kuur` | Muu<br>Moo | Stop in the yard of the cow barn. |
| `oja` | Tiiu ja tema hambad<br>Tiiu and her teeth | Stop in the yard of Tiiu and wait a moment. |
| `metsa` | Uno teine külaline<br>Uno's second visitor | Stop in the yard of Uno and wait a moment. |
| `ranna` | Leil läks välja<br>There goes the steam | Stop in the yard of the beach sauna. |
| `lounatalu` | Reinu parkla<br>Rein's car park | Stop in the yard of Rein and wait a moment. |
| `jarve` | Malle kass ootas kala<br>Mall's cat expected fish | Stop in the yard of Mall and wait a moment. |
| `pihla` | Sirje ummistunud korsten<br>Sirje's blocked chimney | Stop in the yard of Sirje and wait a moment. |
| `lepa` | Heino ei maga<br>Heino is not asleep | Stop in the yard of Heino and wait a moment. |
| `soo` | Urmas ja soo<br>Urmas and the bog | Stop in the yard of Urmas and wait a moment. |
| `kivi` | Linda lapsed<br>Linda's children | Stop in the yard of Linda and wait a moment. |
| `ait` | Huu-huu<br>Hoo-hoo | Stop in the yard of the hay barn, where the owl lives. |
| `vana` | Õie ootas 1987. aastast<br>Õie, waiting since 1987 | Stop in the yard of Õie and wait a moment. |

### Animals (Loomad, 11)

| Find | In the album | How |
| --- | --- | --- |
| `deer` | Metskitsed<br>Roe deer | Drive until roe deer cross the road ahead. Random. |
| `fox` | Rebane<br>A fox on business | Drive until a fox crosses. Random. |
| `hare` | Halljänes<br>The brown hare | Drive until a hare races the car. Random. |
| `leap` | Kukerpall<br>A somersault | Honk while a deer, fox or hare is in sight. |
| `moose` | Põder<br>The moose | Once a round, after the first delivery and 75 s of driving, a moose walks onto the main road. Stop within 24 m of it. |
| `moose sat` | Põder istus<br>The moose sat down | Honk at the moose. To get past it, switch the headlights off (L goes round low, high and off) and keep quiet. |
| `lynx tracks` | Kelle jäljed?<br>Whose tracks? | Stop at one of the three lines of prints that cross the main road (samples 452, 598, 868). |
| `lynx` | Ilves<br>The lynx | Read all three lines of prints in one round and stand still after the third for 4 s. The second sometimes does it too. |
| `midnight` | Muri räägib<br>Muri talks | Midnight strikes after the fourth delivery. Drive on and let Muri talk. |
| `gossip` | Loomade arvamus<br>What animals think | During that hour (150 s) stop near animals: the cow barn, Evi, Mall or the hay barn (34 m), a wild animal, or the snowman (12 m). |
| `egg` | Muna istmel<br>An egg on the seat | Carry the hen (see `errands`). When she jumps off and runs ahead, honk. |

### Ice and sky (Jää ja taevas, 8)

| Find | In the album | How |
| --- | --- | --- |
| `ice road` | Vaikselt üle järve<br>Quietly across the lake | Cross the lake from shore to shore at 10–25 or 40–70 km/h, never in between, without a crack in the ice. |
| `pike` | Prillidega haug<br>The pike in glasses | Drive 25–40 km/h on the ice road for about five seconds. |
| `burbot` | Kass on rahul<br>The cat is pleased | Mall leaves home when nobody waits for her: Järve is not a stop tonight or has been served, no car is visiting, and you are at least 125 m from the lake and 45 m from her house. Then a note hangs on her door, and she sits at 99, 37 on the lake, 12 m south of the ice road, with a lantern, the cat and a boat on four wheels. Stop within 13 m and she says what is missing. Give her a sausage (from Maire, 1st button, or the boot): the burbot bites after 5 s and is up after 8. Then climb aboard, or let the boat wait in the garage. With a trailer on the hook it goes there by itself. Any other present is a present and no bait. She goes fishing until she has caught it once. |
| `doughnut` | Sõõrik<br>A doughnut | Spin the car round once on the swept rink, then steady it. |
| `queasy` | Üks ring liiast<br>One circle too many | Take somebody along (a neighbour, the pastor, Jõuluvana, or people from Arvo's bus) and spin three doughnuts in a row on the rink. When the car stands still, they get out. For 120 s nothing helps, neither the horn nor a kohuke. Then stop near them, and they get in again. |
| `echo` | Järv vastas<br>The lake answered | Honk on or beside the lake, away from the houses. |
| `langev täht` | Langev täht<br>A falling star | Under a clear sky a star falls every minute or two. Look up at the right moment. From the console: `harmakyla.nightSky.shootStar(1)`. |
| `virmalised` | Virmalised<br>Northern lights | Look north under a clear sky. They come every few minutes, and always at midnight. From the console: `harmakyla.nightSky.raiseLights()`. |

### Tea stops (Teepausid, 4)

Each place has a sign and a bench.

| Find | In the album | How |
| --- | --- | --- |
| `tea by the fields` | Tee põldude ääres<br>Tea by the fields | Stop at the bench on the western lane (road 1, sample 150), headlights off, hands off, 7 s. |
| `tea by the church` | Tee kiriku juures<br>Tea by the church | The same at the bench by the church (main road, sample 392). |
| `tea by the lake` | Tee järve ääres<br>Tea by the lake | The same at the bench by the lake (main road, sample 795). |
| `tea by the bog` | Tee raba ääres<br>Tea by the bog | The same at the bench on the winter road across the bog (road 28, sample 92). |

### Village life (Külaelu, 27)

| Find | In the album | How |
| --- | --- | --- |
| `kirik` | Õpetaja uurib<br>The pastor wonders | Switch the high beam (L) within 62 m of the church. |
| `pastor` | Siis juba kellad ka<br>With bells on | Switch the high beam five times there. |
| `hymn` | Kirik laulab kaasa<br>The church sings along | Honk near the church (58 m), but not beside another house. |
| `snowman` | Lumememm<br>The snowman | Honk within 11 m of the snowman by the flats. Too close to the bus stop, Arvo answers instead. |
| `tune` | Terve küla koputas<br>The whole village knocked | Honk five times in a quick, even rhythm (under 0.85 s apart). |
| `boot` | Lendav saabas<br>A flying boot | Honk three times at the same house, waiting for each answer. |
| `returned boot` | Saabas kodus<br>The boot came home | Stop right beside the boot in the snow. Muri fetches it and chews it for 3 s. Then stop at the house it came from. |
| `sauna` | Kiire lahkumine<br>A hurried exit | Honk at the beach sauna again and again. By the sixth time somebody runs out. |
| `nod` | Noogutus<br>The nod | Stop near the man at the bus stop, not closer than 5 m, and share the silence for 15 s. |
| `hello` | Tere<br>Hello | Stop near him and say hello (Enter, or the button that appears), or honk. Once the bus runs, do the same to the bus: that gives both `hello` and `nod`. |
| `bus` | Buss tuli<br>The bus has come | Wait beside him until he can be asked. Ask three questions, or give him a kohuke. Then offer to go to his bus, drive to the big snowdrift by the main road (sample 56) and stop beside it. |
| `spare key` | Kolmkümmend aastat taskus<br>Thirty years in a pocket | Once the bus runs, stop within 24 m of the bus stop and stand still. After 5 s Muri sits down to wait, and the bus sets off for you. After 10 s of waiting Arvo has something for you: two lines, the second one brings the key. |
| `shop van` | Poe-Vello auto<br>Vello's shop van | After the first delivery Vello's van waits at the gate of the next house on the main road. Stop beside it, or honk three times. |
| `last kohuke` | Viimane kohuke<br>The last kohuke | Order the kohuke on his second visit of the round, at least three deliveries later. |
| `kohuke` | Päris oma kohuke<br>A kohuke of your own | Get a kohuke (shop 60 cents, van, card game, well). It goes into the boot. Stop, open the boot (I, or the button in the pause menu) and eat it. |
| `shared kohuke` | Pool Murile<br>Half for Muri | The same, but give half to Muri. |
| `errands` | Neli kummalist asja<br>Four odd things | Take the soup, the hen, the ladder and the parcel to the right doors in one round. A neighbour hands one over about 5 s after a delivery. Not on the evenings of the sauna guests and the choir, and not while you look for the sausage bender. |
| `weather report` | Ilm on lõppenud<br>The weather has ended | Tune the radio (T) to Raadio Härmaküla and listen to the weather to the end. |
| `one ski` | Üheks õhtuks, neljakümneks aastaks<br>For one evening, for forty years | Leena sits on her machine beside the beach sauna (192, 66) until she has her ski. Stop within 13 m of her: she tells what is missing. The ski is the flagpole of the snow fort in front of Kivi (-114, -88). Stop within 17 m of it, let Muri say the password (Enter, or the button), and it flies onto the car. Back at the sauna give it to her. She offers the machine at once: climb into the saddle, or let Kaja bring it to the garage. Whoever comes to the fort without having met Leena may pass, but the mast stays, and the children say who is looking for it. After that they ask again only when the ski is wanted. A new evening forgets both the meeting and the ski on the car. While Leena has something to say or to get, Kaja does not call from the sauna. If you drive off without answering, she stays until you are 60 m away, and the machine stands in the garage. |
| `yesterday` | Ta lubas eile tagasi tulla<br>He said he would be back yesterday | Õie sweeps the snow off a steel car beside her house (-62, -109). Stop within 9.5 m of it. Until she has answered Uno (`answer`) she only keeps you off it and waits: for him, for spring and for a letter. After that she has stopped waiting, and the car is yours if it can be opened. Pull the door (Enter, or the button) three times. At the third both fly up, and her missing hen sits behind the wheel. She offers the car at once: duck under the door, or let Uno bring it to the garage. If you drive off before she has offered it, it is in the garage anyway. While a neighbour is visiting her she is at the door and not at the car. |
| `hot water` | Kümme liitrit ja kaks tiiru<br>Ten litres and two turns | Asta sits beside a lorry under a quilt in the yard of Lepa (-105, 35). Stop within 11 m of it, let her tell about it, and choose **Võtan piimanõu** (Enter, or the button). The empty can rides on the roof. Take it to the yard of the beach sauna, choose **Palun kuuma vett**, and bring it back steaming: **Valame vee sisse**. The water does not get cold, however long you take. She turns the crank twice and offers the lorry: climb in, or let her bring it to the garage. On the firewood evening Kaja has hot water only after her firewood has come. Leaving in the middle keeps the can. |
| `milk delivered` | Kolmkümmend aastat ja neli minutit<br>Thirty years and four minutes | In Kolhoosnik. Stand still within 12 m of the milk stand at Tamme (-33, 51) and choose **Tõstan kannud peale**. Take the three cans to the yard of the shop, **Annan kannud maha**, and get 3 €. Under 30 km/h the bed stays still. If it has come down nine times or more, the milk is butter: another line, the same find, the same money. Not from a broken stand. |
| `potatoes` | Kolmkümmend kotti<br>Thirty sacks | In Kolhoosnik. The same from the cellar at Lepa (-104, 27) to the pub, 6 €. Thirty sacks of 40 kg keep the tail down; landed twice, some of them are mash. |
| `right way up` | Pood on püsti<br>The shop is upright | A turquoise van lies on its side past the long bend of the main road in the south-east (182, 187). Stop within 13 m of it, let Kusta say hello, and push (Enter, or the button). He counts to three. For your trouble he gives you a clay bowl, once, and another one only if you have given it away and hold nothing to swap. Every new evening it lies there again, until you have his van. |
| `good swap` | Buss kuke vastu<br>A van for a rooster | Kusta needs a horn. Give the bowl to Tiiu at Oja out of the boot: she gives you her alarm clock for it. Give that to Evi at Mäe (`rooster`). Whoever has done that before, with a clock from the raffle, goes on from here. Stand still at Evi's and choose **Kaupmehel on vaja signaali**: the rooster moves to your roof and answers every honk from there. Bring him to Kusta, whose van has to stand upright on that evening, and choose **Vahetan kuke**. He offers the van at once: climb in, or let him bring it to the garage. |
| `on its side` | Valetpidi pargitud<br>Parked the wrong way up | Fall over with Kolmas ratas: about 50 km/h, off the gas, and the wheel hard over. It gets up by itself. |

### The yards (Hoovid, 6)

What stands in a yard answers when the car is within 10 m of it and nearer to it than to the door or the middle of the yard. Otherwise the people inside answer. Muri, who honks when he is bored, keeps quiet there. Where: [In the yard](VILLAGE.md#homes).

| Find | In the album | How |
| --- | --- | --- |
| `vacant` | Üks oli vaba<br>One was free | Stop in front of the three outhouses at Põllu (-7, 88). Hearts glow in two of them, and the third is dark: another one each evening. **Pop in for a moment** (Enter, or the button). Two voices talk through the boards, and the first time they ask two things. The picture comes with the last line. Flashing the lamps makes the hearts wink, and a honk is a roll call. Nobody is asked in once one of the doors has been driven down. |
| `hive choir` | Mesilaste kooriproov<br>The bees at choir practice | Stand still beside the four hives at Kase or the three at Metsa. Say good evening to them (Enter, or the button), once for each hive. A honk offends them: they fall silent until somebody says sorry, and then it starts again. |
| `long johns` | Pikad aluspüksid tantsisid<br>The long johns danced | Honk three times at the washing of Oja, Soo or Kivi, never more than 2.6 s apart. The picture comes 4 s into the dance, which ends when the car is more than 40 m away. The washing of the other houses only rattles. |
| `man in the kennel` | Kuri koer<br>Beware of the dog | Honk three times at the kennel of Lepa, where a pair of felt boots sticks out. After that he takes a sausage, if there is one in the boot. Not while Heino is out for a drive or sings with the choir. |
| `one more jar` | Veel üks purk<br>Just one more jar | Honk three times at the cellar of Nurme. |
| `milk lorry` | Piimaauto ei tulnud<br>It was not the milk lorry | Honk once at the milk stand of Tamme, by the main road. Not while Jaan is out, and not in Kolhoosnik on an evening when the cans are still to be fetched: that is the milk lorry, and Jaan greets it by name. |

### The boot of the car (Pagasnik, 8)

Everything you are given or buy lies in the boot. It opens with **I**, with **Boot** in the pause menu, or with a click on the purse under the small map, whenever the car stands still. Neighbours put things in with their tips: Leida coffee, Aino socks, Evi an egg, Ants a bolt, Uno a cone, Sirje an apple and Õie a kroon. Poe-Maire sells the rest at her hatch: choose **Vaatan, mis sul on** when she asks.

| Sold at the hatch | Price |
| --- | --- |
| Kohuke | 0.60 € |
| Sausage | 0.30 € |
| Carrot | 0.20 € |
| Mandarin | 0.40 € |
| Gingerbread | 0.80 € |
| Candle | 1.20 € |
| Sparkler | 1.50 € |
| String of lights | 3.00 € |

| Find | In the album | How |
| --- | --- | --- |
| `present` | Kingitus<br>A present | Open the boot near somebody: in a neighbour's yard after they have spoken, in front of Maire, within 9 m of the snowman, within 24 m of the standing moose, or with the pastor or Jõuluvana aboard. The first button gives them what you are holding. The first present of a round gets one back from Leida, Aino, Evi, Ants, Uno, Sirje and Õie. The moose only takes an apple, a carrot or a kohuke. The snowman holds on to his until the round ends. |
| `three cones` | Üks läks, kolm tuli<br>One out, three back | Throw a cone (Uno's tip) for Muri. |
| `hare supper` | Jänes lauas<br>A hare at the table | Lay a kohuke, an apple or a carrot on the snow (**Panen lumele**). Then switch the headlights off and stand still. After 4 s in the dark a hare comes. Light makes it wait, the horn or driving sends it away; the table stays laid. |
| `fox supper` | Kiire sööja<br>A quick eater | The same with a sausage or an egg. |
| `own lantern` | Tuli koduteele<br>A light for the way home | Build a snow lantern with a candle. It stays for good, on every evening to come. There is room for ten; the oldest gives way to the eleventh. |
| `sparkler` | Minut sära<br>A minute of sparkle | Light a sparkler and let it burn out, 52 s. It also burns while you drive. |
| `gate lights` | Auvärav<br>A gate of honour | Buy a string of lights from Maire, stop within 14 m of a neighbour's gate or yard, open the boot and choose **Panen väravale**. Two spruces, a cable and a word from the neighbour. The nearest dark gate gets it, for good, and shows as a light on the small map. Not the flats, whose association has to meet first, and not while the car stands where a spruce goes. |
| `tractor` | Jonnipunn läks käima<br>Old Stubborn gave in | Stop within 11 m of the tractor behind Tamme. Jaan says his line; choose **Tõmban ta käima** (Enter does too). With a trailer on the hook he sends you home first. Behind the curtain the tractor is tied to your car with a pole. Drive faster than 8 km/h: something happens after 40, 75 and 105 m, and it starts after 135 m. It pushes a little; stop when Jaan asks, and he gives it away. Climb on at once, or let him take it to the garage. Leave the pole behind (Back to road, a jump) and he drives home, and you can ask again. |
| `every gate` | Küla paistab Soome<br>You can see it from Finland | All 18 gates, over as many evenings as it takes: 54 € in strings of lights. |

### Pub and sauna (Kõrts ja saun, 11)

| Find | In the album | How |
| --- | --- | --- |
| `pastor ride` | Õpetaja küüdis<br>A lift for the pastor | After the first delivery the pastor waits by the road near the church. Stop, and say yes. |
| `urmo` | Urmo leti taga<br>Urmo behind the bar | Take the pastor to the pub and go in. After that the pub is open for good. |
| `beer` | Terviseks!<br>Cheers! | Order a drink at the bar. On the first visit Urmo asks whether you are eighteen, and whoever says yes gets two questions that only somebody who pays bills can answer. Grown-ups choose from nineteen drinks, everybody else from the three without alcohol, and any of them counts. The first glass is free, then they cost from 0.40 € (kvass) to 2.60 €. Muri drives home for six seconds for each per cent, so 25 s after a Pilku and over a minute after the strongest. Urmo stops pouring at 14 per cent an evening, all glasses together. The answer is remembered; the young can try again at the bar. |
| `koera karv` | Leti alt<br>From under the bar | Taste everything on the menu, over as many visits as it takes; the menu remembers what was tasted. Then one more drink stands at the end of it: Muri's own, 0.30 €. The young get it after their three. |
| `round` | Kõigile!<br>For everybody! | Choose **Kõigile** on the drinks menu, then a drink. It costs six glasses, from 2.40 €, has to be paid at once, and is possible once an evening. Urmo rings the bell, everybody gets the same, and a brass plate behind the bar gets a mark for each round. |
| `turakas` | Turaka partii<br>A game of Turakas | Play one game at the card table to the end. Losing counts. Grown-ups with enough in the purse may play for 0.10 € or 0.50 €: whoever is left over pays each of the other three, and so does whoever leaves in the middle. The same goes for the two games below. |
| `must notsu` | Must notsu<br>The Black Pig | Play one game of it to the end; losing counts. Pairs go down, and you take a card from your neighbour by its back. Touch it first: the owner's face says something, more often when it is the pig (Leida hums, the pastor studies the ceiling, Kalju never tells). Before Kalju takes one of yours you can push a card up: the first time he waits, later about five seconds; he seldom falls for it, the pastor nearly always. Whoever is left with the pig wears soot for the evening. You wear yours until Muri licks it off outside. |
| `usun ei usu` | Usun, ei usu<br>I believe it, I do not | Play one game of it to the end; losing counts. Lay one to four cards on their faces and say what they are, or doubt what Leida has just said. Liars give themselves away about two times out of three, and the honest one time out of seven. When somebody runs out of cards, whoever holds the most is left over; a tie is a draw. |
| `sauna bench` | Tere lavale!<br>Welcome to the bench | Kaja asks for firewood at the sauna door. Take it from the stack at the cow barn (`kuur`), or deliver the firewood here on the firewood evening. A fence you drove through also counts. Then go in. |
| `sauna hens` | Kolm kana laval<br>Three hens on the bench | Buy a drink to take along at the pub (**Kaasa** on the menu, 0.20 € more than a glass) and pass the tankard round on the bench. |
| `last on the bench` | Viimane laval<br>Last one on the bench | Keep throwing water on the stones until everybody else has left. |

### The village hall (Rahvamaja, 17)

The yellow house by the main road, at 51, 180. Stop at its gate and choose **Astun sisse**. It is open on every evening, but not with a passenger in the car, so on an evening of fetching people home only once all are there.

| Find | In the album | How |
| --- | --- | --- |
| `rahvamaja` | Kes tuli, see on oma<br>Whoever comes belongs | Go in. |
| `raffle` | Iga loos võidab<br>Every ticket wins | Choose **Võtan loosi**, then one of three rolls on the plate. The first ticket ever is free, then they cost 0.50 €, three an evening at most. The number says which prize on the table is yours. Whoever cannot pay is treated by Evi once. After that, anything from the boot, given at the gate (**Loteriile**), is worth a ticket. |
| `grand prize` | Peavõit, mis ei mahu<br>The prize that never fits | Win everything on the table, five prizes or more, over as many evenings as it takes. The next ticket is a ten: a washing machine without its drum, which is what the tickets come out of. It stays, and you take home the knob. Later wins bring a jar of coffee and a kohuke in turn. Then the next table is laid, one of four. |
| `own present` | Tuli tagasi<br>It came back | Give something from the boot for the raffle. It lies on the next table, among the others, or on the one after that if it is full. Two of the same thing are two tickets but one prize. Win it. |
| `play` | Kadunud hapukoor<br>The missing sour cream | Choose **Aitan näitemänguga**. Pull the rope three times; after the second it sticks. Three times somebody forgets a line: whisper one of three words, and they say it, or what they took it for. Each word throws suspicion on somebody. At the thunder shake the tin, tip out the snow or crank the wind; too early gets a complaint, and all three will do. At the end Rein forgets who the thief is. Call out one of those your whispers have made suspicious. The picture is taken when they bow. **Lõpetame siin** ends it at any whisper, and does not count. |
| `prompter did it` | Suflöör!<br>It was the prompter | At the end choose **Ei ütle midagi**. |
| `every ending` | Viis lõppu<br>Solved five times | See all five: the cat, the constable, Granny, nobody and the prompter. From one play to the next there are two sets of words, so whoever wants somebody caught may have to look for another word. |
| `folk dance` | Kaks paari, neli inimest<br>Two couples, four people | Choose **Loen teadetetahvlit**, and then **Tantsin kaasa** under tonight's notice. The belt at the bottom says which hands are next: left, right, or your own two together. Arrow keys or A, S and D on a keyboard, three plates on a phone, each with the third of the screen above it. The first clap starts the music. Three rounds: with Evi as it is written, with Rein with pauses, and with Tiiu, who repeats whatever you make up in two bars. The picture is taken after the third round, also for somebody who has not clapped once. What you made up in Tiiu's round is woven into a belt under the notice board. **Tagasi Milvi juurde** between the rounds ends it, and does not count. |
| `solo clap` | Soolo, üks plaks<br>A solo, one clap | Clap in a pause of Rein's round, when the music is silent too. |
| `encore` | Muusika lõppes juba<br>The music had stopped | When the third round is over, Tiiu goes on clapping, because she has not heard that the music has stopped. Clap along at least four of her eight times. Then dance the fast round that follows to its end. |
| `twelfth voice` | Üks laulis väljas<br>One of them sang outside | Choose **Loen teadetetahvlit**, and then **Juhatan koori** under tonight's poster or under the notice of the mixed choir. Not on the evening of the singers, when the choir is at church. One gesture leads it: the choir sings while you hold, falls silent when you let go, and gets louder the higher you go. Arrow keys up and down or W and S, space to hold; on a phone a thumb anywhere on the lower part of the screen. First everybody warms up. Then Aino sings each of four lines alone, turns to you, and the choir waits for your hand. After the last line you hear who the twelfth is. There is no way to do it wrong: if your hand falls in the middle of a line, Heino sings on alone, and the line goes on where it stopped. Whoever does not lead for seven seconds is offered a way out: **Ma ainult vaatasin** before the first lift of the hand, **Tänaseks aitab** later. Three songs take turns, and what they say of it depends on how loud you had it. |
| `held note` | Tiiu hingab hiljem<br>Tiiu will breathe later | Do not let go on the last note of a line. Faces redden, after five and a half seconds Jaan sneaks a breath, and the others run out of air one by one. It is found as soon as only Tiiu still sings. Whoever never lets go gets through the song as well. |
| `quiz` | Esikoht: kõik<br>First place: everybody | Choose **Loen teadetetahvlit**, and then **Lähen mälumängule** under the third notice, on every evening. Four questions, three answers each, and all of them are accepted. Every team gets a kringel for every question, and first place goes to everybody. The picture is taken at the result. Evi has an egg for you, once an evening. Of the first three questions one stays true, one is about tonight (the car at the door, the day of the week, what is in the boot, who is missing), and one has the wrong answer in Rein's envelope; they change places from quiz to quiz. What has not been asked for the longest time comes next. Ants's cars are only asked about after `three sigulis`, and Aino's hives after `hive choir`, because the question would give them away; what the shop is out of, only until `sour cream`. The last one is the prize, and from the second quiz on how many peas there are in the jar. **Mul jäi auto käima** ends it at any question, and does not count. |
| `protest` | Protest rahuldati<br>The protest was upheld | Know better than the envelope, which was sealed in 1987: how many cars Ants has, what the shop is out of, where there is beer, or what a kohuke costs. Rein holds it against the light and reads out what it says. Choose **Esitan protesti**. The jury withdraws under the table and comes back with a pencil. What you correct stays on the envelope in your handwriting, and then belongs to the questions that stay true. Whoever says **Olgu pealegi** is asked the same thing again two quizzes later at the earliest. |
| `know-all` | Mitte ühtegi viga<br>Not one mistake | Know the first three answers of one quiz. The last one cannot be wrong. Nobody counts aloud: Rein only asks who tells you these things. |
| `sour cream` | Poes on hapukoort!<br>The shop has sour cream | Milvi pays the prompter with a jar of sour cream after the first play, and with another one whenever there is none in the boot. Give it to Poe-Maire. |
| `rooster` | Kukk ütles ei<br>The rooster said no | Win the alarm clock, which lies on the first table and on the fourth, and give it to Evi at Mäe. |

To test them: `harmakyla.stories.hall.keepInMind({ laid: [] })` empties the table, so that the next ticket is the grand prize. `keepInMind({ endings: ['cat', 'constable', 'nobody', 'prompter'] })` leaves only Granny.

### Evening jobs (Õhtutööd, 7)

One for each day of the week, from Monday's gingerbread to Sunday's choir. They take turns, one after each finished round. Once one round is finished, **Tonight’s round** in *What shall we do tonight?* on the start screen picks one.

| Find | In the album | How |
| --- | --- | --- |
| `gingerbread evening` | Piparkoogiõhtu<br>The gingerbread evening | Finish the round with the gingerbread. |
| `post evening` | Postiõhtu<br>The post evening | Finish the round with the post. |
| `firewood evening` | Soojad ahjud<br>Warm stoves | Finish the round with the firewood. |
| `sauerkraut evening` | Kapsas igas keldris<br>Cabbage in every cellar | Finish the round with the sauerkraut. |
| `spruce evening` | Mets tuli tuppa<br>The forest came indoors | Finish the round with the Christmas trees. |
| `sauna evening` | Laupäeval saunas<br>Saturday at the sauna | Fetch seven neighbours at their gates and take them to the beach sauna, which comes last. |
| `singers evening` | Koor kiriku ees<br>The choir at church | Finish the round with the choir (the church comes last). |

### Lost cassettes (Kassetid, 5)

Each adds a song to the radio for good.

| Find | In the album | How |
| --- | --- | --- |
| `fiddle tape` | Viiul ja lumelabidas<br>Fiddle and snow shovel | Stop beside the glint in the snowbank (main road, sample 214). |
| `jaw harp tape` | Parmupill külma käes<br>Jaw harp in the cold | Stop beside the glint in the snowbank (main road, sample 578). |
| `choir tape` | Kooriproov keldris<br>Choir practice in the cellar | Stop beside the glint in the snowbank (western lane, road 1, sample 262). |
| `disco tape` | Talvedisko 1986<br>Winter disco 1986 | Stop beside the glint in the snowbank (main road, sample 905). |
| `bagpipe tape` | Torupillilugu hülgele<br>A bagpipe tune for a seal | Stop beside the glint in the snowbank (western lane, road 1, sample 82). |

### The village remembers (Küla mäletab, 8)

One more thing appears after every finished round, whichever evening it was. To have all eight at once: `localStorage['harmakyla-rounds'] = 8`, then reload.

| Find | In the album | How |
| --- | --- | --- |
| `lanterns by the sign` | Laternad külasildi juures<br>Lanterns by the sign | Stands after round 1. Drive past it. |
| `snow hound` | Lumekoer<br>The snow hound | Stands after round 2. Drive past it. |
| `street lights` | Tuled poe juures<br>Lights by the shop | Stands after round 3. Drive past it. |
| `bird table` | Leevikeste söökla<br>The bullfinch canteen | Stands after round 4. Drive past it. |
| `muri road` | Muri tee<br>Muri Road | Stands after round 5. Drive past it. |
| `snow castle` | Lumekindlus<br>The snow castle | Stands after round 6. Drive past it. |
| `lanterns by the lake` | Valgus jääni<br>Lights to the ice | Stands after round 7. Drive past it. |
| `village swing` | Külakiik<br>The village swing | Stands after round 8. Drive past it. |

### Odd things (Imelikud asjad, 20)

| Find | In the album | How |
| --- | --- | --- |
| `kratt` | Kratt<br>The kratt | Stop beside the rake, the bucket and the sauna whisk that glint in the snowbanks of the main road (samples 128, 386, 762). Then stop at a crossroads. |
| `counting` | Loeb helbeid<br>Counting snowflakes | After a delivery the kratt gets up to something. Then stop at a different crossroads. |
| `lost count` | Läks sassi<br>Lost count | Honk within 30 m of the counting kratt. |
| `pisuhänd` | Pisuhänd<br>The pisuhänd | See a black thing with a fiery tail for about a second, no farther than 75 m, and not behind a house. It sets out about two minutes into the evening and then every three to five and a half, or every seven to eleven once it has dropped a load for you, from the gable of a farm or cottage ahead of you, and flies to Põllu. From the console: `harmakyla.stories.pisuhand.comesIn = 0`, or the play of this find. |
| `dropped load` | Nööbid lahti<br>Buttons undone | Stand still within 62 m of it, but not within 55 m of Põllu and not in the middle of a talk or a race. It comes over and waits for about twenty seconds. Undo your buttons (`Enter`, or the button on the screen), and it drops what it carries: herring from Järve, buns from Pihla, socks from Kuuse, potatoes from Nurme, flour from everybody else. |
| `third of everything` | Nüüd on kolm<br>That makes three | See it slip into Põllu by the hole under the ridge with its load, from within 75 m and with no house in between. |
| `only two` | Seekord kaks<br>Only two this time | The same, after you have made it drop the load. It flies faster without one, so follow it at once. |
| `eksitaja` | Eksitaja<br>The one who leads astray | After the third delivery, drive the lonely forest stretches of the main road (samples 448–532 and 652–738). When the road starts to repeat itself: reverse 7 m, spin round, honk three times, or drive 4 s without lights. |
| `nakk` | Näkk kaevus<br>The näkk in the well | Stop beside a well and throw in a coin (10 cents), or call down: every third call is answered in person. |
| `slipper` | Suss aknal<br>A slipper on the sill | Five houses a night have a slipper on the windowsill. Roll up within 12 m with the headlights off and wait, without honking. |
| `elf` | Päkapikk<br>An elf at work | Fill all five slippers in one round. |
| `hat of gold` | Müts oli auguga<br>There was a hole in the hat | Stop on the floor of the threshing barn (114, 225), let Rehepapp finish, and hand over your bad mood (Enter, or the button). He gives you a grain of gold for it. Then stop at neighbours who are at home and have nothing else to offer, and choose **Vahetame**: seventeen of them swap, each once, and every swap is worse than the last. After three or more stop in the barn again and listen to the end. Then say what you want instead of it all, a sack of rye or a hatful of gold. Whoever drives off in the middle hears it again. Once only; the company stays. |
| `both legs` | Kukkus parrelt<br>Fell off a beam | Honk on the threshing floor, while nobody is talking. He comes down into the chaff and climbs back up, as often as you like. |
| `stone carrier` | Põll ette ja läheb<br>An apron helps | Stop within 17 m of the big stone in the field by the main road (164, 208) and choose **Proovin ikka**. It does not move, but somebody comes out of the forest to show how it is done. Once an evening. He remembers how often he has been woken, and has other words the second and the third time. |
| `early cock` | Peeti kukeks<br>Taken for a cock | Honk while he stands there with the stone in his apron. Left alone, the rooster at Mäe crows about seven seconds after his last word. |
| `boiling well` | Kaev ajas üle<br>The well boiled over | Stop within 15 m of the old well in the meadow between Soo and Kivi (-135, -40) and choose **Viskan leili** three times. Once an evening. |
| `car in the sauna` | Auto käis saunas<br>The car had a sauna | Be in the water when it is up, or drive in. It comes as far as the lane, stays for about a minute and drains away in fourteen seconds. |
| `santa` | Jõuluvana<br>Santa | After the second delivery Santa waits under a street lamp. Stop, and finish his poem with two rhymes. Not on the evenings of the sauna guests and the choir, when the car is full. |
| `santa at the pub` | Jõuluvana kõrtsis<br>Santa at the pub | Stop at the pub with him in the car. For Santa the door is never locked. An evening has room for one of the two. |
| `santa in the sauna` | Jõuluvana leilis<br>Santa in the sauna | Drive him to the beach sauna and stop. |

### The grove (Hiis, 5)

An old track leaves the main road at samples 566 and 606, a little way past Metsa, and passes the oak and the stone in the middle: road 27, samples 25–32, about 197, -157. Candlelight in a hollow oak shows the way.

| Find | In the album | How |
| --- | --- | --- |
| `grove` | Keegi koputab<br>Somebody is knocking | Come within 13 m of the middle, slower than 15 km/h. The oak goes bang. |
| `hiievana` | Hiievana<br>The old man of the grove | Stand still in the grove and choose **Jätan midagi kivile**, with Enter or the button. A button from your pocket will do. Up to three things from the boot are offered too, and the boot itself has **Hiiekivile**. He comes out from behind the oak and has something to say about every gift. |
| `ribbon` | Oma lint<br>A ribbon of one’s own | Hear him out and choose one of four wishes. He ties the ribbon, and it stays there for good, up to fourteen of them. Snow falls for 100 seconds, a clear sky brings a falling star and northern lights, quiet turns the music down for 75 seconds, and the last one is answered by a bell far away. |
| `hobbled` | Kammitsas<br>In hobbles | Slide 6 m through the grove with the handbrake on. He says so as soon as nobody else is talking. |
| `grove snow` | Lumi krae vahel<br>Snow down the neck | Honk within 20 m of the middle while nobody is talking. The oak lets go of all its snow. |

He leaves when you do. After 70 m he has forgotten you, and the oak bangs again.

### Forest folk (Metsarahvas, 6)

| Find | In the album | How |
| --- | --- | --- |
| `seen home` | Koju saadetud<br>Walked home | On the main road, drive calmly, between 11 and 52 km/h, for five seconds where at least 95 m of deep forest lie ahead, for example from sample 600 on. He comes out of the trees and runs along. Follow him to the end of the forest, where he sits down, or stop: he waits. Not in the first 45 seconds, not during a race, a conversation with the eksitaja, or with the moose or the shop van about. He comes again after four minutes, or after ten once this is found. |
| `said the word` | Nimi sai öeldud<br>The name was said | Stop within 13 m of him when he sits, choose **Tänan saatmast**, and call him by his real name instead of one of the two polite ones. Seven pairs of eyes open between the trees. |
| `bear` | Teine külg<br>The other side | Honk within 32 m of the hole in the snow by the main road, sample 532. |
| `polite bear` | Palun kevadel<br>In spring, please | Honk there again. After that he only points at his sign. |
| `shoelace` | Paelad kinni<br>Laces tied | Stop within 10 m of the three small spruces by the main road, near sample 640, and choose **Seon paela kinni**. |
| `walking trees` | Kolm kuuske ootavad bussi<br>Three spruces for the bus | With the lace tied they walk on whenever nobody looks: be more than 65 m away and look elsewhere for 18 seconds, three times over. Then meet them at the bus stop. |

Honking sends the one who runs along away. The bear takes presents: the paw comes out for them.

### The bog (Raba, 8)

A winter road, marked with straw-topped poles, leaves the western lane at its samples 200 and 132, on both sides of Soo, and crosses the bog: road 28. The bog begins at sample 69 and ends at sample 153.

| Find | In the album | How |
| --- | --- | --- |
| `quaking bog` | Maa õõtsub<br>The ground sways | Drive across the moss for three seconds, fast enough. The heavier the car, the higher the rings: 12 km/h will do in Siguli, 5 in the bus, and light Mull needs 20. On the ice of a pool nothing sways. |
| `bog berries` | Marjad lume alt<br>Berries from under the snow | Stop within 5.5 m of the red tussock by the road, sample 118, and choose **Kraabin jõhvikaid**. Once an evening. They lie in the boot afterwards. |
| `bog gives back` | Raba annab tagasi<br>The bog gives something back | Stop within 16 m of the fenced water, sample 107, and honk. It takes its time. The first honk is answered with a burp, the second with a left wellington, the third with a beer jug from 1703. Pick up the one thing before you ask for the next. |
| `both boots` | Teine jalg ka<br>The other foot as well | Give the wellington to Urmas at Soo. |
| `old thirst` | Kolmesaja-aastane janu<br>A thirst three hundred years old | Give the jug to the pastor while he rides along. |
| `bog lights` | Tuled, mis ei soojenda<br>Lights that warm nobody | Be on the bog with the headlights off for 5 s. Seven blue-green lights come out over the pools. Headlights put out whatever they fall on, and everything within 24 m. |
| `bog ball` | Tants ilma põrandata<br>A dance without a floor | With the headlights off, drive after the light that keeps 14 m ahead. It waits when you wait, and hovers at the pool by sample 131 (-224, 18) at last. Stop within 9 m of that sample. Once the king has spoken, choose **Keeran raadio valjemaks**. No cassette is needed, and the radio may be off. The dance lasts 26 s, the picture is taken after 5.5. Headlights, or driving more than 34 m away, end it at once; it begins again in the dark. A honk makes all of them jump. |
| `rowed bog` | Meeter läände<br>One metre to the west | Stay after the dance. The king thanks you and rows three strokes, 7 s in all; the picture is taken after the first. Then it is over for this evening. |

### Oncoming traffic (Vastutulijad, 9)

Eight neighbours drive about the village, at most three at a time. Stop on the road with one of them in sight: they stop beside you, window to window, and say something. It also works with somebody who is on foot between the car and a door, within 9 m. The horn brings back somebody who has just said their line. After a talk each of them keeps quiet for 75 seconds.

| Find | In the album | How |
| --- | --- | --- |
| `three sigulis` | Kolmest autost teine<br>The second of three | Ants from Põllu, plate 333 ANT, on his way to Vana, Nurme, Kuuse or Oja |
| `namesake` | Sirje sõidab Sirjega<br>Sirje in a Sirje | Sirje from Pihla, plate 112 SRJ, on her way to Kuuse, Mäe or Oja |
| `sleepwalker` | Heino magab<br>Heino is asleep | Heino from Lepa, plate 000 ZZZ, on his way to the pub or back. His lamps stay off for the first and the last 70 m. |
| `night patrol` | Külas kõik korras<br>Nothing to report | Helgi from Saare, plate 123 KES, once round the village at 20 km/h |
| `moose hunt` | Põder jäi leidmata<br>No moose tonight | The forest ranger from the hay barn, plate 404 PDR, on his way to Metsa, Soo or Järve |
| `not a pram` | See ei ole lapsevanker<br>It is not a pram | Maie from the flats in a yellow Mull, plate 007 KRT, on her way to Mäe or Kuuse at 25 km/h. She gets out through the front of it. |
| `two places` | Üks auto, kaks kohta<br>One car, two places | Rein from Lõuna in a black Esimees, plate 002 KOH, on his way to Vana or Metsa |
| `one seat` | Kolm last, üks iste<br>Three children, one seat | Linda from Kivi in a red Viuh, plate 003 LPS, once round the village or on her way to Nurme or Soo. She wears a helmet, and is the fastest on the road at 40 km/h. |
| `at the door` | Tere, astu sisse!<br>Do come in | Follow Ants, Sirje, Maie, Rein, Linda or the ranger to somebody's gate. Within 26 m of the door one hears both lines, about 20 seconds after they have parked. Nobody drives into a yard while somebody else stands in it or in its gateway, so do not wait there for them. |

Whoever expects one of tonight's deliveries stays at home until it has come. Somebody whose car you are driving stays at home as well.

### Races (Võidusõidud, 8)

Stop on the road beside one of the eight who drive. After their line they offer a race: **Teeme ringi!** The road is cleared, the two cars line up before a washing line across the main road, and Muri barks after 5–6 seconds. One lap, 1045 m. A clean lap takes the player 65–80 s.

| Find | In the album | How |
| --- | --- | --- |
| `beat ants` | Õige auto jäi koju<br>The right car stayed at home | Against a Siguli. He has three, so you may drive yours. |
| `beat sirje` | Sirje jäi teiseks<br>Sirje came second | Against a Sirje, driven faster than she would like Santa to know |
| `beat heino` | Heino magas võidu maha<br>Heino slept through it | Against a Mossu. He needs 1.9 s to wake up when Muri barks. |
| `beat helgi` | Kass tahab revanši<br>The cat wants a rematch | Against a Taatsun, driven by the gentlest of the eight |
| `beat ranger` | Põder oleks võitnud<br>The moose would have won | Against the Metsis |
| `beat maie` | Kolmteist väikest hobust<br>Thirteen small horses | Against a Mull, which is flat out all the way. Also earns the car. |
| `beat rein` | Esimees oli teine<br>The chairman came second | Against an Esimees: hard to catch on the straight, easy in the bends. Also earns the car. |
| `beat linda` | Linda peseb nõud<br>Linda does the dishes | Against a Viuh, the hardest of the eight. Easier in a Sirje or a Taatsun than in a Siguli. Also earns the car. |

- They wait a little when they are far ahead and try harder when they are behind. After each lap you lose, up to four, they take it easier. Losing costs nothing, and they offer again after 40 seconds.
- Nobody races somebody who sits in their own car. While a car is out racing, its place in the garage is empty.
- While a race is on, nothing is delivered, no hints are given and no animal steps out. A postman near the start is sent on ahead, and Kalju drives home.
- Whoever is held up for two seconds honks and asks once, and overtakes where there is room.
- Cutting across the fields (more than 20 m off the road for 5 s) or standing still for 14 s ends the race without a winner.
- No offer while the moose is on the road, Muri drives, or the bus or the tractor is out.

### The garage (Garaaž, 17)

One for every car but the first. It stands in the album as soon as the car is earned. The photograph is taken 25 metres into the first drive.

| Find | In the album | How |
| --- | --- | --- |
| `new mossu` | Heinad said otsa<br>The hay ran out | Mossu. Earned by: one finished evening. |
| `new sapakas` | Pagasnik leiti eest<br>The boot turned up in front | Sapakas. Earned by: `pastor ride`. |
| `new taatsun` | Arvo andis oma nooruse ära<br>Arvo handed over his youth | Taatsun. Earned by: `bus`. |
| `new sirje` | Luba ei küsitud<br>Nobody asked permission | Sirje. Earned by: `turakas`. |
| `new simman` | Neljas mees on leitud<br>The fourth man is found | Simmanibuss. Earned by: `singers evening`. |
| `new metsis` | Põder ei pannud vastu<br>The moose did not object | Metsis. Earned by: `moose`. |
| `new kärt` | Tere. Istu ja ära puutu.<br>Hello. Sit down and touch nothing. | KÄRT. Earned by: eight lines of Muri’s list. |
| `new mull` | Peaaegu mahub taskusse<br>It nearly fits in a pocket | Mull. Earned by: `beat maie`. |
| `new esimees` | Nina jõudis enne kohale<br>The nose arrived first | Esimees. Earned by: `beat rein`. |
| `new viuh` | Muri otsib katust<br>Muri is looking for the roof | Viuh. Earned by: `beat linda`. |
| `new kahlaja` | Paat kuival maal<br>A boat on dry land | Kahlaja. Earned by: `burbot`. |
| `new paasik` | Liin 94 sai juhi<br>Line 94 has a driver | Paasik. Earned by: `spare key`. |
| `new jonnipunn` | Käivitus kolmandal katsel<br>It started on the third try | Jonnipunn. Earned by: `tractor`. |
| `new kolhoosnik` | Vesi on veel soe<br>The water is still warm | Kolhoosnik. Earned by: `hot water`. |
| `new külgkorv` | Muri istub esimeses klassis<br>Muri travels first class | Külgkorv. Earned by: `one ski`. |
| `new eilne` | Homme on jälle eile<br>Tomorrow it will be yesterday again | Eilne. Earned by: `yesterday`. |
| `new kolmas` | Neljandat ei oodatud<br>Nobody waited for the fourth | Kolmas ratas. Earned by: `good swap`. |

### In its own way (Omamoodi, 18)

What each car would like to do once. The hint stands on its card in the garage until it is done, and then what came of it. Nothing counts during a race, while Muri drives or while somebody is on foot. The figures are in `js/ownWays.js`.

| Find | In the album | How |
| --- | --- | --- |
| `tail first` | Saba enne nina<br>Tail before nose | **Siguli.** On a road, faster than 22 km/h, pull the handbrake and turn the wheel: 109 degrees round within 3.5 seconds, without leaving the road. About 40 km/h, wheel hard over and the handbrake held for two seconds does it. |
| `rolls by itself` | Kütus jäi alles<br>All the petrol is still there | **Mossu.** Roll 140 metres on a road without touching the gas, the brake or the handbrake, faster than 5 km/h. From 50 km/h he rolls between 160 and 350, by where the hills are. |
| `engine in front` | Nagu teisedki<br>Just like the others | **Sapakas.** Reverse 50 metres along a road without a break. |
| `granddad dances` | Taat tantsib<br>Granddad can dance | **Taatsun.** Three swings of the tail to alternate sides (4.6 degrees or more), each within 2.2 seconds of the last. From about 40 km/h, full gas, and the wheel over to the other side as soon as the nose leaves the line of the road. |
| `folders stayed` | Mapid jäid istmele<br>The folders stayed on the seat | **Sirje.** Brake from about 60 km/h (56 is enough) to a stop without letting go of the pedal, without gas and without turning more than 7 degrees. |
| `accordion asleep` | Lõõts magas edasi<br>The accordion slept on | **Simmanibuss.** 300 metres on the roads without a hard stop, a hard bend or a bump. Up to about 40 km/h it sleeps, also with keys, when the wheel is only tapped. When it wakes after more than 45 metres, you hear it, and the count starts again. |
| `mushroom spot` | Siin kasvab midagi<br>Something grows here | **Metsis.** Stand still for 1.6 seconds, 22 metres or more from every road, drive and ice road, and not on the lake. Behind the fields, for example at -10, 250. |
| `no pulse` | Pulss: null<br>Pulse: zero | **KÄRT.** 30 seconds on the roads without braking and without falling below 45 km/h. |
| `all thirteen` | Kõik kolmteist jooksid<br>All thirteen were running | **Mull.** Full gas for 30 seconds on the roads, without letting go. |
| `motorcade` | Kõik said lehvitada<br>Everybody had time to wave | **Esimees.** 35 seconds on the roads between 4 and 22 km/h. |
| `said its name` | Viuh!<br>Whoosh! | **Viuh.** 85 km/h. |
| `no road` | Teed ei olnudki<br>There never was a road | **Kahlaja.** 150 metres through deep snow in one go. Trees may be driven round. The fields are the easy place. |
| `line 94` | Täpselt hiljaks<br>Punctually late | **Paasik.** Stand at the bus stop, go once round the main road, either way, and stand at the stop again. Stops on the way do not matter. |
| `argues back` | Pall andis järele<br>The bale gave in | **Jonnipunn.** Push a silage bale 7 metres. They lie in the fields, for example at 62, 158. |
| `full load` | Mõtles terve tee<br>It thought all the way | **Kolhoosnik.** 200 metres with a load on the bed, and the tail on its springs all the way. With the cans that means under 30 km/h; with the potatoes almost any speed. The way with the cans is shorter than that, so take the long one. |
| `basket flies` | Muri lendab<br>Muri flies | **Külgkorv.** Keep the basket 4 degrees or more in the air for 2.2 seconds, faster than 7 km/h. It comes down for half a second at most, or the count starts again. The longest right-hand bend of the main road at about 65 km/h does it, and so does a circle to the right on any open road. |
| `back in 1987` | Käisime eile ära<br>We went to yesterday and back | **Eilne.** Let the speedometer show exactly 88 for an eighth of a second. One does it in passing, on the way up as well as down. The main road has about ten stretches that are long enough for it from a standstill, in either direction. The radio then sends one of three programmes of 1987, and a waltz backwards; the clock in the car and the one on the church show 13:00 and go backwards. It ends with the music, or when somebody switches the radio off. It happens again after the car has been slower than 60. Not while the radio has a cassette or other guests, and not with a loaded trailer on the hook: with that it does not get past 83. |
| `on two wheels` | Kaks on ka küll<br>Two will do | **Kolmas ratas.** Have a wheel in the air for 0.9 seconds and get it back onto the road. Falling over does not count. About 40 km/h with the wheel hard over, off the gas, and straight again as soon as it lifts. |

### Kalju and Raudi (Kalju ja Raudi, 12)

Kalju goes round the main road with his horse all evening, against the postman: 1056 m in about six minutes, at a trot of 12 km/h, uphill at a walk. Wait on the road and he stops beside you. The horn is answered by the horse, and they stop too. He stays at home while somebody has business at Nurme, and while there is a race.

One of Raudi's shoes is missing: in his trot every other clink is a thud. Kalju mentions it, and so does Hilja. Later he has two more remarks, one for the shoe that is found and one for the shoe that is on. Each is said once for good.

In the smithy nothing can go wrong. Cold iron goes back into the fire, a wrong number of blows gets another remark and counts all the same, and if the shoe burns, a new one lies ready. Black, dark red, red, orange, yellow, white: one colour for each pull at the bellows. Whoever has no horseshoe can forge something else: a hook, a poker and a candlestick, one after another. They hang over the bench for good. And she asks six riddles that have no wrong answer.

With four shoes on, Raudi can be had for a drive. Kalju offers it once in an evening, and as long as he has that to say, Raudi does not refuse to go on. Kalju then sits in the car with the lamp on, where you left it, and Muri runs beside the sleigh. On the motorcycle he takes the basket. The throttle is "nõõ", the brake is "ptruu", and a second "ptruu" once he stands makes Raudi take a few steps back. He goes round whatever stands in the way, trees included, or stops in front of it. The horn is a neigh. To be back in the car, stop beside it, or stand still anywhere for three seconds, and choose **Anna ohjad tagasi**. The garage, the wardrobe, another evening and a new round end the drive as well, and so does leaving the game: a saved round begins in the car. The boot stays where the car is. Nobody who wants something of a car turns up meanwhile: no Eksitaja, no counter at the shop, no hitchhiker, no children with a sledge. The postman and the neighbours on the road have something to say about it, each once.

| Find | In the album | How |
| --- | --- | --- |
| `one horsepower` | Üks hobujõud<br>One horsepower | Stand on the road until he stops beside you and says good evening. |
| `tipped hat` | Müts maha<br>Hats off | Drive past the sleigh while it is moving, at 34 km/h at most. Above 54 km/h there is a remark instead, twice in an evening. |
| `cross on the road` | Rist tee peal<br>A cross on the road | After his second word Raudi refuses to go on: somebody whom only he can see stands 5 m ahead of him. The ruts are half of a cross already. Drive over them, across the road, 2 to 13 m in front of the horse and at more than 35 degrees to it. Kalju gives three more hints, one at a time. After a minute and a half the somebody gets bored and leaves, so that nobody is held up for a whole evening; drive 75 m away, and Raudi changes his mind at once. Neither counts as a cross, and he will refuse again another time you stop. One cross is enough for an evening, and after you have found this it happens only now and then. |
| `treat for raudi` | Krõmps!<br>Crunch! | While they stand beside you, open the boot and choose **Raudile** for an apple, a carrot or a gingerbread. He says thank you to anything else, and leaves it. |
| `horseshoe` | Raud ilma hobuseta<br>A shoe without a horse | Stop beside the horseshoe in the snowbank on the main road between the church and the forest (sample 480). It twinkles in the headlights and Muri points at it. It lies there from the first evening until somebody stops, and once found it is never lost again, not even by a new round. |
| `sepikoda` | Kuum või raske<br>Hot or heavy | Stop at the gate of the smithy (-4, 172) and choose **Astun sisse**. Open on every evening. |
| `raudi shod` | Neli ühesugust<br>Four of the same | Bring the horseshoe to Hilja and choose **Raudi hobuseraud**. Blow until the iron is orange or yellow (three or four times), take it to the anvil, and strike as many times as she taps, three rounds of it. The rest she does herself. Kalju and Raudi come in by themselves, wherever they are. |
| `white heat` | Küsijale: kunst<br>If anybody asks, it is art | Blow once more when the iron is yellow. It burns up in a shower of stars, and what is left hangs on the wall. |
| `at the reins` | Ohjad peos<br>Reins in hand | Once Raudi is shod, stand on the road until Kalju stops beside you, and hear out his offer and choose **Võta ohjad**. Not with a trailer on the hook, an errand or somebody in the car, in a borrowed bus, or while the somebody whom only Raudi sees is there. |
| `loose reins` | Isesõitev<br>Self-driving | Say "nõõ" once (a touch of the throttle) and then nothing for 120 m. He keeps to the road by himself. |
| `usual stop` | Raudi peatus<br>The usual stop | Drive him past the gate of the pub (Kõrtsi), within 5 m of it. He slows down in time and stands there for six and a half seconds, once in an evening, whatever you say. |
| `parcel by horse` | Kullerhobune<br>Courier on four legs | Deliver a parcel from the sleigh: stop at a gate as you would with the car. |

### The post (Post, 5)

The postman rides the whole evening: once round the main road, then along the western lane, about 3 km in a quarter of an hour. Wait for him and he stops beside the bonnet. The horn is answered with his bell, and he stops too. He is not out on the evening of the post, because then he is in bed. Drive at him and he dives into the snow; nobody gets hurt.

| Find | In the album | How |
| --- | --- | --- |
| `postman` | Postiljon nohus<br>The postman has a cold | Stop on the road ahead of him. He says who he is, and a little later what would help. |
| `bless you` | Üks tänulik nina<br>One grateful nose | He sneezes every 13–24 s. Say **Terviseks!** within 6 s and 18 m, with Enter or the button. |
| `cure` | Nina lahti<br>A clear nose | While he stands beside you, open the boot and choose **Postiljonile** for coffee, an egg, wool socks or a mandarin. Anything else only warms his heart. |
| `letter from 1987` | Kiri aastast 1987<br>A letter from 1987 | With a clear nose he finds a letter behind the lining of his bag and holds it up: from Uno to Õie. Stop at Vana. It may be another evening. |
| `answer` | Vastus on jah<br>The answer is yes | Take Õie's answer to Uno at Metsa. From the next evening on both have news of it at the door, and so has the postman. |

### Christmas customs (Jõulukombed, 9)

| Find | In the album | How |
| --- | --- | --- |
| `tahma-toomas` | Õlgedest mees ukse taga<br>A man of straw at the door | From the second evening on, after two deliveries, stop somewhere quiet: somebody made of straw gets into the back. He comes every evening until you have passed him on once and parked him once, and while the year turns; after that on one evening in three. Stop in a yard where no parcel is due, with the lights off, and choose **Vii Toomas ukse taha**. Press and hold (Enter, W, Space, or a finger on the picture) to tiptoe; let go as soon as the window lights up. S leads back to the car, and so does doing nothing for eight seconds. At fourteen houses, not where the owner is out or something is going on in the yard. |
| `two toomases` | Kaks Toomast, üks hingab<br>Two of them, one breathing | On the way to the door, walk on while somebody looks out. That house stays awake for the rest of the evening, and he stays in the car. |
| `back again` | Ta tuli tagasi<br>He came back | Leave him at a door and stay more than 75 m away. He moves on by himself to two more doors, after twelve seconds at each, and after two more deliveries or two and a half minutes he is in the back again. Twice an evening is the most. |
| `fourteen` | Neliteist, ja kõik vaatavad<br>Fourteen, and all of them staring | Once `tahma-toomas` is found, thirteen of them stand in the yard of Lõuna, and place 14 is free, on every evening to come. They come and go while you are more than 95 m away. With Tahma-Toomas in the back, his note read and no parcel due there, stop in Rein's drive or in front of the rows and choose **Pargi Toomas ära**; whoever stands on place 14 is told so. Nothing has to be held, holding hurries it. Two pancakes go onto the post. Walk away, look back: that is when it counts, or when one is called away after paying. From then on he is there every evening. |
| `skittles` | Kurnimäng<br>Skittles | Bring down a whole row of seven in Rein's car park before the first of them is up again. Along the fence one push at the end is enough, at 3 m/s or faster: each takes the next one with him. In the row by the house six are enough while place 14 is free. They get up by themselves after seven seconds, when nobody looks and the car is more than 6.5 m away. |
| `vorstipaine` | Kolm vorstipainet<br>Three sausage benders | From the second evening on, after the first delivery, Leida boils blood sausages over a fire in the yard of Kuuse. She is there every evening until you have brought her what she asks for, and she comes out while you are more than 125 m away. Stop in the yard, and choose **Toon ära**. Then stop in the yards of Kalju, Ants, Rein, Tiiu or Uno and choose **Küsin vorstipainet**: whoever has one lends it, and it lies on your car. Anybody else sends you on. After the second one somebody has left for the sausages already: there is a note on the door, and the third one leans beside it (**Võtan kaasa**). With three aboard go back to Leida. Not while you carry something for a neighbour, and while you look for it nobody hands you one of the four odd things (`errands`): the rack is full of sausage benders. Drive off as often as you like, nobody minds. Once you have it, Leida boils her sausages on about one evening in three and gives you a ring without asking for anything. |
| `no such thing` | Sellist asja ei ole<br>There is no such thing | Tell Leida so: before you set out (ask her **what** it is first), half way, or at the end. Everybody gets a ring of sausage for the boot, whatever they say. Whoever says so at the very beginning is asked again on another evening, because `vorstipaine` is still open. |
| `straight face` | Tõsine nägu<br>A straight face | Once `vorstipaine` is found, Leida sends the postman for it: every evening until you have one of these two, and after that when she boils her sausages, until you have both. He wears Tiiu's horse collar and has Ants's wheel rim on his carrier. Wait ahead of him, as for a letter. He asks for the sausage bender; whatever you answer, he looks at you. Do nothing for about 15 seconds: first he looks at you, then he notices that the dog will not look at him, then he believes you. |
| `caught it too` | Nüüd on see sul ka<br>Now you have it too | While he looks at you, choose **Pahvatan naerma**, or honk. Drive off instead, and it is neither of the two. Whatever you do, he stands at the pot in Kuuse once he is out of your sight and you are more than 75 m from it, and he has something to say about it. Nobody comes for four minutes: he rides on with his post. Leida gives you the ring as soon as he is there. |

### Special days (Tähtpäevad, 7)

They follow the real date. **Calendar** in *What shall we do tonight?* on the start screen picks one of them.

| Find | In the album | How |
| --- | --- | --- |
| `mardid` | Mardid<br>St Martin’s mummers | St Martin’s day (9–10 November): after the first delivery, stop beside the mummers in the lamplight. |
| `kadrid` | Kadrid<br>St Catherine’s mummers | St Catherine’s day (24–25 November): the same, dressed in white. |
| `näärisokk` | Näärisokk<br>The New Year goat | New Year (28 December – 6 January): stop beside the goat. |
| `poured luck` | Õnnevalamine<br>Poured luck | New Year: after the first delivery, and once nothing is on its way to her own house, stop beside Tiiu and her stove on the main road, say for whom she is to pour, and then what the shadow on the sheet is. Every answer is right, except the ladle. |
| `luck for three` | Õnne kolmele<br>Luck for three | The same, for you, for Muri and for the car. |
| `longest ride` | Pikk liug<br>A long slide | Shrovetide: stop beside Linda, tow her sledge, get up speed on a straight and let go of the rope (Enter, the button, or the horn). It takes 40 m. |
| `flag day` | Lipp vardasse<br>Flag day | Independence Day (24 February): honk near a house with its flag out. |

## Muri's list (106)

The list holds the **main** accomplishments, the album holds every one. What only stands in the album is under [Side accomplishments](#side-accomplishments-46).

In the pause menu, on 11 pages, and in the picture of the last house. The arrows turn the pages, and the menu opens on the page of the newest line. A tap on a line shows its hint. A line with several finds is done when all of them have turned up. Muri says a hint aloud after about two minutes of driving without any discovery.

Once every delivery of the evening is made, the end card and the road show how many lines are done, and the end card names three that are still open.

### Muri's ideas (Muri mõtted, 12)

| Line | Find |
| --- | --- |
| Make the pastor lose his temper. | `pastor` |
| Give somebody their boot back. | `returned boot` |
| Teach an animal to somersault. | `leap` |
| Let the village finish your tune. | `tune` |
| Hurry somebody out of the sauna. | `sauna` |
| Bake something on the lake. | `doughnut` |
| Cross the lake and wake nobody. | `ice road` |
| Meet the one who wears glasses. | `pike` |
| Take four odd things to the right doors. | `errands` |
| Build a helper out of junk. | `kratt` |
| Give the helper a job for life. | `counting` |
| Listen to those who never speak. | `gossip` |

### In the village (Külas, 12)

| Line | Find |
| --- | --- |
| Look in on all the neighbours. | `kuuse`, `kase`, `tamme`, `kauplus`, `saare`, `nurme`, `mae`, `poldu`, `kuur`, `oja`, `metsa`, `ranna`, `lounatalu`, `jarve`, `pihla`, `lepa`, `soo`, `kivi`, `ait`, `vana` |
| Give the church the first note. | `hymn` |
| Greet the quietest man in the village. | `snowman` |
| Share a silence at the bus stop. | `nod` |
| Break the silence at the bus stop. | `hello` |
| Find out what became of the bus. | `bus` |
| Wait for a bus, like everybody else. | `spare key` |
| Flag down a shop. | `shop van` |
| Buy the last one on the shelf. | `last kohuke` |
| Eat something sweet all by yourself. | `kohuke` |
| Share something sweet. | `shared kohuke` |
| Hear the weather out to the end. | `weather report` |

### Woods and ice (Metsas ja jääl, 11)

| Line | Find |
| --- | --- |
| Meet three careless pedestrians. | `deer`, `fox`, `hare` |
| Give way to the biggest one. | `moose` |
| Make somebody sit down in the road. | `moose sat` |
| Hear what the dog has to say. | `midnight` |
| Be paid with something warm. | `egg` |
| Ask the lake a question. | `echo` |
| Find out why Ants has three of everything. | `pisuhänd`, `dropped load`, `third of everything`, `only two` |
| Make a wish. | `langev täht` |
| See the sky dance. | `virmalised` |
| Drink tea in four quiet places. | `tea by the fields`, `tea by the church`, `tea by the lake`, `tea by the bog` |
| Meet somebody who lives in a well. | `nakk` |

### In the warm (Soojas, 10)

| Line | Find |
| --- | --- |
| Take a thirsty man to the pub. | `pastor ride`, `urmo` |
| Raise a glass with Urmo. | `beer` |
| Find out who the fool is. | `turakas` |
| Earn a seat on the bench. | `sauna bench` |
| Stand a round in the heat. | `sauna hens` |
| Be the last one sitting. | `last on the bench` |
| Live through a whole week. | `gingerbread evening`, `post evening`, `firewood evening`, `sauerkraut evening`, `spruce evening`, `sauna evening`, `singers evening` |
| Win or lose at everything there is. | `turakas`, `must notsu`, `usun ei usu` |
| Pay for everybody. | `round` |
| Overheat somebody else's sauna. | `boiling well` |

### At the village hall (Rahvamajas, 6)

| Line | Find |
| --- | --- |
| Win something. It is unavoidable. | `rahvamaja`, `raffle` |
| Win what nobody can carry. | `grand prize` |
| Whisper, and hear it said aloud. | `play` |
| Be the fourth of two couples. | `folk dance` |
| Hold eleven voices in one hand. | `twelfth voice` |
| Come first, like everybody else. | `quiz` |

### On the road (Teel, 11)

| Line | Find |
| --- | --- |
| Hold up the traffic, all of it. | `three sigulis`, `namesake`, `sleepwalker`, `night patrol`, `moose hunt`, `not a pram`, `two places`, `one seat` |
| Overhear two people being polite. | `at the door` |
| Get home before a neighbour does. | Any one of those below |
| Beat them all to the washing line. | `beat ants`, `beat sirje`, `beat heino`, `beat helgi`, `beat ranger`, `beat maie`, `beat rein`, `beat linda` |
| Drive every car the way it likes. | `tail first`, `rolls by itself`, `engine in front`, `granddad dances`, `folders stayed`, `accordion asleep`, `mushroom spot`, `no pulse`, `all thirteen`, `motorcade`, `said its name`, `no road`, `line 94`, `argues back`, `full load`, `basket flies`, `back in 1987`, `on two wheels` |
| Find five lost songs. | `fiddle tape`, `jaw harp tape`, `choir tape`, `disco tape`, `bagpipe tape` |
| Fill the garage. | `new mossu`, `new sapakas`, `new taatsun`, `new sirje`, `new simman`, `new metsis`, `new kärt`, `new mull`, `new esimees`, `new viuh`, `new kahlaja`, `new paasik`, `new jonnipunn` |
| See what only a horse can see. | `cross on the road` |
| Put the clink back into a horse. | `horseshoe`, `raudi shod` |
| Trade the car for one horsepower. | `at the reins` |
| Ignore a polite sign. | `stone carrier` |

### In the yards (Hoovis, 12)

| Line | Find |
| --- | --- |
| Find the one that is free. | `vacant` |
| Be polite to a hive. | `hive choir` |
| Make the washing dance. | `long johns` |
| Disturb three busy people. | `man in the kennel`, `one more jar`, `milk lorry` |
| Pull somebody out of a long argument. | `tractor` |
| Bring a grandmother her ski. | `one ski` |
| Open a door that opens upwards. | `yesterday` |
| Wake a big sleeper with ten litres. | `hot water` |
| Deliver what no boot can hold. | `milk delivered`, `potatoes` |
| Swap a bowl until it crows. | `right way up`, `good swap` |
| Hand over your bad mood. | `hat of gold` |
| Hang lights over a dark gate. | `gate lights` |

### Every little helps (Abiks ikka, 5)

| Line | Find |
| --- | --- |
| Give the village a memory. | `lanterns by the sign`, `snow hound`, `street lights`, `bird table`, `muri road`, `snow castle`, `lanterns by the lake`, `village swing` |
| Help an answer on its way. | `postman`, `cure`, `letter from 1987`, `answer` |
| Give something away. | `present` |
| Get a cat the supper it ordered. | `burbot` |
| Leave a light on for somebody. | `own lantern` |

### Deep in the woods (Sügaval metsas, 12)

| Line | Find |
| --- | --- |
| Wake somebody who looks like a tree. | `hiievana` |
| Hang a wish on a branch. | `ribbon` |
| Be walked home. Do not ask by whom. | `seen home` |
| Help somebody turn over in his sleep. | `bear` |
| Feed two guests with no manners. | `hare supper`, `fox supper` |
| Find out where three trees are going. | `walking trees` |
| Read what is written in the snow. | `lynx tracks` |
| Find out who wrote it. | `lynx` |
| Pick something red in the snow. | `bog berries` |
| Get back what somebody else lost. | `bog gives back` |
| Dance where there is no floor. | `bog ball` |
| Get lost on a road you know. | `eksitaja` |

### At Christmas (Jõuluajal, 8)

| Line | Find |
| --- | --- |
| Leave something on a windowsill. | `slipper` |
| Work an elf's whole night shift. | `elf` |
| Finish somebody's poem. | `santa` |
| Give Santa an evening off. | `santa in the sauna` |
| Show Santa where the locals sit. | `santa at the pub` |
| Pass on a man made of straw. | `tahma-toomas` |
| Fill Rein's car park. | `fourteen` |
| Help somebody bend a sausage. | `vorstipaine` |

### Wonders and feasts (Imed ja pühad, 7)

| Line | Find |
| --- | --- |
| Spoil somebody's sums. | `lost count` |
| Answer a beggar in a fur coat. | `mardid` |
| Answer a beggar dressed in white. | `kadrid` |
| Make peace with a goat. | `näärisokk` |
| Have your luck poured. | `poured luck` |
| Send a sledge much too far. | `longest ride` |
| Salute the flag. | `flag day` |

### Side accomplishments (46)

These are in the album only, each for a reason. The check `docs` fails when a find is neither on the list nor here.

| Find | Why it is not on the list |
| --- | --- |
| `kirik` | The first step to `pastor` |
| `boot` | The first step to `returned boot` |
| `three cones` | One of the answers to a present, and only luck brings it |
| `sparkler` | Bought and lit, nothing more |
| `every gate` | The long way on from `gate lights`: eighteen times three euros is nobody's duty |
| `koera karv` | One of the drinks |
| `own present` | One of the ways on from `raffle`, and only luck brings it |
| `prompter did it` | One of the endings of `play` |
| `every ending` | The long way on from `play` |
| `solo clap` | A mishap in the middle of `folk dance`, and the best one there is |
| `encore` | One of the ways on from `folk dance` |
| `held note` | What happens on the way to `twelfth voice` to whoever does not let go |
| `protest` | One of the ways on from `quiz`, and Rein all but asks for it |
| `know-all` | A quiz that went well. A line on the list would make it a test. |
| `sour cream` | One of the answers to a present, and Milvi all but says whom it is for |
| `rooster` | One of the answers to a present. A notice at the village hall gives it away. |
| `queasy` | A mishap |
| `one horsepower` | The first step to `cross on the road` |
| `tipped hat` | Good manners, and it happens by itself |
| `treat for raudi` | One of the answers to a present |
| `sepikoda` | The first step to `raudi shod` |
| `white heat` | A mishap, and a pretty one |
| `loose reins` | The way on from `at the reins`, for whoever does nothing |
| `usual stop` | The way on from `at the reins`, and Raudi's idea |
| `parcel by horse` | The way on from `at the reins` |
| `bless you` | Good manners, and the way to `cure` leads past it |
| `grove` | The first step to `hiievana` |
| `hobbled` | An old custom that only luck or a history lesson brings back |
| `grove snow` | A mishap |
| `said the word` | A mishap: manners say the opposite |
| `polite bear` | A second honk at somebody who sleeps is nothing to recommend |
| `shoelace` | The first step to `walking trees` |
| `quaking bog` | It happens to everybody who drives there |
| `both boots` | The way on from `bog gives back`, for those who know who hops |
| `old thirst` | The way on from `bog gives back`, and it takes a passenger |
| `bog lights` | The first step to `bog ball` |
| `rowed bog` | What happens anyway after `bog ball`, if you stay |
| `luck for three` | The way on from `poured luck`, and she asks by herself who is next |
| `on its side` | A mishap, and sooner or later it happens to everybody in that van |
| `both legs` | One honk in a place where everybody honks, and Muri may do it for you |
| `early cock` | The way on from `stone carrier`: one honk, and only for those who think of it in time |
| `car in the sauna` | What happens anyway after `boiling well`, if you stay |
| `two toomases` | A mishap on the way to `tahma-toomas`, and a pretty one |
| `back again` | What happens anyway after `tahma-toomas`, if you drive on |
| `skittles` | A mishap with a car, or a little mischief: one push is enough |
| `no such thing` | The other answer in the story of `vorstipaine` |
| `straight face` | What comes after `vorstipaine`, for whoever waits for the postman. Doing nothing is enough |
| `caught it too` | The other way out of the same look |

### What the car can wear (15)

Every few lines somebody in the village gives the car something. **Dress the car** in the pause menu, or **O**, opens its wardrobe. Two pieces that need the same place are never worn together: putting one on takes the other off. A new piece is put on at once if its place is free.

| Lines done | Piece | Place it takes |
| --- | --- | --- |
| 3 | Knitted cover | Bonnet |
| 6 | Antlers and a red nose | Roof and grille |
| 9 | Paint: every car in its own set of colours. Press again for the next tin. | Skin |
| 12 | Golden pike | Nose |
| 15 | Spruce wreath | Grille |
| 18 | Fairy lights | Under the roof |
| 22 | Trailer with potatoes | Hitch |
| 26 | Skirt stripes | Skin |
| 30 | Spoiler, once a garden bench | Tail |
| 34 | Trailer with a pig | Hitch |
| 38 | Blue, black and white | Skin |
| 42 | Trailer with a spinning wheel, which turns as you drive | Hitch |
| 46 | Mitten pattern | Skin and bonnet |
| 50 | Trailer with a barrel sauna, which steams as you go | Hitch |
| 58 | Gold | Skin |

What rides on the trailer answers every other honk. How it drives: [CARS.md](CARS.md#the-trailer).

To test them: `harmakyla.outfit.earn(58)`, then press O. The next line that gets done, or a reload, puts the true number back.

## Cars (18)

In **Garage**, from the pause menu, and from the start screen once there is a choice. A car that has not been earned stands under a sheet with its hint.

| Car | `drive(…)` | Earned by | Driven wheels |
| --- | --- | --- | --- |
| Siguli | `punane` | Yours from the start | Rear |
| Mossu | `mossu` | One finished evening | Rear |
| Sapakas | `sapakas` | `pastor ride` | Rear, engine in the back |
| Taatsun | `taatsun` | `bus` | Rear |
| Sirje | `sirje` | `turakas` | Rear |
| Simmanibuss | `simman` | `singers evening` | Front |
| Metsis | `metsis` | `moose` | All four |
| KÄRT | `kärt` | Eight lines of Muri’s list | Front |
| Mull | `mull` | `beat maie` | Rear, close together |
| Esimees | `esimees` | `beat rein` | Rear |
| Viuh | `viuh` | `beat linda` | Rear |
| Kahlaja | `kahlaja` | `burbot` | All four, on balloons |
| Paasik | `paasik` | `spare key` | Rear |
| Jonnipunn | `jonnipunn` | `tractor` | Rear, on tall wheels |
| Kolhoosnik | `kolhoosnik` | `hot water` | Rear, twin tyres |
| Külgkorv | `külgkorv` | `one ski` | Rear, the only one; the third wheel only runs along |
| Eilne | `eilne` | `yesterday` | Rear, with the engine behind it |
| Kolmas ratas | `kolmas` | `good swap` | Rear; the third wheel is in front, alone |

To test the garage itself, play the deed with `find`, or set the storage (`harmakyla-rounds`, `harmakyla-todo`) and reload.

## What stays from one evening to the next

| What | How it changes | Stored as `harmakyla-…` |
| --- | --- | --- |
| Money | Tips for deliveries. None after a broken mailbox, fence, hedge or apple tree, more for soup that arrived hot. | `purse` |
| Things in the boot | Tips, the shop, the van, the well, the card table. | `purse` |
| Your snow lanterns | Built with a candle, ten at most. | `lanterns` |
| Lights over the gates | One string of lights each, 18 gates. | `gates` |
| Rounds you paid for | Marks on the plate behind the bar. | `pub` |
| The pub is open | The pastor got his lift. | `pub` |
| The sauna is open | Kaja got her firewood. | `sauna` |
| Swaps for Rehepapp | Who has swapped, and whether he still has your bad mood. | `swaps` |
| How often the giant has come | After the second and the third time he says something else. | `giant` |
| The bus runs | Arvo found his bus. | `bus` |
| The kratt | Stays built, and stays at his job. | `kratt` |
| What you told Urmo about your age | Asked once, before the first drink. | `pub` |
| What the car wears | See [the wardrobe](#what-the-car-can-wear-15). | `extras`, `paints`, `outfit-lines` |
| Best times | One for each evening. | `best`, `best-post`, `best-firewood`, `best-sauerkraut`, `best-spruce`, `best-sauna`, `best-singers` |
| Records | Doughnuts in a row, longest slide. | `doughnuts`, `longest-ride` |
