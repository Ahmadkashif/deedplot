import { describe, expect, it } from "vitest";
import { feet, missing, readDeed, sayBearing, sayParts } from "@/engine/index";
import { plain } from "@/engine/words";

const one = (words: string) => readDeed(`BEGINNING at a stake; thence ${words}; thence South 10 feet to a post; thence West 10 feet to the beginning.`).calls[0];
const bearing = (w: string) => { const b = one(`${w} 100 feet to a stone`).bearing; return b && sayBearing(b); };

describe("bearings it reads", () => {
  it.each([
    ["North 12 degrees 30 minutes East", "N 12° 30' E"], ["N 12°30' E", "N 12° 30' E"], ["N. 12° 30’ 15” E.", `N 12° 30' 15" E`], ["N12-30-15E", `N 12° 30' 15" E`], ["S 45-07 W", "S 45° 07' W"], ["N12-75E", null], ["N 12 30 E", null],
    ["North twelve degrees and thirty minutes East", "N 12° 30' E"], ["N 12 deg. 30 min. E.", "N 12° 30' E"], ["north, twelve degrees east,", "N 12° E"], ["N 12.5° E", "N 12.5° E"], ["S 88½° W", "S 88.5° W"],
    ["South one and a half degrees West", "S 1.5° W"], ["S 00°14'20\" E", `S 00° 14' 20" E`], ["due North", "North"], ["East", "East"], ["south", "South"], ["N 21°-28'-50\" W", `N 21° 28' 50" W`],
    ["west two degrees north", "N 88° W"], ["E 10° 15' S", "S 79° 45' E"], ["north eight minutes east", "N 0° 8' E"], ["south 43 1-4 degrees east", "S 43.25° E"], ["north 30 min., east", "N 0° 30' E"], ["west, 1 deg. and 25 min. south,", "S 88° 35' W"], ["N. 87° 42' W.", "N 87° 42' W"], ["N 12 E", "N 12° E"],
  ])("%s", (said, want) => { expect(bearing(said)).toBe(want); });
});
describe("bearings it refuses, and says why", () => {
  it.each([
    ["northerly along the creek", "not an exact direction"], ["northeast", "not an exact direction"], ["S 88V4 degrees E", "can't read this bearing"], ["N 50 degrees 80 minutes W", "not a possible bearing"], ["S 95° W", "not a possible bearing"],
    ["N. 42'-W.", "can't read this bearing"], ["N. 89“ 18' E.", "can't read this bearing"], ["S. 85% W.", "can't read this bearing"], ["15% degrees west", "figure in degrees"], ["north, S3 degrees 28 minutes east,", "can't read this bearing"], ["S 62° 57' 14\" along the road", "can't read this bearing"], ["easterly along a line parallel with the south line", "not an exact direction"],
  ])("%s", (said, why) => { const c = one(`${said} 100 feet to a stone`); expect(c.bearing).toBeNull(); expect(missing(c)).toContain("bearing"); expect(c.notes.join(" ")).toContain(why); });
  it("doesn't take an azimuth for a due direction", () => { const c = one("on an azimuth of 45 degrees East 100 feet to a stone"); expect(c.bearing).toBeNull(); });
});
describe("lengths", () => {
  it.each([
    ["100 feet", 100, "100 feet"], ["100.25 ft.", 100.25, "100.25 feet"], ["6 feet 6 inches", 6.5, "6 feet 6 inches"], ["one thousand two hundred and sixty-two feet", 1262, "1262 feet"], ["1,262.5 feet", 1262.5, "1262.5 feet"], ["40 rods", 660, "40 rods"], ["40 poles", 660, "40 rods"], ["40 perches", 660, "40 rods"],
    ["2 chains 34 links", 2 * 66 + 34 * 0.66, "2 chains 34 links"], ["20 ch. 69 Iks.", 20 * 66 + 69 * 0.66, "20 chains 69 links"], ["5 chains", 330, "5 chains"], ["72 varas", 200, "72 varas"], ["72 vrs.", 200, "72 varas"], ["10 yards", 30, "10 yards"], ["half", 0, ""], ["1 mile", 5280, "1 mile"], ["100 meters", 100 / 0.3048, "100 meters"],
    ["52 rods and 5 feet", 863, "52 rods 5 feet"], ["sixty-two and one half rods", 62.5 * 16.5, "62.5 rods"], ["six hundred and twenty-nine 26/100 feet", 629.26, "629.26 feet"], ["Fiftynine feet", 59, "59 feet"], ["534 7-10 varas", 534.7 * 100 / 36, "534.7 varas"], ["29 83-100 rods", 29.83 * 16.5, "29.83 rods"], ["5 chains and 71 and one fourth links", 330 + 71.25 * 0.66, "5 chains 71.25 links"], ["19 rods and eight tenths of a rod", 19.8 * 16.5, "19.8 rods"], ["ninety-one 66-100 (91 66-100) feet", 91.66, "91.66 feet"], ["341 ¾ varas", 341.75 * 100 / 36, "341.75 varas"],
  ])("%s", (said, want, words) => { const c = one(`N 12° E ${said} to a stone`); expect(feet(c.distance)).toBeCloseTo(want, 6); expect(sayParts(c.distance)).toBe(words); });
  it.each([["two hundred and. sixty-two feet", "can't read this distance"], ["3 chains 76|- links", "can't read this distance"], ["528V2 vrs.", "can't read this distance"], ["5S3.2 feet", "can't read this distance"], ["43J perches", "can't read this distance"], ["17 rods and seven-twentyfifths", "can't read this distance"], ["1872 yrs.", "don't know the unit"]])("refuses %s", (said, why) => { const c = one(`N 12° E ${said} to a stone`); expect(c.distance).toEqual([]); expect(c.notes.join(" ")).toContain(why); });
  it("takes the whole line, not the point it passes", () => {
    expect(feet(one("S 47° W passing over a stone at 369.44 ft. in all 385.44 ft. to a pipe").distance)).toBe(385.44);
    expect(feet(one("S 37° E at 225 feet a post, at 425 feet a post for corner").distance)).toBe(425);
    expect(feet(one("S 37° E, crossing a creek at 80 feet, 425 feet to a stone").distance)).toBe(425);
  });
  it("leaves widths and roads alone", () => { expect(feet(one("along the line of a road 40 feet wide North 212 feet to a stone").distance)).toBe(212); });
  it("shows it when the words and the figures disagree", () => { const c = one("N 12° E two hundred ten (201) feet to a stone"); expect(feet(c.distance)).toBe(210); expect(c.notes.join(" ")).toContain("201 feet"); });
});
describe("curves", () => {
  const c = (w: string) => one(w);
  it("reads radius, arc, chord and side", () => { const k = c("along a curve to the left having a radius of 300.00 feet, an arc length of 150.50 feet and a chord bearing N 10° 15' E 148.93 feet to a pin"); expect(k.kind).toBe("curve"); expect(k.curve!.side).toBe("left"); expect(feet(k.curve!.radius)).toBe(300); expect(feet(k.curve!.arc)).toBe(150.5); expect(sayBearing(k.bearing!)).toBe("N 10° 15' E"); expect(missing(k)).toEqual([]); });
  it("reads a central angle", () => { const k = c("on a curve to the right with a radius of 100 feet through a central angle of 90°00'00\", chord N 45° E to a pin"); expect(k.curve!.delta).toEqual({ d: "90", m: "00", s: "00" }); expect(missing(k)).toEqual([]); });
  it("says what a curve lacks", () => { expect(missing(c("along a curve to the left with an arc length of 150 feet to a pin"))).toEqual(["radius", "bearing of the chord"]); expect(missing(c("along the arc of a curve having a radius of 300 feet, an arc of 50 feet, chord N 10° E 49.9 feet to a pin"))).toEqual(["left or right"]); });
});
describe("whole deeds", () => {
  it("finds the corners, the lines followed and the area", () => {
    const r = readDeed("Beginning at a stone, corner of the Mill lot; thence with the line of the Mill lot North 200 feet to an old oak; thence East 217.8 feet to a pin; thence South 200 feet to a pin; thence West 217.8 feet to the place of beginning, containing one acre, more or less.");
    expect(r.start).toBe("a stone, corner of the Mill lot"); expect(r.calls.map((c) => c.to)).toEqual(["an old oak", "a pin", "a pin", "the place of beginning"]); expect(r.calls[0].along).toBe("the line of the Mill lot"); expect(r.acres).toBe(1); expect(r.closes).toBe(true); expect(r.notes).toEqual([]);
  });
  it("keeps the run from the commencing corner out of the boundary", () => { const r = readDeed("Commencing at the northwest corner of Section 6; thence South 500 feet to the point of beginning; thence East 100 feet; thence South 100 feet; thence West 100 feet; thence North 100 feet to the point of beginning."); expect(r.calls.map((c) => c.tie)).toEqual([true, false, false, false, false]); });
  it("reads a first course written before any thence", () => { const r = readDeed("Beginning at a stone, running along the road South 43 degrees East 659 poles to a tree; thence North 100 feet; thence West 90 feet to the beginning."); expect(r.calls).toHaveLength(3); expect(sayBearing(r.calls[0].bearing!)).toBe("S 43° E"); });
  it("leaves witness trees out", () => { const c = one("N 12° E 100 varas to a stake from which an oak bears N 6 E 16 varas"); expect(sayParts(c.distance)).toBe("100 varas"); expect(sayBearing(c.bearing!)).toBe("N 12° E"); });
  it.each([["N 12 E 40 arpents to a stake", "arpents into feet"], ["N 12 E 200 paces to an oak", "paces into feet"], ["N 12 E 100 California varas to a rock", "Texas vara"], ["azimuth 135 degrees 20 minutes, 100 feet to a pin", "azimuths"], ["northerly along the creek 100 feet to a pin", "not an exact direction"], ["along a spiral curve to the left, radius 300 feet, chord N 12 E 100 feet to a pin", "spirals"]])("refuses and says why: %s", (t, why) => { const c = one(t); expect(missing(c).length).toBeGreaterThan(0); expect(c.notes.join(" ")).toContain(why); });
  it("turns down lots and section parts politely", () => { expect(readDeed("Lot 4, Block 2, Sample Acres").notes[0]).toContain("lot and block"); expect(readDeed("The northwest quarter of the southwest quarter of Section 9").notes[0]).toContain("parts of a section"); expect(readDeed("hello").notes[0]).toContain("no calls"); expect(readDeed("").calls).toEqual([]); });
  it("never draws a straight line where the deed follows water", () => { const r = readDeed("Beginning at a stone; thence North 100 feet; thence East 100 feet; thence down the creek with its meanders to the beginning."); expect(r.calls.at(-1)!.kind).toBe("line"); expect(missing(r.calls.at(-1)!)).toEqual(["bearing", "distance"]); const s = readDeed("Beginning at a stone; thence North 100 feet; thence East 100 feet; thence to the beginning."); expect(s.calls.at(-1)!.kind).toBe("close"); expect(s.calls.at(-1)!.notes[0]).toContain("straight line"); });
  it("says when land is taken out and when there is another tract", () => { const t = "Beginning at a stone; thence North 100 feet; thence East 100 feet; thence South 100 feet; thence West 100 feet to the beginning"; expect(readDeed(`${t}, excepting one half acre.`).notes.join()).toContain("takes something out"); expect(readDeed(`${t}. Tract 2. ${t}.`).notes.join()).toContain("2 tracts"); });
  it("keeps every word the deed used", () => { expect(one("N 12° E 100 feet to a stone").words).toBe("N 12° E 100 feet to a stone"); expect(plain("tbe line")).toBe("the line"); });
  it("stays quick on long or hostile text", () => { const t = performance.now(); readDeed("Beginning at a stone; " + "thence N 12° E 100 feet to a stone, ".repeat(2000)); readDeed("thence " + "N ".repeat(40000)); readDeed("thence " + "1 ".repeat(20000)); readDeed("beginning at " + "one and ".repeat(8000)); expect(performance.now() - t).toBeLessThan(8000); });
});
describe("what real opinions taught it", () => {
  const all = (t: string) => readDeed(t).calls, says = (t: string) => all(t).map((c) => `${c.tie ? "tie " : ""}${c.bearing ? sayBearing(c.bearing) : c.kind === "close" ? "close" : "?"} ${sayParts(c.distance) || "?"}`);
  const end = "; thence West 10 feet to the place of beginning.";
  it.each([
    ["two courses after one thence", "along the road south, 17 degrees west, 2 chains; south 30 degrees' and 30 minutes west, 12 chains and 90 links; south, 31 degrees, and 30 minutes west, 82 links", ["S 17° W 2 chains", "S 30° 30' W 12 chains 90 links", "S 31° 30' W 82 links"]],
    ["a numbered list", "with the north line of the road, the following three (3) courses: (1) North 82° 47' East 28.41 feet; (2) North 80° 51' East 490.20 feet; (3) North 76° 36' East 205.63 feet", ["N 82° 47' E 28.41 feet", "N 80° 51' E 490.20 feet", "N 76° 36' E 205.63 feet"]],
    ["numbers inside the calls", "N 21 E 26 poles to a white oak, 3. N 48 E 36 poles to a white oak, 4. S S3 E 22 poles to a maple", ["N 21° E 26 rods", "N 48° E 36 rods", "? 22 rods"]],
    ["due courses joined by a comma", "west 20 rods, south 8 rods", ["West 20 rods", "South 8 rods"]],
    ["then in place of thence", "North 100 feet to the line of the section; then run East with said line to the city limits 21 chains 43 links", ["North 100 feet", "East 21 chains 43 links"]],
    ["a witness tree with no word for it", "south twenty chains to a stake, red bud 6 in. S. 5. E. 26 links", ["South 20 chains"]],
    ["about before the degrees", "N about 35 E. 525 yds. to a stake", ["N 35° E 525 yards"]],
    ["no space after the point", "N.72 W.240 vrs. to a stake", ["N 72° W 240 varas"]],
    ["tenths after hundreds", "west four thousand three hundred and ninety-six and seven-tenths yards", ["West 4396.7 yards"]],
  ])("%s", (_, words, want) => { expect(says(`Beginning at a stone; thence ${words}${end}`).slice(0, -1)).toEqual(want); });
  it.each([["north 460' varas"], ["east 49'5 varas"], ["east with the railroad 284 \""]])("leaves %s open", (w) => { expect(all(`Beginning at a stone; thence ${w}${end}`)[0].distance).toEqual([]); });
  it.each([["North Io 18' West 193.21 feet to a pipe"], ["-45 East 1081.5 varas to a stake"], ["Ñ. 10\" E. about 500 vrs. to a stake"], ["N. 8' 46\" W. for a distance of 1,428.9 ft. to a stake"], ["up the river S. 66%° W. 526 vrs. and on"]])("doesn't turn %s into a due line", (w) => { expect(all(`Beginning at a stone; thence ${w}${end}`)[0].bearing).toBeNull(); });
  it("takes no pick when a deed names one distance after another", () => { const c = all(`Beginning at a stone; thence South 772 varas enter the lake, 1000 varas the edge of a point, 1512 varas the corner of Survey 2${end}`)[0]; expect(missing(c)).toEqual(["distance"]); });
  it("leaves a call open when it can't part two lines in it", () => { const c = all(`Beginning at a stone; thence N 10° E 100 feet on to N 40° E 200 feet to a post${end}`)[0]; expect(missing(c)).toEqual(["bearing", "distance"]); expect(c.notes.join()).toContain("more than one line"); });
  it("knows a lead-in from a boundary", () => { expect(says("Beginning at the corner of Section 5, run thence East 118 feet to a point of beginning, thence North 185 feet, thence East 117 feet, thence South 185 feet, thence West 117 feet to the point of beginning.")).toEqual(["tie East 118 feet", "North 185 feet", "East 117 feet", "South 185 feet", "West 117 feet"]); });
  it.each([
    ["a comma after the direction and no degrees", "S., 35 W., 320 poles, to a beech", ["S 35° W 320 rods"]],
    ["a broken hundred", "east five hudred eleven (511) feet", ["East 511 feet"]],
    ["a direction with no word for degrees", "north, 71 west, 32 chains", ["N 71° W 32 chains"]],
  ])("%s", (_, words, want) => { expect(says(`Beginning at a stone; thence ${words}${end}`).slice(0, -1)).toEqual(want); });
  it("never adds two numbers that stand side by side", () => { expect(all(`Beginning at a stone; thence south on the east line of lot number twenty-eight fifty-eight chains and eighty-nine links${end}`)[0].distance).toEqual([]); });
  it("never takes a date for a distance", () => { expect(all("Beginning at a stone; thence west 9 chains; thence north to the north line of the lot. The case was heard on June 3rd").at(-1)!.distance).toEqual([]); });
  it("leaves a bearing open when its degree mark is lost", () => { expect(missing(all(`Beginning at a pine; thence N. 35', W. 200 poles to a pine${end}`)[0])).toContain("bearing"); expect(missing(all(`Beginning at a pine; thence N. 35¿, W. 200 poles to a pine${end}`)[0])).toContain("bearing"); });
  it("leaves a second length on the same course for the user", () => { expect(all(`Beginning at a stone; thence S 10° W 353 links to a corner; the same course continued 870 links to a stone${end}`)[0].distance).toEqual([]); });
  it("goes on past a corner that is only north of the beginning", () => { expect(says("Beginning at a stone; thence East 600 feet; thence North 305 feet; thence West 600 feet to a point due north of the point of beginning; thence South 305 feet to the point of beginning.")).toHaveLength(4); });
  it("won't draw a straight line for a winding shore", () => { expect(all("Beginning at the bay; thence S 63° W 50 chains; thence N 27° W 28 chains; thence N 65° E 32 chains to the bay shore; thence down the same the several courses thereof to the place of beginning.").at(-1)!.kind).toBe("line"); });
});
