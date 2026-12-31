/** The two sample deeds on the home page, with the neighbor's call 7 free to turn. */
import { type Clash, clashOf, plot, type Pose, ringUp } from "@/engine";
import type { Deed } from "@/product/doc";
import { draw } from "@/product/look";
import { type Scene, sceneOf } from "@/product/scene";

export type Pair = { ours: Deed; theirs: Deed; a: number; b: number; pairs: Parameters<typeof clashOf>[2]["pairs"]; tolerance: number };
export type Seen = { clash: Clash; scene: Scene; off: number };
export const CALL = "c7";
export function turned({ ours, theirs, a, b, pairs, tolerance }: Pair, degrees: number): Seen | null {
  const next: Deed = { ...theirs, calls: theirs.calls.map((c) => (c.id === CALL && c.bearing && "d" in c.bearing ? { ...c, bearing: { ...c.bearing, d: String(degrees) } } : c)) };
  const A = ringUp(ours, plot(ours.calls), false), B = ringUp(next, plot(next.calls), true); if (!A || !B) return null;
  const clash = clashOf(A, B, { a, b, turn: 0, pairs }, tolerance), pose: Pose = clash.pose;
  return { clash, off: plot(next.calls).off?.feet ?? 0, scene: sceneOf([{ deed: ours, drawn: draw(ours), pose: null }, { deed: next, drawn: draw(next), pose }], [clash]) };
}
