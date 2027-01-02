/** Draws the calls one after the other, and says how far the last one ends from the start. Feet, east and north. */
import { angle, azimuth } from "./bearing.ts";
import { type Call, missing } from "./read.ts";
import { ACRE, feet } from "./units.ts";

export type P = readonly [x: number, y: number];
export const len = (a: P, b: P) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export const heading = (a: P, b: P) => (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI + 360) % 360;
export const step = (p: P, az: number, d: number): P => [p[0] + d * Math.sin(az * Math.PI / 180), p[1] + d * Math.cos(az * Math.PI / 180)];
export type Arc = { radius: number; delta: number; side: "left" | "right"; length: number };
/** One drawn side. `open` marks a side that the deed does not give: we only join the two ends. */
export type Side = { call: string | null; from: P; to: P; arc: Arc | null; open: false | "closing" | "gap" };
export type Plot = {
  /** The boundary, in the order of the deed, starting at 0, 0. Empty when it can't be drawn as one ring. */
  sides: Side[];
  ties: Side[];
  /** From the end of the last call to the beginning. */
  off: { east: number; north: number; feet: number; ratio: number | null } | null;
  /** Calls with something missing, and the size and direction of the hole when there is only one. */
  gaps: { call: string; feet: number | null; az: number | null }[];
  /** The last call, when it only says "to the beginning". We draw it straight back, so nothing tests the other calls. */
  untested: string | null;
  perimeter: number;
  /** Square feet inside the ring, with straight joins where the deed gives no line. Null when there is no ring. */
  area: number | null;
  crosses: boolean;
};
/** The chord of a curve, and its shape. Null when the deed doesn't give enough. */
export function chordOf(c: Call, before: number | null): { az: number; feet: number; arc: Arc } | null {
  const k = c.curve; if (!k || missing(c).length) return null;
  let R = feet(k.radius), L = feet(k.arc), C = feet(k.chord), D = k.delta ? angle(k.delta) * Math.PI / 180 : 0;
  if (R && D) { L ||= R * D; } else if (R && L) D = L / R; else if (R && C) { if (C > 2 * R) return null; D = 2 * Math.asin(C / (2 * R)); L = R * D; }
  else if (L && C) { if (C >= L) return null; let a = 1e-6, b = Math.PI; for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (2 * L / (2 * m) * Math.sin(m) > C) a = m; else b = m; } D = a + b; R = L / D; } else return null;
  if (D <= 0 || D >= 2 * Math.PI) return null;
  C ||= 2 * R * Math.sin(D / 2);
  const az = c.bearing ? azimuth(c.bearing) : before === null ? null : before + (k.side === "right" ? 1 : -1) * D * 90 / Math.PI;
  return az === null ? null : { az: (az + 360) % 360, feet: C, arc: { radius: R, delta: D, side: k.side as "left", length: L } };
}
/** Where a curve's own numbers disagree with each other. */
export function curveNote(c: Call): string | null {
  const k = c.curve; if (!k || !k.radius.length) return null;
  const R = feet(k.radius), D = k.delta ? angle(k.delta) * Math.PI / 180 : k.arc.length ? feet(k.arc) / R : 0, off = (a: number, b: number) => Math.abs(a - b) > Math.max(0.5, b * 0.01);
  if (!D) return null;
  if (k.delta && k.arc.length && off(feet(k.arc), R * D)) return `The radius and angle make an arc of ${(R * D).toFixed(2)} feet, not ${feet(k.arc).toFixed(2)}.`;
  if (k.chord.length && off(feet(k.chord), 2 * R * Math.sin(D / 2))) return `The radius and arc make a chord of ${(2 * R * Math.sin(D / 2)).toFixed(2)} feet, not ${feet(k.chord).toFixed(2)}.`;
  return null;
}
type Move = { az: number; feet: number; arc: Arc | null };
/** The heading at the end of a call, for a curve that starts tangent to it. */
const leaving = (m: Move) => (m.arc ? m.az + (m.arc.side === "right" ? 1 : -1) * m.arc.delta * 90 / Math.PI : m.az);
/** Every point of a side, with curves cut fine enough for the area. */
export function trace(s: Side, fine = 2): P[] {
  if (!s.arc) return [s.from, s.to];
  const n = Math.max(2, Math.ceil(s.arc.delta * 180 / Math.PI / fine)), sign = s.arc.side === "right" ? 1 : -1, start = heading(s.from, s.to) - sign * s.arc.delta * 90 / Math.PI, out: P[] = [s.from];
  for (let i = 1; i < n; i++) { const d = s.arc.delta * i / n; out.push(step(s.from, start + sign * d * 90 / Math.PI, 2 * s.arc.radius * Math.sin(d / 2))); }
  return [...out, s.to];
}
export const ringOf = (sides: Side[], fine?: number): P[] => sides.flatMap((s) => trace(s, fine).slice(0, -1));
export const signed = (r: P[]) => r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
/** Exact area: the straight ring and the piece between each curve and its chord. */
export function areaOf(sides: Side[]) {
  const a = signed(sides.map((s) => s.from));
  return Math.abs(a + sides.reduce((t, s) => t + (s.arc ? (s.arc.side === "left" ? 1 : -1) * s.arc.radius ** 2 * (s.arc.delta - Math.sin(s.arc.delta)) / 2 : 0), 0));
}
export function crossing(ring: P[]) {
  const o = (a: P, b: P, c: P) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), n = ring.length;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    const [a, b, c, d] = [ring[i], ring[(i + 1) % n], ring[j], ring[(j + 1) % n]];
    if (Math.max(a[0], b[0]) < Math.min(c[0], d[0]) || Math.max(c[0], d[0]) < Math.min(a[0], b[0]) || Math.max(a[1], b[1]) < Math.min(c[1], d[1]) || Math.max(c[1], d[1]) < Math.min(a[1], b[1])) continue;
    const e = 1e-6 * (len(a, b) * len(c, d) + 1);
    if (o(a, b, c) * o(a, b, d) < -e * e && o(c, d, a) * o(c, d, b) < -e * e) return true;
  }
  return false;
}
/** Below this a difference is only rounding. */
export const TINY = 0.005;
export function plot(calls: Call[]): Plot {
  const moves: (Move | null)[] = []; let before: number | null = null;
  for (const c of calls) {
    const curve: Move | null = c.kind === "curve" ? chordOf(c, before) : null;
    const m: Move | null = c.kind === "close" ? null : c.kind === "curve" ? curve : missing(c).length ? null : { az: azimuth(c.bearing!), feet: feet(c.distance), arc: null };
    moves.push(m); before = m ? leaving(m) : null;
  }
  const O: P = [0, 0], tieAt = calls.map((c, i) => (c.tie ? i : -1)).filter((i) => i >= 0), ties: Side[] = [];
  let p: P = O;
  for (const i of tieAt.toReversed()) { const m = moves[i]; if (!m) break; const q = step(p, m.az, -m.feet); ties.unshift({ call: calls[i].id, from: q, to: p, arc: m.arc, open: false }); p = q; }
  const main = calls.map((c, i) => ({ c, m: moves[i] })).filter((x) => !x.c.tie), gaps = main.filter((x) => !x.m && x.c.kind !== "close"), perimeter = main.reduce((s, x) => s + (x.m ? x.m.arc?.length ?? x.m.feet : 0), 0);
  const none: Plot = { sides: [], ties, off: null, gaps: gaps.map((x) => ({ call: x.c.id, feet: null, az: null })), perimeter, untested: main.find((x) => x.c.kind === "close" && !x.c.distance.length)?.c.id ?? null, area: null, crosses: false };
  const sides: Side[] = [];
  if (main.filter((x) => !x.m).length > 1) {
    // More than one hole: only the first stretch has a known place.
    p = O; for (const x of main) { if (!x.m) break; const q = step(p, x.m.az, x.m.feet); sides.push({ call: x.c.id, from: p, to: q, arc: x.m.arc, open: false }); p = q; }
    return { ...none, sides };
  }
  if (main.filter((x) => x.m).length < 2) return none;
  p = O;
  const hole = main.findIndex((x) => !x.m), back: Side[] = [];
  if (hole >= 0) {
    // One hole: run forward to it, and backward from the beginning to its other end.
    let q: P = O; for (const x of main.slice(hole + 1).toReversed()) { const f = step(q, x.m!.az, -x.m!.feet); back.unshift({ call: x.c.id, from: f, to: q, arc: x.m!.arc, open: false }); q = f; }
    for (const x of main.slice(0, hole)) { const t = step(p, x.m!.az, x.m!.feet); sides.push({ call: x.c.id, from: p, to: t, arc: x.m!.arc, open: false }); p = t; }
    const c = main[hole].c, d = len(p, q); if (d > TINY) sides.push({ call: c.id, from: p, to: q, arc: null, open: c.kind === "close" ? false : "gap" });
    sides.push(...back); const ring = ringOf(sides);
    return { ...none, sides, perimeter: perimeter + (c.kind === "close" ? d : 0), gaps: c.kind === "close" ? [] : [{ call: c.id, feet: d, az: heading(p, q) }], off: c.kind === "close" && c.distance.length ? miss([Math.abs(d - feet(c.distance)), 0], perimeter + d) : c.kind === "close" ? miss([0, 0], perimeter + d) : null, area: areaOf(sides), crosses: crossing(ring) };
  }
  for (const x of main) { const q = step(p, x.m!.az, x.m!.feet); sides.push({ call: x.c.id, from: p, to: q, arc: x.m!.arc, open: false }); p = q; }
  const off = miss([-p[0], -p[1]], perimeter);
  if (off.feet > TINY) sides.push({ call: null, from: p, to: O, arc: null, open: "closing" });
  return { ...none, sides, off, area: areaOf(sides), crosses: crossing(ringOf(sides)) };
}
function miss(v: P, perimeter: number) { const f = Math.hypot(...v); return { east: v[0], north: v[1], feet: f, ratio: f > TINY ? perimeter / f : null }; }
export const acres = (sqft: number) => sqft / ACRE;
