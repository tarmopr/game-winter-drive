# To do

What the owner has asked for, cut into releases, and how far each one is. The rules are in [AGENTS.md](../AGENTS.md#when-the-owner-sends-a-list). What came out of it for players is in [RELEASELOG.md](../RELEASELOG.md).

**Start here after a break:** read [Now](#now), then `git status` and `git log -3`, and go on with the first step that is not ticked.

## Now

### Traffic on the road

Others learn to drive: stage one of the living village. Races need it.

- [ ] **18** Traffic: a few cars drive on the village road, at random or to some house, and stop in the driveways (parked): people visiting other villagers.
- [ ] **21** Traffic: the cars can be new ones, and cars from the garage that the player is not using at the moment. The people are the villagers, with the personality and humour they already have.

Decided: nobody pops up out of nowhere. Everybody who drives has a home, a car and errands, and the village knows at any time where they are, also when nobody sees them. Five drivers: Ants (three Sigulis, one after another), Sirje (in a Sirje), Heino (Mossu, on his way to the pub without lights), Helgi (Taatsun, slowly, to see everything) and the forest ranger (Metsis, looking for the moose). They stop beside whoever stands on the road and talk through the window. Whoever is out has left a note on the door. They stay in their cars for now; getting out is the next release. Modules: `roadNet.js` (the way from gate to gate), `limelight.js` (who gets the one spare lamp and shadow), `traveller.js`, `villageTraffic.js`.

Steps: [ ] references and causes [ ] rough version [ ] look and improve [ ] frames, keyboard, phone [ ] critic and second pass [ ] documents and checks [ ] released

Where it stands: the limelight is in the working tree, nothing else.

<!-- The one release in work, moved here from Next:

### <name>

- [ ] **12** What was asked, in the owner's words.
- [ ] **15** Another one.

Steps: [x] references [x] rough version [ ] look and improve [ ] frames, keyboard, phone [ ] critic and second pass [ ] documents and checks [ ] released
Where it stands: what is finished, what is in the working tree but not committed, what comes next, what is in the way.
-->

## Next

In this order. The first one is the next release.

### The bicycle

- [ ] **19** Traffic: somebody rides an old bicycle.

Idea for it: it is the postman, who has a cold and has only been talked about so far. He has a letter for Õie that has been on its way since 1987. It is from Uno, and it says „…“.

### More that gives way

Small, and the breakable things are there already. Began as an idea of the agent, and the owner said yes on 2026-12-30.

- [ ] **35** More that gives way: stones from a stone wall, boards of the bus shelter, the woodpile by the sauna, a garden swing.

### Neighbours on a visit

Stage two: they get out, knock, greet and go in.

- [ ] **20** Traffic: people drive the cars, get in and out when they stop, and go into the houses. Make that nice as well: opening the door, entering, a greeting or a few words. Nobody just appears or disappears.

### Races

Needs traffic.

- [ ] **22** Races: stop beside a car and you are asked whether you want to race it. A race is one lap round the village together with the other car.
- [ ] **23** Races: winning against any car, once, is a line in Muri's list. Every opponent you beat is a picture in Muri's album.
- [ ] **24** Races: if you race a car from the garage, you cannot choose that car yourself, because it is taken.

### The extreme cars

Needs races, because most of them are won. Item 29 is a rule for all new finds; it goes into DESIGN.md when races begin.

- [ ] **25** More cars in the present manner (cult, TV, recognisable classics) but with more extreme differences in size, height, power and balance, so that each is a totally different thing to drive.
- [ ] **28** Cars: the new ones are unlocked in the garage by winning a race against them, or by some other means.
- [ ] **26** Cars: accomplishments for driving different cars and reaching a specific objective with them, so that there is a reason to unlock and drive them all.
- [ ] **27** Cars: unlocking and driving all the cars is a line in Muri's list.
- [ ] **29** Muri's list and the album: the list has the main, general accomplishments, such as driving all cars or winning all races. The album has an item for every single car unlocked and every single race won.

### The forest

A place, its people and its story.

- [ ] **30** Forest: something interesting from Estonian folklore, such as a sacrificial stone (ohvrikivi), a sacred grove (hiis) or similar, with accomplishments, a story and animation.
- [ ] **31** Forest: characters for it: a bear, a wolf, Hiievana (the old wise man of the grove), metshaldjad (forest spirits), or others from Estonian folklore.

### The bog

A place, its people and its story.

- [ ] **32** Bog: we are missing a raised bog (raba). Research how it looks and feels and its Estonian folklore, and add fitting items, characters and so on.

## Questions for the owner

None.

## Ideas

Suggested by an agent or left over from earlier work. **Not to be built before the owner says yes.** Then an idea gets a number and moves into a release.

None.

## Done

Newest first, each with its version. Items keep their numbers.

### The tractor: 1.38.0 (2026-12-30)

- [x] **16** Tractor: an old tractor in the backyard of one of the houses.
- [x] **17** Tractor: the player can drive it after unlocking it with a chore or an accomplishment that has to do with the tractor. Then it can be chosen in the garage as well.
- [x] **33** Accomplishments: are the new ones also in Muri's list and/or the album? If not, add them.
- [x] **34** Instructions: for every accomplishment, check what type it is (main or side) and add it to Muri's list and/or the album.

### The big spending: 1.37.0 (2026-12-30)

- [x] **5** Money: after several evenings you have more money than you can use (34.06 € now). Add options to spend it.

### The trunk and small gifts: 1.36.0 (2026-12-30)

- [x] **15** Car trunk: open and close it, with smaller items in it, such as the beer from the pub. Either in 3D, or as a page in the game's style with pictures of what is in the trunk, like the album. Say so if it is not a good idea. Done in 3D: the boot opens like a small room.
- [x] **4** Kohuke: if you have many, there is nothing to do with them (I already gave mine to the bus driver). Add options to give a kohuke to somebody or do something with it, like giving it to the rabbit or somebody else, or just something funny or interesting. A kohuke can be eaten, shared, given to whoever is near, or laid on the snow for the hare.

### The pub: the card table: 1.35.0 (2026-12-30)

- [x] **10** Pub: add the card game "Must notsu". Decided: the family of Must Peeter, one black pig without a partner, draw from your neighbour. In Rõuge the loser gets a moustache drawn with coal, and so it is here.
- [x] **11** Pub: suggest a third card game popular in Estonia and add it. Be creative. Suggested: "Usun, ei usu", cards face down and a claim to believe or not. The villagers are bad at lying, each in their own way.

### The pub: the drinks: 1.34.0 (2026-12-30)

- [x] **12** Pub: more beers. When choosing beer, there is a choice of different ones with pictures, funny names and descriptions: home beer (koduõlu), mead (mõdu), dark beer (tume õlu), pilsner (Pilku), porter and so on. Add plenty and don't hold back.
- [x] **13** Pub: how long you are drunk depends on how strong the beer is.

### Inside the car: 1.33.0 (2026-12-30)

- [x] **14** Passengers: after three loops on the ice (donuts) the passenger gets out, throws up, and does not want to come back to the car for 2 minutes.
- [x] **2** Muri always sits the same way, forelegs stiff.
- [x] **3** Dashboards of dark cars are dim.
- [x] **1** Mirrors show a painted road, not a real reflection.

### The trailer, the map and the new version: 1.32.0 (2026-12-30)

- [x] **6** Bug: the trailer goes through objects, it is not solid like the car.
- [x] **7** Map: when a location is selected on the big map, highlight it on the small map, point the arrow towards it and show its name with the arrow.
- [x] **8** Map: on arrival the location is de-selected by itself: no arrow, no highlight.
- [x] **9** New version: the installed game does not seem to notice a new version on the title screen ("Get the new version"). I had to refresh the page or close and open the app. Check that it works on the title screen, also when I come back there from a started game without a restart or refresh.

Everything up to 1.31.0 was built before this list began. See [RELEASELOG.md](../RELEASELOG.md).
