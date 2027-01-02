import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { type Doc, readDoc, toDeed, toNeighbor } from "@/product/doc";
import { print, prints } from "@/product/print";
import { letters } from "@/product/print/paper";
import { bendJob, ferryJob, hillJob } from "@/product/seed";
import { words } from "../pdf-text";

const get = async (what: (typeof prints)[number], d: Doc = hillJob(), deed?: string) => { const out = await print(what, d, "2026-12-31", "Sample Title Office", deed); return out.type === "application/pdf" ? words(out.data as Uint8Array) : new TextDecoder().decode(out.data as Uint8Array); };

test("the report has the clash, the calls behind it, every cause and who decided", async () => {
  const t = await get("report");
  for (const s of ["Both deeds claim the same 0.31 acre", "Our call 4", "the neighbor's call 7", "an old oak", "S 12° 00' W instead of S 21° 00' W", "N 21° 00' E instead of N 12° 00' E", "possible cause", "Nobody has decided yet", "No person has confirmed it yet", "can't say that they agree", "nothing tests whether Sample Church lot closes", "Lee Sample (made up)", "1 in 74", "It is not a survey", "Signature and seal"]) expect(t).toContain(s);
  expect(t).not.toMatch(/the error is/i);
});
test("when nothing explains the clash, the report says so", async () => expect(await get("report", ferryJob())).toContain("No single misread figure in either deed"));
test("an open line is named and measured, never filled in", async () => { const t = await get("plot", bendJob()); expect(t).toMatch(/call 4 has no figures we can read\. The hole is [\d,]+\.\d\d ft/); });
test("an old decision is marked when the figures have changed since", async () => { const d = hillJob(); d.neighbors[0].finding = { what: "ours", reason: "Older deed", by: "Lee", on: "2026-12-30", at: "Both deeds claim the same 2.00 acres." }; expect(await get("report", d)).toContain("The figures changed after this decision"); });
test("the drawing for CAD has a layer for each deed, in feet, and ends where the deed ends", async () => {
  const t = await get("dxf"), rows = t.split("\r\n"); expect(rows.length % 2).toBe(1); // pairs of lines and a last empty one
  for (const s of ["HILL_TRACT", "CREEK_TRACT", "CREEK_TRACT_NOT_IN_DEED", "OVERLAP", "AC1009", "EOF"]) expect(rows).toContain(s); expect(t).not.toMatch(/NaN|undefined|Infinity/); expect(t).toMatch(/^[\x20-\x7e\r\n]*$/);
  const curve = await get("dxf", readDoc({ name: "C", ours: toDeed("ours", "Curve lot", "Beginning at a pin; thence N 0 E 100 feet; thence along a curve to the right with a radius of 100 feet and a chord of N 45 E 141.42 feet; thence S 0 E 200 feet; thence N 90 W 100 feet to the beginning.") })), a = curve.split("\r\n"), i = a.indexOf("ARC"); expect(i).toBeGreaterThan(0); expect(Number(a[a.indexOf("40", i) + 1])).toBeCloseTo(100, 3);
});
test("the spreadsheet has every call and can't run a formula", async () => { const d = hillJob(); d.ours.calls[0].to = "=HYPERLINK(1)"; const t = await get("csv", d); expect(t).toContain("'=HYPERLINK(1)"); expect(t.match(/^(Hill Tract|Creek Tract|Sample Church lot),/gm)).toHaveLength(21); });
test("names from many languages print", async () => { expect(letters("Zoë Núñez, Łukasz Đặng’s “Lot”")).toBe("Zoë Núñez, Lukasz Dang’s “Lot”"); const d = hillJob(); d.client = "Zoë Núñez-Łuk"; expect(await get("report", d)).toContain("Zoë Núñez-Luk"); });
test("every paper prints for every job, even an empty one or a very long one", async () => {
  const long = `Beginning at a stone; ${Array.from({ length: 110 }, (_, i) => `thence N ${i % 89} E ${100 + i} feet to a ${"very old ".repeat(20)}stake`).join("; ")}.`, big = readDoc({ name: "B".repeat(120), notes: "Word ".repeat(700), ours: toDeed("ours", "W".repeat(80), long), neighbors: [toNeighbor(toDeed("n", "Next", long))] });
  for (const d of [hillJob(), ferryJob(), bendJob(), big, readDoc({ name: "Empty", ours: toDeed("ours", "Nothing yet", ""), neighbors: [toNeighbor(toDeed("n", "Also nothing", ""))] })]) for (const what of prints) { const t = await get(what, d); expect(t.length, what).toBeGreaterThan(20); expect(t).not.toMatch(/undefined|NaN|\[object|Infinity/); }
}, 60_000);
test("a real PDF reader finds the same words", async () => {
  try { execFileSync("pdftotext", ["-v"], { stdio: "ignore" }); } catch { return; } // only where the tool is installed
  const f = join(mkdtempSync(join(tmpdir(), "print-")), "a.pdf"); writeFileSync(f, (await print("report", hillJob(), "2026-12-31", "Office")).data);
  expect(execFileSync("pdftotext", ["-layout", f, "-"]).toString()).toMatch(/call 4\s+call 7\s+9° clockwise/);
});
