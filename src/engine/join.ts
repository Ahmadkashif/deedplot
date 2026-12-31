/** Lays a neighbor's deed against ours, from the corners and lines that both of them name. A person confirms it. */
import { apart, turnTo } from "./bearing.ts";
import { heading, len, type P, type Plot, ringOf, type Side, signed } from "./plot.ts";
import type { Call, Reading } from "./read.ts";
import { overlapArea } from "./shapes.ts";

/** A deed that can be laid down: its ring, always walked the same way round, and what each corner and line is called. */
export type Ring = { corners: { at: P; says: string; /** The deed's own number for this corner: 0 is the beginning. */ n: number }[]; lines: { side: Side; call: Call | null; back: boolean }[]; area: number };
const other = (s: Side): Side => ({ ...s, from: s.to, to: s.from, arc: s.arc && { ...s.arc, side: s.arc.side === "left" ? "right" : "left" } });
/** `clockwise` for the neighbor and not for us, so that a shared line runs the same way in both. */
export function ringUp(reading: Pick<Reading, "start" | "calls">, plot: Plot, clockwise: boolean): Ring | null {
  if (plot.area === null || plot.sides.length < 3) return null;
  const calls = new Map(reading.calls.map((c) => [c.id, c])), says = plot.sides.map((s, i) => { if (!i) return reading.start; const p = plot.sides[i - 1]; return (p.call && calls.get(p.call)?.to) || ""; });
  const isCw = signed(ringOf(plot.sides)) < 0, n = plot.sides.length, corner = (i: number) => ({ at: plot.sides[i].from, says: says[i], n: i }), call = (s: Side) => (s.call ? calls.get(s.call) ?? null : null);
  if (isCw === clockwise) return { corners: plot.sides.map((_, i) => corner(i)), lines: plot.sides.map((side) => ({ side, call: call(side), back: false })), area: plot.area };
  const order = Array.from({ length: n }, (_, k) => (n - k) % n);
  return { corners: order.map(corner), lines: order.map((i) => { const s = plot.sides[(i - 1 + n) % n]; return { side: other(s), call: call(s), back: true }; }), area: plot.area };
}
export type Pose = { /** Degrees clockwise. */ turn: number; dx: number; dy: number };
export const place = ({ turn, dx, dy }: Pose, [x, y]: P): P => { const a = turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [x * c + y * s + dx, -x * s + y * c + dy]; };
/** Puts corner `b` of the neighbor on corner `a` of ours. */
export function poseAt(A: Ring, B: Ring, a: number, b: number, turn: number): Pose { const [x, y] = place({ turn, dx: 0, dy: 0 }, B.corners[b].at), p = A.corners[a].at; return { turn, dx: p[0] - x, dy: p[1] - y }; }
export const moved = (pose: Pose, s: Side): Side => ({ ...s, from: place(pose, s.from), to: place(pose, s.to) });

