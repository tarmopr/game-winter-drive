# Performance

The game runs in the browser of a phone, for a whole evening. A phone that has to work hard gets warm, and a warm phone gets slow. So the question is never only "is it smooth on this computer?", but **"what does it cost in every frame, and does anybody see it?"**

All of this was found the hard way: by 1.51 the game started smooth on a phone and stuttered after a few minutes. Everything below keeps that from coming back.

## The three levels

**Graphics** has High, Medium and Low; phones start on Low. Each step down draws fewer pixels, and Low also has simpler trees, two samples at the edges and coarser haze. Every change has to look right on Low too.

`js/resolution.js` watches the frame rate, simplifies trees first and only then lowers the sharpness, never below 70 %, and not at all when it is the processor that is behind. It takes two slow verdicts in a row, so that one hitch costs nothing. After two useless tries it rests for two minutes, and each time for twice as long.

The figures of each level are in one table, `QUALITY` in `js/main.js`. A new thing whose cost can be scaled gets a figure there. It never asks which level is on. Every level shows the same village and the same finds: Low is less sharp, never less to discover.

## The budget

The check `budget` draws the same twelve places on Low, in a phone's shape, and sits everybody into every car. It fails when a frame needs more than its limit of:

| What | Why it counts |
| --- | --- |
| **Triangles** | Each one is worked out up to three times: for the picture, the shadow and the mirrors |
| **Drawing orders** | One for every mesh and material in every picture. This is what the processor of a phone suffers from most |
| **Triangles of a car** with driver, Muri and rack | It is always in the picture, and the neighbours drive cars too |
| **Memory thrown away** | The browser clears it up whenever it likes, and that is a stutter |

It prints who used how much, so you see at once what became heavy:

```bash
npm test budget
```

**A limit is not raised to make the check pass.** First look for what is drawn for nothing. If the new thing is worth it, save as much somewhere else. Only then raise the limit, in a commit that says why. When something got cheaper, lower the limit in the same commit, or the gain is soon gone.

## Building something new

### Shapes

1. **As few meshes as possible.** One mesh for each material, not one for each part. Things that stand still go through a `Kit`, vehicles through `PartMesh`, people and animals through `Figure`: all three sew everything of one material together. What has to turn or swing is a mesh of its own, nothing else.
2. **Use the materials that are there** (`makeMaterials`, `villageMaterial`). If only the colour differs, colour the vertices. Every new kind of material is also a new program, and its first appearance a stutter.
3. **Detail where somebody looks.** Muri's face and a cockpit are seen from close by. The back of a shed, the inside of a wheel arch and a button at thirty metres are not. Ask how many pixels it covers on a phone: a ball that covers ten needs no forty columns.
4. **What is the same many times is one shape** drawn often (`InstancedMesh`), as the trees are. Set `count` to how many there really are: one that is scaled to nothing costs as much as one that is seen.
5. **Rows and columns are whole numbers.** Round `across` and `down` when you work them out. With 13.5 rows the last one is missing, and there is a slit in the coat.

### Things that stand still

1. **Give the kit a name:** `new Kit('a name')`. Only then is it left out where houses and forest hide it, and only then does its second copy leave the memory.
2. **Run `npm run sightlines`** in `tests/` after you have added, moved or removed anything, and commit both files it writes. With an old record, something is missing from the picture or drawn for nothing.
3. **What glows is on layer 1** and is always drawn, because its light is seen from far away. Keep it small.
4. **Alone in an open field nothing hides it.** Then build it in two kits, as `js/threshingBarn.js` does: walls and roof with the village, and whatever is only seen through the gate in an unnamed kit of its own, whose `visible` follows the distance.

### Things that move or come later

