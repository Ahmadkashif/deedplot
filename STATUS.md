# Status

DeedPlot, first version. Checked December 31, 2026. Port 5240.

## Acceptance criteria

| # | Criterion (full text in `docs/PRODUCT.md`) | State | Proof |
|---|---|---|---|
| 1 | Sign-up to a printed conflict report without help | Met | `tests/e2e/journey.spec.ts`, laptop and 360 px. No surveyor has tried it yet |
| 2 | Sample: 0.31 acre, our call 4 against their call 7, the old oak | Met | Browser test and `tests/unit/product.test.ts` |
| 3 | A gap is never filled with a guess | Met | Browser test smudges a figure and reads the size of the hole. `tests/unit/plot.test.ts` |
| 4 | Every listed bearing, unit and curve read, refused ones say so | Met | `tests/unit/read.test.ts` |
| 5 | Lined up from shared calls and corners, a person can overrule | Met | Browser test, `npm run bench` |
| 6 | Every fitting change shown as a possible cause, and says when none fits | Met | Browser tests, `npm run bench` |
| 7 | Decision, name and reason kept and printed | Met | Browser test reads the words inside the PDF |
| 8 | Correct, undo one change at a time, history | Met | `tests/api/jobs.test.ts` tries every choice on every list |
| 9 | Report, plots, CAD and spreadsheet agree with the screen | Met | `tests/unit/print.test.ts`. The DXF also opens with no errors in ezdxf. Not opened in a commercial CAD program |
| 10 | Client's page hides notes, client name and scans, can be switched off | Met | `tests/api/share.test.ts`, browser test |
| 11 | Isolation | Met | `tests/api/isolation.test.ts` calls every route as another office |
| 12 | Scans read in the browser, nothing sent outside | Met | Browser test watches every request while a picture and a PDF are read |
| 13 | axe WCAG 2.1 AA, 360 px, keyboard | Met | Browser tests visit every page at both sizes |

## Measured

On December 31, 2026, from a clean copy after `npm ci`:

- 312 unit and API tests pass. 24 browser runs pass (12 journeys, laptop and 360 px phone). Both counts are from January 2, 2027.
- Lighthouse on a phone profile: home page performance 100, 99 and 99; How it works 99; How we tested it 94; Pricing 97. Accessibility, best practices and search 100 on all.
- Home page: 276 KB before pictures, 322 KB with them.
- `docker compose up --build` starts, answers its health check, opens the sample and prints a report.
- `npm audit`: no known problems.
- The method: `docs/BENCHMARK.md`.

## When it says that the deeds agree

Since January 2, 2027 it says so only when both deeds close, every call was read and compared, and the two areas were laid over each other with no overlap or gap wider than the allowance. Otherwise it says that it found no clash on the lines it compared, that it can't say they agree, and why. Two neighbors are also laid over each other. A deed whose last call is only "to the beginning" is never said to close, because nothing tests it. `tests/unit/fixes.test.ts` has a test for each.

## Not done, and limits

- **It can misread a line without saying so.** On real descriptions scanned by machine, at least 18 of the 99 it drew had one. We fixed the causes we found and have no fresh set to prove it. The product tells people to check every call.
- **No real pair of conflicting deeds has been tried.** We found no public pair with a surveyor's answer. The pairs we measured are made up.
- **Long deeds take a moment.** Lining up two deeds of 110 calls each took 2.4 seconds on a busy machine. Past 300 calls it stops reading and says so.
- **Two mistakes at once** are not searched for. It says no single figure fits.
- **Closure alone names a single call more often** than DeedPlot does, because DeedPlot also doubts our own deed.
- **Scans.** Printed pages only. The browser test reads a clean picture made for it, and we have not measured poor scans.
- No state plane coordinates, maps or parcel data.
- Email, Stripe and the contact address are off until the owner sets them. Without them, mail waits in the outbox and the site offers only the free trial.

## Needed from the owner

See the end of `docs/MARKET.md`. Before launch: a lawyer for `src/app/privacy/page.tsx` and `src/app/terms/page.tsx`, a trademark search for the name, and a licensed surveyor with three real pairs.
