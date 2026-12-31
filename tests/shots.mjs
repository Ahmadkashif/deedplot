// Takes the website's pictures of the product from the sample workspace, with the server running: node tests/shots.mjs [folder]
// It also saves report.pdf there. Its first page is the picture on the home page: pdftoppm -r 108 -f 1 -l 1 -png -singlefile report.pdf report
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
import { setTimeout as wait } from "node:timers/promises";
const base = process.env.APP_URL ?? "http://127.0.0.1:5240", out = process.argv[2] ?? "public/shots";
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined }), c = await b.newContext({ viewport: { width: 1280, height: 860 } }), p = await c.newPage();
const hide = () => p.addStyleTag({ content: "nextjs-portal{display:none!important}" });
await p.goto(base); await p.getByRole("button", { name: "Open the sample jobs" }).first().click(); await p.waitForURL("**/app"); await hide(); await wait(500); await p.screenshot({ path: `${out}/jobs.png` });
await p.getByRole("link", { name: /Hill Tract, Sample Mill Road/ }).first().click(); await p.getByRole("tab", { name: "Conflicts" }).waitFor(); await hide();
const shot = async (name) => { await wait(500); await p.screenshot({ path: `${out}/${name}.png` }); };
const tab = (name) => p.getByRole("tab", { name }).click();
await shot("step-clash");
await tab("Report"); await shot("step-report"); const pdf = p.waitForEvent("download"); await p.getByRole("button", { name: "Download Boundary report" }).click(); await (await pdf).saveAs(`${out}/report.pdf`);
await tab("Deeds"); await wait(300); await p.locator(".call-line").nth(3).click(); await shot("step-calls");
await tab("Conflicts"); const why = p.getByRole("heading", { name: "How we lined them up" }); await why.scrollIntoViewIfNeeded(); await why.evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 40)); await shot("step-lineup");
await p.goto(`${base}/app/new`); await hide(); await p.getByLabel(/words of the deed/i).fill("BEGINNING at a stone, a corner with the Ferry Lot; thence with the road N. 83 1/2° E. 18 poles to a stake; thence N. 5 deg. 43 min. E. 640.7 feet to an iron pipe; thence with the line of the church lot N 86° W 17 poles and 12 links to a stone; thence to the BEGINNING, containing 4 acres, more or less."); await wait(900); await shot("step-new");
await p.setViewportSize({ width: 1200, height: 630 }); await p.goto(base); await hide(); await wait(600); await p.screenshot({ path: `${out}/share.png` });
await b.close();
