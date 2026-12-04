# generator-sizing-calculator

[![ci](https://github.com/andrew-myers-collab/generator-sizing-calculator/actions/workflows/ci.yml/badge.svg)](https://github.com/andrew-myers-collab/generator-sizing-calculator/actions/workflows/ci.yml)

During a power outage, people guess how big a generator they need and often overload it or run it in an unsafe place. This page adds up running and starting watts for a list of appliances, shows which generator sizes the numbers fit, and puts safety text from public sources next to every result.

## Quick start

1. Open `index.html` in a browser. It needs no server and makes no network call.
2. Run the demo: `node demo.js`
3. Run the tests: `node --test` (Node 22, no dependencies)

## Sample output

Output of `node demo.js` (safety lines shortened here):

```
Selection: Refrigerator, Freezer, LED lights (5 bulbs), Router, Fan
Running 1350 W   Peak 3550 W (surge: Freezer)   Running 11.3 A
2000/2200 W  TOO_SMALL  starting 3550 W is above 2200 W
3500/4375 W  OK         margin 1450 W
7500/9375 W  OK         margin 4650 W
SAFETY (6 statements)
- Run a portable generator outdoors only, far from doors, windows, and vents. ...
```

## How the numbers work

- `LOAD001`: running watts = sum of `runningW * qty` over ticked items.
- `LOAD002`: surge rule. Motors start at different times, so the tool takes the single largest extra start load, `max(startingW - runningW)` per unit. Starting watts = running watts + that surge. This is a planning simplification, not a measurement.
- `LOAD003`: peak watts = starting watts from `LOAD002`.
- `FIT001`: usable watts = rated watts * headroom. Headroom is 0.5 to 1.0. The default 0.8 is a conservative planning choice, not a published limit.
- `FIT002`: `OK` when running <= usable and peak <= generator starting watts.
- `FIT003`: `TIGHT` when running <= rated and peak <= starting watts, but running > usable.
- `FIT004`: `TOO_SMALL` otherwise. The reasons list the failed value with numbers. Margin = usable - running and can be negative.
- `AMP001`: amps = watts / volts at 120 V, rounded to 0.1. The page does not check any circuit.
- `VAL001` to `VAL004`: name, watts range, starting >= running, quantity 1 to 20. Invalid items are never counted.

## Safety

The safety box shows with every result, cannot be hidden, and prints. This tool gives no wiring instructions. The six statements:

1. Run a generator outdoors only, away from doors, windows, and vents. Never in a garage, basement, or shed. CO can kill within minutes. Source: U.S. Consumer Product Safety Commission (CPSC), portable generator safety alerts.
2. Place it at least 20 feet from the house, exhaust pointing away. Source: CPSC.
3. Use battery-powered or plug-in CO alarms. Source: CPSC.
4. Never plug a generator into a wall outlet or connect it to house wiring (backfeed risk). Only a licensed electrician can add a code-compliant connection, and that is outside this tool. Source: U.S. Department of Energy and local utility guidance; NFPA 70 (National Electrical Code), 2026 edition, Article 702, named only as the code the electrician follows. The tool quotes no code text.
5. Use outdoor-rated extension cords in good condition, keep the generator dry, let it cool before refueling, store fuel outside living space. Source: CPSC.
6. Do not depend on a generator alone for life-support or powered medical equipment. Ask the device supplier and the utility about a backup plan.

The wording was written from the author's knowledge of these public sources and was not re-checked against the live CPSC, DOE, or utility pages at build time. Check the current pages before you rely on it.

## Design notes

- `src/sizing.js` is a UMD module: `module.exports` in Node and `window.Sizing` in the browser. `index.html` loads it with one script tag.
- No dependencies, no external script, font, or image.
- The sample appliance table is embedded in the module so the page works from disk. A test checks that it matches `sample/appliances.json`.
- Unticked items (`ticked: false`) are ignored by `totalLoad`.
- `node demo.js [file]` reads an optional appliance file and exits 2 if it is missing or invalid.

## Limits

- Watts are example values. Read your own labels.
- The surge rule is simple. Real start loads overlap in ways this tool does not model.
- The tool does not check any circuit, cord, or breaker.
- Out of scope: any wiring, panel, or connection guidance; cord sizing; run time; costs; purchase advice; 240 V loads beyond a watt entry; solar or battery systems.
- The tool does not claim to follow any standard. The result states what the numbers show.

All data is synthetic example values.

## License

MIT. See [LICENSE](LICENSE).
