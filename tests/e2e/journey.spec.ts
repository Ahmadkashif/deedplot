import { expect, type Page, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { church, creek, hill, landing, ferry } from "@/product/deeds";
import { words } from "../pdf-text";
import { checkPage, lastMail, linkIn, newEmail, openMenu, password, signIn, signUp } from "./helpers";

// Each run has its own address, so the sign-up limit does not stop the tests.
test.beforeEach(async ({ context }, info) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.1.${info.workerIndex}.${info.parallelIndex + info.testId.charCodeAt(0) + info.testId.charCodeAt(5)}` });
});
const saved = (page: Page) => expect(page.getByText("Saved", { exact: true })).toBeVisible();
const tab = async (page: Page, name: string) => { await page.getByRole("tab", { name }).click(); await expect(page.getByRole("tab", { name })).toHaveAttribute("aria-selected", "true"); };
const says = (page: Page, text: string | RegExp) => expect(page.locator(".verdict h2")).toHaveText(text);
async function start(page: Page, tract: string, text: string, job = "", source = "") {
  await page.goto("/app/new");
  await page.getByLabel("Name of the tract").fill(tract); await page.getByLabel("Where it is recorded").fill(source);
  await page.getByLabel("The words of the deed").fill(text);
  await page.getByLabel("Name of the job").fill(job);
  await page.getByRole("button", { name: "Plot this deed" }).click();
  await expect(page.getByRole("tab", { name: "Deeds" })).toHaveAttribute("aria-selected", "true");
}
async function neighbor(page: Page, name: string, text: string) {
  await tab(page, "Conflicts");
  const more = page.getByRole("button", { name: "Add a neighbor's deed" }); if (await more.isVisible()) await more.click();
  await page.getByLabel("Name of the tract").fill(name); await page.getByLabel("The words of the deed").fill(text);
  await page.getByRole("button", { name: "Line up the two deeds" }).click();
}
const print = async (page: Page, name: string) => {
  const got = page.waitForEvent("download");
  await page.getByRole("button", { name: `Download ${name}` }).click();
  const file = await got; return { name: file.suggestedFilename(), data: readFileSync(await file.path()) };
};
const sample = async (page: Page) => { await page.goto("/"); await page.getByRole("button", { name: "Open the sample jobs" }).first().click(); await page.waitForURL("**/app"); };

test("a stranger signs up, plots two deeds, finds the clash, decides, prints the report and comes back to it", async ({ page, browser }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

  const email = await signUp(page, "June", "Larkfield Surveying");
  await expect(page.getByRole("heading", { name: "Plot your first deed" })).toBeVisible();
  await page.getByRole("link", { name: "Start a job" }).first().click();
  await page.getByRole("button", { name: "Plot this deed" }).click();
  await expect(page.getByText("Give the tract a name, such as Hill Tract.")).toBeVisible();
  // One figure is lost, as on a smudged copy.
  await page.getByLabel("Name of the tract").fill("Hill Tract"); await page.getByLabel("The words of the deed").fill(hill.replace("262.0 feet", "2?2.0 feet"));
  await expect(page.getByText(/8 calls found\. Call 5 can't be drawn/)).toBeVisible();
  await checkPage(page);
  await page.getByLabel("Name of the job").fill("Sample Mill Road line"); await page.getByLabel("County or town").fill("Sample County");
  await page.getByRole("button", { name: "Plot this deed" }).click();
  await expect(page.getByRole("heading", { name: "1 call can't be drawn" })).toBeVisible();
  await expect(page.getByText(/leave a hole of 26\d\.\d\d ft there\. We draw it as a dashed line and don't fill it in/)).toBeVisible();
  await checkPage(page);
  await page.getByRole("button", { name: "Call 5", exact: true }).click();
  const say = page.getByLabel("Bearing and distance");
  await say.fill("along the old fence"); await page.getByRole("button", { name: "Save this call" }).click();
  await expect(page.getByText("We can't read that as one call.", { exact: false })).toBeVisible();
  await say.fill("N 20 30 E 262 feet"); await page.getByLabel("Why").fill("Read from the book"); await page.getByRole("button", { name: "Save this call" }).click();
  await expect(page.locator("#closes")).toContainText("0.09 ft from the beginning");
  await expect(page.getByText("8.957 acres")).toBeVisible();
  await saved(page); await checkPage(page);

  await neighbor(page, "Creek Tract", creek);
  await says(page, "Both deeds claim the same 0.31 acre.");
  await expect(page.getByText(/Our call 4 .* and the neighbor's call 7 .* describe the same line/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "If the neighbor's call 7 said S 12° 00' W instead of S 21° 00' W" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "If our call 4 said N 21° 00' E instead of N 12° 00' E" })).toBeVisible();
  await page.getByRole("button", { name: "Show it on the drawing" }).first().click(); await expect(page.locator("path.ghost").first()).toBeAttached();
  await page.getByRole("button", { name: "Yes, that is the same corner" }).click();
  await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
  await saved(page); await checkPage(page);

  // The record is checked, and the misread call is put right.
  await page.getByRole("button", { name: "Record what the deed says" }).first().click();
  await page.getByRole("button", { name: "Save what I found" }).click();
  await expect(page.getByText("Choose what the record says.")).toBeVisible();
  await page.getByLabel(/It was read or copied wrong/).check(); await page.getByLabel("Where you looked").fill("Recorded copy, page 88");
  await checkPage(page);
  await page.getByRole("button", { name: "Save what I found" }).click();
  await says(page, /^The deeds agree\./);
  await page.getByRole("button", { name: "Undo" }).click();
  await says(page, "Both deeds claim the same 0.31 acre.");
  await page.getByRole("button", { name: "Write down the decision" }).click();
  await page.getByRole("combobox", { name: "Decision" }).selectOption({ index: 1 });
  await page.getByRole("button", { name: "Save the decision" }).click(); await expect(page.getByText("Say why.")).toBeVisible();
  await page.getByRole("textbox", { name: "Why" }).fill("The oak was found on the ground."); await page.getByRole("button", { name: "Save the decision" }).click();
  await expect(page.getByText("The oak was found on the ground.")).toBeVisible();
  await saved(page);

  await neighbor(page, "Sample Church lot", church);
  await says(page, /^We found no clash on the lines we compared, but we can't say that they agree\./);
  await expect(page.getByText(/nothing tests whether Sample Church lot closes/)).toBeVisible();
  await page.getByLabel("Neighbor", { exact: true }).selectOption({ label: "Creek Tract" });
  await says(page, "Both deeds claim the same 0.31 acre.");

  await tab(page, "Report");
  await page.getByLabel("Surveyor or attorney").fill("June Doe"); await page.getByLabel("Prepared for").fill("Private client"); await page.getByLabel("Prepared for").blur();
  await checkPage(page);
  const paper = await print(page, "Boundary report"), text = await words(paper.data);
  expect(paper.name).toBe("Sample-Mill-Road-line-report.pdf");
  for (const s of ["Both deeds claim the same 0.31 acre", "The oak was found on the ground.", "June Doe", "Larkfield Surveying", "possible cause", "Read from the book", "Lined up by"]) expect(text).toContain(s);
  expect(await words((await print(page, "Plot of Creek Tract")).data)).toContain("32.94 ft from the beginning");
  expect((await print(page, "Drawing for CAD")).data.toString()).toContain("CREEK_TRACT");
  expect((await print(page, "Calls for a spreadsheet")).data.toString()).toContain("an old oak");

  // The page for a client.
  await page.getByRole("button", { name: "Make a link" }).click();
  const url = await page.locator("[data-part=share] code").innerText();
  const other = await browser.newContext({ viewport: page.viewportSize()! }), visitor = await other.newPage();
  const res = await visitor.goto(url);
  expect(res!.headers()["x-robots-tag"]).toContain("noindex");
  await expect(visitor.getByText("Both deeds claim the same 0.31 acre.")).toBeVisible();
  expect(await visitor.locator("main").innerText()).not.toContain("Private client");
  await checkPage(visitor);
  await visitor.getByLabel("Your message").fill("The oak fell in 1988."); await visitor.getByRole("button", { name: "Send to the office" }).click();
  await expect(visitor.getByText("Sent. They will see it")).toBeVisible();
  await page.goto("/app");
  await page.getByRole("link", { name: "1 new message" }).click();
  await expect(page.getByText("The oak fell in 1988.")).toBeVisible();
  await page.getByRole("button", { name: "Mark as read" }).click(); await expect(page.getByRole("button", { name: "Mark as read" })).toHaveCount(0);
  await page.getByRole("button", { name: "Switch off" }).click(); await expect(page.getByRole("button", { name: "Make a link" })).toBeVisible();
  expect((await visitor.goto(url))!.status()).toBe(404);
  await other.close();

  // Out and in again: it is all still there.
  await openMenu(page); await page.getByRole("button", { name: "Sign out" }).click(); await page.waitForURL("**/");
  await signIn(page, email);
  await page.getByRole("link", { name: "Sample Mill Road line" }).click();
  await tab(page, "Conflicts"); await says(page, "Both deeds claim the same 0.31 acre.");
  await tab(page, "Changes"); await expect(page.locator(".changes > li").filter({ hasText: "June, " }).first()).toBeVisible();
  await page.getByRole("button", { name: "Close this job" }).click(); await page.waitForURL("**/app");
  await page.getByRole("button", { name: "Show 1 closed" }).click(); await expect(page.getByRole("link", { name: "Sample Mill Road line" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a scan and a PDF are read in the browser, and nothing goes to another address", async ({ page, context }) => {
  test.setTimeout(180_000);
  const away: string[] = []; page.on("request", (r) => { if (!/^(http:\/\/127\.0\.0\.1:|blob:|data:)/.test(r.url())) away.push(r.url()); });
  const maker = await context.newPage(); await maker.setViewportSize({ width: 1100, height: 900 });
  await maker.setContent(`<body style="margin:60px;font:26px/1.6 'Courier New',monospace;background:#fff;color:#111">${hill}</body>`);
  const picture = await maker.screenshot(); await maker.close();
  await signUp(page, "Scanner");
  await page.goto("/app/new"); await page.getByLabel("Name of the tract").fill("Hill Tract");
  await page.getByLabel("Or read a scan or PDF").setInputFiles({ name: "deed.png", mimeType: "image/png", buffer: picture });
  await expect(page.getByText("Read from the picture. Check every number against the deed")).toBeVisible({ timeout: 90_000 });
  await expect(page.getByText(/8 calls found/)).toBeVisible();
  await page.getByRole("button", { name: "Plot this deed" }).click();
  await expect(page.getByRole("tab", { name: "Deeds" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open the scan" })).toBeVisible();
  await page.goto("/app/files"); await expect(page.getByText("deed.png")).toBeVisible(); await expect(page.getByText("Kept with a job")).toBeVisible(); await checkPage(page);
  // The scan is taken off its deed. An owner can then remove it for good, which Undo can't reverse.
  await page.evaluate(async () => {
    const { jobs: [{ id }] } = await (await fetch("/api/jobs")).json(), { job } = await (await fetch(`/api/jobs/${id}`)).json();
    await fetch(`/api/jobs/${id}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ version: job.version, doc: { ...job.doc, ours: { ...job.doc.ours, file: null } } }) });
  });
  await page.reload(); await page.getByRole("button", { name: "Remove for good" }).click();
  await expect(page.getByText("Undo won't bring it back.")).toBeVisible(); await checkPage(page);
  await page.getByRole("button", { name: "Yes, remove for good" }).click(); await expect(page.getByText("No scans yet.")).toBeVisible();
  // A PDF that holds its own words: our own plot of the deed's neighbor.
  const { PDFDocument, StandardFonts } = await import("pdf-lib"), pdf = await PDFDocument.create(), font = await pdf.embedFont(StandardFonts.Courier), sheet = pdf.addPage([612, 792]);
  sheet.drawText(creek.replace(/(.{1,80})(\s|$)/g, "$1\n"), { x: 40, y: 740, size: 10, font, lineHeight: 14 });
  await page.goto("/app/new"); await page.getByLabel("Or read a scan or PDF").setInputFiles({ name: "creek.pdf", mimeType: "application/pdf", buffer: Buffer.from(await pdf.save()) });
  await expect(page.getByText("The words came straight from the file.")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/9 calls found/)).toBeVisible();
  for (const [name, type, why] of [["old.tiff", "image/tiff", "We can't open TIFF files"], ["bad.pdf", "application/pdf", "We could not open that PDF"], ["bad.png", "image/png", "We could not open that picture"]]) { await page.getByLabel("Or read a scan or PDF").setInputFiles({ name, mimeType: type, buffer: Buffer.from("not really") }); await expect(page.getByText(why)).toBeVisible(); }
  expect(away).toEqual([]);
});

