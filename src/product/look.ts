/** Works out what there is to see: each drawing, how the deeds line up, the clash and its possible causes. */
import { ACRE, alike, apart, type Call, type Candidate, type Clash, clashOf, closers, feet, type Fit, fits, misreads, missing, pairUp, type Plot, plot, type Pose, poseAt, type Ring, ringUp, sayBearing, sayParts, suggested, suggestedFor } from "../engine/index.ts";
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
};
export function lineUp(d: Pick<Doc, "ours">, n: Neighbor, ours: Drawn = draw(d.ours)): Pairing {
  const theirs = draw(n), A = ringUp(d.ours, ours.plot, false), B = ringUp(n, theirs.plot, true), whole = suggested(d.ours.calls, n.calls);
  const none: Pairing = { theirs, A, B, suggestions: [], fit: null, confirmed: false, tolerance: n.tolerance ?? whole, startTolerance: whole, clash: null, turned: null };
  if (!A || !B) return none;
  const suggestions = fits(A, B, { ours: d.ours.name, theirs: n.name });
  let fit: Fit | null = suggestions[0] ?? null, confirmed = false;
  if (n.join) {
    const a = cornerAt(A, ours.plot, n.join.a), b = cornerAt(B, theirs.plot, n.join.b);
    if (a >= 0 && b >= 0) { fit = suggestions.find((f) => f.a === a && f.b === b && Math.abs(f.turn - n.join!.turn) < 1e-6) ?? { a, b, turn: n.join.turn, pairs: pairUp(A, B, a, b, n.join.turn), score: 0, why: [], shared: 0 }; confirmed = true; }
  }
  const startTolerance = fit?.pairs.length ? suggestedFor(A, B, fit.pairs) : whole, tolerance = n.tolerance ?? startTolerance, clash = fit && clashOf(A, B, fit, tolerance);
  // Every shared line turned the same way: more likely two bases of bearings than a misread call.
  const bends = clash && !fit!.turn && clash.pairs.length > 1 ? clash.pairs.map((p) => p.bend) : [], turned = bends.length && Math.abs(bends[0]) > 0.02 && bends.every((b) => Math.abs(b - bends[0]) < 0.02) ? bends[0] : null;
  return { ...none, suggestions, fit, confirmed, tolerance, startTolerance, clash, turned };
}
export const causesOf = (d: Pick<Doc, "ours">, n: Neighbor, p: Pairing) => (p.fit && p.clash && !p.clash.agree ? misreads(d.ours, n, p.fit, p.tolerance) : { tried: 0, found: [] as Candidate[] });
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
export type State = "hole" | "apart" | "agree" | "stops" | "clash";
export const stateOf = (p: Pairing): State => (!p.A || !p.B ? "hole" : !p.clash || !p.clash.pairs.length ? "apart" : p.clash.agree ? "agree" : p.clash.clear ? "stops" : "clash");
export function headline(d: Doc, n: Neighbor, p: Pairing): string {
  const s = stateOf(p), k = p.clash;
  if (s === "hole") return !p.A ? `${d.ours.name} can't be drawn all the way round yet.` : `${n.name} can't be drawn all the way round yet.`;
  if (s === "apart") return "We found no line that both deeds share. Pick the corner they have in common.";
  const turn = p.fit!.turn;
  if (s === "agree") return `The deeds agree${turn ? ` once the neighbor's bearings are turned ${angleWords(turn)}` : ""}. Their shared corners meet within ${ft(Math.max(0.01, k!.apart))}, and ${ft(p.tolerance)} is allowed for rounding.`;
  if (s === "stops") return `No land is claimed twice or left out, but the shared corners are up to ${ft(k!.apart)} apart.`;
  return [k!.overlap > 0 && `Both deeds claim the same ${land(k!.overlap)}.`, k!.gap > 0 && `Neither deed covers ${land(k!.gap)} between them.`].filter(Boolean).join(" ");
}
/** The pairs of calls that start the trouble, in one sentence each. */
export function blame(d: Doc, n: Neighbor, p: Pairing): { text: string; calls: { ours: number[]; theirs: number[] }; overlap: number; gap: number }[] {
  if (!p.clash) return [];
  return p.clash.pairs.filter((x) => x.differs).map((x) => {
    const a = callsBehind(d.ours, p.A!, x.a), b = callsBehind(n, p.B!, x.b), m = mutual(p, x), bend = Math.abs(x.bend) > 1 / 7200, long = Math.abs(x.longer) > 0.005;
    const how = [bend && `their directions are ${angleWords(x.bend)} apart`, long && `the neighbor's is ${ft(Math.abs(x.longer))} ${x.longer > 0 ? "longer" : "shorter"}`].filter(Boolean).join(" and ");
    return { text: `Our ${callList(a.numbers)} (${a.text}) and the neighbor's ${callList(b.numbers)} (${b.text}) describe the same line, but ${how || "they end in different places"}. ${m ? `Both name "${m}". ` : ""}Over that line they drift ${ft(x.drift)} apart.`, calls: { ours: a.numbers, theirs: b.numbers }, overlap: x.overlap, gap: x.gap };
  });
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
