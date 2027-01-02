import { expect, test } from "vitest";
import { azimuth, type Bearing, tolerances, withSlip } from "@/engine";
import { describe as changes } from "@/product/describe";
import { type Doc, readDoc, tidy, toDeed, toNeighbor } from "@/product/doc";
import { blame, causesOf, closersOf, cornerId, draw, headline, keyOf, lineUp, noCause, sayCause, stateOf } from "@/product/look";
import { readOne } from "@/product/one";
import { bendJob, ferryJob, hillJob } from "@/product/seed";
import { turned } from "@/site/scene";
import { causes, heroPair, shared } from "@/site/sample";

const square = (name: string, extra = "") => toDeed("ours", name, `Beginning at a stone; thence N 0 E 100 feet to an oak; thence N 90 E 100 feet to a pin; thence S 0 E 100 feet to a pipe; thence S 90 W 100 feet to the beginning.${extra}`);

test("the sample clash: 0.31 acre, call 4 against call 7, two possible causes", () => {
  const d = hillJob(), n = d.neighbors[0], p = lineUp(d, n), c = causesOf(d, n, p);
  expect(headline(d, n, p)).toBe("Both deeds claim the same 0.31 acre.");
  expect(blame(d, n, p).map((b) => b.calls)).toEqual([{ ours: [4], theirs: [7] }]); expect(blame(d, n, p)[0].text).toContain('Both name "an old oak"');
  expect(c.found.map((x) => sayCause(d, n, x))).toEqual([expect.objectContaining({ title: "If the neighbor's call 7 said S 12° 00' W instead of S 21° 00' W", closure: expect.stringContaining("close better") }), expect.objectContaining({ title: "If our call 4 said N 21° 00' E instead of N 12° 00' E", closure: expect.stringContaining("close worse") })]);
  // Making either change does make the shared line meet. The neighbor's deed only closes with its own change, so only then do the deeds agree.
  for (const x of c.found) { const fix = <T extends { calls: Doc["ours"]["calls"] }>(D: T): T => ({ ...D, calls: withSlip(D.calls, x) as T["calls"] }), a = x.deed === "ours" ? { ...d, ours: fix(d.ours) } : d, b = x.deed === "ours" ? n : fix(n); expect(lineUp(a, b).clash!.agree).toBe(true); expect(stateOf(lineUp(a, b)), keyOf(x)).toBe(x.deed === "ours" ? "part" : "agree"); }
  // The church deed ends with "with the road to the beginning", so nothing tests whether it closes.
  const church = lineUp(d, d.neighbors[1]); expect([stateOf(church), church.clash!.agree, church.unsure]).toEqual(["part", true, [expect.stringContaining("nothing tests whether Sample Church lot closes")]]);
});
test("the ferry pair: both deeds close and nothing single explains it, and it says so", () => {
  const d = ferryJob(), n = d.neighbors[0], p = lineUp(d, n);
  expect(stateOf(p)).toBe("clash"); expect(causesOf(d, n, p).found).toEqual([]); expect(noCause).toContain("No single misread figure"); for (const x of [d.ours, n]) expect(draw(x).plot.off!.feet).toBeLessThan(0.5);
});
test("a line along the water stays open and is measured", () => { const d = bendJob(), { plot, holes } = draw(d.ours); expect(holes).toEqual([{ call: d.ours.calls[3].id, lacks: ["bearing", "distance"] }]); expect(plot.gaps[0].feet).toBeGreaterThan(500); expect(plot.off).toBeNull(); });

