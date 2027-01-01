# Architecture

Plain ES modules in `js/`, one stylesheet in `css/game.css`, the page and its menus in `index.html`. Three.js 0.187.0 comes from jsDelivr through the import map in `index.html`. There is no build step, no framework, and there are no models, textures or sounds in files: everything is generated when the game loads.

## From start to frame

`js/main.js` holds one `Application`, which is also `globalThis.harmakyla`. That makes every part reachable from the browser console and from the tests.

1. **`load()`** builds noise textures, terrain, the car, houses and props, the keepsakes, the forest, the light textures and the baked shadows. Then it creates physics, sound, wildlife, the game and all the stories.
2. **`advance(dt)`** moves the world. Physics runs in fixed steps of 1/120 s and is blended for drawing. After that come the camera, particles, animals, the game and, outside the start screen, every story.
3. **`render()`** draws tracks, shadows, terrain and tree detail, and passes the picture through `PostPipeline`.

While somebody is indoors (pub, sauna, garage), the village stands still and only `advanceIndoors` runs.

## Rules that are easy to break

- **Lamps cannot be added later.** Lights are baked into textures during `load()`. Whatever may shine one day is registered up front and switched by its light group (`js/lighting.js`).
- **Village materials** come from `villageMaterial` or `makeMaterials`. An ordinary Three.js material gets neither the lamps nor the fog of the village.
- **Things that stand still** go through a `Kit` (`js/kit.js`), which merges geometry by material and area. Whatever moves or appears later is an object of its own.
- **What few players look at is built when they do.** A cabin comes into being the first time somebody sits in that driver's seat (`CarModel.cockpit`), and costs nothing before.
- **The mirrors cost a second picture.** `js/rearView.js` draws the scene behind the car once for all of them, small, and only every second or third frame (`mirrorEvery` in `main.js`), and only while somebody sits in the driver's seat. Trees keep a list for each camera: whatever draws the scene from another place needs `trees.withMirroredTrees` or its like.
- **Heavy hidden models** belong in the list for `compileHidden([...])` in `main.js`. Otherwise the game stutters when they first appear.
- **Whatever looks solid is an obstacle** (`js/colliders.js`). Whatever takes up room registers a clearing in `js/layout.js`, so that no tree grows there.
- **One person speaks at a time.** Check `game.isTalking` before `game.say(estonian, english, seconds)`, and `choice.isOpen` before `choice.ask(options, callback)`, which takes up to four options.
- **Storage may be missing.** Use `recall` and `remember` from `js/storage.js`, and expect junk in what comes back.
- **Shaders run on phones.** No division by zero, no `pow` of a negative number, no `normalize` of a zero vector: one bad pixel spreads through the bloom. The check `broken-pixels` looks for them.
- **What lies over the road on a phone asks how much room there is.** `--clear-left` and `--clear-right` in `css/game.css` say where the thumbs' controls end, for either thumb, and `--chart` how wide the small map is. A new panel uses them instead of numbers of its own. The check `small-screen` puts everything on the screen at once on eight sizes.
- **The player is where `physics` is,** in the car as well as in Kalju's sleigh. Whatever needs somebody behind the wheel (a chat through the window, a race, the boot, a button) asks `village.isAtTheWheel`, which is false while Muri drives, on foot, and at the reins. There `physics` is only told the place of the sleigh (`atTheReins.arrive`, `drive`): what anybody else writes to it is overwritten in the next frame. Whoever wants the road or the car for a story asks `game.isRoadTaken` or `game.isByHorse` first.
- **Time comes from `dt`,** never from the wall clock. Otherwise pausing and the tests break.
- **`sw.js` serves the installed game offline.** New kinds of files outside `js`, `css` and `icons` must be added to `.github/make-site.sh`.

## Stories

A story is anything that can happen in the village. It is a class that takes `(scene, village)` or `(village)`, sits in `this.stories` in `main.js`, and has:

| Member | Purpose |
| --- | --- |
| `update(dt, headlights)` | Called every frame while driving |
| `reset()` | A new round |
| `save()`, `restore(saved)` | The unfinished round in the storage |
| `hearHorn()` | Optional: the driver honked |
| `deed` | Optional: one friendly thing to do here and now, `{ says: [estonian, english], does() }`, or `null`. The first story that has one gets the button and the Enter key (`js/deeds.js`). The horn is for noise. |
| `hit(impact)` | Optional: the car ran into something |
| `attraction` | Optional: a point the camera turns to while the car stands still |
| `spectacle` | Optional: things Muri looks at |
| `isAboard` | Optional: somebody sits in the back, so nobody else can get in |
| `isWithin(reach, x, z)` | Optional: keeps others from standing in the same place |

