/** Works out what there is to see: each drawing, how the deeds line up, the clash and its possible causes. */
import { ACRE, acres, alike, apart, both, type Call, type Candidate, type Clash, clashOf, closers, crossing, curveNote, feet, type Fit, fits, isDoubt, misreads, missing, moved, overlapArea, pairUp, type Piece, place, type Plot, plot, type Pose, poseAt, type Ring, ringOf, ringUp, runsAlong, sayBearing, sayParts, suggested, suggestedFor, sumOf, widerThan } from "../engine/index.ts";
import type { Deed, Doc, Neighbor } from "./doc.ts";
import { START } from "./start.ts";

export type Drawn = { plot: Plot; /** Calls that can't be drawn, and what each one lacks. */ holes: { call: string; lacks: string[] }[] };
export const draw = (d: Deed): Drawn => ({ plot: plot(d.calls), holes: d.calls.filter((c) => missing(c).length).map((c) => ({ call: c.id, lacks: missing(c) })) });
/** Which corner of the ring a corner of the deed is, and the other way round. */
export const cornerId = (p: Plot, n: number) => (n === 0 ? START : p.sides[n - 1]?.call ?? START);
export function cornerAt(R: Ring, p: Plot, id: string): number {
  if (id === START) return R.corners.findIndex((c) => c.n === 0);
  const i = p.sides.findIndex((s) => s.call === id); if (i < 0) return -1;
  const at = R.corners.findIndex((c) => c.n === i + 1); return at >= 0 ? at : i === p.sides.length - 1 ? R.corners.findIndex((c) => c.n === 0) : -1;
}
export type Pairing = {
  theirs: Drawn;
  A: Ring | null; B: Ring | null; suggestions: Fit[]; fit: Fit | null;
  /** A person chose or confirmed this position. */ confirmed: boolean;
  tolerance: number; startTolerance: number; clash: Clash | null;
  /** The bearings of the two deeds that are apart by the same angle on every shared line, or null. */ turned: number | null;
  /** Both lie on the same side of the lines they share, as when land is sold twice. */ same: boolean;
  /** What keeps us from saying that the two deeds agree, a sentence each. Empty when everything was read and compared. */ unsure: string[];
};
export function lineUp(d: Pick<Doc, "ours">, n: Neighbor, ours: Drawn = draw(d.ours)): Pairing {
  const theirs = draw(n), A = ringUp(d.ours, ours.plot, false), B = ringUp(n, theirs.plot, true), whole = suggested(d.ours.calls, n.calls);
  const none: Pairing = { theirs, A, B, suggestions: [], fit: null, confirmed: false, tolerance: n.tolerance ?? whole, startTolerance: whole, clash: null, turned: null, same: false, unsure: [] };
  if (!A || !B) return none;
  // A neighbor lies on the other side of the line. When land was sold twice, both deeds lie on the same side, and the names of more corners say so.
  const names = { ours: d.ours.name, theirs: n.name }, next = fits(A, B, names), twin = ringUp(n, theirs.plot, false)!, over = fits(A, twin, names, true), first = over[0];
  let same = !n.join && !!first && first.near >= 0.8 && first.said >= (next[0]?.said ?? 0) + 0.5;
  if (n.join) { const a = cornerAt(A, ours.plot, n.join.a), b = cornerAt(twin, theirs.plot, n.join.b); if (a >= 0 && b >= 0) { const pose = poseAt(A, twin, a, b, n.join.turn); same = overlapArea(A.lines.map((l) => l.side), twin.lines.map((l) => moved(pose, l.side))) > Math.min(A.area, twin.area) / 2; } }
  const R = same ? twin : B, other = (l: Fit[], from: Ring) => l.map((f) => ({ ...f, b: R.corners.findIndex((c) => c.n === from.corners[f.b].n), pairs: [] as Fit["pairs"] })), suggestions = same ? [...over, ...other(next, B)] : first && first.said >= 0.5 && first.near >= 0.8 ? [...next, ...other([first], twin)] : next;
  let fit: Fit | null = suggestions[0] ?? null, confirmed = false;
  if (n.join) {
    const a = cornerAt(A, ours.plot, n.join.a), b = cornerAt(R, theirs.plot, n.join.b);
    if (a >= 0 && b >= 0) { fit = suggestions.find((f) => f.pairs.length && f.a === a && f.b === b && Math.abs(f.turn - n.join!.turn) < 1e-6) ?? { a, b, turn: n.join.turn, pairs: pairUp(A, R, a, b, n.join.turn, same ? undefined : names), score: 0, why: [], shared: 0, said: 0, near: 0 }; confirmed = true; }
  }
  const startTolerance = fit?.pairs.length ? suggestedFor(A, R, fit.pairs) : whole, tolerance = n.tolerance ?? startTolerance, clash = fit && clashOf(A, R, fit, tolerance);
  // Every shared line turned the same way: more likely two bases of bearings than a misread call.
  const bends = clash && !same && !fit!.turn && clash.pairs.length > 1 ? clash.pairs.map((p) => p.bend) : [], turned = bends.length && Math.abs(bends[0]) > 0.02 && bends.every((b) => Math.abs(b - bends[0]) < 0.02) ? bends[0] : null;
  const seen = { ...none, B: R, suggestions, fit, confirmed, tolerance, startTolerance, clash, turned, same };
  return { ...seen, unsure: clash ? doubtsOf(d.ours, n, ours, seen) : [] };
}
/** Everything that was not read, not closed or not compared. "The deeds agree" may only be said when this is empty. */
function doubtsOf(ours: Deed, n: Neighbor, drawn: Drawn, p: Pairing): string[] {
  const out: string[] = [], many = (l: number[]) => callList(l.length > 6 ? l.slice(0, 6) : l) + (l.length > 6 ? " and more" : "");
  for (const [D, { plot, holes }, R, k, other] of [[ours, drawn, p.A!, "a", n], [n, p.theirs, p.B!, "b", ours]] as const) {
    const cap = (s: string) => s[0].toUpperCase() + s.slice(1), lost = holes.map((h) => numberOf(D, h.call));
    if (lost.length) out.push(`${cap(many(lost))} of ${D.name} can't be drawn, so ${lost.length === 1 ? "that side was" : "those sides were"} not compared.`);
    if (plot.untested) { const off = D.acres && plot.area ? acres(plot.area) - D.acres : 0; out.push(`The last call of ${D.name} gives no figures, so nothing tests whether ${D.name} closes.${D.acres && Math.abs(off) > D.acres * 0.03 ? ` The drawing holds ${land(Math.abs(off) * ACRE)} ${off > 0 ? "more" : "less"} than the deed says.` : ""}`); }
    if (plot.off && plot.off.feet > Math.max(p.tolerance, suggested(D.calls, []))) out.push(`${D.name} ends ${ft(plot.off.feet)} from its beginning, so a line in it is wrong or missing.`);
    // A last line that misses the beginning by inches can cross the first one. That is the closure, which has its own sentence.
    if (plot.crosses && crossing(ringOf(plot.sides.filter((s) => s.open !== "closing")))) out.push(`The lines of ${D.name} cross each other.`);
    const look = unclear(D); if (look.length) out.push(`We may have read ${many(look.map((c) => numberOf(D, c.id)))} of ${D.name} wrong. Look at ${look.length === 1 ? "it" : "them"} on the Deeds page.`);
    for (const note of D.notes) if (isDoubt(note)) out.push(`${D.name}: ${note}`);
    const met = new Set(p.clash!.pairs.flatMap((x) => x[k]).map((i) => R.lines[i].call?.id)), missed = D.calls.filter((c) => !c.tie && !missing(c).length && !met.has(c.id) && runsAlong(c, other.name)).map((c) => numberOf(D, c.id));
    if (missed.length) out.push(`${cap(many(missed))} of ${D.name} ${missed.length === 1 ? "says it runs" : "say they run"} along ${other.name}, but we found no line there to compare.`);
  }
  if (!p.confirmed && p.fit!.said < 0.5) out.push(`Only the figures put these two deeds together. No corner or line that both name tells on which side of the line ${n.name} lies. Confirm the corner below, or choose another.`);
  return out;
}
/** Calls that are drawn, but that a person should look at, because the words can be read in another way. */
export const unclear = (d: Pick<Deed, "calls">) => d.calls.filter((c) => !missing(c).length && c.kind !== "close" && (c.notes.some(isDoubt) || !!curveNote(c)));
/** What one deed's own figures say about it: whether it closes, and when nothing tests that. */
export function closing(d: Pick<Deed, "calls" | "closes" | "notes">, { plot, holes }: Drawn): { title: string; fact: string | null; more: string } {
  if (holes.length) return { title: `${holes.length} ${holes.length === 1 ? "call" : "calls"} can't be drawn`, fact: null, more: "" };
  if (!plot.off) return { title: "There is nothing to draw yet", fact: null, more: "" };
  if (plot.untested) return { title: "Nothing tests if it closes", fact: "not tested", more: "The last call only says \"to the beginning\" and gives no figures. We drew it straight back, so nothing tests the other calls. Compare the acres." };
  if (plot.off.ratio !== null && plot.off.feet >= 0.01) return { title: `It ends ${ft(plot.off.feet)} from the beginning`, fact: ratio(plot.off.ratio), more: "" };
  const look = unclear(d).map((c) => numberOf(d, c.id)), cut = d.notes.some((n) => isDoubt(n));
  return { title: look.length ? `It closes, if ${callList(look)} ${look.length === 1 ? "is" : "are"} read right` : cut ? "What we drew closes" : "It closes", fact: ratio(plot.off.ratio), more: "" };
}
/** The same, about a deed by its name. */
export const closingOf = (d: Deed, drawn: Drawn) => { const c = closing(d, drawn), off = drawn.plot.off; return drawn.holes.length ? `${c.title} in ${d.name}` : !off ? "No calls yet" : c.title.startsWith("It ends") ? `${d.name} ends ${ft(off.feet)} from its beginning, ${c.fact}` : c.title.replace(/^It /, `${d.name} `).replace("if it closes", `if ${d.name} closes`).replace("What we drew closes", `What we drew of ${d.name} closes`); };
/** Acres inside the lines, or null while a side is open. A straight line across the hole would make up a figure. */
export const acresOf = (p: Plot) => (p.area === null || p.gaps.length ? null : acres(p.area));
export type Over = { i: number; j: number; area: number; pieces: Piece[]; text: string };
/** Two neighbors that lie over each other. Each can fit our deed and still claim the other's land. */
export function overNeighbors(d: Doc, pairs: Pairing[]): Over[] {
  const at = poses(d, pairs), rings = at.map((q, i) => (q && pairs[i].B ? ringOf(pairs[i].B!.lines.map((l) => moved(q, l.side))) : null)), out: Over[] = [];
  for (let i = 0; i < rings.length; i++) for (let j = i + 1; j < rings.length; j++) { const a = rings[i], b = rings[j]; if (!a || !b) continue; const limit = Math.max(pairs[i].tolerance, pairs[j].tolerance), pieces = both(a, b).filter((x) => widerThan(x, limit)), area = sumOf(pieces); if (area) out.push({ i, j, area, pieces, text: `${d.neighbors[i].name} and ${d.neighbors[j].name} both claim the same ${land(area)}.` }); }
  return out;
}
export const causesOf = (d: Pick<Doc, "ours">, n: Neighbor, p: Pairing) => (p.fit && p.clash && !p.same && !p.clash.agree ? misreads(d.ours, n, p.fit, p.tolerance) : { tried: 0, found: [] as Candidate[] });
export const closersOf = (d: Deed) => { const off = plot(d.calls).off; return off && off.feet > 1 ? closers(d, Math.max(0.5, off.feet / 50)) : []; };
export const keyOf = (c: Candidate) => `${c.deed}:${c.call}${c.also ? `+${c.also}` : ""}:${c.slip.to}`;

