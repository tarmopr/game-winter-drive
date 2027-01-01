# Testing

The checks play the real game in Google Chrome. They need Node (22 or newer; tried with 26) and an installed Chrome. The one called `webkit` runs on macOS only and needs the Xcode command line tools. It also runs while the screen is locked; it then shows 0 frames a second, because a hidden window gets none.

```bash
cd tests && npm install
```

## Run the checks

```bash
npm test
```

All of them, four at a time, in about five minutes. The last line reads `passed N of N`. What each printed, and every picture it took, is in `tests/out/`.

```bash
npm test pub wells bus
```

Only those three. `tests/checks.mjs` lists all checks, each with a sentence about what it proves.

- `AT_ONCE=2 npm test` is kinder to a slow computer. Too many at once make the timing checks fail.
- A check that fails only in the full run is run again on its own before you believe it. One that fails on its own has found something.
- `GAME=/some/folder npm test` checks another copy, for example a clean checkout of the commit you are about to release.

## Look at it

Numbers do not tell whether something looks right. Take a picture and open it.

```bash
node look.mjs scenarios/pub.mjs 1280 720 high
```

Width, height and graphics quality are optional. `TOUCH=1` makes it a phone, `STRICT=1` fails on shader arithmetic that breaks on phones, `NEWCOMER=1` begins as somebody who has never played. Without it everything is open from the start. `SAME=1` plays the same evening every time, with the same people out on the road: take it for pictures before and after a change.

A scenario is a small module that gets the page:

```js
import { setup } from '../helpers.mjs';

export default async (page, shoot) => {
  await setup(page);
  await page.evaluate(() => {
    at(0, 214);
    adv(2);
    harmakyla.render();
  });
  await shoot('by-the-shop');
};
```

`setup(page, { traffic: true })` lets the neighbours drive about, and the postman and Kalju with them. Without it they stay at home, so that nobody stands in the way of what is measured, or answers a horn that is meant for somebody else. `travellers: true` lets out only the postman and Kalju.

| In the page | What it does |
| --- | --- |
| `at(road, sample, off, direction)` | Puts the car on a road |
| `adv(seconds, input)` | Lets time pass, without drawing |
| `autopilot(seconds, road, speed)` | Drives along a road |
| `look(x, y, z, tx, ty, tz, angle)` | Puts the camera somewhere, looking at a point. A smaller angle than 54 zooms in. |
| `harmakyla` | The running game |

A picture is only new if the run printed no error: when the game does not start, the old one stays in `tests/out/`.

Falling stars, northern lights and animals come at random and may talk over the line you are waiting for. Switch them off in a scenario that reads what somebody says: `harmakyla.nightSky.shootStar(1e9)`, `harmakyla.nightSky.lightsIn = 1e9`, `harmakyla.wildlife.wait = 1e9`.

`scenarios/cost.mjs` tells what a frame costs. It is a tool and not a check, because the numbers depend on the computer. Unpack the old version somewhere (`git archive <commit>`) and measure the two in turns: `GAME=<folder of the old version> node look.mjs scenarios/cost.mjs 1280 720 high`.

`npm test budget` tells how many triangles and drawing orders a frame needs, for whom, and fails when it is too many. Those numbers are the same on every computer. [PERFORMANCE.md](PERFORMANCE.md) tells what to do about them.

Look at whatever you changed the way a player sees it, not only from close by. Try it on Low and in a phone's shape as well. [QUALITY.md](QUALITY.md) tells what to look for, and how to take frames that follow each other.

## Write down what can be seen

The game leaves out what houses and forest hide from the road, and reads from a record what that is. After you have added, moved or removed anything that stands still, write the record again and commit it with your change:

```bash
npm run sightlines
```

It drives every road and takes about a minute. It also writes `tests/fingerprints.json`: how large each piece is and where it stands. The check `sightlines` compares that with the village and names what has changed since. Commit both files.

## Play it by hand

Serve the repository and open http://localhost:8000:

```bash
python3 -m http.server 8000
```

[ACCOMPLISHMENTS.md](ACCOMPLISHMENTS.md) tells how to reach anything in the game, either by playing or with one command in the browser console:

```js
const { find } = await import('/tests/shortcuts.js');
await find('pike');
```

Useful on the console as well:

| Command | What it does |
| --- | --- |
| `harmakyla.placeCar(x, z, yaw)` | Moves the car |
| `harmakyla.override = { steer: 0, throttle: 1, brake: 0, handbrake: false, look: 0 }` | Drives. `null` gives the controls back. |
| `harmakyla.freeCamera = true` | The camera stays where you put it |
| `harmakyla.advance(1 / 60)` | One step of the game |

## Before a release

1. Update the documents, as [AGENTS.md](../AGENTS.md) describes.
2. Commit, and run `npm test` on that commit. Everything has to pass.
3. Push, and wait for the deployment.
4. `npm run live` starts the published game, drives for six seconds and prints the version and any problem.

## What the checks cannot tell

- Whether a sound is pleasant. Listen to it.
- Whether a car is fun to drive. The checks compare its figures; [CARS.md](CARS.md) lists them. Drive it.
- How it runs on a real iPhone or on an old phone. `webkit` uses the engine of Safari on a Mac, and the phone checks emulate the rest. With Xcode installed, open http://localhost:8000 in Safari in the iPhone simulator, turn it on its side and play: that has found what the checks could not, such as a photo lying under its own buttons. `xcrun simctl pbinfo booted` shows whether Copy put a picture on its clipboard.
- Whether a joke is funny.
