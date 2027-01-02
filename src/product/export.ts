/** The drawing for CAD, and the calls for a spreadsheet. */
import { feet, moved, type P, place, type Pose, type Side, trace } from "../engine/index.ts";
import type { Doc } from "./doc.ts";
import { draw, lineUp, numberOf, overNeighbors, poses, sayCall } from "./look.ts";

/** Every tract in one place, with ours at rest. A neighbor that isn't lined up has no place yet. */
export function layout(d: Doc) {
  const ours = draw(d.ours), pairs = d.neighbors.map((n) => lineUp(d, n, ours)), at = poses(d, pairs);
  return { ours, pairs, /** Neighbors over each other. */ cross: overNeighbors(d, pairs), tracts: [{ deed: d.ours, drawn: ours, pose: { turn: 0, dx: 0, dy: 0 } as Pose | null }, ...d.neighbors.map((n, i) => ({ deed: n, drawn: pairs[i].theirs, pose: at[i] }))] };
}
const layer = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 28) || "TRACT";
/** Plain DXF, release 12, in feet. Curves are real arcs. */
export function dxf(d: Doc): string {
  const out: string[] = [], put = (...l: (string | number)[]) => { for (let i = 0; i < l.length; i += 2) out.push(String(l[i]), typeof l[i + 1] === "number" && ![62, 70, 66].includes(l[i] as number) ? (l[i + 1] as number).toFixed(6) : String(l[i + 1])); };
  const { tracts, pairs, cross } = layout(d), used = new Set<string>(), names = tracts.map((t) => { let n = layer(t.deed.name), k = 2; while (used.has(n)) n = `${layer(t.deed.name)}_${k++}`; used.add(n); return n; });
  const ascii = (s: string) => s.replace(/°/g, "%%d").replace(/[^\x20-\x7e]/g, "?").replace(/\s+/g, " ");
  const layers = [...names.flatMap((n, i) => [[n, i ? 5 : 7], [`${n}_TEXT`, i ? 5 : 7], [`${n}_NOT_IN_DEED`, 1]] as [string, number][]), ["OVERLAP", 6], ["GAP", 30]] as [string, number][];
  put(0, "SECTION", 2, "HEADER", 9, "$ACADVER", 1, "AC1009", 0, "ENDSEC", 0, "SECTION", 2, "TABLES", 0, "TABLE", 2, "LTYPE", 70, 1, 0, "LTYPE", 2, "CONTINUOUS", 70, 0, 3, "Solid line", 72, "65", 73, "0", 40, 0, 0, "ENDTAB", 0, "TABLE", 2, "LAYER", 70, layers.length);
  for (const [n, color] of layers) put(0, "LAYER", 2, n, 70, 0, 62, color, 6, "CONTINUOUS");
  put(0, "ENDTAB", 0, "ENDSEC", 0, "SECTION", 2, "ENTITIES");
  const line = (l: string, a: P, b: P) => put(0, "LINE", 8, l, 10, a[0], 20, a[1], 30, 0, 11, b[0], 21, b[1], 31, 0);
  const poly = (l: string, r: readonly P[]) => { put(0, "POLYLINE", 8, l, 66, 1, 70, 1, 10, 0, 20, 0, 30, 0); for (const p of r) put(0, "VERTEX", 8, l, 10, p[0], 20, p[1], 30, 0); put(0, "SEQEND", 8, l); };
  tracts.forEach((t, i) => {
    if (!t.pose) return; const n = names[i];
    for (const s0 of t.drawn.plot.sides) {
      const s = moved(t.pose, s0), l = s.open ? `${n}_NOT_IN_DEED` : n; if (s.arc) arc(l, s); else line(l, s.from, s.to);
      if (s.call && !s.open) { const c = t.deed.calls.find((x) => x.id === s.call)!, m = trace(s)[Math.floor(trace(s).length / 2)], at: P = s.arc ? m : [(s.from[0] + s.to[0]) / 2, (s.from[1] + s.to[1]) / 2]; let a = Math.atan2(s.to[1] - s.from[1], s.to[0] - s.from[0]) * 180 / Math.PI; if (a > 90 || a <= -90) a += 180; put(0, "TEXT", 8, `${n}_TEXT`, 10, at[0], 20, at[1], 30, 0, 40, 6, 1, ascii(`${numberOf(t.deed, c.id)}. ${sayCall(c)}`), 50, a); }
    }
  });
  function arc(l: string, s: Side) {
    const pts = trace(s), [a, b] = [s.from, s.to], h = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], c = Math.hypot(b[0] - a[0], b[1] - a[1]), R = s.arc!.radius, k = Math.sqrt(Math.max(0, R * R - c * c / 4)) * (s.arc!.delta > Math.PI ? -1 : 1), sign = s.arc!.side === "right" ? -1 : 1;
    const x = h[0] - sign * k * (b[1] - a[1]) / c, y = h[1] + sign * k * (b[0] - a[0]) / c, deg = (p: P) => (Math.atan2(p[1] - y, p[0] - x) * 180 / Math.PI + 360) % 360, [f, t] = sign > 0 ? [a, b] : [b, a];
    if (pts.length < 2) return; put(0, "ARC", 8, l, 10, x, 20, y, 30, 0, 40, R, 50, deg(f), 51, deg(t));
  }
  for (const p of pairs) { p.clash?.overlaps.forEach((o) => poly("OVERLAP", o.ring)); p.clash?.gaps.forEach((o) => poly("GAP", o.ring)); }
  for (const c of cross) c.pieces.forEach((o) => poly("OVERLAP", o.ring));
  put(0, "ENDSEC", 0, "EOF");
  return `${out.join("\r\n")}\r\n`;
}
// A cell that starts like a formula would run in a spreadsheet, so it gets a quote mark in front.
const cell = (v: string | number) => { const s = typeof v === "number" ? String(v) : /^[=+\-@\t\r]/.test(v) ? `'${v}` : v; return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
export function csv(d: Doc): string {
  const rows: (string | number)[][] = [["Tract", "Call", "Part of the boundary", "As read", "Feet", "To", "Along", "Start east (ft)", "Start north (ft)", "End east (ft)", "End north (ft)", "Drawn from the deed", "Coordinates", "Changed by", "The deed's words"]];
  for (const t of layout(d).tracts) for (const c of t.deed.calls) {
    const s = [...t.drawn.plot.ties, ...t.drawn.plot.sides].find((x) => x.call === c.id), at = (p: P) => { const [x, y] = t.pose ? place(t.pose, p) : p; return [x, y].map((v) => Number(v.toFixed(3)) + 0); };
    rows.push([t.deed.name, numberOf(t.deed, c.id), c.tie ? "no, it runs to the beginning" : "yes", sayCall(c), c.distance.length ? Number(feet(c.distance).toFixed(3)) : "", c.to, c.along, ...(s ? [...at(s.from), ...at(s.to)] : ["", "", "", ""]), s ? (s.open ? "no, only joined" : "yes")  : "not drawn", !s ? "" : t.pose ? "with the other tracts" : "on its own, not lined up", c.by, c.words]);
  }
  return `\ufeff${rows.map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
}
