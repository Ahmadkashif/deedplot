import { describe, expect, it } from "vitest";
import { clashOf, feet, readDeed, sayBearing } from "@/engine/index";
import { readDoc, toDeed, toNeighbor } from "@/product/doc";
import { blame, causesOf, closing, draw, headline, lineUp, overNeighbors, stateOf } from "@/product/look";
import { sceneOf } from "@/product/scene";

const two = (ours: string, theirs: string, names = ["Home Lot", "Garden Lot"], ...more: [string, string][]) => readDoc({ name: "Job", ours: toDeed("ours", names[0], ours), neighbors: [[names[1], theirs], ...more].map(([name, t], i) => toNeighbor(toDeed(`n${i + 1}`, name, t))) });
const see = (ours: string, theirs: string, names?: string[]) => { const d = two(ours, theirs, names), n = d.neighbors[0], p = lineUp(d, n); return { d, n, p, state: stateOf(p), says: headline(d, n, p), unsure: p.unsure.join(" ") }; };

describe("the same land sold twice", () => {
  const ours = "Beginning at a white oak; thence East 400 feet to an iron pin; thence North 500 feet to a stone; thence West 400 feet to a hickory; thence South 500 feet to the beginning.";
  it("lays both on the same side of the line when their corners say so", () => {
    const s = see(ours, "Beginning at a white oak; thence North 500 feet to a hickory; thence East 400 feet to a stone; thence South 500 feet to an iron pin; thence West 400 feet to the beginning.");
    expect(s.state).toBe("clash"); expect(s.says).toBe("Both deeds claim the same 4.59 acres."); expect(s.p.same).toBe(true); expect(blame(s.d, s.n, s.p)[0].text).toContain("same side");
  });
  it("finds the half that was sold twice", () => { const s = see(ours, "Beginning at a white oak; thence North 500 feet to a hickory; thence East 200 feet to a stake; thence South 500 feet to a stake; thence West 200 feet to the beginning."); expect(s.says).toBe("Both deeds claim the same 2.30 acres."); });
  it("keeps the same answer once a person confirms the corner", () => { const s = see(ours, "Beginning at a white oak; thence North 500 feet to a hickory; thence East 200 feet to a stake; thence South 500 feet to a stake; thence West 200 feet to the beginning."), n = { ...s.n, join: { a: "start", b: "start", turn: 0, by: "Lee", on: "" } }, p = lineUp(s.d, n); expect(p.confirmed).toBe(true); expect(headline(s.d, n, p)).toBe("Both deeds claim the same 2.30 acres."); });
  it("doesn't say agree when no name tells which side the neighbor lies on, until a person confirms it", () => {
    const lot = "Beginning at a point; thence North 200 feet to a point; thence East 100 feet to a point; thence South 200 feet to a point; thence West 100 feet to the beginning.", s = see(lot, lot);
    expect(s.state).not.toBe("agree"); expect(s.says).not.toMatch(/^The deeds agree/);
    const n = { ...s.n, join: { a: s.d.ours.calls[2].id, b: "start", turn: 0, by: "Lee", on: "" } }; expect(stateOf(lineUp(s.d, n))).toBe("agree");
  });
});
describe("a shared line that is clearly wrong", () => {
  // Ours lies west of the line, theirs east. The line: N 20 E 300 to an elm, then N 5 W 250 to a stone.
  const ours = "Beginning at an iron pin; thence N 20° E 300 feet to an elm; thence N 5° W 250 feet to a stone; thence West 300 feet to a stake; thence South 530.96 feet to a stake; thence East 219.18 feet to the beginning.";
  const theirs = (a = "S 20° W", b = "300") => `Beginning at a stone; thence S 5° E 250 feet to an elm; thence ${a} ${b} feet to an iron pin; thence East 400 feet to a stake; thence N 0° 0' E 530.96 feet to a stake; thence N 90° W 319.18 feet to the beginning.`;
  it("starts from two deeds that agree", () => { const s = see(ours, theirs()); expect([s.state, s.unsure]).toEqual(["agree", ""]); });
  it("keeps comparing when a direction letter is wrong", () => { const s = see(ours, theirs("S 20° E")); expect(s.state).toBe("clash"); expect(s.says).toMatch(/Neither deed covers 0\.6\d acre|Both deeds claim/); expect(s.p.clash!.overlap + s.p.clash!.gap).toBeCloseTo(28925, -2); expect(s.unsure).toContain("205.2"); });
  it("keeps comparing when a length is a third", () => { const s = see(ours, theirs("S 20° W", "100")); expect(s.state).not.toBe("agree"); expect(s.says).not.toMatch(/^The deeds agree/); expect(s.p.clash!.pairs).toHaveLength(2); expect(s.unsure).toMatch(/Garden Lot ends (200\.\d\d|199\.\d\d) ft/); });
  it("doesn't agree when a call is written twice", () => { const s = see(ours, theirs().replace("S 5° E 250 feet to an elm;", "S 5° E 250 feet to an elm; thence S 5° E 250 feet to an elm;")); expect(s.state).not.toBe("agree"); expect(s.says).not.toMatch(/^The deeds agree/); expect(s.unsure).toMatch(/250\.\d\d ft|249\.\d\d ft/); });
  it("puts the right lines together when the only shared line is wrong", () => {
    const a = "Beginning at an old elm; thence N 10° E 200 feet to a marked oak; thence West 250 feet to a stake; thence S 10° W 200 feet to a stake; thence East 250 feet to the beginning.", s = see(a, "Beginning at a marked oak; thence S 40° W 200 feet to an old elm; thence East 250 feet to a stake; thence N 10° E 200 feet to a stake; thence West 250 feet to the beginning.");
    expect(s.state).toBe("clash"); expect(s.p.clash!.pairs.map((x) => x.a)).toEqual([[0]]); expect(s.says).not.toContain("agree");
  });
});
describe("nothing agrees until everything was compared", () => {
  const ours = "Beginning at an old elm; thence South 200 feet to a marked oak; thence West 300 feet to a stake; thence North 200 feet to a stake; thence East 300 feet to the beginning.";
  const theirs = "Beginning at a marked oak; thence North 200 feet to an old elm; thence East 350 feet to a stake; thence South 200 feet to a stake; thence West 350 feet to the beginning.";
  it("agrees when both close and every call was compared", () => { const s = see(ours, theirs); expect([s.state, s.unsure]).toEqual(["agree", ""]); expect(s.says).toMatch(/^The deeds agree\. /); });
  it.each([
    ["the neighbor's deed doesn't close", ours, theirs.replace("East 350", "East 530"), "Garden Lot ends 180.00 ft from its beginning"],
    ["our deed doesn't close", ours.replace("West 300", "West 330"), theirs, "Home Lot ends 30.00 ft from its beginning"],
    ["a call is open", ours.replace("North 200 feet to a stake", "up the creek to a stake"), theirs, "Call 3 of Home Lot can't be drawn"],
    ["the last call has no figures", ours, theirs.replace("West 350 feet to the beginning", "to the beginning"), "nothing tests whether Garden Lot closes"],
    ["a call was read with doubt", ours, theirs.replace("West 350 feet", "West three hundred fifty (530) feet"), "call 4 of Garden Lot"],
    ["land is taken out", ours, theirs.replace("beginning.", "beginning, excepting one acre."), "takes something out"],
    ["another line runs along ours by its own words", ours, theirs.replace("thence East 350", "thence with the line of the Home Lot East 350"), "Call 2 of Garden Lot says it runs along Home Lot"],
  ])("%s", (_, a, b, why) => { const s = see(a, b); expect(s.state).toBe("part"); expect(s.says).toContain("can't say that they agree"); expect(s.says).not.toMatch(/The deeds agree/); expect(s.unsure).toContain(why); });
});
describe("thin wedges", () => {
  const pair = (a: string, b: string, L: string, unit: string) => {
    const A = `Beginning at an old elm; thence S ${a}° W ${L} ${unit} to a marked oak; thence West 500 feet to a stake; thence N ${a}° E ${L} ${unit} to a stake; thence East 500 feet to the beginning.`, B = `Beginning at an old elm; thence East 500 feet to a stake; thence S ${b}° W ${L} ${unit} to a stake; thence West 500 feet to a marked oak; thence N ${b}° E ${L} ${unit} to the beginning.`;
    return see(A, B);
  };
  it("shows a wedge that opens wider than the tolerance", () => { const s = pair("1", "3", "30", "poles"); expect(s.state).toBe("clash"); expect(s.says).toMatch(/4,2\d\d sq ft/); });
  it("names the land inside the tolerance", () => { const s = pair("1", "2", "30", "poles"); expect(s.says).toMatch(/2,1\d\d sq ft/); expect(s.says).toContain("10.00 ft"); });
  it("does the same for figures in hundredths", () => { expect(pair("1.00", "1.10", "500.00", "feet").says).toMatch(/^Both deeds claim the same 2\d\d sq ft\./); expect(pair("1.00", "1.05", "500.00", "feet").says).toMatch(/1\d\d sq ft/); });
  it("keeps them out of the sums but not out of sight", () => { const s = pair("1", "2", "30", "poles"), c = clashOf(s.p.A!, s.p.B!, s.p.fit!, 10); expect(c.overlap + c.gap).toBe(0); expect(c.thin.overlap + c.thin.gap).toBeGreaterThan(2000); });
});
describe("calls that were lost or read wrong", () => {
  const read = (w: string) => readDeed(`Beginning at a stone; thence ${w}; thence South 10 feet to a post; thence West 10 feet to the beginning.`);
  it.each(["to a post near the place of beginning", "to a post opposite the place of beginning", "to a post 40 feet north of the place of beginning", "to a post in line with the point of beginning", "to a post just short of the beginning corner"])("goes on past a corner %s", (w) => { const r = readDeed(`Beginning at a stone; thence North 300 feet to a post; thence East 300 feet ${w}; thence South 300 feet to a post; thence West 300 feet to the beginning.`); expect(r.calls).toHaveLength(4); expect(r.notes).toEqual([]); });
  it("still ends at a corner at or near the beginning", () => { expect(readDeed("Beginning at a stone; thence North 300 feet to a post; thence East 300 feet to a post; thence S 45° W 424.26 feet to a stake at or near the place of beginning.").closes).toBe(true); });
  it("says so when calls follow the end", () => { const r = readDeed("Beginning at a stone; thence North 300 feet to a post; thence East 300 feet to the place of beginning; thence South 300 feet to a post; thence West 300 feet to a stake."); expect(r.notes.join(" ")).toContain("2 more calls follow"); });
  it("adds a distance that goes on past a point", () => { const c = read("East 300 feet to a post and continuing 50 feet to a nail").calls[0]; expect(feet(c.distance)).toBe(350); expect(c.notes.join(" ")).toContain("300 feet and then 50 feet"); expect(feet(read("East 100 feet to a post, continuing 50 feet to a nail and continuing 30 feet to a pin").calls[0].distance)).toBe(180); });
  it("keeps the whole distance when the deed gives it", () => { const c = read("East passing a post at 300 feet, continuing in all 350 feet to a nail").calls[0]; expect(feet(c.distance)).toBe(350); expect(c.notes).toEqual([]); });
  it("marks a distance that can mean two things", () => { const c = read("East passing a post at 300 feet, continuing 350 feet to a nail").calls[0]; expect(feet(c.distance)).toBe(350); expect(c.notes.join(" ")).toContain("second as the whole line"); });
  it.each(["l,300 feet", "I,300 feet", "|,300 feet", "1l,300 feet", "1, 300 feet"])("doesn't read 300 in %s", (w) => { const c = read(`North 10° East ${w} to a pin`).calls[0]; expect(c.distance).toEqual([]); expect(c.notes.join(" ")).toContain("can't read this distance"); });
  it("still reads a comma before an honest distance", () => { expect(feet(read("South, 300 feet to a pin").calls[0].distance)).toBe(300); expect(feet(read("N 10° E 1,300 feet to a pin").calls[0].distance)).toBe(1300); });
  it("doesn't guess at N 045 E", () => { const c = read("N 045 E 100 feet to a pin").calls[0]; expect(c.bearing).toBeNull(); expect(c.notes.join(" ")).toContain("0° 45'"); expect(sayBearing(read("N 045° E 100 feet to a pin").calls[0].bearing!)).toBe("N 045° E"); expect(sayBearing(read("N 45 E 100 feet to a pin").calls[0].bearing!)).toBe("N 45° E"); });
  const long = (n: number) => `Beginning at a stone; ${Array.from({ length: n }, (_, i) => `thence N ${(i * 360 / n) % 90} ${""}E 10 feet to a pin`).join("; ")}; thence West 10 feet to the beginning.`;
  it("keeps all 133 calls", () => expect(toDeed("x", "A", long(132)).calls).toHaveLength(133));
  it("says so when a deed is longer than we can keep", () => { const d = toDeed("x", "A", long(420)); expect(d.calls.length).toBeLessThan(421); expect(d.closes).toBe(false); expect(d.notes.join(" ")).toContain("421 calls"); expect(closing(d, draw(d)).title).not.toBe("It closes"); });
});
describe("how a deed closes", () => {
  const title = (t: string) => { const d = toDeed("x", "A", t); return closing(d, draw(d)); };
  it("doesn't say so when nothing tests it", () => { const c = title("Beginning at a stone; thence North 200 feet to a pin; thence East 830 feet to a pin; thence South 200 feet to a pin; thence to the BEGINNING, containing 1.74 acres."); expect(c.title).not.toMatch(/^It closes/); expect(c.fact).toBe("not tested"); expect(c.more).toContain("nothing tests"); });
  it("says it when a full last call comes back", () => expect(title("Beginning at a stone; thence North 200 feet; thence East 380 feet; thence South 200 feet; thence West 380 feet to the beginning.")).toMatchObject({ title: "It closes", fact: "closes" }));
  it("names the call that we may have read wrong", () => expect(title("Beginning at a stone; thence North 200 feet; thence East three hundred (330) feet; thence South 200 feet; thence West 300 feet to the beginning.").title).toBe("It closes, if call 2 is read right"));
  it("gives no acres across a hole", () => { const d = toDeed("x", "Spring Tract", "Beginning at a stone; thence North 300 feet to a pin; thence East 400 feet to a pin; thence down the creek to a pin; thence West 500 feet to the beginning."), drawn = draw(d); expect(drawn.plot.gaps[0].feet).toBeGreaterThan(300); expect(closing(d, drawn).title).toBe("1 call can't be drawn"); expect(sceneOf([{ deed: d, drawn, pose: null }], []).tracts[0]!.acres).toBeNull(); });
});
describe("two neighbors over each other", () => {
  const ours = "Beginning at an old elm; thence South 300 feet to a marked oak; thence West 300 feet to a stake; thence North 300 feet to a tall pine; thence East 300 feet to the beginning.";
  const east = "Beginning at an old elm; thence South 300 feet to a marked oak; thence East 200 feet to a stake; thence North 400 feet to a stake; thence West 200 feet to a stake; thence South 100 feet to the beginning.", north = "Beginning at a tall pine; thence East 300 feet to an old elm; thence East 120 feet to a stake; thence North 100 feet to a stake; thence West 420 feet to a stake; thence South 100 feet to the beginning.";
  it("says how much they both claim", () => { const d = two(ours, east, ["Home Lot", "East Lot"], ["North Lot", north]), pairs = d.neighbors.map((n) => lineUp(d, n)), o = overNeighbors(d, pairs); expect(o).toHaveLength(1); expect(o[0].text).toBe("East Lot and North Lot both claim the same 0.28 acre."); });
  it("says nothing when they only touch", () => { const d = two(ours, east, ["Home Lot", "East Lot"], ["North Lot", "Beginning at a tall pine; thence East 300 feet to an old elm; thence North 100 feet to a stake; thence West 300 feet to a stake; thence South 100 feet to the beginning."]), pairs = d.neighbors.map((n) => lineUp(d, n)); expect(overNeighbors(d, pairs)).toEqual([]); });
});
it("lists a change once, however its zeros are written", () => {
  const s = see("Beginning at an old elm; thence S 4° W 200 feet to a marked oak; thence West 300 feet to a stake; thence N 4° E 200 feet to a stake; thence East 300 feet to the beginning.", "Beginning at a marked oak; thence N 14° E 200 feet to an old elm; thence East 300 feet to a stake; thence S 4° W 200 feet to a stake; thence West 300 feet to the beginning.");
  const to = causesOf(s.d, s.n, s.p).found.map((c) => `${c.deed}${c.call}${c.also}${c.slip.to}`.replace(/\b0+(?=\d)/g, "")); expect(to.length).toBeGreaterThan(0); expect(new Set(to).size).toBe(to.length);
});
describe("what has to stay as it is", () => {
  it("a wedge of five degrees is claimed twice, and our call 3 and their call 1 explain it", () => {
    const s = see("Beginning at a stone; thence North 210 feet to a post; thence East 600 feet to an old elm; thence South 210 feet to an iron pipe; thence West 600 feet to the beginning.", "Beginning at an old elm; thence S 5° W 210 feet to an iron pipe; thence East 590 feet to a stake; thence N 0° 20' W 209.2 feet to a stake; thence West 570.5 feet to the beginning.", ["Maple Lot", "Garden Lot"]);
    expect(s.says).toMatch(/^Both deeds claim the same 1,9\d\d sq ft\.$/); expect(blame(s.d, s.n, s.p).map((b) => b.calls)).toEqual([{ ours: [3], theirs: [1] }]); expect(blame(s.d, s.n, s.p)[0].text).toContain("18.32 ft apart");
  });
  it("two swapped figures leave a gap, and the deed that is off says so beside it", () => {
    const s = see("Beginning at a marked oak; thence N 10° E 174 feet to an old elm; thence N 30° E 200 feet to a stone; thence West 400 feet to a stake; thence South 344.56 feet to a stake; thence East 269.79 feet to the beginning.", "Beginning at a stone; thence S 30° W 200 feet to an old elm; thence S 10° W 147 feet to a marked oak; thence East 330.21 feet to a stake; thence North 344.56 feet to a stake; thence West 200 feet to the beginning.", ["Orchard Tract", "Mill Tract"]), c = causesOf(s.d, s.n, s.p).found;
    expect(s.p.clash!.agree).toBe(false); expect(c[0].slip).toMatchObject({ to: "174 feet", from: "147 feet", kind: "swap" }); expect(c[0].closesBefore).toBeCloseTo(27, 1); expect(c[0].closesAfter).toBeLessThan(0.05);
  });
});
