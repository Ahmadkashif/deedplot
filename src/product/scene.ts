/** One set of shapes for the screen, the website and the printed report. Feet, east and north. */
import { len, moved, type P, type Piece, place, type Pose, ringOf, signed, trace } from "../engine/index.ts";
import type { Deed } from "./doc.ts";
import { acresOf, type Drawn, numberOf } from "./look.ts";

export type SceneSide = { tract: number; call: string | null; n: number; pts: P[]; open: false | "closing" | "gap"; tie: boolean; /** Middle of the line, and the way into its own tract. */ mid: P; inward: P; feet: number };
export type SceneCorner = { tract: number; at: P; says: string; start: boolean };
export type SceneTract = { name: string; middle: P; acres: number | null };
export type Scene = { tracts: (SceneTract | null)[]; sides: SceneSide[]; corners: SceneCorner[]; pieces: { kind: "overlap" | "gap"; ring: P[]; area: number; middle: P }[]; box: Box };
export type Box = { x0: number; y0: number; x1: number; y1: number };
const O = { turn: 0, dx: 0, dy: 0 };
export function boxOf(pts: P[], pad = 0): Box {
  const x = pts.map((p) => p[0]), y = pts.map((p) => p[1]), b = pts.length ? { x0: Math.min(...x), y0: Math.min(...y), x1: Math.max(...x), y1: Math.max(...y) } : { x0: 0, y0: 0, x1: 100, y1: 100 }, m = Math.max(b.x1 - b.x0, b.y1 - b.y0, 1) * pad;
  return { x0: b.x0 - m, y0: b.y0 - m, x1: b.x1 + m, y1: b.y1 + m };
}
const holds = (r: P[], [x, y]: P) => r.reduce((on, a, k) => { const c = r[(k + 1) % r.length]; return a[1] > y !== c[1] > y && x < a[0] + (y - a[1]) * (c[0] - a[0]) / (c[1] - a[1]) ? !on : on; }, false);
/** A point well inside a ring: the middle of its widest level cut, away from the heights in `taken`. */
export function insideOf(r: P[], taken: number[] = []): P {
  const b = boxOf(r); let best: { w: number; p: P } = { w: -1, p: r[0] };
  for (let i = 1; i < 12; i++) {
    const y = b.y0 + (b.y1 - b.y0) * i / 12; if (taken.some((t) => Math.abs(t - y) < (b.y1 - b.y0) * 0.24)) continue; const xs = r.flatMap((a, k) => { const c = r[(k + 1) % r.length]; return a[1] > y !== c[1] > y ? [a[0] + (y - a[1]) * (c[0] - a[0]) / (c[1] - a[1])] : []; }).sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) { const w = (xs[k + 1] - xs[k]) * (1 - Math.abs(i - 6) / 14); if (w > best.w) best = { w, p: [(xs[k] + xs[k + 1]) / 2, y] }; }
  }
  return best.p;
}
export function sceneOf(tracts: { deed: Pick<Deed, "name" | "calls" | "start">; drawn: Drawn; pose: Pose | null }[], clashes: ({ overlaps: Piece[]; gaps: Piece[] } | null)[], cross: { pieces: Piece[] }[] = []): Scene {
  const sides: SceneSide[] = [], corners: SceneCorner[] = [], names: Scene["tracts"] = [], rings: P[][] = [];
  tracts.forEach((t, i) => {
    const plot = t.drawn.plot, pose = t.pose ?? (i ? null : O); if (!pose || !plot.sides.length) { names.push(null); return; }
    const ring = plot.area === null ? [] : ringOf(plot.sides).map((p) => place(pose, p)), ccw = signed(ring) >= 0;
    const add = (list: typeof plot.sides, tie: boolean) => list.forEach((s0) => {
      const s = moved(pose, s0), pts = trace(s), L = len(s.from, s.to) || 1, m = pts[Math.floor(pts.length / 2)], mid: P = s.arc ? m : [(s.from[0] + s.to[0]) / 2, (s.from[1] + s.to[1]) / 2], nx = -(s.to[1] - s.from[1]) / L, ny = (s.to[0] - s.from[0]) / L, k = ccw ? 1 : -1;
      sides.push({ tract: i, call: s.call, n: s.call ? numberOf(t.deed, s.call) : 0, pts, open: s.open, tie, mid, inward: [nx * k, ny * k], feet: s.arc?.length ?? L });
      const c = t.deed.calls.find((x) => x.id === s.call); if (c?.to && c.kind !== "close") corners.push({ tract: i, at: s.to, says: c.to, start: false });
    });
    add(plot.ties, true); add(plot.sides, false);
    corners.push({ tract: i, at: place(pose, [0, 0]), says: t.deed.start || "the beginning", start: true });
    // Land sold twice: one tract lies on another, so their names go to different heights.
    const spot = ring.length ? insideOf(ring) : place(pose, [0, 0]), under = names.filter((_, k) => rings[k] && holds(rings[k], spot)); rings[i] = ring;
    names.push({ name: t.deed.name, middle: under.length ? insideOf(ring, under.flatMap((u) => (u ? [u.middle[1]] : []))) : spot, acres: acresOf(plot) });
  });
  const pieces = [...clashes, ...cross.map((c) => ({ overlaps: c.pieces, gaps: [] as Piece[] }))].flatMap((c) => [...(c?.overlaps ?? []).map((p) => ({ kind: "overlap" as const, ring: p.ring, area: p.area, middle: insideOf(p.ring) })), ...(c?.gaps ?? []).map((p) => ({ kind: "gap" as const, ring: p.ring, area: p.area, middle: insideOf(p.ring) }))]);
  return { tracts: names, sides, corners, pieces, box: boxOf(sides.flatMap((s) => s.pts)) };
}
/** A round number of feet for the scale bar, close to `want`. */
export function round(want: number) { const p = 10 ** Math.floor(Math.log10(want)); return [1, 2, 5, 10].map((k) => k * p).findLast((v) => v <= want) ?? p; }
