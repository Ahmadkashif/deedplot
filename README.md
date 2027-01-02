# DeedPlot

For surveyors and title examiners. Two neighbors' deeds describe the same line, and they don't agree. DeedPlot draws both, measures the land they both claim, and names the pair of calls behind it.

![Two tracts, 0.31 acre claimed twice, and the two calls that disagree](docs/screenshots/main.png)

Paste both deeds. DeedPlot lines them up from the calls and corners they share, then changes one figure at a time in either deed and lists every change that would make the clash go away. Each one is a possible cause, not a finding of error. The surveyor checks the record, decides, and prints a report to sign.

It is also a complete deed plotter: closure, acres, curves, scans, PDF plots, a DXF drawing and a spreadsheet.

## What it reads

| | Reads | Leaves open or refuses |
|---|---|---|
| Bearings | N 12° 30' 15" E, N12-30-15E, N 12 1/2 E, words, due west, "west two degrees north" | "Northerly", azimuths from 0 to 360, any figure it can't read cleanly |
| Units | Feet and inches, yards, rods, poles, perches, chains, links, Texas varas, miles, meters | Other varas, arpents, paces |
| Lines | Straight lines and arcs of a circle | Spirals, creeks and ridges with no figures, lot and block, quarter sections |
| Paper | Pasted text, PDF, scans of printed pages | Handwriting |

When a call can't be read, the drawing stays open there and shows how far apart the ends are. It never fills the gap with a guess.

## Run it

```sh
npm ci
npm run dev          # http://127.0.0.1:5240
```

or `docker compose up --build`. The home page opens three sample jobs with no account. `npm run seed` makes a sample workspace you can sign in to and prints its sign-in. Nothing in `.env.example` is needed on your own computer.

| Command | Does |
|---|---|
| `npm test` | Unit and API tests |
| `npm run test:e2e` | Whole journeys in a browser, at 1280 and 360 px, with axe on every page. First time: `npx playwright install chromium`, or set `PW_CHANNEL=chrome` to use your own Chrome |
| `npm run bench` | Finds planted mistakes in 1,000 made-up pairs, several ways. Takes some minutes |
| `npm run outbox` | Shows emails that were kept because no email account is set |
| `npm run backup` | Copies the database and files safely while running |
| `node tests/shots.mjs` | Takes the website's pictures of the product again, with the server running |

## How well it works

**Finding the clash.** We made 1,000 pairs of neighboring deeds with one wrong figure. The simple way matches the closest lengths, then looks for the figure that stops one deed closing.

| | DeedPlot | Simple way |
|---|---:|---:|
| Lined up right | 998 | 989 |
| The planted mistake is on its list | 995 | 818 |
| It is the only call on the list | 550 | **679** |

With no mistake planted it raised a false alarm on 3 of 1,000. This is the second run on the same pairs, after a change to how deeds are compared (985 on the first), so it is no longer a fresh test. These pairs are made up. We found no real pair with a known answer to test on.

**Reading real deeds.** Of 331 descriptions printed in American court opinions, scanned by machine and never seen before, it drew 99 all the way round and left the rest open. **In at least 18 of the 99 it read a line wrong without saying so.** Check every call against the deed.

The full account, with what it doesn't show: [docs/BENCHMARK.md](docs/BENCHMARK.md).

## How it is built

- `src/engine` is plain TypeScript with no framework. `words.ts` and `read.ts` turn a deed into calls, `plot.ts` draws them, `join.ts` lines two deeds up, `clash.ts` measures the overlap and names the calls, and `misread.ts` tries each single change.
- `src/product` is what a job holds, and the PDF, DXF and spreadsheet.
- `src/server` is account, workspace and file code. `src/app` and `src/client` are the pages.
- Scans are read in the visitor's own browser. No page goes to a reading service.
- Data is one SQLite file and a folder, both in `DATA_DIR`.

To restore a backup, stop the app, put the backup's files into `DATA_DIR`, and start it.

## What it does not do

It is not a survey, and it doesn't say which deed holds or who owns the land. It has no map, no state plane coordinates and no parcel data. See [docs/PRODUCT.md](docs/PRODUCT.md). `src/app/privacy/page.tsx` and `src/app/terms/page.tsx` are drafts and **need a lawyer's review before launch**.

Data and font licenses: [DATA_LICENSES.md](DATA_LICENSES.md).

## Licence

Copyright (c) 2026 Ahmad Kashif. AGPL-3.0, see `LICENSE`: if you host a changed version for others, you must share your changes. Fonts, data and packages by others keep their own licences, listed in `DATA_LICENSES.md`.