const dull = new Set("a an the said of in on at to and corner stake point set found for from with line being now or formerly land lands its their that this same marked mkd which is by place beginning thence tract parcel lot property deed also running run side near old new iron pin pipe rod rebar post stone monument concrete marker nail feet north south east west northerly southerly easterly westerly northeast northwest southeast southwest n s e w ne nw se sw".split(" "));
const marks: Record<string, string> = { "white oak": "oak", hickories: "hickory", oaks: "oak", stones: "stone", pins: "pin", rods: "rod", pipes: "pipe", trees: "tree" };
export const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(" ").filter(Boolean).map((w) => marks[w] ?? w);
/** How much two names for a corner sound like the same thing, 0 to 1. A special word, such as "oak", counts for more than "iron pin". */
const said = new Map<string, { score: number; shared: string[] }>();
export function alike(a: string, b: string): { score: number; shared: string[] } {
  const key = `${a}\n${b}`; let r = said.get(key); if (!r) { if (said.size > 20_000) said.clear(); said.set(key, r = compare(a, b)); } return r;
}
function compare(a: string, b: string): { score: number; shared: string[] } {
  const A = new Set(words(a)), B = new Set(words(b)), strong = [...A].filter((w) => B.has(w) && !dull.has(w) && w.length > 1), kind = [...A].filter((w) => B.has(w) && ["pin", "pipe", "rod", "rebar", "post", "stone", "monument", "nail", "stake", "old", "concrete"].includes(w));
  const kinds = ["oak", "hickory", "pine", "elm", "maple", "ash", "poplar", "beech", "gum", "chestnut", "cedar", "birch", "walnut", "sycamore", "locust", "dogwood", "hemlock", "stone", "pin", "pipe", "rod", "rebar", "nail"], has = (s: Set<string>) => kinds.filter((k) => s.has(k));
  const clash = has(A).length && has(B).length && !has(A).some((k) => B.has(k));
  return { score: clash ? -0.4 : Math.min(1, strong.length * 0.5 + kind.length * 0.2), shared: [...strong, ...kind] };
}
export type Pair = {
  /** Lines of ours and of the neighbor's, by place in the ring, that should be the same boundary. */
  a: number[]; b: number[];
  /** Corners at each end, by place in the ring. */
  from: [number, number]; to: [number, number];
};
export type Fit = { a: number; b: number; turn: number; pairs: Pair[]; score: number; why: string[]; shared: number };
const mod = (i: number, n: number) => ((i % n) + n) % n;
/** Walks both deeds away from the shared corner for as long as they still run much the same way. */
export function pairUp(A: Ring, B: Ring, a: number, b: number, turn: number): Pair[] {
  const na = A.lines.length, nb = B.lines.length, out: Pair[] = [];
  const go = (dir: 1 | -1) => {
    // A deed that doesn't close has two versions of its beginning. Step from one to the other and go on along the boundary.
    const hop = (R: Ring, k: number) => { const n = R.lines.length; return R.lines[mod(dir === 1 ? k : k - 1, n)].side.open === "closing" ? k + dir : k; };
    let i = a, j = b; const got: Pair[] = [];
    for (let guard = 0; guard < Math.min(na, nb) - 1; guard++) {
      i = hop(A, i); j = hop(B, j);
      let best: { ka: number; kb: number; cost: number } | null = null;
      for (const [ka, kb] of [[1, 1], [1, 2], [2, 1], [1, 3], [3, 1]]) {
        if (got.reduce((s, p) => s + p.a.length, 0) + out.reduce((s, p) => s + p.a.length, 0) + ka >= na || got.reduce((s, p) => s + p.b.length, 0) + out.reduce((s, p) => s + p.b.length, 0) + kb >= nb) continue;
        const pa = A.corners[mod(i, na)].at, qa = A.corners[mod(i + dir * ka, na)].at, pb = B.corners[mod(j, nb)].at, qb = B.corners[mod(j + dir * kb, nb)].at;
        const over = (R: Ring, k: number, count: number) => Array.from({ length: count }, (_, x) => R.lines[mod(dir === 1 ? k + x : k - 1 - x, R.lines.length)].side.open === "closing").some(Boolean); if (over(A, i, ka) || over(B, j, kb)) continue;
        const la = len(pa, qa), lb = len(pb, qb); if (la < 0.01 || lb < 0.01) continue;
        const bend = apart(heading(pa, qa), heading(pb, qb) + turn), long = Math.abs(la - lb) / Math.max(la, lb), t = alike(A.corners[mod(i + dir * ka, na)].says, B.corners[mod(j + dir * kb, nb)].says).score;
        // Joined lines must be nearly straight, or they are not one line cut in two.
        const parts = ka > 1 ? path(A, i, dir, ka) : kb > 1 ? path(B, j, dir, kb) : 0; if (parts && parts / (ka > 1 ? la : lb) > 1.02) continue;
        const cost = bend / 25 + long * 2 - Math.max(0, t) * 0.7 + (ka + kb - 2) * 0.12;
        if (bend < 25 && long < 0.35 && cost < 0.8 && (!best || cost < best.cost)) best = { ka, kb, cost };
      }
      if (!best) break;
      const ia = i + dir * best.ka, jb = j + dir * best.kb, list = (s: number, k: number, n: number) => Array.from({ length: k }, (_, x) => mod(dir === 1 ? s + x : s - 1 - x, n));
      const p: Pair = { a: list(i, best.ka, na), b: list(j, best.kb, nb), from: [mod(i, na), mod(j, nb)], to: [mod(ia, na), mod(jb, nb)] };
      got.push(dir === 1 ? p : { a: p.a.toReversed(), b: p.b.toReversed(), from: p.to, to: p.from }); i = ia; j = jb;
    }
    return got;
  };
  const ahead = go(1); out.push(...ahead); const behind = go(-1);
  return [...behind.toReversed(), ...ahead];
}
const path = (R: Ring, i: number, dir: 1 | -1, k: number) => { let s = 0; for (let x = 0; x < k; x++) s += len(R.corners[mod(i + dir * x, R.corners.length)].at, R.corners[mod(i + dir * (x + 1), R.corners.length)].at); return s; };