Two base classes save work:

- **`RoadsideScene`** (`js/roadsides.js`): somebody who waits under a street lamp until the car stops. The state is the name of the method called each frame: `away`, `waiting`, `content`, `done`, and your own. You write `greet()` and `perform(dt)`. Used by the pastor, the mummers, the goat, the sledge and the pouring of luck. `placesByRoad(room)` finds a place for whoever brings a light along.
- **`Venue`** (`js/venue.js`): a house you can walk into. It walks the hero and Muri to its `doorstep`, `{ middle, wayFrom(at), heightAt(at), isNear(at), open(), close() }`; one that `standsOpen` is never opened. It asks whoever stops within `hearsWithin` metres of the gate or the door. A `doorstep` may have a `filmedFrom` for the walk in, if something stands in front of it. You write `standsAtDoor()`, `openDoor(pause)`, `arrive(room)`, `leave()` and `press(code)`. Used by the pub, the sauna, the village hall and the smithy. To talk: `tell(lines, onEnd)`, `pose(by, line, answers)` for a question, `remark(by, line)` for something that stays in sight, and `ask(answers)`, which opens the buttons without stopping a talk that is going on. `talk.interject(line)` lets somebody cut in.

## How to add things

Whatever is drawn or worked out in every frame follows [PERFORMANCE.md](PERFORMANCE.md#building-something-new).

**Every new find** needs all of these. The checks `docs` and `accomplishments-1` or `-2` fail when one is missing:

1. `surprises.found.add('<find>')` where it happens
2. A caption in `js/albumPages.js`
3. A play in `tests/shortcuts.js`
4. A row in [ACCOMPLISHMENTS.md](ACCOMPLISHMENTS.md), and a mention in [VILLAGE.md](VILLAGE.md) next to the person or place it belongs to

| To add | Change |
| --- | --- |
| An evening | An entry in `EVENINGS` (`js/evenings.js`), its load in `js/roofLoad.js`. If people ride along instead, a `party` that extends `Carpool` (`js/carpool.js`). |
| Somebody who comes unasked | An entry in `VISITORS` (`js/modes.js`): which switch keeps them away, after how many evenings a newcomer meets them, and what there is to find with them. The story asks `mode.brings('<name>')` before it sends them out, and `game.progress` how far the night has come. With `roams` they leave at once when they are switched off, and `save()` and `restore()` bring them back as they were. |
| A kind of evening | An entry in `MODES` (`js/modes.js`): its name, a line about it, and what is `on` |
| Something the car can wear | An entry in `PIECES` (`js/outfit.js`) with the places it `takes`, and its look in `js/carExtras.js` or `js/carCoats.js`. Two pieces that take the same place exclude each other, without further code. |
| A load for the trailer | An entry in `LOADS` (`js/trailerLoads.js`), and a piece of the same name that takes the `hitch` |
| A security question | An entry in `QUESTIONS` (`js/ageCheck.js`), the right answer first |
| A place on the big map | `js/villagePlaces.js`, with the finds that can turn up there. `DRAWN_ASIDE` moves a sign that would sit on a road or on another one |
| A special day | An entry in `HOLIDAYS` (`js/calendar.js`), an option in `#calendar` in `index.html` |
| A lasting mark on the village | An entry in `KEEPSAKES` (`js/keepsakes.js`), and raise `KEEPSAKES` in `js/lighting.js` |
| Something to find | `surprises.found.add('name')`, a caption in `js/albumPages.js`, its place in `js/villagePlaces.js` or `js/villageMap.js`, a play in `tests/shortcuts.js`. Then its type: [main or side](../AGENTS.md#every-accomplishment-gets-its-place). |
| A line on Muri's list | For a main accomplishment. An entry in `TODO_PAGES` (`js/todoPages.js`) with its clue and its hint. A page has room for twelve. |
| A car | An object in a `car*.js`, listed in `js/cars.js`. What it would like to do once: `js/ownWayPictures.js` and `js/ownWays.js`. Take the one most like it as a pattern: it needs everything Mossu has, from `id` and `key` to `shape` and `fit`. [CARS.md](CARS.md) tells what each figure does. The check `car-dynamics` measures them. |
| A radio station or cassette | `STATIONS` in `js/stations.js`, `TAPES` and the tunes in `js/tunes.js`; `js/cassettes.js` decides where a cassette lies |
| Something from the well | `GIFTS` or `CALLS` in `js/wellTalk.js` |
| Something for the boot | An entry in `THINGS` (`js/things.js`): words, price, and its `uses`. Its look in `MODELS` (`js/thingModels.js`), its place in `js/bootRoom.js`, and if Maire sells it, `FOR_SALE` and its tray in `js/shopRoom.js`. |
| Somebody who takes a present | An entry in `NEIGHBOURS` (`js/gifts.js`), with what they give back and what they have a special answer for |
| A drink in the pub | An entry in `DRINKS` (`js/drinks.js`): strength, price, words, how it looks and which vessel of `js/vessels.js` it stands in. Its mat takes an emblem from `EMBLEMS` in `js/beerMats.js`. |
| A tale in the pub | `TALES` in `js/pubTales.js` |
| Something a house shouts | `js/surprises.js` for a visit, `js/horn.js` for a honk |
| Something that can be knocked over | `breakable(...)` from `js/colliders.js` where it is built if it goes to pieces, `addBreakable(...)` with a `Toppling` if it falls over whole. How much it takes is in `js/strengths.js`; add what is said about it to `OUTCRIES` in `js/breakables.js`. What it is made of, if not of painted wood or metal, and how far its bits fly is in `COMES_APART` in `js/shattering.js`. If it leans on a wall, say so with `backedBy`. If something solid stands behind it, add that as usual: what gives way is met first. |
| Something in somebody's yard | An entry in `YARDS` (`js/yards.js`): what builds it, and how far right of the house and out towards the road it stands |
| Something in a yard that answers | Besides the entry in `YARDS`: its builder returns where it is and what of it can move. Then a class in `ANSWERS` (`js/yardAnswers.js`) with `hearHorn(spot)`, `update(dt, near, stoodFor)`, `attraction` and `reset()`, and, if it needs them, `seeLamps(spot)` and `deedAt(spot)` |
| Something that can be pushed about | An entry in `KINDS` (`js/looseThings.js`) with its weight, and its place |
| The inside of a car | An entry in `COCKPITS` (`js/cockpits.js`): finishes, wheel, seats, and `fit(cabin)` for the dashboard |
| Somebody else who rides along | A host for `js/queasy.js`, in its `hosts`: `isAboard`, `isUnwell`, `feelSick()`, `patient`, `stand(x, z, heading)`, `voice`, `regret` and `feelBetter()`. Otherwise doughnuts leave them cold. |
| Something Muri does in his seat | A pose in `js/passenger.js`, and in `PASTIMES` when it is a habit |
| Somebody else who drives | An entry in `js/drivers.js` with a home, a car, errands and lines, and its find. Errands lead only to houses with a drive. Whoever is at home there needs an entry in `js/hosts.js`, with a welcome for each visitor and a goodbye; without one the visitor lets themselves in. A line can name how it is said (`'eyes shut'`). |
| A lamp or a shadow for something that moves | `limelight.askForLamp` and `askForShadow`, every frame. The nearest one gets it, so it must also look right without. Whoever throws the shadow is made of materials with `isVan`, or stands in the dark of their own shadow. |
| Something that changes places while nobody looks | `indoors.behindCurtain(words, rearrange)`: the curtain falls, the words stand on it, and `rearrange` runs behind it |
| A setting | An entry in `SETTINGS` (`js/settings.js`) with a line for itself and for every value, and `settings.offer('<id>', apply)` where it has its effect. With `restarts` it waits for Done, and the sheet says so |
| A menu | List it in `menus()` in `main.js`, so that the keyboard works in it |

## Where things are

| Area | Modules |
| --- | --- |
| Start, page, input | `main`, `controls` (touch, tilt), `glance` (dragging the scene to look aside), `menuKeys`, `deeds` (the friendly key), `phone`, `install`, `storage`, `version`, `changelog`, `tour`, `views`, `util` |
| The round | `game` (deliveries, speech, chase camera), `evenings`, `modes` (what kind of evening it is, and who comes), `eveningSheet` (where the player picks it), `settings` (everything that can be set, with its explanation), `sheet` (what the two have in common), `roofLoad`, `carpool` (neighbours who ride along), `choir`, `saunaGoers`, `weather`, `tips`, `purse`, `news` |
| Land | `layout` (houses, roads, lake, wells: the map), `terrain`, `textures`, `trees` (which stand where), `plantMesh` (how a plant is put together), `gardenPlants` (hedge, lilac and apple trees), `treeDetail`, `vegetationAtlas`, `snowDebris` |
| Buildings and things | `kit`, `buildings`, `houseParts` (windows, roofs, signs and icicles, shared by all who build a house), `smithyHouse` (the smithy from outside, and what one sees through its gate, with the light of the fire painted on), `props`, `coachwork`, `partMesh`, `contactShadows` (the soft dark under whatever stands on the snow: tyres, hooves, runners), `colliders`, `breakables`, `strengths` (how much each thing takes), `shattering` (what goes to pieces), `firewood` (a stack that rolls apart), `yards` (what stands in whose yard: a table, and a builder for each thing), `fieldstone`, `gardenSwing`, `toppling` (what falls over), `wires` (they hang, snap and lie on the snow), `looseThings`, `lostThings` (a thing that is picked up by stopping beside it; `SnowbankFind` is one that lies in a snowbank by the road and twinkles), `restPlaces`, `keepsakes`, `iceHole` |
| Map | `chart` (the small one: the whole village, or what is near the car, by `--metres` in `css/game.css`), `villageMap` (the big one), `villagePlaces`, `wayfinder` (the picked place the arrow points to) |
| Light and picture | `lighting`, `bakedShadows`, `sky`, `nightSky`, `post`, `flare`, `particles`, `resolution`, `pacing`, `places`, `sightlines` with its record `sightlinesRecord`, `forgetting`, `keptOnce`, `detail` (fewer triangles for what looks small), `tailor` (who gets their shape when), `frameMeter` |
| The car | `carPhysics`, `carDynamics`, `tipping` (whether all wheels stay on the ground, and how a car gets up again), `onItsSide` (what is said about it, and from where one sees it), `carModel`, `carShape`, `carBody`, `carFittings`, `carWheels`, `carMaterials`, `carVolume`, `windscreen` (snow on the glass), `wipers`, `stance` (where the wheels stand), `backSeat`, `cargo`; one car or two each in `carSiguli`, `carSedans`, `carEighties`, `carBandVan`, `carMetsis`, `carEsimees`, `carMull`, `carViuh`, `carKahlaja`, `carPaasik`, `carJonnipunn`, `carKulgkorv`, `carEilne`, `carKolmas`; `bubbleShape` and `bubbleCoach` (the egg of Mull and its door), `racerShape` and `racerCoach` (the wedge of Viuh, its engine and its wing), `waderShape` and `waderCoach` (the boat of Kahlaja and all that is tied to it), `sidecarShape` and `sidecarCoach` (the machine of Külgkorv and its basket), `carpentry` (wood, rods and how parts are put in place, for the tractor and the boat), `skinPanes` (panes and frames in a body with one skin all the way round, for the bubble and the bus); `vehicleModel` (any of them with somebody else at the wheel); `carOffer` (somebody gives theirs away: drive off in it, or have it brought to the garage); `cutMetal` (a door is cut out of finished metal, sheet by sheet), `roofDoors` (two of them that go up, shared by nobody yet); `cars` lists them |
| Driver's seat | `driversSeat` (when it is shown), `cockpit`, `cockpits` (one entry for each car), `cockpitRoom`, `cockpitTrim`, `cockpitGauges` (dials), `cockpitTractor`, `cockpitMull`, `cockpitEsimees`, `cockpitViuh`, `cockpitKahlaja`, `cockpitKulgkorv`, `cockpitEilne`, `cockpitKolmas`, `cockpitArms`, `rearView` (what every mirror shows, also the ones on the doors), `cockpitNewspaper`, `instruments`, `gearbox` |
| What the car wears | `outfit` (what is earned and worn), `dressing` (the wardrobe), `carExtras`, `carOrnaments`, `carCoats`, `mittenPattern`, `trailer` (how it looks), `towing` (where anything on the hook goes, and what it gets caught on), `trailerLoads` |
| Garage | `garage` (what is earned), `garageVisit`, `garageRoom`, `dustSheet`, `kartTalk`, `ownWays` (what each car would like to do once, and how it is measured), `ownWayPictures` (its hints, and the captions of the cars) |
| People | `sculpt` (soft shapes), `villager`, `wardrobe`, `shawl`, `portraits`, `occupants`, `driverFigure` (whoever sits behind glass and holds a wheel), `rider` (whoever sits out in the open and holds a handlebar), `steeringGrips` (where the hands go on either), `limb` (an arm or a leg of two joints that reaches for something), `guest`, `company`, `talk`, `choice`, `poems`, `stroll` (the walk from the car to a door, and back, if one only looks in), `way` |
| Muri | `muri` (his body in the seat), `passenger` (what he does there), `chauffeur`, `roadMovie`, `roadSense` (which road one is on and where it goes, for whoever keeps to it by themselves: Muri, the film on the title screen and Raudi), `fur`, `hints`, `midnight` |
| Animals | `wildlife`, `animals`, `moose`, `lynx`, `pike`, `cat`, `burbot` |
| Folklore | `kratt`, `krattModel`, `pisuhand` (the story: one method for each way it flies), `pisuhandModel` (the bundle of soot, and a ribbon of fire that follows the way it came), `skyfall` (whatever it lets go of, in one instanced mesh), `eksitaja`, `wells`, `wellTalk`, `slippers`, `santa`, `calendar`, `mummers`, `goat`, `pouringLuck` (what Tiiu does when), `fortuneCorner` (she, the stove and the sheet), `fortunes` (the shapes and what they mean), `sledgeRide`, `flagDay` |
| The grove | `oldOak` (trunk, hollow, limbs and twigs), `grove` (the clearing: oak, stone, ribbons, candle, and the snow that comes down), `hiievana` (the old man, his staff and his lantern), `groveStory` (who comes when, and what the wishes bring), `groveWords` |
| Forest folk | `greyOne` (the wolf: when he comes, how he runs beside the car, and the eyes), `bearDen` (the heap of snow, the hole, nose, paw and sign), `sleeper` (what the bear does when somebody honks), `walkingTrees` (three spruces who move on while nobody looks), `forestWords` |
| The bog | `bogLand` (the shape of the land and its pools, as plain figures), `bog` (the frozen pools, pines, tower, boardwalk, fence and sign), `quake` (the rings that run through the moss: one set of uniforms for the snow, the pools and the pines), `openWater` (bubbles and steam), `cranberries` (the tussock), `snowShape` (a round patch of snow on any slope, without a visible rim), `bogStory` (swaying, digging and what the water gives back), `bogWords` |
| The ball on the bog | `bogBall` (the story: one method for each state, from *quiet* to *rows*), `bogLights` (the will-o'-the-wisps), `lightBridge` (planks, rails and the light behind them, all additive), `ovenForks` (seven dancers; each figure of the dance is a function of the beat), `bogKing` |
| Village life | `surprises`, `horn`, `errands`, `sauna`, `bather`, `snowman`, `doughnuts`, `queasy` (who has had too many of them), `iceRoad`, `quietStops`, `nightShop`, `shopVan`, `vanModel`, `roadsides`, `traffic` (how the bus and the shop van keep to their lane on the main road; the neighbours' cars are `villageTraffic`) |
| Neighbours who drive | `drivers` (who, in what, how fast, to whom, and their lines), `villageTraffic` (when they set off, where they stop, what they say), `traveller` (how one of them gets from yard to yard: a car without a look; its `manner` says how fast, how hard on the brakes and how close), `neighbourCar` (how it looks and sounds), `atWheel` (puts somebody behind the wheel of any car, as seen from outside, or into the basket of a motorcycle), `roadNet` (the way from gate to gate), `standing` (a car on uneven ground), `limelight` (who gets the one spare lamp and the one spare shadow) |
| Races | `rivals` (who can be raced, how keen they are, and their lines), `races` (the whole story: the dare, the bark, the finish), `raceEvening` (one race after the other, for whoever wants nothing else), `raceCourse` (where the line goes, and how far round somebody is), `racing` (how a rival drives: from the figures of their car, and how much of it they use), `washingLine` (what hangs over the road), `raceSign` (who is ahead) |
| From the car to the warm room | `visitor` (what a neighbour does on foot, as scripts: get out, walk, knock, greet, go in, and all of it back), `hosts` (who opens, what they wear and say), `boarding` (getting out of the driver's seat, a film that also runs backwards), `carDoor` (cuts the driver's door out of a finished car body, a sheet per frame; Mull's front opens by itself), `doorway` (a way in that always stands open), `frontDoor` (a leaf that swings, the way round the house, the steps; the pastor uses the pub's), `hallway` (the room behind a door: drawn into a hole made with the stencil, so no wall has to be opened; `lined` says whether it is a home, a log house or the stairwell of the flats) |
| The boot and the shop's hatch | `things` (what there is, what it costs, what can be done with it), `thingModels` (how each one looks), `browsing` (going through them one by one, shared by both places), `thingsCard` (the card with the buttons), `showroom` (what both rooms share), `bootVisit`, `bootRoom`, `shopVisit`, `shopRoom`, `lamplight` (the light of one lamp) |
| What comes out of the boot | `gifts` (who takes a present, and what they say), `snowSupper` (a table for a hare or a fox), `snowLanterns`, `sparklerRide`, `snowySpot` (a free patch of snow beside the road), `gateLights` (spruces and lights over a gate, which wait out of sight from the start), `stringLights` (bulbs along a line, shared with the delivery trees) |
| The trader and his swaps | `kustasShop` (the story, from the bowl to the van), `kustasWords`, `shopOnItsSide` (the van by the road, Kusta, and his goods; from across a field only its large pieces are drawn), `bowls` (clay, glazed), `rooster` (a hen's body with everything a hen has not), `kicksled` |
| Bus | `busStop`, `busRide`, `bus` (Arvo's rounds), `busModel` (his bus), `busShape`, `busSkin`, `busCoach` (the metal, shared with Paasik), `busPeople`, `borrowedBus` (who rides along when you drive it), `lostBus`, `snowdrift` |
| Postman | `bicycle` (the machine: it rolls, steers and shines), `cyclist` (rider and bicycle together: riding, pushing, standing and lying are points in space, blended, and every arm and leg reaches for them), `postman` (his round, whom he stops for, the cold, the letter), `postmanWords` (his lines, and what a blocked nose makes of them), `stormLantern` (the lantern he shares with Jaan) |
| Kalju's horse | `horse` (Raudi: sculpted, furry, with two gaits; every hoof stays where it stands while the body goes over it), `sleigh`, `horseAndSleigh` (both of them, bow, shafts and reins, and Kalju with his hat), `kaljusRide` (his round, whom he stops for, and what the horse sees), `kaljuWords`, `snowDevil` (whoever that is), `atTheReins` (the player drives: who sits where, what the keys mean, and every way back), `horseDriving` (how a horse in front of a sleigh goes: the counterpart of `carPhysics`), `muriAlongside` (Muri on foot beside the sleigh), `reinsWords`, `slowTraveller` (what he shares with the postman: keeping to the edge, going round things, stopping beside a car that waits) |
| Tractor | `tractorShape`, `tractorCoach` (the metal and the boards), `jaansTractor` (Jaan and his tractor, in the yard and on the pole), `tractorChore` (how it gets started, and who gets it) |
| The yards answer | `yardAnswers` (the story: which thing the car stands at, and who answers for it), `yardWords` (every line), `outhouses` (the hearts, the roll call), `outhouseVisit` (the walk to the free one, and the talk through the boards), `hiveChoir`, `frozenWashing` (the swing, the rhythm and the polka), `kennels`, `cellars`, `milkStand`; `looseBit` (a part of something that stands still, which moves for a while and then becomes part of it again), `glowSpots` (many small lights of one shape in one draw call) |
| A ski for Leena | `oneSki` (the story: who says what, and where the ski is), `grannyLeena` (she and her machine beside the sauna), `snowFort` (the walls, the flag and the three behind them), `loneSki` (the ski itself, which three places share), `lanternLight` (what a storm lantern gives to whoever sits beside it, shared with Mall) |
| Yesterday's car | `yesterdaysCar` (the story: what Õie says, the three tugs and the hen), `waitingCar` (the car in her yard and she beside it with a broom), `wheelDrifts` (snow against wheels that have not turned, shared with Leena), `broom` (shared with Maire), `backIn1987` (what happens at 88 km/h), `villageTime` (the time by which every clock goes, right or wrong), `churchClock` (three dials on the tower, drawn in one go; the shader turns the hands) |
| Ice fishing | `iceFishing` (when Mall goes, what she says, what bites, who gets the boat), `anglersCamp` (she, the cat, the hole and the boat, and how they move) |
| Rooms | `venue`, `indoors`, `interior` |
| Pub | `pastor`, `pub`, `ageCheck`, `pubRoom`, `pubCompany`, `pubPeople`, `pubTales`, `drinks` (what there is, and how strong), `drinksMenu`, `drinkPictures`, `beerMats`, `vessels` (the shapes, shared by the pictures and the glasses), `beer` (the glass and the mat on the bar), `tankard`, `tipsy` |
| Card table | The rules, which know nothing of the screen: `deck`, `turakas`, `blackPig`, `bluff`. The evening: `cardGame` (what all games share: dealing, waiting for you, remarks) with `turakasGame`, `pigGame` and `bluffGame`. What is seen: `cardTable` (where the cards lie), `playingCards`, `cardHand` and `cardRow` (on the screen), `cardFaces`. What is said: `cardTalk`, `cardNames`, `cardTells` (what gives somebody away). A new game is its rules, a subclass of `CardGame` and an entry in `GAMES` and `PLAYED_BY` |
| Village hall | `hall` (who is there tonight, and what there is to do: its `programme` is a list, and whatever comes to the hall later joins it with a `name`, `answer`, `arrive(room)`, `leave()`, `reset()`, `save()` and `restore(saved)`. Milvi has four answers now, as many as a phone has room for, so the dance, the song and the quiz need a way in of their own), `hallRoom`, `hallCompany`, `hallPeople`, `hallTrinkets` (glasses and keys), `hallWords`, `notices` (what hangs on the board, and until when), `noticePapers` (how a notice looks). The play: `play` (from the first pull of the rope to the applause), `playWords` (the whole script as data: scenes, whispers with whom they throw suspicion on, endings; a line may have a `cue`), `troupe` (the people of the hall as actors: marks, gestures, costumes, and what happens at a cue), `mop` (does what a `Guest` does, stiffly, for whoever is away), `costumes`, `stage` (curtain, set and the views of it; it moves the lamps of the hall, half way through the dark, instead of adding any. It holds the set of this one play and is built behind the entrance curtain, because the room itself has to open at once: split the set from the curtain when a second user comes), `clueOnStick` (what was whispered, painted on cardboard and pushed in from the wings on a slat), `stageBackdrop` (the painted kitchen), `stageMachines` (the sheet of tin and the wind drum), `paperStorm` (paper snow, and the pages of the script). The raffle: `raffle` (how a ticket is pulled and read out), `rafflePrizes` (what lies on the table, what a ticket costs, what is won), `raffleDrum`, `raffleTickets`, `raffleNumbers`. `inTurn` (one line after the other, for lines that go round) |
| Smithy | `smithy` (who comes, what there is to do, and what is remembered), `forge` (fire, colour, anvil: for the shoe and for everything else), `iron` (the piece on the tongs: its shape, its heat and its glow), `horseshoe` (one shape for the snowbank, the anvil and the hoof), `sledgehammer` (the one in your hands), `motes` (sparks and smoke, in one draw call each), `lostShoe` (where the shoe is: lost, found or shod, as the album knows it), `smithyRoom`, `smithyPlaces`, `smithyCompany` (Hilja at work, step by step), `smithyPeople`, `smithyWords` |
| Sauna bench | `saunaVisit`, `saunaRoom`, `saunaCompany`, `saunaPeople`, `saunaTalk`, `saunaHens`, `steam`, `whisk` |
| Sound | `audio` (everything synthesised), `band`, `tunes`, `stations`, `radio`, `stereo`, `cassettes` |
| Collecting | `album`, `albumPages`, `todo`, `todoPages`, `slip`, `photo`, `prints` |

Coordinates are metres. A road is a list of `samples`, roughly one per metre; road 0 is the closed main road and road 1 the lane in the west.

## Quality

High, Medium and Low, how the game keeps a phone cool, and **how to build something new so that it stays that way**: [PERFORMANCE.md](PERFORMANCE.md).

## Deployment

`.github/workflows/pages.yml` runs `.github/make-site.sh`, which copies the game files, stamps them with the commit and lists them for the offline copy. The documents and the tests are not part of the site, and a push that changes only them deploys nothing. After a change to the workflow itself, start it by hand with `gh workflow run pages.yml`.
