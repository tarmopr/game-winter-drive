# The cars

Eighteen cars, eighteen characters. One of them is a tractor, one is a lorry, one is a boat, one is a motorcycle with a basket beside it, one has three wheels and falls over, one has its only door in its face, one has doors that open upwards, one needs two parking places, and one has a single seat. A car's character comes from the same things as in a real one: how heavy it is, how strong, how long, which wheels pull, and where the weight sits. It is never scripted: no line of code says "this car drifts". The cars of the neighbours are the exception: they roll along a line (`js/traveller.js`), and only yours obeys the snow. In a race they pull, brake and take bends by the figures of their own car (`js/racing.js`), but they never slide. When two rolling cars bump, only the difference in speed counts, and each takes about half of it.

Who owns which car and how it is earned is also in [VILLAGE.md](VILLAGE.md#cars-and-their-owners) and [ACCOMPLISHMENTS.md](ACCOMPLISHMENTS.md). How to add one to the code is in [ARCHITECTURE.md](ARCHITECTURE.md).

- [What must stay true](#what-must-stay-true)
- [How real it should be](#how-real-it-should-be)
- [How a car drives](#how-a-car-drives)
- [What each figure does](#what-each-figure-does)
- [The trailer](#the-trailer)
- [What gives way](#what-gives-way)
- [From the driver's seat](#from-the-drivers-seat)
- [What is simplified](#what-is-simplified)
- [The figures](#the-figures)
- [What comes out of them](#what-comes-out-of-them)
- [Car by car](#car-by-car)
- [Adding or tuning a car](#adding-or-tuning-a-car)

## What must stay true

1. **Every car drives differently,** and a player who does not read figures notices it in the first bend.
2. **The behaviour follows from the figures.** Want another behaviour? Change a figure in the car's `Dynamics`, or teach `js/carPhysics.js` something that is true for all cars. Never write a branch for one car.
3. **The figures suit the type.** An old saloon has 60 horsepower and soft springs, not 200 and a race car's steering.
4. **Character is a pleasure, not a punishment.** Every car gets out of deep snow, can do doughnuts on the lake, carries every passenger and parcel, and can be driven by Muri. No car is the best one.
5. **Looks, sound, words and driving tell the same story.** A heavy van looks heavy, sounds low, leans, and its advice is about stopping.
6. **Village names only.** Each car is a nod to a type that stood in Estonian yards. No brand, badge or model name in the game or in these documents.

## How real it should be

The owner's rule: **real-like, and balanced. The physics must never cost the feel of the game,** neither how it plays nor how smoothly it runs. So:

- **Take from the real thing what a driver can feel or see** at 40 km/h on snow. Leave out what only a table would show.
- **Rather replace than add.** A real figure should take the place of an invented one: `clearance` and `wheels` replaced a hand-set number for deep snow and another one for the looks. One figure then drives the car and draws it, so the two cannot disagree.
- **Work it out once,** in the constructor of `Dynamics`, and not in every step. Add no new objects to a step.
- **Measure what it costs,** before and after: `node look.mjs scenarios/cost.mjs 1280 720 high` in `tests/`, in turns with the old version. On the computer it was made on, a step takes 8 millionths of a second. A frame needs two, which is a thousandth of its time, while drawing takes half of it.
- **Play wins.** If something true makes a car tiring, twitchy or stuck, soften it, and write it down under [What is simplified](#what-is-simplified).

## How a car drives

`js/carPhysics.js` moves the car 120 times a second as a body on two axles, front and rear.

- **Weight** presses each axle down according to `balance`. More weight on an axle is more grip there.
- **Tyres have one budget.** Grip is the weight on the axle × the surface × the tyre. Whatever goes into pulling is no longer there for turning. Most of the character comes from this one rule:
  - *Rear-wheel drive*: gas in a bend uses up the rear grip, and the tail comes round.
  - *Front-wheel drive*: gas uses up the front grip, and the nose runs wide. Ease off, and it turns.
  - *Four-wheel drive*: the work is shared, so neither end lets go early. It does not brake any better.
- **Weight moves.** Braking presses the front wheels down and lifts the rear ones, gas does the opposite, and a bend leans on the outer wheels. The taller and shorter the car, the more. So the front grips best while you brake, which is the moment to turn, and the tail is lightest then. Weight travels through the springs: it arrives as the body leans, not before. What you see is what you feel.
- **The engine** pushes with `pull` when slow and with `power` ÷ speed when fast, and fades out near `topSpeed`. If the driven wheels cannot hold it, they spin.
- **Deep snow** is ploughed by the car itself. The snow counts as 30 cm deep: whatever hangs lower pushes it, and deeper means harder. The tyres add less than a fifth: a wide one pushes more snow, a tall one rolls over it more easily. Every car sinks 10 cm into it, so you can see which one lies on its belly. `heldBySnow` in `js/carDynamics.js` puts this together, with Siguli as 1.
- **The handbrake** locks the rear wheels. This is how a front-wheel drive car is made to slide.
- **The surface** decides how much of this is noticed:

| Surface | Grip | What it is like |
| --- | --- | --- |
| Ploughed road | 0.52 | Holds if you are gentle, slides if you are not |
| Deep snow | 0.40 | Heavy going. How heavy depends on ground clearance and wheels. |
| The swept rink on the lake | 0.13 | Everybody dances |

The ice road holds like a ploughed road, and the rest of the lake like snow.

- **Driving aids** work all the time, except on the rink, where they are weak: the car steers against a slide by itself, turning calms down, and there is less steering lock at speed. In a big slide they do as much as the driver. Remember them when a new car seems too tame.

## What each figure does

All of them are arguments of `Dynamics` in `js/carDynamics.js`.

| In a real car | Figure | Raise it, and the car |
| --- | --- | --- |
| Driven axle | `drive` | `REAR_DRIVE`, `FRONT_DRIVE` or `ALL_WHEEL_DRIVE`: the largest difference of all |
| Weight | `mass` (kg) | Gains speed more slowly, sinks into deep snow (all but the very lightest on the very widest tyres sink fully), and swings its tail less under gas. Stopping, turning without gas and collisions stay the same, because grip grows with weight: use `brakes`, `steering` and `tyres` for those. |
| Engine in the front or in the rear | `balance` (share of the weight on the front wheels) | Is nose-heavy. About 0.5 with the engine in front and rear-wheel drive, about 0.6 with front-wheel drive, under 0.4 with the engine in the rear. |
| Weight hanging out beyond the axles | `swing` | Is slow to start turning and slow to stop turning |
| Wheelbase | `wheelbase` (m) | Is calmer and keeps straighter. Short ones are nimble and nervous. |
| Torque | `pull` (N) | Jumps off the line, or spins its wheels |
| Power | `power` (W) | Keeps pulling at speed. The garage card counts 450 W as one horsepower, so take the real horsepower times 450. |
| Gearing and drag | `topSpeed` (m/s) | Runs out of breath later. The engine fades from 86 % of it, so the car never quite gets there. |
| Tyres | `tyres` (front, rear) | Holds better at that end. More at the rear is stable, equal is playful. |
| Steering rack | `steering` | Answers the wheel faster |
| Height of the centre of gravity | `height` (m) | Moves more weight and leans more. Turns in harder on the brakes. With rear-wheel drive it starts better, with front-wheel drive worse. About 0.45 for a low coupé, 0.50 to 0.55 for a saloon, 0.65 to 0.70 for a van or an off-roader. |
| Springs and dampers | `softness` | Leans, dives and rocks more, and its weight arrives later |
| Ground clearance, under the axles | `clearance` (m) | Stands higher and goes through deep snow more easily. About 0.16 for a sporty car, 0.17 to 0.19 for a saloon, 0.22 to 0.24 for an off-roader. |
| Wheel | `wheels.radius` (m, with the tyre) | Has larger wheels, which turn more slowly and roll over snow a little better. About 0.29 to 0.30 for a 13-inch wheel, 0.33 to 0.34 for a 16-inch one. `frontWheels` is for whoever has other ones in front. |
| Tyre width | `wheels.width` (m) | Has wider tyres and leaves wider tracks. Deep snow holds it a little more, until they are so large and the car so light that it stays on top. How well they grip is `tyres`. |
| Brakes | `brakes` | Stops in less distance |
| Springs for a load | `sprungFor` (kg, what the rear springs were made for) | If that is more than the rear axle carries, the tail jumps on the ridges of packed snow, and while it is up the tyres hold less. The less it carries, the more it jumps. Without the figure the springs fit the car, and nothing jumps. Only Kolhoosnik has it. |
| A wheel beside the others | `aside` (m, how far the weight sits from the wheels in line, towards the basket) | Pulls towards the basket on the throttle and away from it on the brake, and turns differently to each side. Nothing but Külgkorv has it. It needs a stance with a third wheel (`SidecarStance` in `js/stance.js`). |

`clearance` and `wheels` are also what the car is drawn by: `js/carModel.js` fits the coach and the wheels to them. All cars share the same wheel arches, which have room for a radius of 0.30 on a low car. On a bump or on the brakes the tyre goes up behind the wing. Give a car larger wheels, and it has to stand higher as well. The floor is drawn 4 cm above the clearance, because that is measured at the lowest part, under the axles.

`height` is where the weight sits, `clearance` is where the car ends below. A car on tall wheels has both, but nothing works one out from the other.

## The trailer

Kalju's trailer can be hitched to any car. Its load is a figure like the others: `mass` in `LOADS` (`js/trailerLoads.js`), with the trailer itself.

| Load | Mass, kg | Siguli after 4 s of full gas | Metsis | Paasik |
| --- | --- | --- | --- | --- |
| None | 0 | 40 km/h | 44 km/h | 28 km/h |
| Spinning wheel | 170 | 33 km/h | 41 km/h | 27 km/h |
| Pig | 260 | 30 km/h | 39 km/h | 27 km/h |
| Potatoes | 420 | 26 km/h | 37 km/h | 26 km/h |
| Barrel sauna | 520 | 24 km/h | 35 km/h | 26 km/h |

- **It is felt in the pull and in the brakes,** and only there: the car has more to move and more to stop.
- **It follows and never leads.** The trailer cuts the corners, hops over ridges and folds up to 70° when somebody reverses without thinking. It does not push the car round in a bend. Muri can still drive, Linda's sledge ties on behind it, and nobody has to learn to reverse with it.
- **It is as solid as the car** (`js/towing.js`, which also pulls the tractor on its pole: what differs is mass, length and outline). A blow from the side swings it round the hook; one along the drawbar stops the car. It breaks fences by the same energy as a bumper does. Where there is no room behind the car, it starts at an angle, and what it stands in anyway lets it out.
- **It goes back in the shed** in the wardrobe, at any time.

## What gives way

A car brings energy along: half its weight times its speed squared. Everything that can fall has a strength in joules (`js/strengths.js`), and it falls when the car brings more. So a light car needs a run-up where a heavy one only leans, and the energy that is spent slows the car down. A trailer counts as weight. The strength of a trunk grows with a little more than the square of its thickness, after measurements of trees that were hit by boulders.

Slowest speed in km/h that brings it down, in a straight hit with the middle of the bumper:

| | Garden fence | Road sign | Garden swing | Boards of the shelter | Woodpile | Stones of a wall | Young spruce | Young apple tree | Old apple tree | Outhouse | Milk stand | Pole |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Sapakas** (690 kg) | 8 | 9 | 10 | 11 | 14 | 25 | 10–20 | 12 | 36–46 | 14 | 58 | 48 |
| **Mull** (360 kg) | 11 | 12 | 14 | 15 | 19 | 34 | 15–28 | 16 | 50–64 | 19 | never | never |
| **Viuh** (455 kg) | 10 | 11 | 12 | 13 | 17 | 30 | 13–25 | 14 | 45–57 | 17 | 72 | 59 |
| **Siguli** (820 kg) | 8 | 8 | 9 | 10 | 13 | 22 | 10–18 | 11 | 33–42 | 13 | 53 | 44 |
| **Sirje** (960 kg) | 7 | 8 | 8 | 9 | 12 | 21 | 9–17 | 10 | 31–39 | 12 | 49 | 41 |
| **Simmanibuss** (1240 kg) | 6 | 7 | 7 | 8 | 10 | 18 | 8–15 | 9 | 27–35 | 10 | 43 | 36 |
| **Esimees** (2050 kg) | 5 | 5 | 6 | 6 | 8 | 14 | 6–12 | 7 | 21–27 | 8 | 34 | 28 |
| **Paasik** (4000 kg) | 4 | 4 | 4 | 5 | 6 | 10 | 5–9 | 5 | 15–19 | 6 | 24 | 20 |

A hit with a corner turns the car instead, so it takes more. Mailboxes, benches, road markers, hedges, lilacs, washing lines, kennels, the snowman and the men of straw in Rein's yard give way to anybody. Silage bales, the kicksled and the hockey goals are not fixed to anything: the car pushes them, and a bale of 420 kg pushes back.

What falls leans over in front of the bumper, so nothing goes through the car. A pole takes its wires down until they snap, and breaks the fence or the mailbox it lands on.

Some things only lose what is loose. Of a stone wall the top course flies off, and the rest stops the car. The bus shelter loses its boards; its posts, roof and brick wall stay, and the kerb stops the wheels. The firewood behind the sauna rolls apart, and the sauna itself does not move. Nothing flies through the wall it was leaning on.

**What stays:** grown trees, houses, potato cellars, beehives (nobody wakes bees in winter), the lower courses of a stone wall, wells, the frame of the bus shelter, flagpoles (a flag must not touch the ground) and whatever a delivery or a story needs. An old dry pole is made weaker than a real one, so that a saloon in a hurry can bring it down. By the next evening everything stands again.

## From the driver's seat

There are two views from inside. The simple one shows the bonnet and the road. In the other you sit behind the wheel, with your mittens on it and Muri beside you, and may look around. Every car has a cabin of its own there: another dashboard, wheel, seats and gear lever, in the manner of its type and years. The dials tell the truth about speed and engine; the fuel gauge is an optimist.

A cabin is an entry in `COCKPITS` (`js/cockpits.js`), built from parts in `js/cockpitRoom.js` and `js/cockpitTrim.js`. **It is built when somebody first sits down in that car,** which takes a tenth of a second, and is hidden for every other view. A frame from the driver's seat takes as long as one from behind the car.

## What is simplified

Know these before you promise a behaviour:

- **Leaning costs little.** Two wheels that share a load hold better than one that carries most of it, but on snow this takes only one to three per cent of the grip, from both axles alike. Height is felt when you brake and when you give gas, hardly in a steady bend.
- **Only Kolhoosnik feels the ridges in the snow.** In life every car shakes on them. Here they are felt by springs that are far too strong for what they carry, and the tail is the only part that moves: the wheel in your hands hardly notices. Ridges are on the roads and everywhere else alike, but only from about 32 km/h do they throw it, and deep snow never lets it get that fast.
- **Only Kolmas ratas can roll over.** One law holds for all cars (`js/tipping.js`): a car goes over when a bend pushes harder than its weight holds it down, and that depends on how high the weight sits and how far it is from the line between the outer wheels. Snow cannot push hard enough to lift anybody with four wheels; the nearest is Mull, at two thirds of what it takes. With one wheel in front that line runs close past the weight, and closer still on the brakes, when the weight moves forward to where there is only the one wheel.
- **Kolmas ratas falls over more easily than its kind does in winter.** In life one on packed snow would rather slide than tip. Its tyres hold 1.15 times an ordinary grip here, and that is just enough to fall at 40 km/h with the wheel hard over. Otherwise nobody would ever find out.
- **A car that lies on its side gets up by itself** within four to eight seconds, by how far it slid, and nothing is broken. Meanwhile neither pedal nor wheel does anything; **Back to road** helps at once. What lies there is as wide as it looks: it stops at trees and walls, and the neighbours drive round it. A trailer on its hook is pulled aside by the ball and does not fall over itself.
- **Muri leans against it, and it does not help.** He moves before the wheel lifts, so whoever watches him knows. His thirty kilos are not in the sum.
- **Külgkorv could roll over, and does not.** Its weight sits close to the two wheels in line, and it is left out of that law by name (`reachesOut` in `SidecarStance`), because whoever rides one hangs out on the light side. Here the basket stops at 17 degrees, where a driver in life would let go of the throttle. The lean is only to be seen and to be found: the wheel in the air takes no weight away from the other two and draws no track.
- **Külgkorv pulls aside less than in life.** The arms of the driver hold most of it (`HELD_BY_ARMS`). Nobody wants to steer against a motor for a whole evening. It has no brake on the third wheel, and the basket is as heavy empty as with Muri in it.
- **Külgkorv's figures come from general knowledge about its class:** heavy machines with a basket, of the fifties to the seventies. No measured road test was found.
- **Eilne is quicker through the bends of winter than its kind.** Nobody seems to have measured one on snow. That it pushes wide first and swings late is told by its weight, a third in front, and by what owners say about cars with everything behind the axle. Its front tyres hold better here than in life, or it would not turn in at all.
- **Brakes do not follow the weight.** A tall car stops in the distance its `brakes` say.
- **The heights are estimates** from the class of the car (saloons, vans, off-roaders), because nobody seems to have published them for these old types.
- **There is no left and right,** except for the handbrake, whose cable bites on one side first, and for whatever has a wheel beside it (`aside`). Otherwise each axle is one wheel, and there is no differential.
- **On the rink, spinning wheels swing the car harder** than they would in life. Otherwise a doughnut would take ten seconds.
- **All ordinary cars have the same drawn axles and the same outline for collisions,** and their `wheelbase` is a figure for handling, not for the drawing. `js/stance.js` holds the outlines. The bus has 3.45 m between the axles and five circles along its sides instead of three. Kolhoosnik has 3.30 m and five as well. Esimees has 3.07 m and five narrower circles. The tractor has 1.70 m. Viuh has 2.32 m, and Kahlaja 1.94 m and the widest stance of all. Külgkorv has 1.45 m, two wheels in line and a third one 1.13 m beside them. Eilne has 2.41 m, and its figure is the same as its drawing. Kolmas ratas has 1.83 m, one wheel in front and two behind, 1.20 m apart. Mull has 1.46 m, and its hind wheels are drawn close together, but the physics, which knows no left and right, does not notice.
- **The tractor is twice as fast as in life.** Its kind did 15 to 18 km/h in top gear. A lap round the village would take a quarter of an hour, so here it runs out of breath at 35.
- **The bus stands lower than in life** (21 cm instead of about 30), because it would wade through deep snow nearly like Metsis otherwise. In life it would dig itself in with its narrow driven wheels, and here nobody gets stuck.
- **Wheel size does not change the pull or the top speed.** In a real car the gearing makes up for it, and here it is in `pull` and `topSpeed` already. Nor does width change the grip on the road: narrow tyres cut through snow and wide ones float, and which is better depends on the snow, so `tyres` says it.
- **Deep snow is equally deep everywhere,** and nobody gets stuck on their belly. How far a car sinks depends on its weight and on what its tyres cover: snow carries 1500 kg on a square metre here. An ordinary car brings about 5000 and sinks to the ground, and so do all the others but one. Kahlaja brings 215.
- **Clearance and wheel sizes** follow the class of the car. They were found for the small saloon, the car with its engine in the rear and the off-roader, which stands 2 cm higher here than in life. The others are estimates. Taatsun's and KÄRT's kind stood lower or on larger wheels than the shared arches allow.
- **Viuh is a racing car that somebody has to live with.** Its kind stood 5 cm above a dry track on smooth tyres, and would not have left the yard in this snow. Here it stands 7.5 cm above the road, on studs, and wades out of a drift at a walking pace.
- **Kahlaja is faster than in life.** Its kind crawls over the ice at 20 to 30 km/h. Its tyres are figured a third smaller than the largest of them, because there has to be a body between them.
- **There are no gears,** neither to choose nor in the pull. You only hear them, and see them on a rev counter (`js/gearbox.js`).

Removing one of these is a change of the physics of all eighteen cars: measure before and after, and drive each of them.

## The figures

The check `docs` compares these three tables with the code.

| Car | Drive | Mass, kg | Weight in front | Wheelbase, m | Height, m | Pull, N | Power, hp | Engine fades out at, km/h |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Siguli** | Rear | 820 | 49 % | 2.29 | 0.50 | 2700 | 60 | 76 |
| **Mull** | Rear | 360 | 48 % | 1.46 | 0.46 | 1150 | 13 | 68 |
| **Esimees** | Rear | 2050 | 53 % | 3.07 | 0.62 | 7600 | 195 | 90 |
| **Viuh** | Rear | 455 | 42 % | 2.32 | 0.30 | 1900 | 100 | 108 |
| **Kahlaja** | All four | 430 | 46 % | 1.94 | 0.78 | 2300 | 28 | 47 |
| **Mossu** | Rear | 940 | 51 % | 2.45 | 0.55 | 2650 | 56 | 70 |
| **Sapakas** | Rear | 690 | 38 % | 2.08 | 0.50 | 2250 | 41 | 65 |
| **Taatsun** | Rear | 860 | 53 % | 2.30 | 0.47 | 3500 | 84 | 83 |
| **Sirje** | Rear | 960 | 50 % | 2.55 | 0.52 | 3150 | 80 | 81 |
| **Simmanibuss** | Front | 1240 | 56 % | 2.60 | 0.68 | 3500 | 62 | 67 |
| **Metsis** | All four | 1120 | 54 % | 2.20 | 0.66 | 4300 | 71 | 72 |
| **KÄRT** | Front | 980 | 62 % | 2.42 | 0.45 | 3400 | 91 | 86 |
| **Paasik** | Rear | 4000 | 42 % | 3.45 | 0.95 | 8200 | 115 | 63 |
| **Jonnipunn** | Rear | 1560 | 38 % | 1.70 | 0.80 | 7600 | 20 | 40 |
| **Kolhoosnik** | Rear | 2700 | 48 % | 3.30 | 0.95 | 10000 | 96 | 61 |
| **Külgkorv** | Rear | 420 | 33 % | 1.45 | 0.66 | 1700 | 44 | 86 |
| **Eilne** | Rear | 1230 | 35 % | 2.41 | 0.46 | 3800 | 173 | 104 |
| **Kolmas ratas** | Rear | 470 | 37 % | 1.83 | 0.66 | 1900 | 29 | 79 |

| Car | Tyres, front / rear | Steering | Softness | Brakes | Unwillingness to turn, kg·m² |
| --- | --- | --- | --- | --- | --- |
| **Siguli** | 1.01 / 1.08 | 6.50 | 1.00 | 1.00 | 1049 |
| **Mull** | 1.02 / 1.26 | 7.60 | 1.25 | 0.85 | 187 |
| **Esimees** | 0.98 / 1.02 | 3.80 | 2.10 | 0.76 | 4950 |
| **Viuh** | 1.30 / 1.42 | 9.00 | 0.45 | 1.25 | 568 |
| **Kahlaja** | 0.92 / 0.98 | 4.20 | 2.10 | 0.70 | 415 |
| **Mossu** | 1.02 / 1.06 | 5.20 | 1.50 | 0.88 | 1377 |
| **Sapakas** | 1.06 / 1.00 | 8.50 | 1.20 | 0.95 | 910 |
| **Taatsun** | 1.08 / 1.08 | 8.00 | 0.70 | 1.00 | 1110 |
| **Sirje** | 1.10 / 1.18 | 6.80 | 0.80 | 1.08 | 1523 |
| **Simmanibuss** | 1.06 / 1.18 | 4.80 | 1.40 | 0.80 | 2045 |
| **Metsis** | 1.04 / 1.17 | 5.80 | 1.30 | 0.95 | 1323 |
| **KÄRT** | 1.22 / 1.24 | 8.00 | 0.60 | 1.15 | 1400 |
| **Paasik** | 1.00 / 1.12 | 4.40 | 1.15 | 0.80 | 14521 |
| **Jonnipunn** | 1.05 / 1.25 | 5.00 | 0.55 | 0.80 | 1045 |
| **Kolhoosnik** | 1.10 / 0.92 | 4.40 | 0.80 | 0.80 | 7892 |
| **Külgkorv** | 1.06 / 1.12 | 5.50 | 0.70 | 0.75 | 215 |
| **Eilne** | 1.40 / 0.94 | 6.20 | 1.10 | 1.08 | 2963 |
| **Kolmas ratas** | 1.16 / 1.14 | 6.50 | 1.20 | 0.90 | 384 |

The last column is worked out from mass, wheelbase and `swing`.

| Car | Ground clearance | Wheel, radius with tyre | Tyre width | Deep snow holds it |
| --- | --- | --- | --- | --- |
| **Siguli** | 170 mm | 292 mm | 155 mm | 1.00 |
| **Mull** | 150 mm | 240 mm | 115 mm | 1.18 |
| **Esimees** | 180 mm | 350 mm | 205 mm | 0.93 |
| **Viuh** | 75 mm | 280 mm | 250 mm | 2.14 |
| **Kahlaja** | 500 mm | 600 mm | 440 mm | 0.07 |
| **Mossu** | 185 mm | 300 mm | 165 mm | 0.87 |
| **Sapakas** | 190 mm | 292 mm | 150 mm | 0.81 |
| **Taatsun** | 160 mm | 295 mm | 175 mm | 1.12 |
| **Sirje** | 165 mm | 298 mm | 185 mm | 1.08 |
| **Simmanibuss** | 190 mm | 300 mm | 170 mm | 0.83 |
| **Metsis** | 240 mm | 333 mm | 175 mm | 0.44 |
| **KÄRT** | 150 mm | 292 mm | 195 mm | 1.24 |
| **Paasik** | 210 mm | 450 mm | 220 mm | 0.64 |
| **Jonnipunn** | 400 mm | 610 mm | 210 mm | 0.14 |
| **Kolhoosnik** | 245 mm | 460 mm | 400 mm | 0.44 |
| **Külgkorv** | 125 mm | 340 mm | 105 mm | 1.39 |
| **Eilne** | 150 mm | 308 mm | 225 mm | 1.25 |
| **Kolmas ratas** | 152 mm | 285 mm | 140 mm | 1.16 |

The last column is worked out from the others: 1 is Siguli, and less is better. Kolhoosnik has 400 mm of rubber on each side of the rear axle, because there are two tyres, and 190 mm in front. Jonnipunn's front wheels are smaller, 330 mm and 150 mm wide, and so are Viuh's, 255 mm and 190 mm wide, and Kahlaja's, 560 mm and 400 mm wide.

## What comes out of them

Measured with the real physics by the check `car-dynamics`, on a ploughed road unless it says otherwise. Bends begin at 32 km/h with full lock. The slide is the largest within four seconds, light braking begins at 65 km/h, and the speed in deep snow is the one after twelve. Run `npm test car-dynamics` in `tests/`, and copy the lines that begin with `measured` in `tests/out/car-dynamics.txt`.

| Car | 0–36 km/h | 0–54 km/h | Fastest | Stops from 43 km/h | Turns in 1.6 s, coasting → full gas | Slides at most, full gas in a bend | Tail steps out, light braking in a fast bend | Full gas in deep snow | Turns on ice in 10 s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Siguli | 3.8 s | 6.5 s | 69 km/h | 15.1 m | 42° → 51° | 64° | 8° | 10 km/h | 1.8 |
| Mull | 4.7 s | 19.9 s | 56 km/h | 17.3 m | 49° → 40° | 3° | 13° | 10 km/h | 2.1 |
| Esimees | 4.4 s | 7.2 s | 82 km/h | 19.4 m | 35° → 38° | 36° | 5° | 10 km/h | 1.7 |
| Viuh | 2.6 s | 4.0 s | 100 km/h | 12.2 m | 52° → 62° | 75° | 6° | 7 km/h | 1.9 |
| Kahlaja | 3.0 s | never | 44 km/h | 20.5 m | 42° → 24° | 3° | 9° | 43 km/h | 2.2 |
| Mossu | 4.0 s | 7.6 s | 64 km/h | 16.9 m | 41° → 48° | 59° | 8° | 11 km/h | 1.8 |
| Sapakas | 3.4 s | 7.1 s | 60 km/h | 15.8 m | 42° → 36° | 7° | 12° | 14 km/h | 1.9 |
| Taatsun | 4.1 s | 6.7 s | 76 km/h | 15.1 m | 46° → 57° | 79° | 10° | 8 km/h | 1.8 |
| Sirje | 3.5 s | 5.7 s | 74 km/h | 14.1 m | 44° → 50° | 57° | 7° | 10 km/h | 1.8 |
| Simmanibuss | 4.4 s | 9.1 s | 61 km/h | 18.5 m | 42° → 29° | 1° | 6° | 13 km/h | 1.9 |
| Metsis | 3.0 s | 6.2 s | 66 km/h | 15.8 m | 45° → 34° | 2° | 10° | 33 km/h | 2.3 |
| KÄRT | 3.3 s | 5.3 s | 79 km/h | 13.3 m | 51° → 32° | 2° | 7° | 11 km/h | 2.1 |
| Paasik | 6.6 s | 23.5 s | 55 km/h | 18.6 m | 31° → 27° | 2° | 4° | 15 km/h | 1.9 |
| Jonnipunn | never | never | 35 km/h | 18.5 m | 49° → 44° | 2° | 6° | 22 km/h | 1.5 |
| Kolhoosnik | 5.0 s | 14.2 s | 55 km/h | 18.6 m | 38° → 34° | 2° | 9° | 18 km/h | 1.7 |
| Külgkorv | 3.4 s | 5.4 s | 79 km/h | 19.3 m | 42° → 27° | 3° | 12° | 7 km/h | 1.9 |
| Eilne | 3.5 s | 5.6 s | 96 km/h | 14.1 m | 44° → 42° | 50° | 15° | 9 km/h | 1.9 |
| Kolmas ratas | 2.9 s | 6.5 s | 70 km/h | 16.5 m | 52° → 37° | 5° | falls over | 12 km/h | 1.9 |

How to read it: with rear-wheel drive the second number of the turn is larger, with front-wheel drive it is smaller. Kahlaja does not notice deep snow at all, and Metsis goes through it at half its speed; nobody else comes near them. Sapakas hardly slides, because the engine presses on the driven wheels and there is little power to break them loose. Paasik does not slide at all under gas: 115 horsepower have four tonnes to move. Jonnipunn loses a third of its speed in deep snow where Siguli loses six sevenths, and turns on a saucer. Mull needs three times as long as Siguli to reach 54 km/h, and turns nearly as far as KÄRT. Eilne has the highest speed after Viuh and needs the longest road for it; gas in a bend does nothing at first, and after four seconds the tail is 50° out. Nobody else's comes out so late and so far. Kolmas ratas turns further than Siguli off the gas and less than Metsis on it: the single wheel in front has little to hold on to once the weight moves back. Braking in a fast bend has no angle of the tail, because by then it lies on its side. Esimees needs the longest road to stop. Viuh is the quickest in everything that has to do with a ploughed road, and the slowest of all beside it. Kahlaja is the other way round: quick off the mark, soon out of breath, the last to stop, and on the open lake it leaves everybody behind.

Külgkorv is the only one that is not the same to both sides. The table shows its bends to the left. Measured by the same check:

| What | To the left | To the right |
| --- | --- | --- |
| Turns in the same time, at the same lock | 24° | 33° |
| The basket leaves the road by | 0° | up to 17° |
| Hands off the bars for 1.5 s, full gas from 22 km/h | | 3.4° off the line |
| Hands off the bars for 1.5 s, on the brakes | 3.0° off the line | |

All other cars turn as far to one side as to the other and keep their line, and the check says so.

## What each one would like to do

Every car has one thing it would like to do once, and says so on its card in the garage. It follows from the figures above: it is what this car does better than the others, or at least with more conviction. The exact conditions are in [ACCOMPLISHMENTS.md](ACCOMPLISHMENTS.md#in-its-own-way-omamoodi-18), the code in `js/ownWays.js`. Measured with an autopilot.

| Car | Would like to | Why this one, and what was measured |
| --- | --- | --- |
| Siguli | Turn round on the road with the handbrake | Light, short, and with a tail that lets go before the nose. 40 km/h is enough: with the handbrake held for two seconds it comes round by 110 to 150 degrees. |
| Mossu | Roll 140 metres by himself | Heavy, on easy tyres. From 50 or 60 km/h he rolls 160 to 350 metres, by where the hills are. |
| Sapakas | Reverse 50 metres | Its engine is in the back, so in reverse it is in front. Ten seconds. |
| Taatsun | Swing its tail three times | Rear-driven and tail-happy. From 40 km/h with full gas, the wheel goes over to the other side as soon as the nose leaves the line of the road. Ordinary driving up to 64 km/h never does it. |
| Sirje | Stop from 60 km/h in a straight line | The best brakes and the steadiest back. 3.5 seconds, and 0.01 radians off the line. |
| Simmanibuss | Drive 300 metres without waking the accordion | Tall and soft: in the bends it leans 0.027 radians at 30 km/h and 0.050 at 40, and a wheel held over for 0.2 seconds leans it 0.07. It wakes at 0.055. A full stop nods 0.070, a gentle one 0.030, which is where it wakes. Pulling away does not count. |
| Metsis | Stand still in the middle of nowhere | Four driven wheels and clearance. Someone has to get it there first. |
| KÄRT | Keep 45 km/h for 30 seconds, no brakes | Front-driven and steady, so a bend needs no brake. |
| Mull | Full gas for 30 seconds | Thirteen horses: flat out it does 53 km/h and holds every bend of the main road. |
| Esimees | Stay under 22 km/h for 35 seconds | Two tonnes and a dance floor of a bonnet. It is a car for being seen. |
| Viuh | Reach 85 km/h | Ten seconds from a standstill, on the straight in the south. |
| Kahlaja | 150 metres through deep snow | 430 kilograms on balloons. Between the trees an autopilot managed 130 to 230 metres in one go. |
| Paasik | One round of line 94 | Seven metres of patience. About a minute and a half at 40 km/h. |
| Jonnipunn | Push a silage bale 7 metres | Its pull, at walking pace, against 420 kilograms. |
| Kolhoosnik | Carry something 200 metres without a bang from the back | Empty it cannot: the count begins with a load. Three cans stay down up to 29 km/h and land fourteen times on the way to the shop from 32 on. Thirty sacks land once. |
| Külgkorv | Fly the basket for 2.2 seconds | The only one with something to lift. An autopilot at 65 km/h keeps it up for 2.8 seconds in the longest right-hand bend of the main road. |
| Eilne | Drive exactly 88 km/h | Heavy, smooth and with a long breath: it goes past the figure slowly enough to hit it. Most of the others never get that far. From a standstill it needs one of about ten stretches of the main road. |
| Kolmas ratas | Take a bend on two wheels | The only one that can. A wheel has to hang in the air for 0.9 seconds and come down again on the side it belongs to. About 40 km/h, the wheel hard over, and straight again as soon as it lifts. |

## Car by car

### Siguli, "The Piglet"

- **Type:** a small, square, rear-wheel drive family saloon of the seventies. The car every yard had.
- **Whose:** yours, from the start. Always starts, except on Mondays.
- **Drives:** the measure for all the others. Light, honest and willing. The tail comes along with the gas and is easy to catch.
- **Inside:** a plain black dashboard with a ribbon of wood, one square of dials, and a horn ring of chrome. A folded blanket on the back seat.
- **Advice:** *Rear-wheel drive: give it gas, and the tail comes along.*
- **Keep:** the way it drives does not change, because players know this car by heart. The check `handling` compares how it pulls, stops and turns with version 1.26.0. When the physics changed in 1.27.0, its tyres were chosen anew so that it still drives like itself. In deep snow it is the measure: `heldBySnow` is 1. In a long slide under full gas it is a little calmer than it was.

### Mossu, "The barn find"

- **Type:** a long, solid saloon of the late sixties, made for bad roads.
- **Whose:** nobody's. Stood under hay for twenty years. Earned with one finished evening.
- **Drives:** long, soft and unhurried. Stands high for a saloon. Slow steering, much lean, weak brakes. Slides less than the other cars of its kind, and lazily.
- **Inside:** a wide arc of a speedometer, a big thin wheel with a full horn ring, brown leatherette, and a glove compartment of wood. Somebody forgot a briefcase.
- **Advice:** *Long and soft. Ask for a bend well in advance.*
- **Sounds:** lower than Siguli, and a little louder.

### Sapakas, "The hunchback"

- **Type:** a tiny car with an air-cooled engine behind the rear axle.
- **Whose:** the pastor's. Earned by the lift to the pub.
- **Drives:** the lightest of the saloons and the shortest, with quick steering. Weight on the driven wheels gives it a good start and keeps it out of trouble in snow better than any other saloon with two driven wheels. The heavy tail (`swing`) makes it slow to start turning for so small a car. Gas alone does not swing it round. The handbrake does, and braking in a fast bend lets the tail step out more than in any other car.
- **Inside:** a painted metal dashboard in the colour of the car, one ivory clock for everything, and an ivory wheel. On the shelf lies a map of the village, on the back seat a basket of apples.
- **Advice:** *The engine is in the back: good grip, but a heavy tail.*
- **Sounds:** high and bright, with a small horn.

### Taatsun, "The old sport"

- **Type:** a long-bonnet, short-tail coupé from Japan, early seventies.
- **Whose:** Arvo's, from his youth. Earned with the bus.
- **Drives:** strong, light and low, with the same tyres at both ends, so the rear lets go first and fast. Quick steering, stiff springs, hardly any lean. The wheels spin so much at the start that Siguli is quicker to 36 km/h. After that it flies. Bad in deep snow.
- **Inside:** two deep tunnels for speed and revs, three small dials turned to the driver, and a wooden rim on drilled spokes.
- **Advice:** *Plenty of power, little weight at the back. Ask the throttle, do not order it.*
- **Sounds:** bright and loud.

### Sirje, "The company car"

- **Type:** a slippery hatchback of the eighties with a double wing.
- **Whose:** Urmo's, from his days in the city. Earned at the card table.
- **Drives:** nearly as strong as Taatsun, but grown up. The long wheelbase and the best rear tyres let the tail come round later and more calmly than in Siguli or Taatsun, but with enough gas it comes. The quickest of the saloons with rear-wheel drive, with good brakes.
- **Inside:** grey-blue plastic, square and sensible, with a rev counter that Urmo looked at more often than the road. Three headrests in the back, and the briefcase of a working man.
- **Advice:** *A long wheelbase: it keeps straight even when the driver does not.*
- **Sounds:** close to Siguli, only calmer.

### Simmanibuss, "The dance band van"

- **Type:** a round-nosed van of the seventies, with front-wheel drive in this village.
- **Whose:** the village band's. Earned with the choir.
- **Drives:** a tonne and a quarter, and as tall as it is wide. Slow to start and slow to stop, dives when it brakes and leans like a ship. Gas lifts weight off the wheels that pull, and pushes it straight on. Plan ahead.
- **Inside:** bare metal, two dials, and red seats. The glove compartment says *Tants reedel* (dance on Friday). Behind the seats there is no bench but bare planks, with a crate of bottles and the accordion in its case.
- **Advice:** *Front-wheel drive and a double bass: slow to get going, slower to stop.*
- **Sounds:** low, with a horn of three notes.

### Metsis, "The forest ranger's 4x4"

- **Type:** a short, tall, square off-roader of the late seventies.
- **Whose:** the forest ranger's. Earned with the moose.
- **Drives:** goes through deep snow more than twice as fast as any other. It stands 24 cm above the road, higher than any other but the tractor. Tall and short, so it lurches: it leans, dives, and tucks its nose in when you brake into a bend. Spins fastest on the ice. Stops no better than the rest, which is the lesson of it.
- **Inside:** a dashboard in the colour of the car, a row of round dials, a row of switches, a grab handle for whoever sits beside, and three levers on the floor. A coil of rope on the back seat.
- **Advice:** *Four-wheel drive: it goes through drifts. Braking is still up to you.*
- **Sounds:** rough and loud.

### KÄRT, "The one that talks"

- **Type:** a wedge-shaped coupé of the eighties, as somebody imagined the future.
- **Whose:** its own. Earned with eight lines of Muri's list.
- **Drives:** low, flat in a bend and quick, with better brakes than any other car with a roof, and most of the weight in front. Front-wheel drive: too much gas runs wide, easing off tucks it in. It lies low and on wide tyres, so deep snow holds it hard. The weight on its driven wheels makes up for that.
- **Inside:** figures that glow green, a yoke instead of a wheel, and a line of text with an opinion.
- **Advice:** *Front-wheel drive: gas pushes the nose wide. Ease off in the bend, and it turns.*
- **Sounds:** the lowest and quietest. It has nothing to prove. What it says is in `js/kartTalk.js`.

### Mull, "The Bubble"

- **Type:** a bubble car of the fifties: an egg of tin with a motorcycle engine behind the seat. The whole front is the door, and the steering wheel swings out with it.
- **Whose:** Maie's, who keeps it under the letterboxes of the flats. Earned with `beat maie`, a race.
- **Drives:** 360 kg and thirteen horses. Half as long between the axles as any saloon, so it darts round a bend, hops over ridges and nods at everything. It gathers speed slowly and must not lose it again: whoever brakes for a bend pays for it on the whole next straight. Brakes in a fast bend turn the tail, gas never does. A fence has to be earned.
- **Inside:** one bench of red plaid for you and Muri, a bar with one small clock on the door, a thin white wheel, and the road right in front of your toes. The gear lever is on the wall.
- **Advice:** *Thirteen horses, but small ones. Do not lose your speed: you will not be given another.*
- **Sounds:** a single small cylinder in a hurry, and a horn that says please.
- **Aboard:** two behind the seat, four in the crate on the roof, and one on the trunk, looking back. The trunk is a real one, tied on behind.
- **How it is made:** `js/bubbleShape.js` is the egg, `js/bubbleCoach.js` the metal and the door, `js/carMull.js` the figures, `js/cockpitMull.js` the driver's place. It is drawn on four wheels, the hind ones close together. Whoever gets out does so through the face: `doorway` says how far the door turns and where the foot goes.

### Esimees, "The Chairman"

- **Type:** a black limousine of the early sixties with tail fins, seven seats and buttons instead of a gear lever. Its kind drove chairmen, and later brides.
- **Whose:** Rein's, who hired it for a wedding in 1994. Earned with `beat rein`, a race.
- **Drives:** two tonnes, 195 horses and 5.3 metres. It gathers speed like a rumour and keeps it. The softest springs of all: it bows when it brakes and lies down in a bend. Slow steering, much weight that does not want to turn, and the longest way to stop. The tail comes too, late and with dignity.
- **Inside:** walnut from door to door, a fan of a speedometer, four buttons where a gear lever would be, and grey cloth. The telephone has no dial, because only the chairman could ring. On the back seat lies a bouquet that nobody caught.
- **Advice:** *Two tonnes and eight cylinders. Take the bends as if you were carrying soup.*
- **Sounds:** eight cylinders that would rather not be mentioned.
- **How it is made:** `js/carEsimees.js`, with an ordinary coach on a longer `Stance` (`ESIMEES_STANCE`).

### Viuh, "The Whoosh"

- **Type:** a single-seater of the early seventies, as they were raced on the tracks of this corner of Europe: a wedge of thin metal, wheels that stand outside, a wing on stilts, and an engine that nobody covered. Later somebody made a luggage rack for it, which comes off when there is nothing to carry.
- **Whose:** Linda's, who has three children and wanted one seat. Hers is red, because the children had heard that red is faster. Earned with `beat linda`, a race.
- **Drives:** a hundred horses and 455 kg. It is at 54 km/h before Siguli is at 40, stops in the shortest distance, turns in at once and does not lean. Full gas in a bend turns it round, so the foot has to learn manners. It lies on its belly: a drift that Siguli ploughs through is a wall here, and the yards have to be taken gently.
- **Inside:** there is no inside. A small wheel, a rev counter turned so that the good part stands on top, a dial for the heat, and the speedometer of a child's bicycle. The knob on the gear lever came off a sledge.
- **Advice:** *A hundred horses and less than half a tonne. Add the throttle like salt.*
- **Sounds:** high, hard and loud, with a horn that is in a hurry.
- **Aboard:** Muri and three more sit out on the side pods with their legs in the wind, four on the luggage rack, back to back. What is carried rides on the rear wing, out of the driver's view.
- **How it is made:** `js/racerShape.js` is the wedge, `js/racerCoach.js` the metal, `js/carViuh.js` the figures, `js/cockpitViuh.js` the driver's place, all on `RACER_STANCE`. `perch` says how much higher than the driver one sits outside. There is no door: `doorway` says how high one climbs to get out.

### Kahlaja, "The Wader"

- **Type:** a lake crawler, as fishermen build them in their own sheds: four inner tubes of a lorry held together with straps, somebody's engine, and whatever was at hand for a body. Here it was an old rowing boat.
- **Whose:** Mall's, or her cat's. Earned with `burbot`, by bringing a sausage to a hole in the ice.
- **Drives:** 430 kg on tyres that would carry a lorry, so the snow does not bend under it. It is the only car for which there is no road and no beside the road: across a field it is as fast as on the ploughed lane, and that is 44 km/h. It pulls away eagerly, then the tubes do as they like: it hops, sways, answers the wheel when it has finished swaying, and stops last of all. All four wheels pull, so the tail stays behind.
- **Inside:** one sits in a boat, high up and in the wind, behind a flat pane on a frame. A wheel, a few dials on a board, a thermos, and the bow ahead.
- **Advice:** *You will not need a road. But do hold on.*
- **Sounds:** one small engine that works hard, and a horn meant for fog.
- **Aboard:** three on the thwart, four on the boards over the wheels. The oars stand up behind, in case. It has no mirrors.
- **How it is made:** `js/waderShape.js` is the hull and the frame, `js/waderCoach.js` the wood and the metal, `js/carKahlaja.js` the figures, `js/cockpitKahlaja.js` the driver's place, all on `WADER_STANCE`. The tyre is the pattern `balloon` in `js/carWheels.js`.

### Paasik, "Old Limestone"

- **Type:** a small county bus of the seventies with a front engine, rounded corners, skylights along the roof and one folding door. Seven metres long.
- **Whose:** Arvo's. Earned with the spare key, by waiting for him at the bus stop.
- **Drives:** four tonnes on a long wheelbase. Pulls away like anything else, and is out of breath at 40 km/h. Slow steering, wide bends, a long way to stop. It sways, but the tail stays where it is. The camera stands farther back and higher, because there is more to see past.
- **Inside:** a flat ivory wheel as large as a tray, a grey metal panel, and a woven rug with a cup of coffee over the engine. Muri has the conductor's seat.
- **Advice:** *A bus does not brake. A bus makes plans to stop.*
- **Sounds:** the lowest and loudest, with a horn of two notes.
- **Aboard:** Arvo on the first bench with a remark now and then (`js/borrowedBus.js`), and Heino asleep behind him. His own bus stays away meanwhile, because it is this one. At the bus stop the door opens. Singers, the pastor and Santa get a bench each.
- **How it is made:** `js/busShape.js` is the body, `js/busCoach.js` everything on and in it, `js/busSkin.js` the paint and the lettering. `js/busModel.js` puts the same metal on Arvo's bus.

### Jonnipunn, "Old Stubborn"

- **Type:** a small farm tractor of the late fifties with one upright cylinder. The cab is home-made, with a window from the old sauna and a kitchen curtain, and so is the box behind.
- **Whose:** Jaan's, behind Tamme. He has been about to get it started since 1987. Earned with `tractor`, by pulling it until it runs.
- **Drives:** twenty horses, and not in a hurry: 35 km/h, and that is that. But it stands 40 cm above the road on wheels as tall as a kitchen table, so deep snow is a road like any other. A wheelbase shorter than any car's turns it on the spot. A tall seat, stiff everything, and brakes for a field.
- **Inside:** no doors and no side windows. A sauna window with a bar across it, dials on the bonnet's end, a big thin wheel, two round mirrors on sticks. Muri has a cushion on the fender.
- **Advice:** *No need to hurry. He is not going to either.*
- **Sounds:** one stroke at a time. The lid on the exhaust jumps with each one, and a puff goes up.
- **Aboard:** three look where it is going, three look where it has been, and one sits on the fender. The boot is the box behind, and its tailboard drops down.
- **How it is made:** `js/tractorShape.js` is the outline, `js/tractorCoach.js` the metal and the boards, `js/cockpitTractor.js` the driver's place. `js/jaansTractor.js` is the same tractor in Jaan's hands.

### Kolhoosnik, "The Old Collective"

- **Type:** a lorry of the fifties with a long nose, round wings and a flat wooden bed, of which every collective farm had a few and some had nothing else.
- **Whose:** Asta's, who is married to Heino at Lepa. Until now she was only a voice from the cellar. She drove it, in all weathers, and every frosty evening the water was let out of it and every morning poured back hot. One evening the chairman said: no need tomorrow. That was thirty years ago, and she has put a quilt over it. Earned with `hot water`, by fetching ten litres.
- **Drives:** slowly and honestly, and in two ways. Empty, its tail jumps on the ridges of packed snow from about 32 km/h, the bed bangs, and in a bend the tail steps out by 9 to 13 degrees. With thirty sacks on the bed it lies still and steps out by one. It then needs 13 seconds instead of 5 to reach 36 km/h. High wheels and twin tyres take it through deep snow at half the speed it has on the road.
- **Inside:** sheet metal painted like the outside, one round cluster of dials, a long crooked lever, a bench for two and a flat windscreen in two halves.
- **Advice:** *Empty, it jumps. Like Heino when somebody mentions work.*
- **Sounds:** a low, unhurried six, and a horn that means it. The bed has a voice of its own, and so have the cans.
- **Aboard:** seven on two benches at the front of the bed, backs to the cab first. Behind them there is room for one load at a time.
- **How it is made:** `js/lorryShape.js` (its measures) and `js/lorryCoach.js` (cab, wings, bed) on `LORRY_STANCE`, with `js/carWheels.js` for the twin wheels. The jumping is in `js/tailSprings.js`, for any car with `sprungFor`, and nothing there knows this one by name. What lies on the bed is a table, `js/bedLoads.js`; a new load is an entry there. `Dynamics.carrying` works out what the car becomes with it. Until it is earned, the same lorry stands under its quilt at Lepa (`js/waitingLorry.js`).

### Külgkorv, "The Sidecar"

- **Type:** a heavy motorcycle of the fifties with a basket on its right-hand side. On the island of Kihnu women drove them everywhere, to the shop, to church and across the ice, and some still do.
- **Whose:** Leena's, Kaja's grandmother, who came over the ice for one evening forty years ago. Earned with `one ski`, by bringing the ski for its third wheel.
- **Drives:** nothing on it is in the middle. The wheel that pulls stands on the left and the weight sits on the right, so the throttle pulls it to the right and the brake to the left. In a bend to the left it leans on its third wheel, sits down and takes its time. To the right it turns in at once, the basket gets light, and then it flies. 420 kg and 44 horses are quick off the mark; two narrow tyres that brake are not quick to stop. It lies low and cuts into deep snow like a knife into porridge, and gets about as far.
- **Inside:** there is no inside. A handlebar with two mittens on it, one dial between them, and the road. To the right sits Muri in goggles behind a windscreen of his own, with a rug of Kihnu skirt cloth.
- **Advice:** *It pulls right on the throttle and left on the brake. Muri is on the correct side.*
- **Sounds:** two large cylinders that take turns, and a horn that starts high and thinks better of it.
- **Aboard:** two on the pillion, one on the nose of the basket, four on the rack. Whoever is given a lift sits behind you and holds on.
- **How it is made:** `js/sidecarShape.js` holds the lines of basket, tank and wings, `js/sidecarCoach.js` the metal, `js/carKulgkorv.js` the figures, `js/cockpitKulgkorv.js` the driver's place, all on `SIDECAR_STANCE`. The one who drives is a whole figure here and not a silhouette behind glass (`js/rider.js`): the hands stay on the bars and the feet on their boards whatever the machine does. The basket is the vehicle's right, which is negative x.

### Eilne, "Yesterday's"

- **Type:** a wedge of a coupé from the early eighties. Bare brushed steel instead of paint, two doors hinged in the roof, slats over the rear window, and a large engine behind the rear axle that promises more than it has.
- **Whose:** somebody's who left it at Õie's in 1987 and said he would be back yesterday. Earned with `yesterday`, by pulling its door open once she has stopped waiting.
- **Drives:** in two halves. First nothing happens: a third of the weight is in front, so the nose takes its time and gas makes the bend wider. Then everything happens: the engine swings on behind the axle like a bucket on a rope, slowly, and much farther than one had in mind. Whoever lifts off in time never meets the second half. 173 horsepower pull 1.2 tonnes no quicker than Sirje's 80 pull her, and that is the disappointment everybody remembers. Given a long road it ends at 96 km/h.
- **Inside:** grey, low and narrow, with a sill like a garden wall. A row of square dials, a clock on top of the dashboard, and one figure on the speedometer marked with nail varnish.
- **Advice:** *The engine sits in the tail. For a long time nothing happens, and then all of it does.*
- **Sounds:** a deep hum from behind, and a horn of two polite notes.
- **Aboard:** three behind the seats with their knees up, four on the roof. The boot is in front.
- **How it is made:** an ordinary body (`js/carBody.js`) with its own shape and steel, on `EILNE_STANCE`; the wheels on it are wider behind than in front. `js/roofDoors.js` cuts the doors out of the finished metal with `js/cutMetal.js`, which `js/carDoor.js` uses too, and only when somebody is about to open them. In the garage they go up by themselves, as long as there is room under the lamp. `js/cockpitEilne.js` is the driver's place. What happens at 88 km/h is in `js/backIn1987.js` and has nothing to do with how it drives.

### Kolmas ratas, "Third Wheel"

- **Type:** a small delivery van of the seventies with one wheel in front and two behind. Three wheels counted as a motorcycle, so the tax was lower and the licence easier. Its body is of plastic, and its makers knew what people said about it.
- **Whose:** Kusta's, who travels with bowls and rags and has never in his life sold anything. He swapped the fourth wheel for a bowl. Earned with `good swap`, by finding him a rooster for a horn.
- **Drives:** light, narrow and willing, and then it lies down. 470 kg and 29 horses take it to 36 km/h quicker than Siguli. In a bend the gas is the safe pedal: the weight goes back to where there are two wheels, and the nose pushes wide. Lift off or brake with the wheel hard over from about 40 km/h, and the inner wheel comes up. Up to then it is a game, and it can be won: straighten the wheel and it comes down again. Ordinary driving round the village never lifts it.
- **Inside:** a thin wheel, one dial, two people with a bulge between their knees where the front wheel and the engine live, and behind them shelves with bowls.
- **Advice:** *In a bend, keep your foot on the gas or pray. Brake only when going straight.*
- **Sounds:** a small, eager engine right beside your feet, and a horn of two cheerful notes.
- **Aboard:** three between the shelves, four on the roof, who get down more quickly than they got up.
- **How it is made:** an ordinary body (`js/carBody.js`) with its own shape, on `KOLMAS_STANCE`, which is a `TricycleStance`: it knows how a body lies on three points and how far it is to the edge. `js/carKolmas.js` holds the figures and the paint, `js/cockpitKolmas.js` the driver's place. Going over is in `js/tipping.js`, and nothing there knows this car by name. Until it is earned, the same van lies by the main road (`js/shopOnItsSide.js`).

## Adding or tuning a car

Follow [QUALITY.md](QUALITY.md). For a car it means:

1. **Study the real type first.** Find its weight, weight distribution, wheelbase, driven axle, power, torque, tyre size, ground clearance and height, and read what owners and testers of the time said about driving it. Look at photographs from the front, side, rear and three-quarters. Ordinary cars are drawn on axles 2.29 m apart. Anything much shorter or longer needs its own `Stance`, as Esimees and Eilne have. What is not a box with a cabin on top needs its own `coachwork` too, as Mull, Viuh, Kahlaja, Paasik, Jonnipunn, Kolhoosnik and Külgkorv have; a car that may fall over says in its stance where its flanks touch the ground (`flanks`, `liesAt`, `liesAside`); a shape with one skin all the way round takes its panes from `js/skinPanes.js`. What a car does not say itself comes from `ORDINARY` in `js/cars.js`. For the sound, listen to one. Numbers and facts may be used; pictures, badges and texts stay out.
2. **Say its character in one sentence** before you choose figures. If an existing car already fits the sentence, choose another type.
3. **Fill in the figures** from the real ones (`dynamics` stays on one line, because the check `docs` reads it), then exaggerate a little: the difference has to be felt on snow at 40 km/h.
4. **Measure:** `npm test car-dynamics handling garage garage-drive`. The first one has rules about what each driven axle does. Sapakas, Mull, Esimees, Kahlaja, Paasik, Jonnipunn, Kolhoosnik, Külgkorv, Eilne and Kolmas ratas are the exceptions by name; if a new car breaks a rule for a good physical reason, change the rule and say why. Compare the `measured` lines with the table above and with what the real car is known for.
5. **Drive it by hand,** straight after Siguli: a start, a bend with and without gas, a stop, the handbrake, a drift, deep snow and the lake. On a keyboard and in a phone's shape.
6. **Look at it** from all sides, by night and in the garage, beside your photographs. Snow, lamps, plate, passengers and things on the roof belong to it too. The rack is there only while something stands on it, so look at the car with it and without. What carries it is built by `buildRackFeet` in its coachwork, and nothing else may hang on that. Then `npm test budget`: a new car needs no more triangles and meshes than the others, because neighbours drive it too. [PERFORMANCE.md](PERFORMANCE.md#shapes) tells how. From a little way off it is drawn with fewer triangles by itself; `npm test detail` shows whether one sees it.
7. **Write its name, clue, description and advice** in both languages, and give it a `voice`. It also needs a boot: an entry in `BOOTS` (`js/bootRoom.js`), and something it would like to do once: a hint and captions in `js/ownWayPictures.js`, a measure in `js/ownWays.js`.
8. **Update** this document, [VILLAGE.md](VILLAGE.md), [ACCOMPLISHMENTS.md](ACCOMPLISHMENTS.md), [DESIGN.md](DESIGN.md), the modules in [ARCHITECTURE.md](ARCHITECTURE.md), and the number of cars wherever it is counted: `grep -rniE "eighteen (cars|characters|ways)|Cars \(18\)|=== 18" docs tests --include='*.md' --include='*.mjs' --exclude-dir=node_modules`. A new deed goes into `tests/scenarios/garage.mjs`.
