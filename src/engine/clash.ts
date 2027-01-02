/** Where two deeds disagree: how much land, and which pair of calls it comes from. */
import { sayAngle, turnTo } from "./bearing.ts";
import { type Fit, moved, type Pair, place, pairUp, type Pose, poseAt, type Ring } from "./join.ts";
import { heading, len, type P, ringOf, trace } from "./plot.ts";
import type { Call } from "./read.ts";
import { between, both, type Piece, sumOf, widerThan, within } from "./shapes.ts";
import { feet, units } from "./units.ts";

export type PairClash = Pair & {
  /** Degrees and feet by which the neighbor's line differs from ours. */
  bend: number; longer: number;
  /** How far apart the two lines end if they start together. */
  drift: number;
  /** Feet between the two versions of the corner at each end. */
  start: number; end: number;
  overlap: number; gap: number;
  /** This pair itself disagrees, by more than the tolerance. The others are only carried along. */
  differs: boolean;
};
export type Clash = { pose: Pose; overlaps: Piece[]; gaps: Piece[]; /** Land claimed twice and left out in pieces that are thin, in square feet. They are not in `overlap` and `gap`. */ thin: { overlap: number; gap: number }; overlap: number; gap: number; pairs: PairClash[]; /** Overlap that doesn't lie along the shared lines. */ elsewhere: number; /** No overlap and no gap wider than the tolerance. */ clear: boolean; /** Most feet between the two versions of any shared corner. A line can stop short without making an overlap. */ apart: number; /** Clear, and every shared corner meets. */ agree: boolean };
export const tolerances = [0.1, 0.25, 0.5, 1, 2, 5, 10] as const;
/** How far off a line can be only because its figures are rounded: a whole pole hides 8 feet, a whole degree hides 9 feet in a thousand. */
export function rounding(calls: Call[]): number {
  let sum = 0;
  for (const c of calls) {
    if (c.tie || !c.distance.length) continue; const d = feet(c.distance), last = c.distance.at(-1)!, places = last.n.split(".")[1]?.length ?? 0, half = 0.5 * units[last.unit].feet / 10 ** places;
    const b = c.bearing && "d" in c.bearing ? c.bearing : null, step = !b ? 0 : b.s ? 1 / 3600 : b.m ? 1 / 60 : 1 / 10 ** (b.d.split(".")[1]?.length ?? 0);
    sum += half ** 2 + (d * Math.min(step, 1) / 2 * Math.PI / 180) ** 2;
  }
  return Math.sqrt(sum);
}
/** A starting tolerance for two deeds: half as much again as rounding usually adds up to, so that about 1 honest pair in 200 is questioned. The person can change it. */
export const suggested = (a: Call[], b: Call[]) => { const r = 1.5 * Math.hypot(rounding(a), rounding(b)); return tolerances.find((t) => t >= Math.max(0.5, r)) ?? tolerances.at(-1)!; };
/** The same, from the lines that both deeds share. The other sides don't move the shared corners. */
export const suggestedFor = (A: Ring, B: Ring, pairs: Pair[]) => { const calls = (R: Ring, l: number[]) => l.map((i) => R.lines[i].call).filter((c): c is Call => !!c); return suggested(calls(A, pairs.flatMap((p) => p.a)), calls(B, pairs.flatMap((p) => p.b))); };
/** Lines of one deed from corner to corner, as points. */
const chain = (R: Ring, lines: number[], pose?: Pose): P[] => lines.flatMap((i, k) => { const t = trace(pose ? moved(pose, R.lines[i].side) : R.lines[i].side); return k ? t.slice(1) : t; });
export function clashOf(A: Ring, B: Ring, fit: Pick<Fit, "a" | "b" | "turn"> & { pairs?: Pair[] }, tolerance: number): Clash {
  const pose = poseAt(A, B, fit.a, fit.b, fit.turn), pairs = fit.pairs ?? pairUp(A, B, fit.a, fit.b, fit.turn), ringA = ringOf(A.lines.map((l) => l.side)), ringB = ringOf(B.lines.map((l) => moved(pose, l.side)));
  const strips = pairs.map((p) => [...chain(A, p.a), ...chain(B, p.b, pose).toReversed()]);
  const once = (l: P[]) => l.filter((p, i) => !i || len(p, l[i - 1]) > 1e-6);
  const loop = [...once(pairs.flatMap((p) => chain(A, p.a))), ...once(pairs.flatMap((p) => chain(B, p.b, pose))).toReversed()];
  const all = both(ringA, ringB), open = loop.length > 3 ? between(loop, ringA, ringB) : [], wide = (p: Piece) => p.width > tolerance;
  // A wedge can be thin on average and still open wider than the tolerance at one end. Then that is the clash.
  const plainly = all.some(wide) || open.some(wide), counts = (p: Piece) => (plainly ? wide(p) : widerThan(p, tolerance));
  const overlaps = all.filter(counts), gaps = open.filter(counts), rest = (l: Piece[], kept: Piece[]) => sumOf(l.filter((p) => !kept.includes(p)));
  const list = pairs.map((p, i): PairClash => {
    const a0 = A.corners[p.from[0]].at, a1 = A.corners[p.to[0]].at, b0 = place(pose, B.corners[p.from[1]].at), b1 = place(pose, B.corners[p.to[1]].at);
    const drift = Math.hypot((a1[0] - a0[0]) - (b1[0] - b0[0]), (a1[1] - a0[1]) - (b1[1] - b0[1]));
    return { ...p, bend: turnTo(heading(a0, a1), heading(b0, b1)), longer: len(b0, b1) - len(a0, a1), drift, start: len(a0, b0), end: len(a1, b1), overlap: within(strips[i], overlaps), gap: within(strips[i], gaps), differs: drift > tolerance };
  });
  const overlap = sumOf(overlaps), gap = sumOf(gaps);
  const clear = !overlaps.length && !gaps.length, apart = Math.max(0, ...list.flatMap((p) => [p.start, p.end]));
  return { pose, overlaps, gaps, thin: { overlap: rest(all, overlaps), gap: rest(open, gaps) }, overlap, gap, pairs: list, elsewhere: Math.max(0, overlap - list.reduce((s, p) => s + p.overlap, 0)), clear, apart, agree: clear && list.length > 0 && apart <= tolerance };
}
export const sayBend = (d: number) => (Math.abs(d) < 1 / 7200 ? "the same bearing" : `${sayAngle(d)} ${d > 0 ? "clockwise" : "counterclockwise"}`);