test("when no single slip explains the clash, it says so, and a wrong position can be corrected by hand", async ({ page }) => {
  await signUp(page, "Placer"); await start(page, "Ferry Lot", ferry); await neighbor(page, "Landing Lot", landing);
  await expect(page.getByText("No single misread figure in either deed makes this go away.", { exact: false })).toBeVisible();
  await page.getByText("Choose another position").click();
  const mine = page.getByLabel("Corner of Ferry Lot"), was = await mine.inputValue(), all = await mine.locator("option").evaluateAll((l) => l.map((o) => (o as HTMLOptionElement).value));
  await mine.selectOption(all.find((v) => v !== was)!); await page.getByLabel("Turn the neighbor, in degrees").fill("400"); await page.getByLabel("Turn the neighbor, in degrees").blur();
  await expect(page.getByText("Use a number from -180 to 180.")).toBeVisible(); await page.getByLabel("Turn the neighbor, in degrees").fill("-2"); await page.getByLabel("Turn the neighbor, in degrees").blur();
  await page.getByRole("button", { name: "Put them there" }).click(); await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
  await checkPage(page);
  await page.getByRole("button", { name: "Go back to the suggestion" }).click(); await expect(page.getByText("Nobody has confirmed this yet.")).toBeVisible();
  // Every allowance on the list can be chosen.
  const allow = page.getByLabel("How close counts as the same place"); for (const v of await allow.locator("option").evaluateAll((l) => l.map((o) => (o as HTMLOptionElement).value))) { await allow.selectOption(v); await expect(allow).toHaveValue(v); await expect(page.locator(".verdict h2")).not.toBeEmpty(); }
  await saved(page);
  // A deed can be taken out again.
  await tab(page, "Deeds"); await page.getByLabel("Deed", { exact: true }).selectOption({ label: "Landing Lot" }); await page.getByRole("button", { name: "Remove this deed" }).click(); await page.getByRole("button", { name: "Yes, remove it" }).click();
  await tab(page, "Conflicts"); await expect(page.getByRole("heading", { name: "Add the neighbor's deed" })).toBeVisible();
});