export type Names = { ours: string; theirs: string };
const nameWords = (s: string) => words(s).filter((w) => !dull.has(w) && w.length > 2 && !["deed", "book", "page", "tract", "neighbor", "parcel"].includes(w));
/** Every reasonable way to lay the two deeds side by side, best first. */
export function fits(A: Ring, B: Ring, names: Names): Fit[] {
  const out: Fit[] = [], na = A.corners.length, nb = B.corners.length, small = Math.min(A.area, B.area);
  const mine = nameWords(names.ours), yours = nameWords(names.theirs);
  for (let a = 0; a < na; a++) for (let b = 0; b < nb; b++) {
    const t0 = alike(A.corners[a].says, B.corners[b].says);
    const turns = new Set([0]);
    for (const d of [0, -1]) { const t = turnTo(heading(B.lines[mod(b + d, nb)].side.from, B.lines[mod(b + d, nb)].side.to), heading(A.lines[mod(a + d, na)].side.from, A.lines[mod(a + d, na)].side.to)); if (Math.abs(t) > 0.02 && Math.abs(t) < 8) turns.add(Math.round(t * 3600) / 3600); }
    for (const turn of turns) {
      const pairs = pairUp(A, B, a, b, turn); if (!pairs.length) continue;
      const pose = poseAt(A, B, a, b, turn), why: string[] = []; let score = 0, shared = 0, same = 0;
      for (const p of pairs) {
        const l = len(A.corners[p.from[0]].at, A.corners[p.to[0]].at), lb = len(B.corners[p.from[1]].at, B.corners[p.to[1]].at), off = Math.max(len(A.corners[p.from[0]].at, place(pose, B.corners[p.from[1]].at)), len(A.corners[p.to[0]].at, place(pose, B.corners[p.to[1]].at)));
        shared += l; const near = Math.max(0, 1 - off / Math.max(2, l * 0.06)); same += near; score += near * 1.2 + (Math.abs(l - lb) < Math.max(0.05, l * 0.001) ? 0.6 : 0);
        for (const c of p.a) if (A.lines[c].call && yours.some((w) => words(A.lines[c].call!.along + " " + A.lines[c].call!.to).includes(w))) { score += 1.1; why.push("ours"); }
        for (const c of p.b) if (B.lines[c].call && mine.some((w) => words(B.lines[c].call!.along + " " + B.lines[c].call!.to).includes(w))) { score += 1.1; why.push("theirs"); }
      }
      const corners = [pairs[0].from, ...pairs.map((p) => p.to)]; let texts = 0;
      for (const [i, j] of corners) { const t = alike(A.corners[i].says, B.corners[j].says); texts += t.score; }
      score += texts * 1.3 + (t0.score > 0 ? t0.score * 0.8 : 0) - Math.abs(turn) * 0.12 - (turn ? 1.2 : 0);
      // Overlap only lowers the score, so a position that is out already needs no measuring.
      if (score <= 0.6) continue;
      const over = overlapArea(A.lines.map((l) => l.side), B.lines.map((l) => moved(pose, l.side)));
      score -= Math.min(4, (over / small) * 8);
      const say = [
        t0.shared.length ? `Both deeds name this corner: "${A.corners[a].says}" and "${B.corners[b].says}".` : "",
        why.includes("ours") ? `Our deed says it runs along ${names.theirs}.` : "", why.includes("theirs") ? `The neighbor's deed says it runs along ${names.ours}.` : "",
        same >= 0.8 ? `${pairs.length === 1 ? "One line runs" : `${pairs.length} lines run`} the same way in both.` : "", turn ? "The neighbor's bearings are turned to match ours." : "",
      ].filter(Boolean);
      out.push({ a, b, turn, pairs, score, why: say, shared });
    }
  }
  out.sort((x, y) => y.score - x.score);
  // The same position reached from another corner is not another answer.
  const kept: Fit[] = [];
  for (const f of out) { const p = poseAt(A, B, f.a, f.b, f.turn), mid = B.corners[0].at; if (!kept.some((k) => { const q = poseAt(A, B, k.a, k.b, k.turn); return Math.abs(k.turn - f.turn) < 0.2 && len(place(p, mid), place(q, mid)) < 3; })) kept.push(f); if (kept.length === 6) break; }
  return kept.filter((f) => f.score > 0.6);
}
