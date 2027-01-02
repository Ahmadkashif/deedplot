/** Overlaps and gaps between drawn pieces of land. Clipper works on whole numbers, here ten-thousandths of a foot, so lines that lie on each other are safe. */
import Clipper from "clipper-lib";
import { type P, ringOf, type Side, signed } from "./plot.ts";

type Path = { X: number; Y: number }[];
const GRID = 10_000;
const poly = (r: P[]): Path => (signed(r) < 0 ? r.toReversed() : r).map(([x, y]) => ({ X: Math.round(x * GRID), Y: Math.round(y * GRID) })), back = (r: Path): P[] => r.map((p) => [p.X / GRID, p.Y / GRID]);
export type Piece = { ring: P[]; area: number; /** About how wide it is. */ width: number };
function cut(kind: number, subject: P[][], tools: P[][]): Piece[] {
  if (!subject.length) return [];
  const c = new Clipper.Clipper(), out: Path[] = [];
  c.StrictlySimple = true;
  c.AddPaths(subject.map(poly), Clipper.PolyType.ptSubject, true); if (tools.length) c.AddPaths(tools.map(poly), Clipper.PolyType.ptClip, true);
  c.Execute(kind, out, Clipper.PolyFillType.pftNonZero, Clipper.PolyFillType.pftNonZero);
  const rings = out.map(back), holes = rings.filter((r) => signed(r) < 0), solid = rings.filter((r) => signed(r) > 0);
  const inside = ([x, y]: P, r: P[]) => r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0] ? !s : s; }, false);
  return solid.map((ring) => {
    const area = signed(ring) - holes.filter((h) => inside(h[0], ring)).reduce((s, h) => s - signed(h), 0), round = ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0);
    return { ring, area, width: round ? 2 * area / round : 0 };
  }).filter((p) => p.area > 1e-3).sort((a, b) => b.area - a.area);
}
/** Somewhere this piece is wider than `feet`. A long wedge is thin on average and still wide at one end. */
export function widerThan(p: Piece, feet: number): boolean {
  if (p.width > feet) return true; if (p.area <= feet * feet / 2) return false;
  const c = new Clipper.ClipperOffset(2, GRID / 100), out: Path[] = []; c.AddPaths([poly(p.ring)], Clipper.JoinType.jtMiter, Clipper.EndType.etClosedPolygon); c.Execute(out, -feet / 2 * GRID);
  return out.length > 0;
}
const { ctIntersection, ctDifference } = Clipper.ClipType;
export const sumOf = (l: Piece[]) => l.reduce((s, p) => s + p.area, 0);
export const both = (a: P[], b: P[]) => cut(ctIntersection, [a], [b]);
export const overlapArea = (a: Side[], b: Side[]) => sumOf(both(ringOf(a, 6), ringOf(b, 6)));
/** The land between two versions of the same boundary that neither deed covers. */
export const between = (loop: P[], a: P[], b: P[]) => cut(ctDifference, [loop], [a, b]);
export const within = (strip: P[], list: Piece[]) => (list.length ? sumOf(cut(ctIntersection, [strip], list.map((p) => p.ring))) : 0);