test("a deed can be typed one call at a time", async ({ page }) => {
  await signUp(page, "Typist"); await start(page, "Lot 5", "Beginning at a stone; thence N 0 E 100 feet to a pin.");
  for (const t of ["N 90 E 10 poles", "S 0 E 100 feet", "curve to the right, radius 300 feet, arc 60 feet, chord N 88 W 59.9 feet"]) {
    await page.getByRole("button", { name: "Add a call at the end" }).click(); await page.getByLabel("Bearing and distance").fill(t); await page.getByRole("button", { name: "Save this call" }).click();
    await expect(page.locator(".calls > li.on .call-line")).not.toContainText("missing");
  }
  await expect(page.locator("#closes")).toContainText("from the beginning"); await saved(page);
  await page.getByRole("button", { name: "Remove this call" }).click(); await expect(page.locator(".calls > li")).toHaveCount(3);
  await page.getByRole("button", { name: "Undo" }).click(); await expect(page.locator(".calls > li")).toHaveCount(4); await checkPage(page);
});

test("invite a colleague, reset a password, export and delete", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const email = await signUp(page, "Owner", "Corner Home"); await start(page, "Tract 9", ferry);
  const guest = newEmail("guest");
  await page.goto("/app/settings");
  // The zone came from the browser when the workspace was made.
  const zone = page.getByRole("combobox", { name: "Time zone" }); await expect(zone).toHaveValue(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone));
  await zone.selectOption("America/Los_Angeles"); await page.getByRole("button", { name: "Save time zone" }).click(); await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await page.reload(); await expect(zone).toHaveValue("America/Los_Angeles"); await checkPage(page);
  await page.getByLabel("Email of the person to invite").fill(guest); await page.getByRole("button", { name: "Invite", exact: true }).click(); await expect(page.getByText(guest)).toBeVisible();
  const other = await browser.newContext(), theirs = await other.newPage();
  await theirs.goto(linkIn(lastMail(guest))); await expect(theirs.getByRole("heading", { name: "Join Corner Home" })).toBeVisible(); await checkPage(theirs);
  await theirs.getByLabel("Your name").fill("Guest"); await theirs.getByLabel("Password").fill(password); await theirs.getByRole("button", { name: "Create account and join" }).click();
  await expect(theirs.getByRole("link", { name: "Tract 9" })).toBeVisible();
  await theirs.goto("/app/settings"); await expect(theirs.getByRole("button", { name: "Delete workspace" })).toHaveCount(0);
  await expect(theirs.getByText("Pacific. An owner can change it.")).toBeVisible(); await expect(theirs.getByRole("combobox", { name: "Time zone" })).toHaveCount(0);
  await other.close();

  await openMenu(page); await page.getByRole("button", { name: "Sign out" }).click(); await page.waitForURL("**/");
  await page.goto("/forgot"); await page.getByLabel("Email").fill(email); await page.getByRole("button", { name: "Send me a link" }).click(); await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(linkIn(lastMail(email))); await page.getByLabel("New password").fill("a brand new password"); await page.getByRole("button", { name: "Save new password" }).click(); await page.waitForURL("**/sign-in?reset=1");
  await signIn(page, email, "a brand new password"); await expect(page.getByRole("link", { name: "Tract 9" })).toBeVisible();
  await page.goto("/app/history"); await expect(page.getByText("Owner added Tract 9")).toBeVisible(); await expect(page.getByText("Owner changed the time zone to America/Los_Angeles")).toBeVisible();
  await page.goto("/app/settings"); const zip = page.waitForEvent("download"); await page.getByRole("link", { name: "Download everything" }).click(); expect((await zip).suggestedFilename()).toMatch(/\.zip$/);
  await page.getByRole("button", { name: "Delete workspace" }).click(); await page.getByRole("button", { name: "Yes, delete workspace" }).click(); await page.waitForURL("**/welcome");
});

