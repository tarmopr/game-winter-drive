# How to reach the quality

The game was made to one brief, and everything added later is held to it. The owner's words:

> I want this to be at the level of quality where someone who does this for a living would be impressed. You have as many hours as you need and I'd like you to take your time. I won't be around to answer questions so make the creative calls yourself.
>
> Start by studying references of the real thing and get a rough version working end to end. Then spend most of your time looking at what you made and improving it. Render it, zoom in, and compare it to your references. Check back-to-back frames for flicker and strange motion. If it's interactive, play with it like I would. Fix whatever looks worst and then look again.
>
> I'll notice small details like if one tree or the water in the background looks fake. If something still looks off after a few tweaks, it's fine to throw it out and rebuild it.
>
> When you think you're done, treat that as your first draft. Have a fresh subagent critique the frames like a picky expert would and then take another full pass.
>
> Use quick previews while you work and leave enough time for a really sharp final render. Look over that final version too and tell me what's still weak or what you couldn't check.

## How much of it a change needs

| Change | Steps |
| --- | --- |
| **Something new**: a car, an animal, a person, a place, a creature, a story, a sound, an effect | All of them |
| **A visible or audible change** to something that exists | A picture from before, 1 for the part that changes, then 3 to 8 |
| **A fix of something visible** | See the problem happen first, fix it, then 3 to 5 and 8. If it happens only sometimes, try every place and state it can happen in, not one. |
| **A fix that nobody sees** | See the problem happen first, fix it, see it gone, run the checks |

When in doubt, do all of them. Skipping a step is allowed only if you say so in the report.

## The steps

### 1. Study the real thing

Before the first line of code, for every new topic. What you remember is not a reference.

- **Look at several sources,** photographs above all: from more than one side, at night, in snow, close by and far away. For something that moves, watch how it moves. For something that sounds, listen.
- **Write down what makes it that thing:** sizes, proportions, materials, colours, how it stands and moves, and the two or three details a person who knows it would miss first.
- **For folklore, customs, food and language,** use Estonian sources, and find out how it is really said and done. See [DESIGN.md](DESIGN.md).
- **For cars,** find the figures and what drivers said. See [CARS.md](CARS.md#adding-or-tuning-a-car).
- **For something about play or controls,** look how good games of the same kind solve it.
- Facts and proportions may be used. Pictures, texts, tunes, brands and badges of others may not, and photographs stay out of the repository. Keep them in a folder outside it while you work.
- Put what the next person needs into the documents: which real thing it follows, and why it is as it is.

If you cannot reach any reference, say so in the report.

### 2. Get a rough version working end to end

Ugly, but complete: it appears, can be found, reacts, ends, and is remembered. Only then is it clear what is worth polishing.

### 3. Look at it, and improve it

**Most of the time goes here.** Take a picture with `tests/look.mjs`, open it, and look at it beside the reference.

- From where the player sees it, and then close by. Zoom in on edges, joints, the contact with the ground, shadows and hands: `look()` takes the angle of the lens as its last argument, and 15 is a strong zoom.
- In the headlights and in the dark, in falling snow and under northern lights (`harmakyla.nightSky.raiseLights()`).
- Look at what is behind it as well. One false tree spoils a good car.
- Name the worst thing you see. Fix that one. **Look again.** Repeat until the worst thing is not worth fixing.
- Still wrong after about three tweaks? Throw it out and build it another way.

### 4. Look at back-to-back frames

A single picture hides flicker, popping, sliding feet and jerks. Take frames that follow each other:

```js
import { setup } from '../helpers.mjs';

export default async (page, shoot) => {
  await setup(page);
  await page.evaluate(() => {
    at(0, 214);
    autopilot(2, 0, 8);
  });
  for (let frame = 0; frame < 6; frame++) {
    await page.evaluate(() => {
      autopilot(1 / 60, 0, 8);
      harmakyla.render();
    });
    await shoot(`frame-${frame}`);
  }
};
```

Do the same with steps of a quarter of a second to judge a movement: does it start, swing and settle like something with weight? The checks `flicker` and `broken-pixels` cover the village as a whole, not your new thing.

### 5. Play it as the owner would

Without shortcuts and without knowing the answer. With the keyboard, and in a phone's shape with touch (the device toolbar in Chrome's developer tools; reload after switching it on). On High and on Low.

Then be a nuisance: come too fast, from the wrong side, backwards, twice. Honk, ram it, drive away in the middle, pause, do two things at once. Does it still make sense, and does it stay calm?

And is it still smooth? Whatever is worked out or drawn in every frame gets measured before and after with `npm test budget` and `tests/scenarios/cost.mjs`, on Low as well. [PERFORMANCE.md](PERFORMANCE.md) tells how to build it so that it costs little. A thing that makes the game choppy is not finished, however good it looks.

### 6. When you think you are done, it is the first draft

- Give the pictures, a series of frames and the reference notes to **a fresh subagent** that has not seen your work. Ask it to be a picky expert of that field (a car designer, an animator, a folklorist, a sound engineer): what looks fake, in order of how much it hurts? Do not tell it what you think, and do not defend your work.
- Check each point against the picture yourself. Critics are wrong too.
- Then make **another full pass** through steps 3 to 5. A new thing gets at least one such round.

### 7. Quick previews, sharp finals

Use small pictures on Low while you work (`480 270 low`). Judge the final ones large and on High (`1920 1080 high`), and look over every one of them before the release.

### 8. Report honestly

Say in a few lines what is new, what is still weak, and what you could not check. A weak spot that stays goes into the list in [AGENTS.md](../AGENTS.md#known-weak-spots).

## Creative calls

Make them yourself, within [DESIGN.md](DESIGN.md) and the owner's decisions in [AGENTS.md](../AGENTS.md#decisions-already-made). Ask only when something cannot be undone, touches a real person, or changes what the game is.