1. **`visible = false` as long as it is not needed.** Behind a house, under the ground or a kilometre away still costs. Nobody wears or carries what has no use at the moment: the roof rack is there only while something stands on it.
2. **Whoever drives or parks is followed:** `sightlines.follow(root, reach)`.
3. **What is heavy and appears in the middle of the evening** goes into the list of `compileHidden([...])` in `js/main.js`. Otherwise the game stands still for a moment when it comes.
4. **Its shape is ordered, not made,** before the evening begins: `soon(() => new Postman(...))` or `nearby(GROVE, () => new Hiievana())`. See [the tailor](#shapes-that-wait). Anything new that costs more than a few milliseconds at the start belongs there.
5. **What few players look at is built when they do,** as the cockpits are. So are the seven singers who only come to the hall for the choir: ordered when somebody reads tonight's notice, a little in every frame, and ready by the time the lights go down. With all eleven on the stage the hall is the heaviest room there is: 6.6 to 7.4 ms on Low against 5.5 to 6.4 ms at the raffle desk. The quiz lies between the two. Its tables and papers are built in the dark before the curtain opens, in about 6 ms, and the sleeve, which takes twice as long, is ordered when somebody reads the notice.
6. **No new lamp with a shadow, and no second look at the scene.** Each is a whole picture more. The moon, the headlights and the mirrors are what there is room for.

### Code that runs in every frame

1. **Throw nothing away.** No `new THREE.Vector3()`, no `{ ...spread }`, no `[a, b]`, no `map`, `filter` or `entries()` in what runs for every tree, person or piece. Keep a scratch vector or a list at the top of the module and use it again. Once in a frame it does not matter; a thousand times it does.
2. **Ask first whether there is anything to do:** far away, hidden, indoors, asleep. Return early.
3. **Compare squared distances** where there are many. `Math.hypot` is slow.
4. **Not everything needs every frame.** The mirrors are drawn in every second or third, the way to the next goal is looked up now and then.
5. **Time comes from `dt`.** Phones draw 60 or 30 frames, computers up to 120 or more.

### Levels of detail

Whatever looks small is drawn with fewer triangles, and nobody writes a second model for it. `js/detail.js` joins the same vertices three times: every one, every second, every third row and column. Which one is used depends on how many pixels the shape covers, so close by, in the garage and in photos everything is full except what is tiny on the picture even there, and a sharper picture gets more detail by itself.

- **It comes by itself** with `Figure.sculpt` for people and animals, and with `patch`, `ring`, `tube` and `box` of `PartMesh` for vehicles.
- **What is put in ready made has only one level:** `add(new THREE.SphereGeometry(...))`. Keep those shapes small and simple. Many small things of one kind go in with `addBundle(geometry, colour, cornersOfEach)`: from afar only every second or third of them is drawn, such as the straws of a man of straw.
- **What is thin, or lies close on something else, stays one level finer:** `finerBy: 1`. A belt slips between two rows, snow sinks into the roof under it, and paint glints at its edges. So does a pattern that is painted on the points of the shape, such as the zigzag of a knitted hat: a row that is left out takes its colour with it.
- **What stands still** (houses, fences) and the ground have no levels. Build them simply from the start. Trees have their own in `js/treeDetail.js`. Hedges, lilacs and apple trees have no flat picture for afar, so they stay shapes at any distance: plant them by the piece, not by the hundred.
- **Whoever swaps a mesh's geometry loses the levels.** A car whose door has been cut out wears its whole sheets again as soon as the door is shut (`showCut` in `js/carDoor.js`).
- The check `detail` compares every car, seen from behind, and a neighbour at three distances with the full shapes, pixel by pixel.

## What keeps a phone cool

- **`js/pacing.js` decides which frames are drawn.** Phones get 60 a second, 30 with **Battery: Save it**; computers get what their screen shows. A loop that draws asks `village.pacer.isDue(now)` first.
- **`js/places.js` works out once a frame where everything stands,** for the shadow, the mirrors and the picture together. It leaves out what is hidden. So the `matrixWorld` of a hidden thing is old: ask with `localToWorld` or `getWorldPosition`, which bring it up to date, or call `updateWorldMatrix` first.
- **`js/forgetting.js` tells the graphics chip what it need not keep.** A new picture that is painted over completely goes through `paintOver`, and one with samples is followed by `forgetSamples`.
- **`js/sightlines.js` leaves out what houses and forest hide from the road.** What that is cannot be worked out while driving, so `npm run sightlines` in `tests/` drives every road once and writes it down in `js/sightlinesRecord.js`, and what the village looked like at that time in `tests/fingerprints.json`. **Run it after you have added, moved or removed anything that stands still.** Only things with a name take part: the ground, the trees far away, and whatever is built with `new Kit('a name')`. Whatever glows is always drawn. Off the road, or high above it, everything is. The record also knows from where each stretch of road and each yard can be seen, so cars that drive or park behind something are left out too: `sightlines.follow(root, reach)`. They are away only while the picture is drawn, and nobody else notices.
- **The shadow of the headlights gets only what the beam reaches.** `trees.withTreesInBeam` shows the trees in the beam, in their coarsest shape.
- **`js/keptOnce.js` lets go of the second copy of a shape** once the graphics chip has it. Use it for anything large that nobody reads or changes later. A named `Kit` and every `Figure` do it by themselves, so whoever wants to read or repaint a person's shape later calls `keepBoth` first, as the pub does for the faces that get soot and the burbot for its wriggling. Vehicles keep both, because a door may be cut out of them. If a phone takes the graphics away, the page loads again and the round goes on.
- **`js/tailor.js` makes shapes when they are needed,** in small steps. See [Shapes that wait](#shapes-that-wait).
- **Hide, don't leave out of sight.** Whatever is not needed gets `visible = false`; then it costs next to nothing.

### Shapes that wait

Every `Figure` and every `PartMesh` is a pattern: a list of stitches, a row of the surface each. Without an order they are sewn at once. Built inside one of these, all of them together become one order, and until it is ready each mesh draws a single point:

| | When it is sewn | For |
| --- | --- | --- |
| `soon(make)` | One after the other, 1.5 ms in each frame, from the title on. Everything is there after about a minute on a slow phone | Whoever may turn up anywhere: neighbours, the postman, the horse, animals, Santa, a hen, the bus |
| `nearby(place, make)` | When the camera comes within 200 m, whether it is in sight or not, 3 ms in each frame. Until then it takes no memory | Whoever only ever is in one place, and is large: the camp on the ice, the old man of the grove, the king of the bog |
| neither | At once | **Everything that stands still.** Its shadow is baked while the game loads, and a point has none |

- Nobody has to ask for it. A mesh notices when it is drawn, and whoever is seen goes before whoever is not. If somebody is less than 20 m from the camera, the order is finished at once and the picture is drawn a second time. Farther away somebody may be missing for a moment: in the first minute, or right after the camera has jumped to a `nearby` place, as in the tour behind the title, where the picture fades over it. `renderStill()` leaves nobody out: use it for a photograph, or for any picture that stays.
- The milliseconds are looked at between two stitches, so a long stitch goes over them. Keep each about 1 ms on a desktop computer: a surface is cut into rows, and a finished geometry given to `add` is one stitch, so give it several small ones. The camp on the ice still has one of 4.5 ms.
- One order for each person, animal or car, because all of it appears in the same moment. A list of them needs one order each.
- The mesh and its geometry are the same before and after, so materials, places and parents can be set at once. **What is inside the geometry is not there yet,** and nothing warns whoever reads it. Use `atOnce(make)` for a small shape, `keepUpWith(geometry, takeOver)` for a shape that follows another one (the fur does), or `sewn(root)` when it has to be ready now (a door that is cut out, a figure that is baked).
- A point is taken for a ball of 8 m, so that it is noticed before it comes into the picture. Nothing larger may wait.
- `compileHidden` still needs the new thing in its list: the single point has the same material, so the program is ready, and nothing is sewn for it.
- The check `tailor` watches how much memory all shapes take at the start, and that nobody is missing where he should not be.

**Speed figures** in the settings show frames a second, the milliseconds the processor works on each, and the sharpness. This is what to ask for when somebody with a real phone says that it stutters: the figures at the beginning, and after a quarter of an hour.

## Measure, don't guess

| Question | Tool |
| --- | --- |
| Has the frame become heavier, and by what? | `npm test budget`; the details are in `tests/out/budget.txt` |
| How many milliseconds, against the last version? | `tests/scenarios/cost.mjs`, both versions in turns on the same computer. See [TESTING.md](TESTING.md#look-at-it) |
| Does something get lost that should be seen? | `npm test sightlines` |
| Do the simpler shapes show? | `npm test detail` |
| Do frames come evenly? | `npm test pace` |
| Does it look right on every level? | `look.mjs` with `915 412 low` and `TOUCH=1`, then `1920 1080 high` |

Measure before you change anything, change one thing, measure again. Several fine ideas saved nothing and were thrown out. A saving is only good when nobody sees it: take the same picture before and after, put them side by side at the size of a phone, and count the pixels that differ.

## Mistakes we made

| What happened | What it teaches |
| --- | --- |
| The new code that leaves out hidden things threw away more memory than before: small lists for every tree and piece in every frame | A saving can cost more than it brings. Run `budget` on it too |
| A whole village of stories was sewn at once, and the game stood still in the middle of the drive | Cut long work into steps |
| Empty roof racks on every car, 24,000 triangles in every frame | Ask what is there for nobody |
| Every shape was in memory twice | `keepOnce` for what is large and never read again |
| The pastor's coat had a slit down the side | Whole numbers for rows and columns |
| With every second row left out, Santa's belt became a thread, the driver's hat lost its zigzag and the red roof glinted at its edge | Look at every level magnified. `finerBy` for what is thin, close or shiny |
| A test for "does it glow" looked at what was hidden at that moment, and lamps went missing | Ask what a thing is, not what state it is in |
| Everybody was made before the evening began: half of the work at the start, and 240 MB of shapes, most of them for people one may not even meet | Order it, and sew it while the evening goes on, or when somebody comes near: 130 MB at the start |
| Orders were first sewn only when somebody was seen, at once when a metre covered 20 pixels. On a sharp screen that is 80 m away, and Santa took 100 ms in one frame, 400 ms on a slow phone. The fallen spruce had no shadow, because it was still a point when the shadows were baked | Metres instead of pixels, everybody beforehand, and nothing that stands still. Now somebody who suddenly turns up costs 6 to 14 ms on a computer and 20 to 35 ms on the slow phone; the lynx, 20 m away and before her turn, up to 76 |
| The list of corners was collected number by number and then copied: 9 ms for one large figure | Written straight into its final memory: under 1 ms |
| Whether a place is free was asked of every fence post in the village, thousands of times | `isClearAt` looks at the distance along each axis first |
| The first version of the simpler shapes needed 15 MB more memory, and saved no time on the computer | Look at all of it: triangles, orders, milliseconds **and** memory. In the end people let go of their second copy, and the memory went down by a third |
| The figures were good on the computer and bad on the phone | Always measure on Low, in a phone's shape, and ask for figures from a real one |
| The horse and the sleigh were 255,000 triangles from near by, most of them in the layers of the fur | A layer of fur draws the whole shape again. Under fur nobody sees a corner, so sculpt it coarsely: a third less, and no difference in the picture |
| The check `budget` counted what was within its limits and did not fail when something was over. The memory thrown away had crept from under 1000 to 1100 kB a frame, most of it in the sums of Three.js, one for every drawing order | A check that has never failed has to be made to fail once. Any line with BAD or WRONG fails now |