test("the sample needs no account, and every screen of it is accessible", async ({ page }) => {
  test.setTimeout(120_000); await sample(page);
  await expect(page.getByText("These deeds are made up")).toBeVisible(); await checkPage(page);
  const jobs = await page.locator(".jobs h2 a").allInnerTexts(); expect(jobs).toHaveLength(3);
  for (const name of jobs) { await page.goto("/app"); await page.getByRole("link", { name, exact: true }).click(); for (const t of ["Conflicts", "Deeds", "Report", "Changes"]) { await tab(page, t); await checkPage(page); } }
});

test("what people write down gets the day of the workspace, not of the browser", async ({ browser }) => {
  // These two places never have the same day.
  const page = await (await browser.newContext({ timezoneId: "Pacific/Pago_Pago" })).newPage(); await sample(page);
  expect(await page.evaluate(() => fetch("/api/workspace/zone", { method: "PUT", headers: { "content-type": "application/json" }, body: '{"zone":"Pacific/Kiritimati"}' }).then((r) => r.status))).toBe(200);
  const day = new Date().toLocaleDateString("en-US", { dateStyle: "long", timeZone: "Pacific/Kiritimati" }), short = new Date().toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "Pacific/Kiritimati" });
  await page.goto("/app"); await page.getByRole("link", { name: /Hill Tract/ }).first().click();
  await page.getByRole("button", { name: /^(Write down|Change) the decision$/ }).first().click();
  await page.getByRole("combobox", { name: "Decision" }).selectOption({ index: 1 }); await page.getByRole("textbox", { name: "Why" }).fill("The oak was found."); await page.getByLabel("Your name").last().fill("June"); await page.getByRole("button", { name: "Save the decision" }).click();
  await expect(page.getByText(`June, ${day}`)).toBeVisible();
  await tab(page, "Deeds"); await page.locator(".call-line").first().click(); await page.getByLabel("Bearing and distance").fill("N 20 30 E 262 feet"); await page.getByLabel("Your name").fill("June"); await page.getByRole("button", { name: "Save this call" }).click();
  await expect(page.getByText(`Changed by June on ${day}.`)).toBeVisible(); await saved(page);
  await tab(page, "Changes"); await expect(page.locator(".changes small").first()).toContainText(short);
});