/** Call numbers as a person counts them: 1 is the first "thence". */
export const numberOf = (d: Pick<Deed, "calls">, id: string | null) => d.calls.findIndex((c) => c.id === id) + 1;
export function sayCall(c: Call): string {
  if (c.kind === "close") return "to the beginning";
  const b = c.bearing ? sayBearing(c.bearing) : "";
  if (c.kind === "curve" && c.curve) {
    const k = c.curve, bits = [`Curve${k.side ? ` to the ${k.side}` : ""}`, k.radius.length && `radius ${sayParts(k.radius)}`, k.delta && `angle ${k.delta.d}°${k.delta.m && ` ${k.delta.m}'`}${k.delta.s && ` ${k.delta.s}"`}`, k.arc.length && `arc ${sayParts(k.arc)}`, (b || k.chord.length > 0) && `chord ${[b, k.chord.length ? sayParts(k.chord) : ""].filter(Boolean).join(", ")}`];
    return bits.filter(Boolean).join(", ");
  }
  return [b || "bearing missing", c.distance.length ? sayParts(c.distance) : "distance missing"].join(", ");
}
const nice = (n: number, d: number) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
export const ft = (n: number, d = 2) => `${nice(n, d)} ft`;
/** Small pieces in square feet as well, because 0.01 acre says little. */
export function land(sqft: number): string { const a = sqft / ACRE; return a >= 0.995 ? `${nice(a, 2)} acres` : a >= 0.1 ? `${nice(a, 2)} acre` : `${nice(sqft, 0)} sq ft`; }
export const ratio = (r: number | null) => (r === null ? "closes" : `1 in ${nice(r > 1000 ? Math.round(r / 100) * 100 : r, 0)}`);
export type Named = { deed: "ours" | "theirs"; numbers: number[]; text: string; to: string };
/** The calls behind one shared line, in each deed's own order. */
export function callsBehind(d: Deed, R: Ring, lines: number[]) {
  const calls = lines.map((i) => R.lines[i].call).filter((c): c is Call => !!c), list = calls.map((c) => ({ n: numberOf(d, c.id), c })).sort((x, y) => x.n - y.n);
  return { numbers: list.map((x) => x.n), text: list.map((x) => sayCall(x.c)).join("; then "), ids: list.map((x) => x.c.id) };
}
export const callList = (n: number[]) => (n.length === 1 ? `call ${n[0]}` : `calls ${n.slice(0, -1).join(", ")} and ${n.at(-1)}`);
/** The corner both deeds name at either end of a line, such as "an old oak". The more telling one when there are two. */
export function mutual(p: Pairing, pair: { from: [number, number]; to: [number, number] }): string {
  const w = (s: string) => s.replace(/^(?:an?|the) /, "").toLowerCase(), all = [pair.from, pair.to].map(([i, j]) => ({ a: p.A!.corners[i].says, b: p.B!.corners[j].says })).filter((x) => x.a && w(x.a) === w(x.b));
  return all.sort((x, y) => alike(y.a, y.b).score - alike(x.a, x.b).score)[0]?.a ?? "";
}
/** Where each tract sits on one drawing, with ours at rest. */
export function poses(d: Doc, pairs: Pairing[]): (Pose | null)[] { return d.neighbors.map((_, i) => { const p = pairs[i]; return p.fit && p.A && p.B ? poseAt(p.A, p.B, p.fit.a, p.fit.b, p.fit.turn) : null; }); }
export const total = (d: Deed) => d.calls.filter((c) => !c.tie).reduce((s, c) => s + feet(c.distance), 0);
export const nearly = (a: number, b: number, deg = 0.01) => apart(a, b) < deg;
/** One plain sentence for the state of a pair, used in the list, on the screen and in the report. */
export type State = "hole" | "apart" | "agree" | "part" | "stops" | "clash";
export const stateOf = (p: Pairing): State => (!p.A || !p.B ? "hole" : !p.clash || !p.clash.pairs.length && p.clash.clear ? "apart" : p.clash.agree ? (p.unsure.length ? "part" : "agree") : p.clash.clear ? "stops" : "clash");
export function headline(d: Doc, n: Neighbor, p: Pairing): string {
  const s = stateOf(p), k = p.clash;
  if (s === "hole") return !p.A ? `${d.ours.name} can't be drawn all the way round yet.` : `${n.name} can't be drawn all the way round yet.`;
  if (s === "apart") return "We found no line that both deeds share. Pick the corner they have in common.";
  const turn = p.fit!.turn;
  if (s === "agree") return `The deeds agree${turn ? ` once the neighbor's bearings are turned ${angleWords(turn)}` : ""}. Their shared corners meet within ${ft(Math.max(0.01, k!.apart))}, and ${ft(p.tolerance)} is allowed for rounding.${inside(k!)}`;
  if (s === "part") return `We found no clash on the lines we compared, but we can't say that they agree.${inside(k!)}`;
  if (s === "stops") return `The lines we compared run together, but the shared corners are up to ${ft(k!.apart)} apart.${inside(k!)}`;
  return [k!.overlap > 0 && `Both deeds claim the same ${land(k!.overlap)}.`, k!.gap > 0 && `Neither deed covers ${land(k!.gap)} between them.`].filter(Boolean).join(" ");
}
/** Land in strips thinner than the tolerance. It is small, but it is never left unsaid. */
const inside = (k: Clash) => { const l = [k.thin.overlap >= 1 && `${land(k.thin.overlap)} claimed by both`, k.thin.gap >= 1 && `${land(k.thin.gap)} covered by neither`].filter(Boolean); return l.length ? ` Within that, ${l.join(" and ")}.`.replace("Within that", k.agree ? "Inside that allowance" : "In strips thinner than the allowance") : ""; };
export const thinWords = (p: Pairing) => (p.clash && stateOf(p) === "clash" ? inside(p.clash).trim() : "");
/** Whether a decision was made on what we say now. Older decisions hold the same facts in the words we used then. */
export const stillSays = (at: string, now: string) => { const plain = (s: string) => s.replace(/ (?:Inside that allowance|In strips thinner than the allowance), .*$/, ""); const a = plain(at), b = plain(now); return a === b || (b.startsWith("The lines we compared run together") && a === b.replace("The lines we compared run together", "No land is claimed twice or left out")) || (b.startsWith("We found no clash") && a.startsWith("The deeds agree.")); };
/** The pairs of calls that start the trouble, in one sentence each. */
export function blame(d: Doc, n: Neighbor, p: Pairing): { text: string; calls: { ours: number[]; theirs: number[] }; overlap: number; gap: number }[] {
  if (!p.clash) return [];
  const all = (R: Ring, D: Deed, k: "a" | "b") => callsBehind(D, R, p.clash!.pairs.flatMap((x) => x[k])).numbers, one = all(p.A!, d.ours, "a"), two = all(p.B!, n, "b"), share = p.clash.overlap / Math.min(p.A!.area, p.B!.area);
  const twice = p.same && p.clash.overlap > 0 && one.length ? [{ text: `Our ${callList(one)} and the neighbor's ${callList(two)} are the same ${one.length === 1 ? "line" : "lines"}, and both tracts lie on the same side of ${one.length === 1 ? "it" : "them"}. ${share > 0.99 ? `All of ${p.B!.area <= p.A!.area ? n.name : d.ours.name} lies inside the other deed. ` : ""}Either the land was conveyed twice, or the two were lined up wrong.`, calls: { ours: one, theirs: two }, overlap: p.clash.overlap, gap: 0 }] : [];
  return [...twice, ...p.clash.pairs.filter((x) => x.differs).map((x) => {
    const a = callsBehind(d.ours, p.A!, x.a), b = callsBehind(n, p.B!, x.b), m = mutual(p, x), bend = Math.abs(x.bend) > 1 / 7200, long = Math.abs(x.longer) > 0.005;
    const how = [bend && `their directions are ${angleWords(x.bend)} apart`, long && `the neighbor's is ${ft(Math.abs(x.longer))} ${x.longer > 0 ? "longer" : "shorter"}`].filter(Boolean).join(" and ");
    return { text: `Our ${callList(a.numbers)} (${a.text}) and the neighbor's ${callList(b.numbers)} (${b.text}) describe the same line, but ${how || "they end in different places"}. ${m ? `Both name "${m}". ` : ""}Over that line they drift ${ft(x.drift)} apart.`, calls: { ours: a.numbers, theirs: b.numbers }, overlap: x.overlap, gap: x.gap };
  })];
}
function angleWords(d: number) { const t = Math.round(Math.abs(d) * 3600), g = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60; return [g && `${g}°`, m && `${m}'`, s && `${s}"`].filter(Boolean).join(" ") || "0°"; }
const slipWords: Record<Candidate["slip"]["kind"], string> = { digit: "one figure misread", swap: "two figures swapped", added: "one figure too many", dropped: "one figure left out", point: "the decimal point moved", way: "the direction letter wrong", unit: "the wrong unit" };
export function sayCause(d: Doc, n: Neighbor, c: Candidate): { title: string; how: string; closure: string } {
  const D = c.deed === "ours" ? d.ours : n, who = c.deed === "ours" ? "our" : "the neighbor's", nums = [numberOf(D, c.call), ...(c.also ? [numberOf(D, c.also)] : [])];
  return {
    title: `If ${who} ${callList(nums)} said ${c.slip.to} instead of ${c.slip.from}`, how: `That would be ${slipWords[c.slip.kind]}${c.also ? ", copied into the call that runs back" : ""}.`,
    closure: Math.abs(c.closesBefore - c.closesAfter) < 0.01 ? `${D.name} would close as it does now, ${ft(c.closesAfter)} off.` : c.closesAfter < c.closesBefore ? `${D.name} would close better: ${ft(c.closesAfter)} off instead of ${ft(c.closesBefore)}.` : `But ${D.name} would close worse: ${ft(c.closesAfter)} off instead of ${ft(c.closesBefore)}.`,
  };
}
/** What to look at next when no single slip explains it. */
export const noCause = "No single misread figure in either deed makes this go away. Look at where each deed starts, at the bearings each one used, and at two calls that may be wrong together.";
