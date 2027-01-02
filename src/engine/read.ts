/** Reads a metes and bounds description into calls. What it can't read becomes a gap with the deed's own words, never a guess. */
import { azimuth, type Bearing, legal, sayBearing } from "./bearing.ts";
import { ACRE, feet, type Part, sayParts, type Unit, unitWords } from "./units.ts";
import { plain } from "./words.ts";

export type Curve = { side: "left" | "right" | ""; radius: Part[]; arc: Part[]; delta: { d: string; m: string; s: string } | null; chord: Part[]; tangent: boolean };
export type Call = {
  id: string;
  /** "close": the deed only says "to the beginning". */
  kind: "line" | "curve" | "close";
  /** In a curve this is the bearing of the chord. */
  bearing: Bearing | null; distance: Part[]; curve: Curve | null;
  /** The corner it runs to, and the line it follows, in the deed's words. */
  to: string; along: string;
  words: string;
  /** It runs from the commencing corner to the beginning, so it is not part of the boundary. */
  tie: boolean;
  /** Things a person should look at. */
  notes: string[];
  /** Who typed this call or changed it, when it is no longer just what we read. */
  by: string;
};
export type Reading = { start: string; calls: Call[]; acres: number | null; acresSaid: string; closes: boolean; notes: string[] };

const NUM = "(\\d+(?:\\.\\d+)?(?![\\d.]*\\d)|\\.\\d+)";
const again = "(?: ?\\(([^)]{1,8})\\))?"; // "eighty-eight (88) degrees"
const quad = new RegExp(`\\b([NS]) ?-? ?${NUM}${again} ?(°)?[ .]*(?:${NUM}${again} ?(?:'|(?<=° ?\\d\\d ?)(?=[EW]))[ .]*)?(?:${NUM}${again} ?"[ .]*)?,? ?([EW])\\b(?!erly)`, "g");
const smudged = /\b([NS])(?!o\.? ?\d) ?(?=[^,;]{0,16}\d)([^NSEW,;]{1,18}?) ?°?[^NSEW,;]{0,14}([EW])\b(?!erly)/;
/** "8' 46" W" after a direction is an angle with its degree mark lost, not eight feet. */
const angle = /^\d[\d.]* ?' ?(?:\d[\d.]* ?" ?)?[,-]* ?[EW]\b/;
/** A bearing that is there but spoiled, such as "S 66%° W". */
const unread = (t: string) => { const m = t.match(smudged); return m && /\d/.test(m[0]) && (m[0].includes("°") || /^[NS] ?\d/.test(m[0])) ? m : null; };
const cardinal = /(?:^|\b)(?:due )?\b([NSEW])\b(?=\s*(?:$|[,;(\d]|(?:a(?:long|bout|t|cross)|with|to|by|a distance|for|parallel|on|in|until|through|up|down|over|from|distant|approximately|crossing|passing|and (?:at|along|passing|parallel|continuing)|as|said|\d)\b(?! (?:corner|line)\b)))/g;
const tens = "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety";
const vague = /\b((?:N|S|E|W|north|south|east|west)(?:-?(?:east|west|E|W))?(?:erly|wardly|ward)|north-?east|north-?west|south-?east|south-?west)\b/i;
const notLength = /^\s*(?:wide\b|in (?:width|dia|height|breadth)|dia|high\b|tall\b|distant\b|from\b|off\b|deep\b|right.?of.?way|roads?\b|street|strip|easement|per\b|square|more or less (?:from|N|S|E|W) of|(?:N|S|E|W|north|south|east|west)(?:erly|wardly)? (?:of|from|and parallel)\b|above|below|contour|at right angles (?:to|from))/i;

type Found<T> = { v: T; at: number; end: number; odd?: string };
function bearings(t: string): Found<Bearing>[] {
  const out: Found<Bearing>[] = [];
  for (const m of t.matchAll(quad)) {
    const odd = [[m[2], m[3]], [m[5], m[6]], [m[7], m[8]]].find(([a, b]) => b && /^[\d.]+$/.test(b) && Number(b) !== Number(a));
    out.push({ v: { ns: m[1] as "N", ew: m[9] as "E", d: m[2], m: m[5] ?? "", s: m[7] ?? "" }, at: m.index, end: m.index + m[0].length, odd: odd && `The words say ${odd[0]} and the figures say ${odd[1]} in this bearing. We used the words.` });
  }
  // "North eight minutes east" and the old "west two degrees north".
  for (const m of t.matchAll(/\b([NS]) ?(\d+(?:\.\d+)?) ?',? ?([EW])\b(?!erly)/g)) if (!out.some((b) => b.at === m.index)) out.push({ v: { ns: m[1] as "N", ew: m[3] as "E", d: "0", m: m[2], s: "" }, at: m.index, end: m.index + m[0].length });
  for (const m of t.matchAll(/\b([EW]) ?,? ?(\d+(?:\.\d+)?) ?° ?(?:(\d+(?:\.\d+)?) ?' ?)?([NS])\b(?!erly| ?\d[^,;]{0,16}°)/g)) {
    const from = Number(m[2]) + Number(m[3] ?? 0) / 60; if (from > 45 || out.some((b) => b.at < m.index + m[0].length && b.end > m.index)) continue;
    const left = 90 - from, d = Math.floor(left + 1e-9), min = Math.round((left - d) * 60 * 100) / 100;
    out.push({ v: { ns: m[4] as "N", ew: m[1] as "E", d: String(d), m: min ? String(min) : "", s: "" }, at: m.index, end: m.index + m[0].length, odd: `The deed counts this one from ${m[1] === "E" ? "east" : "west"}: "${tidy(m[0])}". That is the same as ${m[4]} ${d}°${min ? ` ${min}'` : ""} ${m[1]}.` });
  }
  return out.sort((a, b) => a.at - b.at);
}
export function lengths(t: string): (Found<Part[]> & { paren?: Part[] })[] {
  const out: (Found<Part[]> & { paren?: Part[] })[] = [], one = new RegExp(`${NUM}(?: ?\\( ?${NUM} ?\\))?`, "g");
  const spoil = (from: number, end: number) => out.push({ v: [], at: from, end, odd: tidy(t.slice(Math.max(0, from), end)) });
  // A figure with a stray letter or mark in it, such as "528V2 varas" or "5S3.2 feet". Reading only its clean end would be a guess.
  const dirty: [number, number][] = [];
  for (const m of t.matchAll(/(?<![^\s(,;])(?=[^\s,;]*\d)([^\s,;]+) ?(?=[a-z'"])/gi)) {
    const word = m[1].replace(/^[([]+/, ""), after = t.slice(m.index + m[0].length), clean = /^\(?[\d.]+\)?$/.test(word); if (clean || /°|["']/.test(word) || !/^(?:feet|foot|ft\b|inch|rods?\b|poles?\b|perch|chains?\b|chs?\b|links?\b|lks?\b|varas?\b|vrs?\b|vs\b|yards?\b|miles?\b)/i.test(after) || /^\d[\d.]*(?:feet|foot|ft|rods?|poles?|chains?|chs?|links?|lks?|varas?|vrs?|yds?)\.?$/i.test(word)) continue;
    if (notLength.test(after.replace(/^[a-z]+\.?/i, ""))) continue;
    dirty.push([m.index, m.index + m[0].length + after.match(/^[a-z]+\.?/i)![0].length]);
  }
  // "l,300 feet" is 1,300 with a letter for its first figure, and "1, 300 feet" right after a bearing is the same number with a space in it.
  const torn = (at: number) => t.slice(0, at).match(/(?:^|[\s(])([lI|i!\]oOQzZbB]|\d{0,2}[lI|i!\]oOQzZ]\d{0,2}),$|(?<=\b[NSEW],? ?)\d{1,3}, $/);
  for (const m of t.matchAll(one)) {
    const lost = /^\d{3}(?!\d)/.test(m[0]) ? torn(m.index) : null; if (lost && unitWords.some(([re]) => re.test(t.slice(m.index + m[0].length).trimStart()))) { spoil(m.index - lost[0].trimStart().length, m.index + m[0].length + 5); continue; }
    const d = dirty.find(([a, b]) => m.index >= a && m.index < b); if (d) { if (!out.some((o) => o.at === d[0])) spoil(...d); continue; }
    if (/[\d.\/]$/.test(t.slice(0, m.index)) || /^['"]? ?°/.test(t.slice(m.index + m[0].length))) continue;
    const rest = t.slice(m.index + m[0].length), gap = rest.match(/^[ -]*/)![0].length, u = unitWords.find(([re]) => re.test(rest.slice(gap)));
    if (!u || /^rd/i.test(rest) && /3$/.test(m[1])) continue; // "June 3rd" is a date, not three rods
    const word = rest.slice(gap).match(u[0])![0]; let end = m.index + m[0].length + gap + word.length;
    // An inch mark with no feet before it is a stray quote mark or the size of a pipe. A foot mark inside "460' varas" or "49'5 varas" is a stray too.
    if (word === '"' && !(out.at(-1)?.v.at(-1)?.unit === "ft" && /^[ ,]*$/.test(t.slice(out.at(-1)!.end, m.index)))) continue;
    const stray = word === "'" ? t.slice(end).match(/^ ?(?:\d+(?:\.\d+)? ?)?(?:varas?|vrs?|rods?|poles?|perches|chains?|chs?|links?|lks?|yards?|(?<=\d ?)(?:feet|foot|ft))\b\.?/i) : null;
    if (stray) { spoil(m.index, end + stray[0].length); dirty.push([m.index, end + stray[0].length]); continue; }
    if (/^['"]$/.test(word) && /°[^,;NSEW]*$/.test(t.slice(Math.max(0, m.index - 14), m.index))) continue; // minutes and seconds
    const before = t.slice(0, m.index), broken = /\d,$/.test(before) || /\d(?:[ .]*\band\b[ .,]*|[ .•]+)$/.test(before) && !/['"°] ?$/.test(before) && !(out.at(-1) && out.at(-1)!.end >= m.index - 6);
    if (broken) { out.push({ v: [], at: m.index, end, odd: tidy(t.slice(Math.max(0, m.index - 14), end)) }); continue; }
    const last = out.at(-1), part: Part = { n: m[1], unit: u[1] };
    if (/^\s*\)?/.test(t.slice(end)) && notLength.test(t.slice(end))) continue;
    // "2 chains 34 links", "52 rods and 5 feet"
    const joins: Partial<Record<Unit, Unit[]>> = { chain: ["link", "rod"], rod: ["ft", "link", "in"], ft: ["in"], yd: ["ft"], mile: ["ft", "rod", "chain"] };
    if (last?.v.length && joins[last.v.at(-1)!.unit]?.includes(u[1]) && /^[ ,]*(?:and|&)? *$/.test(t.slice(last.end, m.index))) { last.v.push(part); last.end = end; continue; }
    const f = { v: [part], at: m.index, end } as Found<Part[]> & { paren?: Part[] };
    // "Five h?ndred seventy-two (572)": the front of the number was lost.
    if (m[2] && Number(m[2]) !== Number(m[1]) && m[2].endsWith(m[1])) { spoil(m.index, end); continue; }
    if (m[2] && Number(m[2]) !== Number(m[1])) f.paren = [{ n: m[2], unit: u[1] }];
    out.push(f);
  }
  return out;
}
const sameWay = (a: Bearing, b: Bearing) => Math.abs(azimuth(a) - azimuth(b)) < 0.003;
const tidy = (s: string) => s.replace(/\s+/g, " ").replace(/^[\s,;:.]+|[\s,;:]+$/g, "").trim();
const atStart = /\b(?<!\bfrom (?:the |said )?(?:true |actual )?)(?:(?:place|point|pt\.?|p\.?|corner|station|stake|post),?(?: and place)?(?: or place)? of[ '-]{0,2}(?:the )?(?:said )?(?:beginning|commencement|starting)|to (?:the |tbe |said |its |their )*(?:place |point |corner |stake |post |station )?(?:beginning|commencement|starting (?:point|place))|(?:to|and) (?:the )?P\.? ?O\.? ?B\b|(?:stake|post|corner|point|stone|place) first (?:above )?mentioned)\b/i;

/** Where a call says it is back at the beginning. "A point due north of the point of beginning" is somewhere else. */
const startIn = (c: string) => c.replace(/(?<!\bor )\b(?:(?:north|south|east|west)(?:erly|wardly)? (?:of|from)|near(?: to| by)?|nigh(?: to)?|close (?:to|by)|not far from|opposite(?: to)?|short of|above|below|beyond|towards?|in (?:a |the )?(?:direct )?line with|in sight of) (?:the |said |its |their )*(?:true |actual |original )?(?:(?:point|place|corner|stake|post|station),? of (?:the )?)?(?:beginning|commencement)/gi, (m) => " ".repeat(m.length)).match(atStart);
/** Notes that only explain. Any other note means that a person should look at how we read the words. */
const explains = /^(?:The deed counts this one from|The deed mentions the compass variation|The deed never says that it comes back)/;
export const isDoubt = (note: string) => !explains.test(note);

/** The corner a call runs to, and the line it follows. */
function ends(raw: string) {
  const s = raw.replace(/\s+/g, " "), to = [...s.matchAll(/(?<!\b(?:belonging|conveyed|adjacent|prior|parallel|known|perpendicular|deeded|sold|tangent|according|angles|due|granted) )\bto (?!the (?:left|right)\b|an? (?:angle of|distance)|and\b)((?:an? |the |said |its )?(?:(?!;|, ?(?:thence|containing|said|which|a distance|and)|\bthence\b| for a distance| a distance| from which| containing ).){2,110})/gi)].at(-1)?.[1] ?? "";
  const along = s.match(/\b(?:along|with|by|following|parallel (?:with|to)|adjoining)\s+((?:(?!;|, | to an? | to the | a distance| for a |\b(?:N|S|North|South)\b\.? ?\d|\bat \d).){3,90})/i)?.[1] ?? "";
  return { to: tidy(to).slice(0, 110), along: tidy(along).slice(0, 90) };
}
/** A chord that runs due north, south, east or west. */
const due = (t: string): Bearing | null => { const m = t.match(/\bchord\b[^;NSEW\d]{0,40}\b(?:due )?([NSEW]) (?=\d|a distance|for|$)/); return m && !/[NSEW]|°/.test(t.slice(m.index! + m[0].length).match(/^\d[\d.]* ?°[^;]*/)?.[0] ?? "") ? { due: m[1] as "N" } : null; };
function readCurve(t: string, bs: Found<Bearing>[], ls: Found<Part[]>[]): Curve & { bearing: Bearing | null; used: string[] } {
  const near = (re: RegExp, after = 46) => { for (const m of t.matchAll(new RegExp(re, "gi"))) { const l = ls.find((x) => x.at >= m.index && x.at - (m.index + m[0].length) <= after && !/radius|chord|arc|angle/i.test(t.slice(m.index + m[0].length, x.at))); if (l) return l; } return null; };
  const radius = near(/radius/) ?? (() => { const m = t.search(/ (?:foot |feet )?radius/i), l = ls.find((x) => m >= 0 && m - x.end <= 2 && m >= x.end); return l ?? null; })();
  const chordB = bs.find((b) => /chord[^;]{0,60}$/i.test(t.slice(0, b.at))) ?? (/\bchord\b/i.test(t) ? bs[0] : undefined), rest = () => ls.filter((l) => l !== radius && l !== chord);
  const chord = near(/chord(?: (?:length|distance))?/, 60) ?? (chordB ? ls.find((l) => l.at > chordB.end && l.at - chordB.end < 40 && l !== radius) ?? null : null);
  const arc = near(/\barc(?: (?:length|distance))?|length|along (?:said|the) curve/, 40), arcOk = arc && arc !== radius && arc !== chord ? arc : rest()[0] ?? null;
  const del = t.match(new RegExp(`(?:central|delta|interior)(?: angle)?[^\\d;]{0,24}${NUM} ?° ?(?:${NUM} ?' ?)?(?:${NUM} ?")?`, "i"));
  const side = t.match(/\bcurv(?:e|ing)[^;]{0,60}?\b(left|right)\b|\b(left|right)(?:-hand)?\b[^;]{0,20}\bcurve/i), s = (side?.[1] ?? side?.[2] ?? "").toLowerCase() as Curve["side"];
  return { side: s, radius: radius?.v ?? [], arc: arcOk?.v ?? [], chord: chord?.v ?? [], delta: del ? { d: del[1], m: del[2] ?? "", s: del[3] ?? "" } : null, tangent: /\btangent\b/i.test(t) && !/non-?tangent|not tangent/i.test(t), bearing: chordB?.v ?? due(t), used: [] };
}
function readCall(raw: string, last: boolean): Omit<Call, "id" | "tie"> {
  // Witness trees: "from which an oak bears N 6 E 16 varas" says where the corner is, not where the line goes.
  const minuteMark = /\b(?:N|S|north|south)\b\.? ?\d{1,2} ?['’′],? ?(?:E|W|east|west)\b/i.test(raw) && !/°|deg/i.test(raw);
  const body = raw.replace(/\b(?:(?:from|at) which|whence|from whence|witness(?:ed)?:?|distant (?=(?:N|S|north|south)\b))(?:(?!\bthence\b)[\s\S])*$/i, " ").replace(/\b(?:mkd|marked)\b[^;,]*\b(?:brs?|bears?|bearing)\b[^;]*$/i, " ").replace(/(?:, |\s)(?:an? )?[^,;]{0,40}\bbrs\b\.?[^;]*$/i, " ");
  const t = plain(body), notes: string[] = [], bs = bearings(t), ls = lengths(t), e = ends(body), call = { words: tidy(raw), ...e, notes, by: "" };
  if (/\bspiral(?:ed)? (?:curve|transition|easement|to|having|with|of)\b|\bcurve[- ]?spiral\b/i.test(t)) return { ...call, notes: ["We don't draw spirals. Give this one its chord as a straight call, such as N 12 E 100 feet."], kind: "line", bearing: null, distance: [], curve: null };
  if (/\bcurv(?:e|ing)\b|\barc\b/i.test(t) && /radius|chord|delta|central angle|\barc\b/i.test(t)) {
    const { bearing, used: _, ...curve } = readCurve(t, bs, ls);
    return { ...call, kind: "curve", bearing, distance: curve.chord, curve };
  }
  // "South twenty chains to a stake, red bud S 5 E 26 links": the line runs south, and the rest is a witness tree.
  const first = t.match(/^\W*(?:due )?([NSEW]),? (?=\d)/); if (first && !angle.test(t.slice(first[0].length)) && ls.some((l) => l.v.length && l.at === first[0].length) && bs[0]?.at !== first[0].search(/[NSEW]/)) { const more = bs.length > 0; bs.length = 0; if (more) notes.push("These words also name a tree or another point. Check that no second line is hidden here."); }
  const spoilt = bs[0] && !first ? unread(t.slice(0, bs[0].at)) : null; if (spoilt) { notes.push(`We can't read this bearing: "${tidy(spoilt[0])}".`); bs.length = 0; }
  let bearing: Bearing | null = spoilt ? null : bs[0]?.v ?? (first && !bs.length && ls.some((l) => l.v.length && l.at === first[0].length) && !angle.test(t.slice(first[0].length)) ? { due: first[1] as "N" } : null);
  if (bs[0]?.odd) notes.push(bs[0].odd);
  if (bs[0] && /\b[NS]\.? ?,? ?$/.test(t.slice(0, bs[0].at))) { notes.push(`We can't read this bearing: "${tidy(t.slice(Math.max(0, bs[0].at - 3), bs[0].end))}".`); bearing = null; }
  if (bs.length > 1 && bs.some((b) => !sameWay(b.v, bs[0].v))) notes.push(`More than one bearing here: ${[...new Set(bs.map((b) => sayBearing(b.v)))].join(" and ")}. We used the first.`);
  else if (!bearing && !spoilt) {
    const bad = t.match(smudged), c = [...t.matchAll(cardinal)].find((m) => !/\b(?:the|said|of|its|their|to|and|[NSEW]) $/i.test(t.slice(0, m.index)) && !/\bto (?:an?|the)\b/i.test(t.slice(0, m.index)));
    const spoiled = t.match(/\b[NSEW] ?\d[\d.]* ?°[^,;]{0,14}/);
    if (bad && /\d/.test(bad[0]) && (!lengths(bad[0]).length || /(?:^|\s)\S*[a-z|)(]\S* ?\d+ ?'/i.test(bad[0].slice(1)))) notes.push(`We can't read this bearing: "${tidy(bad[0])}".`);
    else if (spoiled && (!c || spoiled.index! <= c.index)) notes.push(`We can't read this bearing: "${tidy(spoiled[0])}".`);
    else if (c && /^[NS][^;A-Z]{0,20}\d[^;A-Z]{0,16}['"-][^;A-Z]{0,8}\b[EW]\b/.test(t.slice(c.index).replace(/^due /, ""))) notes.push(`We can't read this bearing: "${tidy(t.slice(c.index, c.index + 18))}".`);
    else if (c && /^\W*\d[\d.]* ?["'°]* ?$/.test(t.slice(0, c.index))) notes.push(`We can't read this bearing: "${tidy(t.slice(0, c.index + 1))}".`);
    else if (c && t.includes("°")) notes.push(`This call has a figure in degrees that we can't place, so we don't take it as due ${{ N: "north", S: "south", E: "east", W: "west" }[c[1] as "N"]}.`);
    else if (c && vague.test(t.slice(0, c.index)) || c && /\b(?:parallel|line) [^;]*$/i.test(t.slice(0, c.index)) && /^. (?:and parallel|of|from)\b/.test(t.slice(c.index))) { const v = body.match(vague); if (v) notes.push(`"${tidy(v[0])}" is not an exact direction.`); }
    // "N 35?, W 200 poles": the number right after the letter is no distance, so it was part of a bearing.
    else if (c && ((n) => n && !ls.some((l) => l.at === c.index + c[0].length + n[0].length))(t.slice(c.index + c[0].length).match(/^,? ?(?=\d)/))) notes.push(`We can't read this bearing: "${tidy(t.slice(c.index, c.index + 16))}".`);
    else if (c) bearing = { due: c[1] as "N" };
    else { const v = body.match(vague); if (v) notes.push(`"${tidy(v[0])}" is not an exact direction.`); }
  }
  // "N. 35', W. 200 poles" has a minute mark where the degree mark should be.
  if (bearing && minuteMark && "d" in bearing && bearing.d === "0") { notes.push(`"${sayBearing(bearing)}" may be a degree mark read wrong. Look at the deed.`); bearing = null; }
  // "N 045 E" is N 0° 45' E with its marks lost, or 45 degrees. Nobody can tell from the figures.
  if (bearing && "d" in bearing && !bearing.m && /^\d{3}/.test(bearing.d) && !t.includes("°")) { notes.push(`${bearing.ns} ${bearing.d} ${bearing.ew} has no degree or minute marks. It could mean ${bearing.d[0]}° ${bearing.d.slice(1)}' or ${Number(bearing.d)}°. Look at the deed.`); bearing = null; }
  if (bearing && !legal(bearing)) { notes.push(`${sayBearing(bearing)} is not a possible bearing.`); bearing = null; }
  if (bearing && "d" in bearing && bearing.d.includes(".") && !bearing.m && /^\d+\.\d\d$/.test(bearing.d) && Number(bearing.d.split(".")[1]) < 60 && !new RegExp(`${bearing.d.replace(".", "\\.")} ?°`).test(t)) notes.push(`${bearing.d} could mean ${bearing.d.split(".")[0]} degrees ${Number(bearing.d.split(".")[1])} minutes. We read it as a decimal.`);
  // Distances the line only passes at, and the total.
  const inAll = ls.find((l) => /\b(?:total (?:distance|length)?(?: of)?|in all)\b[^\d;]{0,40}$/i.test(t.slice(0, l.at)) || /^,? ?(?:in all|total)\b(?![^;]{0,14}\d)/i.test(t.slice(l.end)));
  const pass = (l: Found<Part[]>) => /\b(?:at|passing|crossing[^,;]{0,40}|pass(?:es)?) $/i.test(t.slice(0, l.at)) && /^[^\d]{0,80}\b(?:pass|cross|continu|a stake|an? iron|in all)|^,/i.test(t.slice(l.end));
  const from = bs[0]?.end ?? 0, further = inAll ? [] : ls.filter((l) => l.v.length && /\bcontinu(?:ing|e)\b[^\d;]{0,40}$/i.test(t.slice(0, l.at))), until = further[0] && ls.findLast((l) => l.v.length && l.at >= from && l.at < further[0].at);
  // "300 feet to a post and continuing 50 feet to a nail" is 350 feet. "Passing a post at 300 feet, continuing 350 feet" can mean either.
  const sum = until && (!pass(until) || further.length > 1 || feet(further[0].v) <= feet(until.v)) ? [until, ...further] : null, total = inAll ?? (sum ? { v: added(sum.map((l) => l.v)), at: sum[0].at, end: sum.at(-1)!.end } : further[0]);
  if (sum) notes.push(`The line goes on past a point: ${sum.map((l) => sayParts(l.v)).join(" and then ")}. We added them.`); else if (until && total === further[0]) notes.push(`The deed names ${sayParts(until.v)} and then goes on ${sayParts(further[0].v)}. We took the second as the whole line.`);
  const real = ls.filter((l) => !pass(l)), at = ls.filter((l) => l.v.length && l.at >= from && /\bat (?:about )?$/i.test(t.slice(0, l.at))), plainReal = real.filter((l) => !at.includes(l));
  // "At 225 feet a post, at 425 feet a post for corner": the line runs to the last of them.
  const farthest = at.length && !plainReal.some((l) => l.at >= from) ? at.reduce((a, b) => (feet(b.v) > feet(a.v) ? b : a)) : null, dist = total ?? farthest ?? plainReal.find((l) => l.at >= from) ?? real[0] ?? null;
  if (!total && farthest && at.length > 1) notes.push(`The deed names points at ${at.map((l) => sayParts(l.v)).join(" and ")} on this line. We ran it to the farthest.`);
  // "772 varas enter the lake, 1000 varas the point, 1512 varas the corner": nothing says which one ends the line.
  const run = dist && !total && !farthest ? real.filter((l) => l.v.length && l.at >= dist.at).map((l) => feet(l.v)) : [], climbs = run.length > 2 && run.every((v, i) => !i || v > run[i - 1]);
  if (climbs) { notes.push(`The deed names several distances on this line: ${run.length} of them, each longer than the last. Type the one that ends it.`); dist!.v = []; }
  if (dist?.v.length && !total && /\bsame (?:course|line|bearing) contin/i.test(t) && real.filter((l) => l.v.length).length > 1) { notes.push("The line goes on in the same direction for a second distance. Give each part its own call."); dist.v = []; }
  const loose = dist?.v.length ? t.slice(dist.end).match(/^[ ,]*(?:and|&) ?\d[^\s,;]*(?! ?(?:°|inch|feet|foot|ft))/i) ?? t.slice(dist.end).match(/^\d|^ ?\d[^\s,;°]*[^\d\s,;°.()'"][^\s,;°]* ?(?=link|lk|feet|foot|ft|inch)/i) : null; if (loose && !lengths(t.slice(dist!.end + loose.index!)).some((l) => l.v.length && l.at < loose[0].length)) dist!.odd = tidy(t.slice(dist!.at, dist!.end + loose[0].length + 12)), dist!.v = [];
  const cutOff = dist?.v.length ? t.slice(dist.end).match(/^[ ,]*(?:and )?\d[^\s,;]{0,6} ?[^\w\s,;]{0,2} ?(?:links?|lks?|feet|foot|ft|inches|in\.|rods?|poles?|perches)\b/i) : null;
  if (cutOff && !lengths(cutOff[0]).some((l) => l.v.length)) dist!.odd = tidy(t.slice(dist!.at, dist!.end + cutOff[0].length)), dist!.v = [];
  if (dist?.odd) notes.push(`We can't read this distance: "${dist.odd}".`);
  const strange = !dist && t.match(/\d ?(yrs?\b\.?|vars\b)/i); if (strange) notes.push(`We don't know the unit "${tidy(strange[1])}". If the deed means varas, change it here.`);
  const refused: string | undefined = dist ? undefined : t.match(/\d ?(?:[a-z]+ )?(arpent|pace|vara)s?\b/i)?.[1].toLowerCase(); if (refused) notes.push(refused === "vara" ? "We only know the Texas vara. Turn this distance into feet first." : `We don't turn ${refused}s into feet, because their length changes from place to place.`);
  if (!bearing && !notes.length && /\bazimuth\b/i.test(t)) notes.push("We don't read azimuths. Turn it into a bearing such as S 44° 40' E.");
  if (dist && "paren" in dist && dist.paren) notes.push(`The words say ${sayParts(dist.v)} and the figures say ${sayParts(dist.paren as Part[])}. We used the words.`);
  const other = !dist ? [] : real.filter((l) => l.v.length && l !== dist && l.at >= from && Math.abs(feet(l.v) - feet(dist!.v)) > 0.01);
  if (!total && !farthest && !climbs && other.length) notes.push(`More than one distance here: ${[dist!, ...other].map((l) => sayParts(l.v)).join(" and ")}. We used the first.`);
  // Two whole courses in one call. Drawing only the first would drop a line without a gap, so neither is drawn.
  const hidden = bearing && dist?.v.length ? bs.slice(1).find((b) => !sameWay(b.v, bearing!) && b.at > dist.at && ls.some((l) => l.v.length && l.at >= b.end && l.at - b.end < 50) && !/\b(?:brs?|bears?|bearing|tree|oak|pine|gum|being|is|located|lies)\b[^;]{0,24}$/i.test(t.slice(0, b.at))) : undefined;
  if (hidden) { for (let i = notes.length; i--;) if (/We used the first\.$/.test(notes[i])) notes.splice(i, 1); notes.push(`These words hold more than one line: ${sayBearing(bearing!)} and ${sayBearing(hidden.v)}. Give each its own call.`); bearing = null; dist!.v = []; }
  const more = bearing && dist && t.slice(dist.end).match(smudged);
  if (more && /\d/.test(more[2]) && !/\b(?:brs?|bears?)\b/i.test(t.slice(dist.end, dist.end + more.index!))) notes.push(`There may be another course in these words: "${tidy(more[0])}".`);
  if (/\bmagnetic\b|\bvariation\b|\bdeclination\b/i.test(t)) notes.push("The deed mentions the compass variation. We used the bearing as written.");
  // Back to the beginning along something that winds: the line between is not known, so it stays open.
  const winds = /\b(?:river|creek|branch|brook|stream|bayou|run|lake|pond|shore|bay|beach|river ?bank|bank|canal|ditch|slough|meander\w*|water|ridge|courses and distances|curv\w+|its (?:several|various) (?:courses|turns))\b/i.test(body.replace(/\bto the .*$/i, " ")) || /\b(?:meander\w*|courses and distances|(?:several|various) (?:courses|turns)|(?:up|down) the same)\b/i.test(body);
  if (!bearing && last && atStart.test(body) && !t.includes("°") && !winds && !notes.length && !dist?.odd) return { ...call, notes: ["The deed gives no bearing here. We drew a straight line back to the beginning."], kind: "close", bearing: null, distance: dist?.v ?? [], curve: null };
  return { ...call, kind: "line", bearing, distance: dist?.v ?? [], curve: null };
}
/** Lengths one after the other, as one length. */
function added(l: Part[][]): Part[] { const out: Part[] = []; for (const p of l.flat()) { const same = out.find((x) => x.unit === p.unit); if (same) same.n = String(Math.round((Number(same.n) + Number(p.n)) * 1e6) / 1e6); else out.push({ ...p }); } return out; }
/** Cuts a chunk that holds two courses without a "thence" between them. */
function cutCourses(raw: string): string[] {
  const way = "(?:N|S|E|W|North|South|East|West)\\b", mark = "(?:\\(\\d{1,2}\\)|\\d{1,2}[.)])";
  // After a comma or semicolon; at a list number; or at "then".
  const parts = raw.split(new RegExp(`(?<=[;,:])\\s+(?=(?:and )?(?:then |running |run |due )*${way})|(?<=[;,:.]|\\band)(?<!\\b[NSEW]\\.)\\s+(?=${mark}\\s(?!\\s*(?:[EW]|East|West)\\b))|(?<=[;,]\\s*)(?=\\bthen\\b)|(?<=[.\"“”]|\\band)\\s*[“\"']?\\s*(?=(?:N|S|North|South)\\b\\.?\\s*\\d[^;,]{0,40}?(?:E|W|East|West)\\b)|(?<=[;,:.])\\s+(?=\\(\\d{1,2}\\))|(?<=[;,])\\s+(?=(?:and )?(?:north|south)\\s+(?:\\d|(?:${tens})\\b))`, "i"));
  const whole = (s: string) => { const p = plain(s.replace(new RegExp(`^\\s*${mark}`), " ")).replace(/^\W*(?:(?:and|then|running|run|due) )*/, ""); return lengths(p).length > 0 && (bearings(p).length > 0 || /^[NSEW],? (?=\d)/.test(p) && !angle.test(p.replace(/^[NSEW],? /, "")) && !/^[NS] \d+ ?'[, ]*$/.test(p) || !!unread(p)); };
  const due = (s: string) => { const p = plain(s), m = p.match(/\b[NSEW],? (?=\d)/); return !!m && lengths(p).some((l) => l.v.length && l.at === m.index! + m[0].length) && !angle.test(p.slice(m.index! + m[0].length)) && !/^\d+ ?'[, ]*$/.test(p.slice(m.index! + m[0].length)); };
  const listed = new RegExp(`^${mark}`);
  return parts.reduce<string[]>((l, p) => { const last = l.at(-1); if (last !== undefined && (!whole(p) || !(whole(last) || due(last) || listed.test(p) && lengths(plain(last)).length) || /\b(?:brs?|bears?|(?:from|at) which|curve|chord|witness(?:ed)?)\b|\b(?:in\.|inch(?:es)?|diameter),?$/i.test(last))) l[l.length - 1] = `${last} ${p}`; else l.push(p); return l; }, []);
}
/** A deed can hold several tracts. Each starts with its own "beginning at". */
export function tracts(text: string): string[] {
  const at: number[] = [];
  for (const m of text.matchAll(/\b(?:beginning|commencing|begin|commence|starting)\b(?=\s*(?:,|—|-|:)?\s*(?:at|on|in|from|for|with|ai|\())/gi)) {
    const prev = at.at(-1);
    if (/\b(?:place|point|pt|p)\.? of (?:the )?$/i.test(text.slice(Math.max(0, m.index - 16), m.index))) continue;
    if (prev === undefined || (text.slice(prev, m.index).match(/\bthence\b/gi)?.length ?? 0) >= 2 && atStart.test(text.slice(prev, m.index))) at.push(m.index);
  }
  return at.length ? at.map((a, i) => text.slice(a, at[i + 1]).trim()).filter((s) => /\bthence\b/i.test(s)) : /\bthence\b/i.test(text) ? [text.trim()] : [];
}
export function readDeed(text: string): Reading {
  const notes: string[] = [], src = (tracts(text)[0] ?? text).replace(/\bthen(?:oe|ee|eo|se|cc|oc|c e)\b/gi, (m) => (m[0] === "T" ? "Thence" : "thence")), bits = src.split(/\bthence,?\b|(?<=[;,]\s*)\bthen,?\b(?=\s+(?:running |run |due )?(?:N|S|E|W|north|south|east|west)\b)/i);
  const reading: Reading = { start: "", calls: [], acres: null, acresSaid: "", closes: false, notes };
  if (bits.length < 2) { notes.push(/\blot\b[^.]{0,40}\bblock\b/i.test(text) ? "This names a lot and block on a plat. There are no calls to draw." : /\b(?:quarter|1\/4|section)\b/i.test(text) ? "This describes parts of a section. There are no calls to draw." : 'We found no calls. Each one should start with "thence".'); return reading; }
  // The start may already hold a first course: "Commencing at a stake, run N 64 W 1615 feet to a pipe; thence".
  const isCourse = (x: string) => (bearings(plain(x)).length || /\d ?° ?(?:\d+ ?' ?)?[EW]\b/.test(plain(x)) || /^(?:due )?(?:N|S|E|W|north|south|east|west)\b/i.test(x)) && lengths(plain(x)).length > 0;
  const plainLead = bits[0].match(/^([\s\S]*?)[,;]?\s*(?:and\s+)?\b(?:run(?:s|ning)?|go(?:ing)?|extend(?:s|ing)?|proceed(?:ing)?)\b[\s*:,]+(?:first course,?\s*)?([\s\S]+)$/i), listLead = bits[0].match(/^([\s\S]*?)[,;]?\s*\bas follows\b[\s:,;-]+((?:due )?(?:N|S|E|W|north|south|east|west)\b[\s\S]+)$/i);
  const lead = listLead && isCourse(listLead[2]) ? listLead : plainLead, firstCall = lead && isCourse(lead[2]) ? lead[2] : null;
  reading.start = tidy((firstCall ? lead![1] : bits[0]).replace(/^(?:beginning|commencing|begin|commence|starting)\b,?\s*(?:for (?:the )?same\s*)?(?:at|on|in|from|with)?\s*/i, "").replace(/\band\s*(?:running|run|runs)?\s*$/i, "")).slice(0, 240);
  if (!firstCall && bearings(plain(bits[0])).length && lengths(plain(bits[0])).length) notes.push("The words before the first \"thence\" hold a bearing and a distance. Check that the first line isn't hidden there.");
  let chunks = [...(firstCall ? [firstCall] : []), ...bits.slice(1)];
  // Everything after the line that comes back to the beginning is not a call.
  const ties = /^\s*commenc/i.test(src) || /\b(?:for|being|which is|is) the (?:true |actual )?(?:point|place) of beginning\b/i.test(src), isEnd = (c: string) => !!startIn(c);
  const marks = chunks.map((c, i) => (isEnd(c) ? i : -1)).filter((i) => i >= 0), said = ties && marks.length > 1 ? marks[0] : ties && marks.length === 1 && marks[0] < chunks.length - 2 && /\b(?:true |actual )?(?:point|place) of beginning/i.test(chunks[marks[0]]) ? marks[0] : -1;
  // "East 118 feet to a point of beginning; thence ...": one or two lines can't enclose land, so they only lead to the start.
  const pob = said >= 0 ? said : marks.length > 1 && marks[0] < 2 && marks[1] - marks[0] >= 3 ? marks[0] : -1, stop = marks.find((i) => i > pob) ?? -1; reading.closes = stop >= 0;
  const tail = stop >= 0 ? (() => { const m = startIn(chunks[stop])!; return chunks[stop].slice(m.index! + m[0].length); })() : chunks.at(-1)!;
  const after = stop >= 0 ? chunks.slice(stop + 1).filter((c) => isCourse(c.trim())).length : 0;
  if (after) notes.push(`The deed comes back to its beginning before its last words. ${after === 1 ? "One more call follows" : `${after} more calls follow`}, and we did not draw ${after === 1 ? "it" : "them"}.`);
  if (stop >= 0) { const m = startIn(chunks[stop])!; chunks = [...chunks.slice(0, stop), chunks[stop].slice(0, m.index! + m[0].length)]; }
  else notes.push("The deed never says that it comes back to the beginning.");
  chunks.forEach((c, i) => { const cut = cutCourses(c); cut.forEach((x, k) => reading.calls.push({ id: `c${reading.calls.length + 1}`, tie: i <= pob, ...readCall(x, i === chunks.length - 1 && k === cut.length - 1 && stop >= 0) })); });
  const area = plain(`${stop >= 0 ? tail : src}`).match(new RegExp(`(?:contain(?:ing|s)|comprising|being|embracing)[^.;\\d]{0,60}${NUM}(?: ?\\(${NUM}\\))? ?(?:of an? )?(acres?|A\\b|square feet|sq\\.? ?ft)`, "i"));
  if (area) { reading.acres = /^a/i.test(area[3]) ? Number(area[1]) : Number(area[1]) / ACRE; reading.acresSaid = tidy(area[0].replace(/^(?:contain(?:ing|s)|comprising|being|embracing)\s*/i, "")); }
  if (/\b(?:less and except|save and except|excepting|except(?:ed)?)\b/i.test(src)) notes.push("The deed takes something out of this land. We draw the outside line only.");
  if (tracts(text).length > 1) notes.push(`This text holds ${tracts(text).length} tracts. This is the first.`);
  return reading;
}
/** What is missing before this call can be drawn. Empty when nothing is. */
export function missing(c: Call): string[] {
  if (c.kind === "close") return [];
  if (c.kind === "line") return [...(c.bearing ? [] : ["bearing"]), ...(c.distance.length && feet(c.distance) > 0 ? [] : ["distance"])];
  const k = c.curve!, sized = k.radius.length > 0 && (k.arc.length > 0 || !!k.delta), out: string[] = [];
  if (!sized && !(k.chord.length && (k.radius.length || k.arc.length))) out.push(k.radius.length ? "arc length" : "radius");
  if (!k.side) out.push("left or right");
  if (!c.bearing && !k.tangent) out.push("bearing of the chord");
  return out;
}