test("a job can be worked by keyboard alone", async ({ page }) => {
  await sample(page); await page.getByRole("link", { name: /Hill Tract/ }).first().focus(); await page.keyboard.press("Enter");
  await page.getByRole("tab", { name: "Conflicts" }).focus(); await page.keyboard.press("ArrowRight"); await expect(page.getByRole("tab", { name: "Deeds" })).toBeFocused();
  await page.locator(".call-line").nth(3).focus(); await page.keyboard.press("Enter"); await expect(page.locator(".call-line").nth(3)).toHaveAttribute("aria-expanded", "true");
  await page.getByLabel("Bearing and distance").focus(); await page.keyboard.press("Control+a"); await page.keyboard.type("N 21 E 210 feet"); await page.keyboard.press("Enter");
  await expect(page.getByText("Say who changed it.")).toBeVisible(); await page.keyboard.press("Tab"); await page.keyboard.press("Tab"); await expect(page.getByLabel("Your name")).toBeFocused(); await page.keyboard.type("June"); await page.keyboard.press("Enter");
  await expect(page.locator(".call-line").nth(3)).toContainText("N 21° E"); await tab(page, "Conflicts");
  // The shared line meets now, but our own deed no longer closes, so this is not yet an agreement.
  await says(page, /we can't say that they agree\./); await expect(page.getByText(/Hill Tract ends .* from its beginning, so a line in it is wrong or missing/)).toBeVisible();
});

test("the drawing on the home page is worked out live", async ({ page }) => {
  await page.goto("/"); const say = page.locator(".slip-says"), bar = page.getByRole("slider", { name: "Change the figure in call 7" });
  await expect(say).toContainText("Both deeds claim the same 0.31 acre."); await bar.fill("12"); await expect(say).toContainText("The deeds agree.");
  await bar.press("ArrowLeft"); await expect(say).toContainText("Neither deed covers");
});

test("wrong password says so", async ({ page }) => {
  await page.goto("/sign-in"); await page.getByLabel("Email").fill("nobody@example.com"); await page.getByLabel("Password").fill("not the password"); await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
});

test("every page is accessible and fits the screen", async ({ page }) => {
  test.setTimeout(120_000);
  for (const path of ["/", "/how-it-works", "/pricing", "/method", "/help", "/contact", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot", "/reset", "/no-such-page"]) { await page.goto(path); await checkPage(page); }
  await signUp(page);
  for (const path of ["/app", "/app/new", "/app/files", "/app/history", "/app/settings", "/app/account"]) { await page.goto(path); await checkPage(page); }
});

const home = "Beginning at a white oak; thence East 400 feet to an iron pin; thence North 500 feet to a stone; thence West 400 feet to a hickory; thence South 500 feet to the beginning.";
test("land sold twice, neighbors over each other and a doubted call are all said, on the page, in the list and in the report", async ({ page }) => {
  test.setTimeout(120_000); await signUp(page, "June", "Larkfield Surveying"); await start(page, "Home Lot", home, "Sold twice");
  await neighbor(page, "Second Deed", "Beginning at a white oak; thence North 500 feet to a hickory; thence East 200 feet to a stake; thence South 500 feet to a stake; thence West 200 feet to the beginning.");
  await says(page, "Both deeds claim the same 2.30 acres."); await expect(page.getByText(/both tracts lie on the same side of/)).toBeVisible(); await saved(page); await checkPage(page);
  await neighbor(page, "Third Deed", "Beginning at a white oak; thence North 500 feet to a hickory; thence East one hundred fifty (160) feet to a stake; thence South 500 feet to a stake; thence West 150 feet to the beginning.");
  await expect(page.getByRole("heading", { name: "Second Deed and Third Deed both claim the same 1.72 acres." })).toBeVisible(); await expect(page.getByText(/We may have read call 2 of Third Deed wrong/)).toBeVisible(); await saved(page); await checkPage(page);
  await tab(page, "Deeds"); await page.getByLabel("Deed", { exact: true }).selectOption({ label: "Third Deed" }); await expect(page.getByRole("heading", { name: "It closes, if call 2 is read right" })).toBeVisible();
  await page.locator(".call-line").nth(1).click(); await page.getByRole("button", { name: "I looked at the deed, and this is right" }).click(); await expect(page.getByRole("heading", { name: "It closes", exact: true })).toBeVisible(); await expect(page.getByText(/Checked by June/)).toBeVisible(); await saved(page); await checkPage(page);
  await tab(page, "Changes"); await expect(page.getByText(/call 2, was checked by June/)).toBeVisible();
  await tab(page, "Report"); const text = await words((await print(page, "Boundary report")).data); for (const s of ["Both deeds claim the same 2.30 acres", "Second Deed and Third Deed both claim the same 1.72 acres", "Call 2 was checked by June"]) expect(text).toContain(s);
  await page.goto("/app"); await expect(page.getByText("both claim the same 1.72 acres.")).toBeVisible(); await checkPage(page);
});
