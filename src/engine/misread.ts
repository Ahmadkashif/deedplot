/** Tries every single slip a clerk or a scan could make in one call, and keeps the ones that would make the clash go away. */
import { azimuth, type Bearing, legal, sayBearing } from "./bearing.ts";
import { clashOf } from "./clash.ts";
import { type Pair, place, poseAt, type Ring, ringUp } from "./join.ts";
import { len, type Plot, plot } from "./plot.ts";
import { type Call, missing, type Reading } from "./read.ts";
import { feet, type Part, sayParts, type Unit, units } from "./units.ts";

export type Slip = { kind: "digit" | "swap" | "added" | "dropped" | "point" | "way" | "unit"; from: string; to: string };
export type Candidate = { deed: "ours" | "theirs"; call: string; /** A second call that carries the same figure back, such as N 12° E and S 12° W. */ also: string | null; slip: Slip; closesBefore: number; closesAfter: number; /** The deed closes as well as before, or better. */ closes: boolean };
type Change = { slip: Slip; call: Call };

/** Every number that is one slip away from this one. */
export function oneSlip(n: string): { n: string; kind: Slip["kind"] }[] {
  const out = new Map<string, Slip["kind"]>(), add = (s: string, k: Slip["kind"]) => { if (s !== n && /^\d+(\.\d+)?$/.test(s) && Number(s) !== Number(n) && !out.has(s)) out.set(s, k); };
  for (let i = 0; i < n.length; i++) if (n[i] !== ".") for (let d = 0; d <= 9; d++) add(n.slice(0, i) + d + n.slice(i + 1), "digit");
  for (let i = 0; i + 1 < n.length; i++) add(n.slice(0, i) + n[i + 1] + n[i] + n.slice(i + 2), "swap");
  for (let i = 0; i <= n.length; i++) for (let d = 0; d <= 9; d++) add(n.slice(0, i) + d + n.slice(i), "dropped");
  if (n.length > 1) for (let i = 0; i < n.length; i++) add(n.slice(0, i) + n.slice(i + 1), "added");
  const bare = n.replace(".", ""); for (let i = 1; i <= bare.length; i++) add(i === bare.length ? bare : `${bare.slice(0, i)}.${bare.slice(i)}`, "point");
  return [...out].map(([k, v]) => ({ n: k, kind: v }));
}
const swapUnits: Unit[] = ["ft", "rod", "chain", "link", "vara", "yd", "m"];
export function changes(c: Call): Change[] {
  const out: Change[] = [], say = (x: Call) => [x.bearing && sayBearing(x.bearing), x.distance.length ? sayParts(x.distance) : ""].filter(Boolean);
  const bear = (b: Bearing, kind: Slip["kind"]) => { if (legal(b)) out.push({ slip: { kind, from: sayBearing(c.bearing!), to: sayBearing(b) }, call: { ...c, bearing: b } }); };
  if (c.kind === "close") return out;
  if (c.bearing && "d" in c.bearing) {
    const b = c.bearing;
    bear({ ...b, ns: b.ns === "N" ? "S" : "N" }, "way"); bear({ ...b, ew: b.ew === "E" ? "W" : "E" }, "way");
    for (const k of ["d", "m", "s"] as const) if (b[k]) for (const v of oneSlip(b[k])) bear({ ...b, [k]: v.n }, v.kind);
    if (b.m) bear({ ...b, d: b.m, m: b.d }, "swap");
  } else if (c.bearing && "due" in c.bearing) for (const due of ["N", "S", "E", "W"] as const) if (due !== c.bearing.due) bear({ due }, "way");
  const dist = (d: Part[], kind: Slip["kind"]) => { if (feet(d) > 0) out.push({ slip: { kind, from: say(c).at(-1)!, to: sayParts(d) }, call: { ...c, distance: d, curve: c.curve && { ...c.curve, chord: d } } }); };
  if (c.kind === "line") c.distance.forEach((p, i) => {
    for (const v of oneSlip(p.n)) dist(c.distance.map((q, k) => (k === i ? { ...q, n: v.n } : q)), v.kind);
    if (c.distance.length === 1) for (const u of swapUnits) if (units[u].feet !== units[p.unit].feet) dist([{ n: p.n, unit: u }], "unit");
  });
  return out;
}
/** Two calls that carry the same figures there and back. */
const mirror = (a: Call, b: Call) => !!a.bearing && !!b.bearing && "d" in a.bearing && "d" in b.bearing && a.bearing.ns !== b.bearing.ns && a.bearing.ew !== b.bearing.ew && a.bearing.d === b.bearing.d && a.bearing.m === b.bearing.m && a.bearing.s === b.bearing.s;
/** The call that runs back, with the same slip in it. */
function copied(was: Call, now: Call, twin: Call): Call | null {
  const b = now.bearing, w = was.bearing, t = twin.bearing; if (!b || !w || !t || !("d" in b) || !("d" in w) || !("d" in t)) return null;
  return { ...twin, bearing: { d: b.d, m: b.m, s: b.s, ns: b.ns === w.ns ? t.ns : t.ns === "N" ? "S" : "N", ew: b.ew === w.ew ? t.ew : t.ew === "E" ? "W" : "E" } };
}
/** The calls as they would be with one possible cause put right. Null when it no longer fits them. */
export function withSlip(calls: Call[], c: Pick<Candidate, "call" | "also" | "slip">): Call[] | null {
  const was = calls.find((x) => x.id === c.call), twin = c.also ? calls.find((x) => x.id === c.also) : null, now = was && changes(was).find((x) => x.slip.to === c.slip.to && x.slip.from === c.slip.from)?.call;
  if (!was || !now || twin === undefined) return null; const back = twin && copied(was, now, twin); if (twin && !back) return null;
  return calls.map((x) => (x === was ? now : back && x === twin ? back : x));
}
type Deed = Pick<Reading, "start" | "calls">;
export function misreads(ours: Deed, theirs: Deed, fit: { a: number; b: number; turn: number; pairs: Pair[] }, tolerance: number): { tried: number; found: Candidate[] } {
  const base = { ours: plot(ours.calls), theirs: plot(theirs.calls) }, A = ringUp(ours, base.ours, false), B = ringUp(theirs, base.theirs, true), found: Candidate[] = []; let tried = 0;
  if (!A || !B || clashOf(A, B, fit, tolerance).agree) return { tried, found };
  const numbers = { ours: fit.pairs.flatMap((p) => [p.from[0], p.to[0]]).map((i) => A.corners[i].n), theirs: fit.pairs.flatMap((p) => [p.from[1], p.to[1]]).map((i) => B.corners[i].n) }, anchor = { ours: A.corners[fit.a].n, theirs: B.corners[fit.b].n };
  const lineCalls = (R: Ring, l: number[]) => l.map((i) => R.lines[i].call?.id ?? null);
  for (const deed of ["ours", "theirs"] as const) {
    const d = deed === "ours" ? ours : theirs, before = base[deed];
    const tryIt = (calls: Call[], c: Call, also: string | null, slip: Slip) => {
      tried++; const now: Plot = plot(calls); if (now.area === null) return;
      const RA = deed === "ours" ? ringUp({ ...ours, calls }, now, false) : A, RB = deed === "theirs" ? ringUp({ ...theirs, calls }, now, true) : B; if (!RA || !RB) return;
      // Once a deed closes, its last corner and its beginning are one.
      const at = (R: Ring, n: number, was: Ring) => { const i = R.corners.findIndex((x) => x.n === n); return i < 0 && n === was.corners.length - 1 ? R.corners.findIndex((x) => x.n === 0) : i; }, atA = (n: number) => at(RA, n, A), atB = (n: number) => at(RB, n, B);
      const ia = atA(anchor.ours), ib = atB(anchor.theirs); if (ia < 0 || ib < 0) return;
      const pose = poseAt(RA, RB, ia, ib, fit.turn);
      // Quick look first: the shared corners must meet.
      for (let k = 0; k < numbers.ours.length; k++) { const x = RA.corners[atA(numbers.ours[k])], y = RB.corners[atB(numbers.theirs[k])]; if (!x || !y || len(x.at, place(pose, y.at)) > tolerance) return; }
      const ring = (R: Ring, ids: (string | null)[]) => ids.map((id) => R.lines.findIndex((l) => (l.call?.id ?? null) === id));
      const pairs = fit.pairs.map((p) => ({ a: ring(RA, lineCalls(A, p.a)), b: ring(RB, lineCalls(B, p.b)), from: [atA(A.corners[p.from[0]].n), atB(B.corners[p.from[1]].n)] as [number, number], to: [atA(A.corners[p.to[0]].n), atB(B.corners[p.to[1]].n)] as [number, number] }));
      if (pairs.some((p) => [...p.a, ...p.b].includes(-1)) || !clashOf(RA, RB, { a: ia, b: ib, turn: fit.turn, pairs }, tolerance).agree) return;
      const was = before.off?.feet ?? 0, is = now.off?.feet ?? 0; found.push({ deed, call: c.id, also, slip, closesBefore: was, closesAfter: is, closes: is <= Math.max(was, tolerance) });
    };
    d.calls.forEach((c, i) => {
      if (c.tie) return;
      const twin = d.calls.findIndex((x, k) => k > i && !x.tie && mirror(c, x));
      for (const ch of changes(c)) {
        tryIt(d.calls.map((x, k) => (k === i ? ch.call : x)), c, null, ch.slip);
        // The same slip made twice, in the line and in the one that runs back.
        if (twin >= 0 && ch.call.bearing !== c.bearing) { const back = copied(c, ch.call, d.calls[twin]); if (back) tryIt(d.calls.map((x, k) => (k === i ? ch.call : k === twin ? back : x)), c, d.calls[twin].id, ch.slip); }
      }
    });
  }
  found.sort((x, y) => Number(y.closes) - Number(x.closes) || x.closesAfter - y.closesAfter);
  return { tried, found: once(found) };
}
/** "S 04°" and "S 4°" are the same change, so only the plain one stays. */
function once<T extends { call: string; slip: Slip; deed?: string; also?: string | null }>(l: T[]): T[] {
  const key = (c: T) => [c.deed, c.call, c.also, bare(c.slip.to)].join(), best = new Map<string, T>();
  for (const c of l) { const k = key(c), was = best.get(k); if (!was || c.slip.to.length < was.slip.to.length) best.set(k, c); }
  return l.flatMap((c) => { const k = key(c), b = best.get(k); best.delete(k); return b ? [b] : []; });
}
const bare = (s: string) => s.replace(/(?<![\d.])0+(?=\d)/g, "").replace(/(\.\d*?)0+(?!\d)/g, "$1").replace(/\.(?!\d)/g, "");
/** One deed on its own: single slips that would make it close. */
export function closers(deed: Deed, tolerance: number): Omit<Candidate, "deed" | "also">[] {
  const now = plot(deed.calls), was = now.off?.feet; if (!was || was <= tolerance || now.gaps.length) return [];
  // Quick look first: how far the end of the deed moves is how far the end of the changed call moves. A curve that leans on the call before it needs the full drawing.
  const step = (c: Call) => { if (!c.bearing || missing(c).length) return null; const a = azimuth(c.bearing) * Math.PI / 180, l = feet(c.distance); return [l * Math.sin(a), l * Math.cos(a)]; }, leans = deed.calls.some((c) => c.curve), sum = leans ? null : deed.calls.filter((c) => !c.tie && c.kind === "line").reduce<number[] | null>((t, c) => { const v = step(c); return t && v && [t[0] + v[0], t[1] + v[1]]; }, [0, 0]);
  const end = sum && Math.abs(Math.hypot(sum[0], sum[1]) - was) < 0.01 ? sum : null;
  const far = (c: Call, to: Call) => { const v = end && step(c), w = v && step(to); return !!w && Math.hypot(end![0] - v![0] + w[0], end![1] - v![1] + w[1]) > tolerance + 0.01; };
  return once(deed.calls.flatMap((c, i) => (c.tie ? [] : changes(c).flatMap((ch) => { if (far(c, ch.call)) return []; const p = plot(deed.calls.map((x, k) => (k === i ? ch.call : x))); return p.off && p.off.feet <= tolerance && !p.crosses ? [{ call: c.id, slip: ch.slip, closesBefore: was, closesAfter: p.off.feet, closes: true }] : []; }))).sort((a, b) => a.closesAfter - b.closesAfter));
}
