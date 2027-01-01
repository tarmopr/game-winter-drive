# Härmaküla: guide for agents

A small Three.js game about driving a car through a snowy Estonian village at night. Plain HTML, CSS and ES modules, no build step. Live at https://tarmopr.github.io/game-winter-drive/.

Read what the task needs before you change anything:

| Document | Read it when you |
| --- | --- |
| [docs/TODO.md](docs/TODO.md) | **Start or go on with any work.** What is asked for, in work and done |
| [docs/QUALITY.md](docs/QUALITY.md) | Make anything new, or change how something looks, sounds, moves or plays. **How to work here.** |
| [docs/DESIGN.md](docs/DESIGN.md) | Add or change anything a player sees, hears or reads |
| [docs/VILLAGE.md](docs/VILLAGE.md) | Write a line for somebody, or need to know who lives where |
| [docs/CARS.md](docs/CARS.md) | Touch a car or how cars drive, or write something about one |
| [docs/SEASONS.md](docs/SEASONS.md) | Work on spring, summer or autumn, or need to know what Estonia looks like then |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Touch the code |
| [docs/PERFORMANCE.md](docs/PERFORMANCE.md) | **Add or change anything that is drawn or runs in every frame:** a house, a car, a person, a story, an effect |
| [docs/TESTING.md](docs/TESTING.md) | Check your work, by script or by looking |
| [docs/ACCOMPLISHMENTS.md](docs/ACCOMPLISHMENTS.md) | Need to know how something is found, earned or tested |
| [README.md](README.md) | Want the player's view, or to run it locally |
| [RELEASELOG.md](RELEASELOG.md) | Want to know what came when |

## What must stay true

1. **It feels good, runs smoothly and stays calm.** Nothing, however real or pretty, may make it slow, choppy or tiring to play. Nobody can lose, die or run out of time. No scores to chase, no nagging, no daily rewards.
2. **Everything beyond the eight deliveries is optional and discovered.** Hint, never instruct. A joke is not explained.
3. **It is Estonian.** Folklore, food, manners and weather come first, with dry humour. See [docs/DESIGN.md](docs/DESIGN.md).
4. **Every spoken line has two languages:** Estonian first, then English that is funny in its own right.
5. **All content is original.** No brands, logos or quoted songs. The cars are nods to old ones, under village names.
6. **Every car has its own character, and it comes from physics:** weight, power, wheelbase, driven axle, where the engine sits, how tall it is, its ground clearance and its wheels. Figures, never a special case. As real as a driver can feel, never at the cost of play, frame rate or simple code. See [docs/CARS.md](docs/CARS.md).
7. **People are treated kindly.** Sauna guests are comic and covered. Urmo is a warm, stylised figure. Photographs of real people never go into the repository.

## Decisions already made

Don't reopen these unless the owner asks:

- Phone controls were tried on a real Android phone and approved: where the pedals sit (`--thumb-reach` in `css/game.css`), the slide bar, the tilt strength (`FULL_TILT` in `js/controls.js`), and icons without captions. Buttons need an `aria-label` instead.
- The car stays parked when it is parked, whatever the steering wheel does.
- Reversing swings the camera round to look behind.
- What the player switches off does not come to them, but is never gone. Newcomers get to know the village step by step; whoever has played before keeps everything open. The game never speaks of modes, locks or unlocking. See [docs/DESIGN.md](docs/DESIGN.md#what-kind-of-evening).
- The version stands on the start screen and in the pause menu, next to "Made in Estonia with Joy by tarmopr".

## Working on it

- Run it with `python3 -m http.server 8000`, then open http://localhost:8000.
- Report honestly what is still weak and what was not checked. Say which parts you only reasoned about.
- Keep reports short.
- Add a check to `tests/checks.mjs` for new behaviour.

### When the owner sends a list

Bugs, improvements, ideas, new content: the owner wants to play the first part while the next one is being built. So never one big release at the end. [docs/TODO.md](docs/TODO.md) is the only ledger; a task list on the screen does not survive the session.

1. **Write everything down first,** before any other work. Each wish gets the next free number and stays in the owner's words. A sentence with three wishes becomes three items. Commit it.
2. **Evaluate.** Look into the code far enough to judge the size, what depends on what, and what is already there. Reproduce the bugs.
3. **Cut it into releases.** Each one can be played on its own and is told in about five lines of the release log.
   - Together: things on the same subject or in the same files.
   - Alone: anything big or risky. Too big for one release: cut it into stages, each of them whole.
   - Order: bugs that spoil the game, then what is quick and gives joy, then the big things. What others need comes before them.
4. **Show the plan in a few lines and start at once.** Do not wait for a yes. Questions go out together, and only the items they concern wait.
5. **One release at a time,** through [Reach the quality](#reach-the-quality) and [Releasing](#releasing). In its last commit, tick the items and move it to Done with its version. Tell the owner in a few lines what can be played now and what comes next, and **go on with the next one without being asked.**
6. **Keep "Now" true.** Update the steps and "Where it stands" whenever a step is finished, and before anything that may take long. Somebody without your memory must be able to go on from it after a lost session or a usage limit.

- **A new list in the middle of work:** write it down, sort it into the plan, finish the release in work. Only a bug that spoils the live game goes first.
- **A single small wish** goes through the ledger too, as a release of its own or in the next one that fits.
- **Blocked?** Write down by what, and take the next release.
- **Done** means that the owner's words are fulfilled, not nearly. What is left becomes a new item. A dropped item stays in Done with the reason.
- **Your own ideas** go under Ideas and wait for a yes.
- The file is public: no private facts about real people, no local paths. Ask the owner how to put it if a wish contains any.

### Reach the quality

The aim is that somebody who does this for a living would be impressed. The owner notices small details. [docs/QUALITY.md](docs/QUALITY.md) holds the brief and explains each step; this is the short form, and it is **not optional** for anything new:

1. **Study the real thing first.** Look up references for every new topic, also when you think you know it.
2. **Get a rough version working end to end.**
3. **Spend most of the time looking and improving.** Render it, zoom in, compare it with the references. Fix whatever looks worst, then look again. Still wrong after a few tweaks: throw it out and rebuild it.
4. **Check back-to-back frames** for flicker and strange motion.
5. **Play it as the owner would,** on a keyboard and in a phone's shape, and try to break it.
6. **"Done" is the first draft.** A fresh subagent criticises the frames as a picky expert. Then make another full pass.
7. **Quick previews while you work, sharp finals.** Look over every final picture, large and on High.
8. **Report** what is still weak and what you could not check.

Code that runs is not yet a thing that looks right. Passing checks do not replace any of these steps.

### Every accomplishment gets its place

For each new thing that can be found or earned, decide **what type it is** before you build it, and put it where it belongs:

| Type | What it is | Muri's album | Muri's list |
| --- | --- | --- | --- |
| **Main** | A goal of its own that everybody should have a chance to hear about: a story, a game, a helper, a whole set such as all cars or all races | A picture | A line with a clue and a hint |
| **Side** | One of a set, a first step, luck, a mishap, or a long way on from a main one | A picture | No line, or a part of the line for its set |

1. **Every one gets a picture** in the album (`js/albumPages.js`).
2. **A main one also gets a line** on the list (`js/todoPages.js`). Several that belong together share one line, with `finds`.
3. **A side one goes under** [Side accomplishments](docs/ACCOMPLISHMENTS.md#side-accomplishments-43), with the reason.
4. **Before a release, go through all new finds once more.** The check `docs` fails when a find is neither on the list nor under the side ones, or is in both. It cannot tell whether the type is right.

### Keep it light

A phone in somebody's hand has to draw all of this for a whole evening. [docs/PERFORMANCE.md](docs/PERFORMANCE.md) tells how to build new things so that they cost little; this is the short form:

1. **Few meshes, few materials.** What stands still goes through a named `Kit`, vehicles through `PartMesh`, people and animals through `Figure`.
2. **Hidden while it is not needed** (`visible = false`), and its shape only ordered: `soon(() => new ...)` for whoever may turn up anywhere, `nearby(place, () => new ...)` for whoever only ever is in one place (`js/tailor.js`). Never for what stands still: it would have no shadow.
3. **Nothing is thrown away in a loop that runs in every frame:** no new vectors, lists or objects.
4. **After anything that stands still has changed,** run `npm run sightlines` and commit both files.
5. **Look at it and measure it on Low, in a phone's shape,** before and after: `npm test budget`. Never raise a limit just to make the check pass.

### Keep the documents true

**Every change to the game includes a look at the documents, in the same commit.** A change is not finished while a document still describes the old game. This goes for fixes and changed numbers too, not only for new things.

| When you change | Check |
| --- | --- |
| An accomplishment, new or changed | Its type: [Every accomplishment gets its place](#every-accomplishment-gets-its-place) |
| How something is found or earned, a price, a distance, a time, a place | [docs/ACCOMPLISHMENTS.md](docs/ACCOMPLISHMENTS.md), and its play in `tests/shortcuts.js` |
| A person, an animal, a house, a road, a car, or what happens there | [docs/VILLAGE.md](docs/VILLAGE.md) |
| A car's figures, its character, or the physics of driving | [docs/CARS.md](docs/CARS.md), with new measurements |
| The tone, the look, the sound, a creature of folklore | [docs/DESIGN.md](docs/DESIGN.md) |
| A module, a pattern, a way to add things, the deployment | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| What a frame costs, a quality level, a way to save work | [docs/PERFORMANCE.md](docs/PERFORMANCE.md), and the limits in `tests/scenarios/budget.mjs` |
| The checks or the test tools | [docs/TESTING.md](docs/TESTING.md) |
| Controls, or anything a player is told | [README.md](README.md) |
| Anything that stands still: a house, a tree, a fence, the ground | `js/sightlinesRecord.js`: run `npm run sightlines` in `tests/` |
| How we work | [docs/QUALITY.md](docs/QUALITY.md), and the short form in this file |
| A rule, a decision of the owner, a weak spot | This file |
| Anything the owner asked for: begun, finished, blocked, dropped | [docs/TODO.md](docs/TODO.md) |

Search the documents for the old name or number: `grep -rn "<old>" docs README.md AGENTS.md`. The check `docs` only notices what is missing (finds, captions, lines of Muri's list, cars and their figures, houses, modules, links). It cannot notice a description that has become wrong, so read the rows you touched.

If nothing needed changing, say so in your report.

### Code

- Names explain the code. A comment is there only for a reason the code cannot show. No section banners.
- No dead code and no leftovers from debugging.
- Return early instead of nesting.
- Variation is data: a new evening, car, keepsake or joke is an entry in a table, not a branch.
- No boolean parameters that switch behaviour, and nothing in `js/` that exists only for tests.
- No new dependencies. Three.js is the only one.

### Commits

- [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/), no ticket numbers.
- The repository is public. Commit with the owner's GitHub `noreply` address, and check `git config user.email` first, because a work address may be set globally. No local paths, names or tokens in files.
- Ask before you delete something you did not make.

## Releasing

The owner's standing decision: **every finished build of the game is released, without asking first.** Finished means that it has been through [Reach the quality](#reach-the-quality). It holds until the owner says otherwise, and it does not cover a task for which the owner said "do not release".

1. Raise `js/version.js`: the last number for fixes, the middle one for new things.
2. Add `## <version> (<date>)` at the top of `RELEASELOG.md`, written for players. The deployment fails without it.
3. Go through the table in [Keep the documents true](#keep-the-documents-true) and update what has changed. Tick the items in [docs/TODO.md](docs/TODO.md).
4. Commit, then run `npm test` in `tests/` on exactly that commit. Push to `main` only when every check has passed.
5. Watch it: `gh run watch`.
6. Run `npm run live` in `tests/`. It must print the new version and no problems.
7. Take the next release from [docs/TODO.md](docs/TODO.md).

Changes to `docs/`, `tests/`, `README.md` and `AGENTS.md` are **not** releases: no new version, no line in the release log. The deployment only runs for files that belong to the game. This matters, because each deployment offers every installed game a new version.

When you upgrade Three.js, change the version in `index.html`, `sw.js` and `tests/package.json`.

## Known weak spots

- Never tried on a real iPhone. Checked in Safari in Apple's iPhone simulator, in desktop WebKit and with an emulated iPhone.
- Never measured on an old, slow phone.
- Sounds are synthesised and were judged mostly from their code. The owner said they are good; new ones need an ear.
- The mirrors cost about 4 ms in each frame that draws them, which is every second one, and only in the driver's seat. They show no glow round the lamps, and not who sits in the back.
- How a car feels in the hands. The checks only compare figures.
- The heights of the cars are estimates, and so are ground clearance and wheel size for half of them. See [docs/CARS.md](docs/CARS.md#what-is-simplified).
- Sirje's advice says it keeps straight. With full gas in a bend it comes round too, only later and less than Siguli.
