import { describe, expect, it } from "vitest";
import { acres, clashOf, closers, fits, misreads, oneSlip, type P, plot, readDeed, ringOf, ringUp, rounding, suggested, sumOf, both } from "@/engine/index";
import { creek, hill } from "@/product/deeds";
import { made } from "../../bench/pairs";

const read = (t: string) => readDeed(`BEGINNING at a stone; thence ${t} to the beginning.`), draw = (t: string) => plot(read(t).calls);
describe("drawing one deed", () => {
  it("draws a square acre", () => { const p = draw("North 208.71 feet; thence East 208.71 feet; thence South 208.71 feet; thence West 208.71 feet"); expect(p.off!.feet).toBeLessThan(1e-6); expect(acres(p.area!)).toBeCloseTo(1, 4); expect(p.sides).toHaveLength(4); expect(p.crosses).toBe(false); });
  it("shows where it doesn't close, and by how much, and leaves the calls alone", () => { const p = draw("North 100 feet; thence East 100 feet; thence South 90 feet; thence West 97 feet"); expect(p.off!.feet).toBeCloseTo(Math.hypot(3, 10), 6); expect(p.off!.east).toBeCloseTo(-3); expect(p.off!.north).toBeCloseTo(-10); expect(p.sides.at(-1)!.open).toBe("closing"); expect(p.sides.slice(0, 4).map((s) => Math.round(Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1])))).toEqual([100, 100, 90, 97]); });
  it("measures one hole from both ends without filling it in", () => { const p = draw("North 100 feet; thence easterly along the creek to a stone; thence South 100 feet; thence West 120 feet"); expect(p.gaps).toHaveLength(1); expect(p.gaps[0].feet).toBeCloseTo(120); expect(p.gaps[0].az).toBeCloseTo(90); expect(p.sides.find((s) => s.open === "gap")).toBeTruthy(); expect(p.off).toBeNull(); });
  it("draws no land when two lines are missing", () => { const p = draw("North 100 feet; thence easterly along the creek; thence southerly along the road; thence West 120 feet"); expect(p.area).toBeNull(); expect(p.gaps).toHaveLength(2); expect(p.sides).toHaveLength(1); });
  it("closes a last call that only says back to the beginning", () => { const r = readDeed("Beginning at a stone; thence North 100 feet; thence East 100 feet; thence South 100 feet; thence to the beginning."), p = plot(r.calls); expect(r.calls.at(-1)!.kind).toBe("close"); expect(p.gaps).toEqual([]); expect(acres(p.area!) * 43560).toBeCloseTo(10000); });
  it("adds the land under a curve", () => { const r = 50, ch = r * 2, half = Math.PI * r * r / 2; const p = draw(`North 100 feet; thence East 200 feet; thence along a curve to the right with a radius of ${r} feet, an arc length of ${(Math.PI * r).toFixed(6)} feet, chord South ${ch} feet; thence West 200 feet`); expect(p.area!).toBeCloseTo(200 * 100 + half, 0); });
  it("takes a curve to the other side away", () => { const p = draw(`North 100 feet; thence East 200 feet; thence along a curve to the left with a radius of 50 feet, an arc length of ${(Math.PI * 50).toFixed(6)} feet, chord South 100 feet; thence West 200 feet`); expect(p.area!).toBeCloseTo(200 * 100 - Math.PI * 2500 / 2, 0); });
  it("says when the lines cross", () => { expect(draw("North 100 feet; thence S 45° E 141.42 feet; thence North 100 feet; thence S 45° W 141.42 feet").crosses).toBe(true); });
  it("knows what rounded figures can hide", () => { expect(rounding(read("N 10° E 40 poles; thence S 80° E 40 poles; thence S 10° W 40 poles; thence N 80° W 40 poles").calls)).toBeGreaterThan(10); expect(rounding(read("N 10°10'10\" E 400.25 feet; thence East 10.00 feet").calls)).toBeLessThan(0.02); });
});
describe("overlaps", () => {
  const sq = (x: number, y: number, s: number): P[] => [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
  it("measures overlap whichever way round the lines are written", () => { expect(sumOf(both(sq(0, 0, 10), sq(5, 5, 10)))).toBeCloseTo(25, 3); expect(sumOf(both(sq(0, 0, 10).toReversed(), sq(5, 5, 10)))).toBeCloseTo(25, 3); });
  it("finds none along a shared edge", () => { expect(both(sq(0, 0, 10), sq(10, 0, 10))).toEqual([]); expect(both(sq(0, 0, 10), sq(10, 0, 10).toReversed())).toEqual([]); });
  it("gives both pieces of an overlap in two parts", () => { const c: P[] = [[0, 0], [30, 0], [30, 10], [20, 10], [20, 5], [10, 5], [10, 10], [0, 10]]; expect(both(c, [[0, 6], [30, 6], [30, 9], [0, 9]])).toHaveLength(2); });
});
describe("two deeds", () => {
  const a = readDeed(hill), b = readDeed(creek), pa = plot(a.calls), pb = plot(b.calls), A = ringUp(a, pa, false)!, B = ringUp(b, pb, true)!, all = fits(A, B, { ours: "Hill Tract", theirs: "Creek Tract" });
  it("lines them up on the corners and lines both deeds name", () => { expect(all[0].pairs).toHaveLength(3); expect(all[0].turn).toBe(0); expect(all[0].why.join(" ")).toContain("old oak"); });
  it("finds the overlap and names the pair of calls it comes from", () => {
    const c = clashOf(A, B, all[0], 1); expect(acres(c.overlap)).toBeCloseTo(0.31, 2); expect(c.gap).toBe(0); expect(c.elsewhere).toBeLessThan(1);
    const off = c.pairs.filter((p) => p.differs); expect(off).toHaveLength(1); expect(off[0].a.map((i) => A.lines[i].side.call)).toEqual(["c4"]); expect(off[0].b.map((i) => B.lines[i].side.call)).toEqual(["c7"]); expect(off[0].bend).toBeCloseTo(9);
    expect(c.pairs.reduce((s, p) => s + p.overlap, 0)).toBeCloseTo(c.overlap, 0);
  });
  it("shows every single slip that would clear it, on both sides, better closing first", () => {
    const m = misreads(a, b, all[0], 1).found; expect(m.map((x) => [x.deed, x.call, x.slip.to, x.closes])).toEqual([["theirs", "c7", "S 12° 00' W", true], ["ours", "c4", "N 21° 00' E", false]]); expect(m[0].closesBefore).toBeGreaterThan(30); expect(m[0].closesAfter).toBeLessThan(0.1);
    expect(closers(b, 1).map((x) => x.call)).toEqual(["c7"]);
  });
  it("gives the same answer from the neighbor's side", () => { const X = ringUp(b, pb, false)!, Y = ringUp(a, pa, true)!, f = fits(X, Y, { ours: "Creek Tract", theirs: "Hill Tract" })[0], c = clashOf(X, Y, f, 1); expect(acres(c.overlap)).toBeCloseTo(0.31, 2); expect(misreads(b, a, f, 1).found.map((x) => [x.deed, x.call])).toEqual([["ours", "c7"], ["theirs", "c4"]]); });
  it("says none fits when two calls are wrong", () => { const t = readDeed(creek.replace("South 21 degrees 00 minutes West 210.0", "South 21 degrees 00 minutes West 260.0").replace("South 20 degrees 30 minutes West 262.0", "South 27 degrees 30 minutes West 231.0")), T = ringUp(t, plot(t.calls), true)!, f = fits(A, T, { ours: "Hill Tract", theirs: "Creek Tract" })[0]; expect(clashOf(A, T, f, 1).agree).toBe(false); expect(misreads(a, t, f, 1).found).toEqual([]); });
  it("finds no clash when the deeds agree", () => { const t = readDeed(creek.replace("South 21 degrees", "South 12 degrees")), T = ringUp(t, plot(t.calls), true)!, f = fits(A, T, { ours: "Hill Tract", theirs: "Creek Tract" })[0], c = clashOf(A, T, f, 1); expect(c.agree).toBe(true); expect(misreads(a, t, f, 1)).toEqual({ tried: 0, found: [] }); });
  it("finds a gap as well as an overlap", () => { const t = readDeed(creek.replace("South 21 degrees 00 minutes West 210.0", "South 3 degrees 00 minutes West 210.0")), T = ringUp(t, plot(t.calls), true)!, f = fits(A, T, { ours: "Hill Tract", theirs: "Creek Tract" })[0], c = clashOf(A, T, f, 1); expect(c.gap).toBeGreaterThan(3000); expect(c.overlap).toBeLessThan(200); });
  it("reports corners that don't meet when a line only stops short", () => { const m = made(19), x = readDeed(m.ours), y = readDeed(m.theirs), X = ringUp(x, plot(x.calls), false)!, Y = ringUp(y, plot(y.calls), true)!, c = clashOf(X, Y, fits(X, Y, { ours: "Tract One", theirs: "Tract Two" })[0], 0.5); expect(c.clear).toBe(true); expect(c.agree).toBe(false); expect(c.apart).toBeCloseTo(30, 0); });
  it("starts from a tolerance that fits the figures", () => { expect(suggested(a.calls, b.calls)).toBeLessThanOrEqual(1); expect(suggested(read("N 10° E 40 poles; thence S 80° E 40 poles; thence S 10° W 40 poles").calls, b.calls)).toBeGreaterThanOrEqual(5); });
  it("lines up a neighbor whose north is turned", () => { const m = made(7, { slip: false, loose: true }), x = readDeed(m.ours), y = readDeed(m.theirs), X = ringUp(x, plot(x.calls), false)!, Y = ringUp(y, plot(y.calls), true)!, f = fits(X, Y, { ours: "Tract One", theirs: "Tract Two" })[0]; expect(m.corners.some(([p, q]) => X.corners[f.a].n % x.calls.length === p && Y.corners[f.b].n % y.calls.length === q)).toBe(true); });
});
it("one slip away means one slip", () => { const l = oneSlip("210").map((x) => x.n); expect(l).toContain("120"); expect(l).toContain("219"); expect(l).toContain("21"); expect(l).toContain("2.10"); expect(l).toContain("2100"); expect(l).not.toContain("210"); expect(l).not.toContain("012.5"); expect(ringOf([])).toEqual([]); });