test("a neighbor surveyed from another north is noticed, and turning it back makes the deeds agree", () => {
  const d = hillJob(), n = d.neighbors[0], good = { ...n, calls: withSlip(n.calls, causesOf(d, n, lineUp(d, n)).found[0]) as typeof n.calls };
  for (const by of [-0.5, -0.2, 0.2, 0.5, -3, 2, 4]) {
    const spin = (b: Bearing): Bearing => { const a = (azimuth(b) + by + 360) % 360, q = a <= 90 ? ["N", "E", a] : a <= 180 ? ["S", "E", 180 - a] : a <= 270 ? ["S", "W", a - 180] : ["N", "W", 360 - a]; return { ns: q[0] as "N", ew: q[1] as "E", d: (q[2] as number).toFixed(6), m: "", s: "" }; };
    const other = { ...good, calls: good.calls.map((c) => ({ ...c, bearing: c.bearing && spin(c.bearing) })) }, p = lineUp(d, other);
    // A larger turn is found while lining up, and said out loud.
    if (Math.abs(by) > 1) { expect([stateOf(p), p.fit!.turn]).toEqual(["agree", expect.closeTo(-by, 2)]); expect(headline(d, other, p)).toContain(`once the neighbor's bearings are turned ${Math.abs(by)}°`); continue; }
    expect(p.turned, `turned ${by}`).not.toBeNull(); expect(Math.abs(p.turned!)).toBeCloseTo(Math.abs(by), 1);
    const at = (side: "A" | "B", plot: typeof p.theirs.plot, i: number) => cornerId(plot, p[side]!.corners[i].n), fixed = lineUp(d, { ...other, join: { a: at("A", draw(d.ours).plot, p.fit!.a), b: at("B", p.theirs.plot, p.fit!.b), turn: -p.turned!, by: "Lee", on: "" } });
    expect(stateOf(fixed), `turned ${by}`).toBe("agree"); expect(fixed.confirmed).toBe(true);
  }
});
test("every tolerance on the list works, and a wide one lets a clash pass", () => {
  const d = hillJob(), n = d.neighbors[0]; for (const tolerance of tolerances) { const p = lineUp(d, { ...n, tolerance }); expect(p.tolerance).toBe(tolerance); expect(["clash", "agree"]).toContain(stateOf(p)); }
  expect(stateOf(lineUp(d, { ...n, tolerance: 60 }))).toBe("agree");
});
test("any corner a person picks is used", () => {
  const d = hillJob(), n = d.neighbors[0], ids = (x: typeof d.ours) => ["start", ...x.calls.slice(0, -1).map((c) => c.id)];
  for (const a of ids(d.ours)) for (const b of ids(n)) { const p = lineUp(d, { ...n, join: { a, b, turn: 0, by: "Lee", on: "" } }); expect([a, b, p.confirmed]).toEqual([a, b, true]); expect(headline(d, n, p)).not.toMatch(/undefined|NaN/); }
});
test("a deed with no calls, one call, or no neighbor still says something useful", () => {
  for (const text of ["", "Lot 4, Block B", "Beginning at a stone; thence N 10 E 100 feet."]) { const d = readDoc({ name: "x", ours: toDeed("ours", "A", text), neighbors: [toNeighbor(toDeed("n", "B", text))] }), p = lineUp(d, d.neighbors[0]); expect(stateOf(p)).toBe("hole"); expect(headline(d, d.neighbors[0], p)).toContain("can't be drawn"); }
});
test("removing a call takes out a position that rested on it", () => {
  const d = hillJob(), n = { ...d.neighbors[0], join: { a: d.ours.calls[3].id, b: d.neighbors[0].calls[5].id, turn: 0, by: "Lee", on: "" } };
  expect(tidy({ ...d, neighbors: [n] }).neighbors[0].join).toEqual(n.join); expect(tidy({ ...d, ours: { ...d.ours, calls: d.ours.calls.filter((_, i) => i !== 3) }, neighbors: [n] }).neighbors[0].join).toBeNull();
});
test("the changes list names what was done", () => {
  const d = hillJob(), n = d.neighbors[0], c = d.ours.calls[3], now = structuredClone(d);
  now.ours.calls[3] = { ...c, bearing: { ns: "N", ew: "E", d: "21", m: "00", s: "" }, edits: [{ was: "N 12° 00' E", by: "Lee", why: "Read again", on: "" }] }; now.neighbors[0] = { ...n, tolerance: 1, finding: { what: "field", reason: "Find the oak", by: "Lee", on: "", at: "" } }; now.neighbors.pop();
  expect(changes(d, now)).toEqual(["Hill Tract, call 4, changed from N 12° 00' E, 210.0 feet to N 21° 00' E, 210.0 feet. Reason: Read again", "Creek Tract, the tolerance, is now 1 feet", "Lee decided on Creek Tract: It needs field work or more records. Find the oak", "Removed Sample Church lot"]);
  expect(changes(d, d)).toEqual([]);
});
test("a deed that doesn't close gets its possible causes too", () => { const d = hillJob(); expect(closersOf(d.ours)).toEqual([]); expect(closersOf(d.neighbors[0]).some((c) => c.slip.to.startsWith("S 12°"))).toBe(true); expect(closersOf(square("A"))).toEqual([]); });
test.each([["N12-30-15E 210.55'", "12", "30", "15"], ["n 12 30 15 e, 210.55 ft", "12", "30", "15"], ["N 12d30m E 210.55 ft", "12", "30", ""], ["N12d30m15sE 210.55 feet", "12", "30", "15"], ["N 12-30 E 210.55 ft", "12", "30", ""], ["N12°30'15\"E 210.55'", "12", "30", "15"], ["N 12°30'15\" E 210' 6.6\"", "12", "30", "15"]])("shorthand: %s", (t, d, m, s) => {
  const c = readOne(t)!; expect(c.bearing).toEqual({ ns: "N", ew: "E", d, m, s }); expect(c.distance.reduce((n, p) => n + Number(p.n) / (p.unit === "ft" ? 1 : 12), 0)).toBeCloseTo(210.55, 6);
});
test("shorthand that can't be a bearing stays unread", () => { expect(readOne("N 70 95 E 10 feet")!.bearing).toBeNull(); expect(readOne("N70-95E 10 feet")!.bearing).toBeNull(); });
test.each([["N 12 E 210 feet", true], ["thence S 45 W 3 poles", true], ["", false], ["hello", false], ["N 12 E 10 feet; thence S 4 W 20 feet", false]])("one typed call: %s", (t, ok) => expect(!!readOne(t)).toBe(ok));

test("the website draws the same clash as the product, at every place of the slider", () => {
  expect(shared.map((s) => s.differs)).toEqual([false, true, false]); expect(causes.list).toHaveLength(2);
  for (let g = 10; g <= 24; g++) { const x = turned(heroPair, g)!; expect(x.clash.agree, `${g}`).toBe(g === 12); expect(x.scene.box.x1).toBeGreaterThan(500); }
  expect((turned(heroPair, 21)!.clash.overlap / 43560).toFixed(2)).toBe("0.31");
});
