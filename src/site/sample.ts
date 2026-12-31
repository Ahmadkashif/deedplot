/** The sample job the website draws from. Worked out once, on the server, by the product's own engine. */
import { type P, sayBearing } from "@/engine";
import { callsBehind, causesOf, ft, lineUp, numberOf, sayCause } from "@/product/look";
import { hillJob } from "@/product/seed";
import { boxOf } from "@/product/scene";
import type { Pair } from "./scene";

const job = hillJob(), creek = job.neighbors[0], seen = lineUp(job, creek), found = causesOf(job, creek, seen);
export const heroPair: Pair = { ours: job.ours, theirs: creek, a: seen.fit!.a, b: seen.fit!.b, pairs: seen.fit!.pairs, tolerance: seen.tolerance };
const r1 = (n: number) => Math.round(n * 10) / 10;
/** Every line both deeds describe, in our deed's order, each drawn twice from the same corner. */
export const shared = seen.clash!.pairs.map((p) => {
  const a = callsBehind(job.ours, seen.A!, p.a), b = callsBehind(creek, seen.B!, p.b), A = seen.A!.lines[p.a[0]].side, B = seen.B!.lines[p.b[0]].side;
  const from = (s: typeof A): P[] => { const v: P = [s.to[0] - s.from[0], s.to[1] - s.from[1]]; return [[0, 0], v[1] < 0 ? [-v[0], -v[1]] : v]; };
  const mine = from(A), theirs = from(B), k = 150 / 330, w = 132, h = 170, box = boxOf([...mine, ...theirs]), ox = w / 2 - (box.x0 + box.x1) / 2 * k, at = ([x, y]: P) => `${r1(ox + x * k)} ${r1(h - 10 - y * k)}`;
  return { ours: a, theirs: b, differs: p.differs, drift: ft(p.drift), mine: `M${mine.map(at).join("L")}`, their: `M${theirs.map(at).join("L")}`, wedge: `M${[mine[0], mine[1], theirs[1]].map(at).join("L")}Z`, w, h };
}).sort((x, y) => x.ours.numbers[0] - y.ours.numbers[0]);
export const causes = { tried: found.tried, list: found.found.map((c) => { const D = c.deed === "ours" ? job.ours : creek, b = D.calls.find((x) => x.id === c.call)!; return { ...sayCause(job, creek, c), number: numberOf(D, c.call), says: b.bearing ? sayBearing(b.bearing) : "", better: c.closesAfter < c.closesBefore - 0.01, before: ft(c.closesBefore), after: ft(c.closesAfter), tract: D.name }; }) };
