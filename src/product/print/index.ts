/** The papers a person can take away: the conflict report, one deed on its own, the CAD drawing and the calls. */
import { type PDFPage, rgb } from "pdf-lib";
import { acres, feet, type P, sayBend } from "../../engine/index.ts";
import { CHECKED, type Deed, type Doc, deedsOf, type Neighbor } from "../doc.ts";
import { csv, dxf, layout } from "../export.ts";
import { acresOf, blame, callList, callsBehind, causesOf, closersOf, closing, type Drawn, draw, ft, headline, keyOf, land, noCause, numberOf, type Pairing, ratio, sayCall, sayCause, stateOf, stillSays, thinWords } from "../look.ts";
import { type Box, boxOf, type Scene, sceneOf } from "../scene.ts";
import { checkWords, count, findings, limits, long, say } from "../words.ts";
import { ink, line, Paper, soft } from "./paper.ts";

export const prints = ["report", "plot", "dxf", "csv"] as const;
export type Print = (typeof prints)[number];
const M = 54, pink = rgb(0.85, 0.06, 0.38), paleTape = rgb(0.98, 0.72, 0.82), amber = rgb(0.98, 0.84, 0.55), theirs = rgb(0.32, 0.36, 0.42), blue = rgb(0.12, 0.2, 0.55);
/** One inch on paper is a round number of feet, as on a survey. */
const scales = [5, 10, 20, 30, 40, 50, 60, 100, 200, 300, 400, 500, 600, 1000, 2000, 3000, 4000, 5000, 6000, 10000, 20000, 50000, 100000];
/** Draws the scene in a frame, true to scale when it is printed at full size. */
export function drawing(p: Paper, scene: Scene, box: Box, height: number, tags = true) {
  p.need(height + 30);
  const W = p.W - 2 * M, top = p.y, x0 = M, y0 = top - height, per = scales.find((s) => (box.x1 - box.x0) / s * 72 <= W - 40 && (box.y1 - box.y0) / s * 72 <= height - 40) ?? scales.at(-1)!, k = 72 / per, cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2, page: PDFPage = p.page;
  const at = ([x, y]: P): P => [x0 + W / 2 + (x - cx) * k, y0 + height / 2 + (y - cy) * k], inside = ([x, y]: P) => x > x0 + 6 && x < x0 + W - 6 && y > y0 + 6 && y < y0 + height - 6;
  /** Cuts a line at the frame. */
  const clip = (a: P, b: P): [P, P] | null => { let t0 = 0, t1 = 1; const d = [b[0] - a[0], b[1] - a[1]]; for (const [q, r] of [[-d[0], a[0] - x0], [d[0], x0 + W - a[0]], [-d[1], a[1] - y0], [d[1], y0 + height - a[1]]]) { if (q === 0) { if (r < 0) return null; } else { const t = r / q; if (q < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t); } } return t0 > t1 ? null : [[a[0] + d[0] * t0, a[1] + d[1] * t0], [a[0] + d[0] * t1, a[1] + d[1] * t1]]; };
  for (const c of scene.pieces) { const pts = cutTo(c.ring.map(at), x0, y0, x0 + W, y0 + height); if (pts.length > 2) page.drawSvgPath(`M ${pts.map(([x, y]) => `${x.toFixed(2)} ${(-y).toFixed(2)}`).join(" L ")} Z`, { x: 0, y: 0, color: c.kind === "overlap" ? paleTape : amber, borderColor: c.kind === "overlap" ? pink : rgb(0.7, 0.45, 0), borderWidth: 0.7 }); }
  for (const s of scene.sides) for (let i = 1; i < s.pts.length; i++) { const c = clip(at(s.pts[i - 1]), at(s.pts[i])); if (c) page.drawLine({ start: { x: c[0][0], y: c[0][1] }, end: { x: c[1][0], y: c[1][1] }, thickness: s.tract ? 0.9 : 1.6, color: s.open ? pink : s.tract ? theirs : blue, dashArray: s.open ? [3, 3] : s.tie ? [1.5, 2.5] : s.tract ? [9, 2.5] : undefined }); }
  for (const c of scene.corners) { const q = at(c.at); if (inside(q)) page.drawCircle({ x: q[0], y: q[1], size: c.start ? 3 : 1.8, color: c.start ? rgb(1, 1, 1) : c.tract ? theirs : blue, borderColor: c.tract ? theirs : blue, borderWidth: 1 }); }
  if (tags) for (const s of scene.sides) if (s.n && !s.open) { const m = at(s.mid), q: P = [m[0] + s.inward[0] * 9, m[1] + s.inward[1] * 9]; if (!inside(q)) continue; const t = String(s.n), w = p.bold.widthOfTextAtSize(t, 7.5); page.drawText(t, { x: q[0] - w / 2, y: q[1] - 2.6, size: 7.5, font: p.bold, color: s.tract ? theirs : blue }); }
  for (const t of scene.tracts) if (t) { const q = at(t.middle), w = p.bold.widthOfTextAtSize(t.name, 9); if (inside([q[0] - w / 2, q[1]]) && inside([q[0] + w / 2, q[1]])) { page.drawText(t.name, { x: q[0] - w / 2, y: q[1], size: 9, font: p.bold, color: ink }); if (t.acres !== null) { const a = `${t.acres.toFixed(2)} acres drawn`, v = p.text.widthOfTextAtSize(a, 8); page.drawText(a, { x: q[0] - v / 2, y: q[1] - 11, size: 8, font: p.text, color: soft }); } } }
  page.drawRectangle({ x: x0, y: y0, width: W, height, borderColor: line, borderWidth: 0.8 });
  // North is up on the page, as the deed on our side counts it.
  const nx = x0 + W - 20, ny = y0 + height - 40; page.drawLine({ start: { x: nx, y: ny }, end: { x: nx, y: ny + 24 }, thickness: 1.1, color: ink }); page.drawSvgPath("M 0 0 L 4 8 L -4 8 Z", { x: nx, y: ny + 30, color: ink }); page.drawText("N", { x: nx - 3, y: ny - 10, size: 8, font: p.bold, color: ink });
  const bar = 72; page.drawLine({ start: { x: x0 + 10, y: y0 + 12 }, end: { x: x0 + 10 + bar, y: y0 + 12 }, thickness: 2, color: ink }); page.drawText(`${per.toLocaleString("en-US")} feet`, { x: x0 + 10 + bar + 6, y: y0 + 9, size: 8, font: p.text, color: ink });
  p.y = y0 - 4; p.write(`Scale: 1 inch is ${per.toLocaleString("en-US")} feet when printed at full size. North is north as ${scene.tracts[0]?.name ?? "the deed"} counts it.`, { size: 8.5, color: soft, gap: 6 });
}
/** Cuts a shape at the frame, one edge after the other. */
function cutTo(ring: P[], x0: number, y0: number, x1: number, y1: number): P[] {
  const edge = (r: P[], keep: (p: P) => boolean, meet: (a: P, b: P) => P) => r.flatMap((b, i) => { const a = r[(i - 1 + r.length) % r.length]; return keep(b) ? (keep(a) ? [b] : [meet(a, b), b]) : keep(a) ? [meet(a, b)] : []; });
  const X = (x: number) => (a: P, b: P): P => [x, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])], Y = (y: number) => (a: P, b: P): P => [a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), y];
  return edge(edge(edge(edge(ring, (p) => p[0] >= x0, X(x0)), (p) => p[0] <= x1, X(x1)), (p) => p[1] >= y0, Y(y0)), (p) => p[1] <= y1, Y(y1));
}
const more = (x: number) => (Math.abs(x) < 0.0005 ? "the same" : `${Math.abs(x * 100).toFixed(1)}% ${x > 0 ? "more" : "less"}`);
function figures(p: Paper, d: Deed, drawn: Drawn) {
  const { plot, holes } = drawn, c = closing(d, drawn), held = acresOf(plot);
  p.row("Recorded at", d.source); p.row("Begins at", d.start || "not found in the words");
  p.row("Drawn", plot.area !== null && held === null ? `No acres, because call ${numberOf(d, plot.gaps[0].call)} is missing and that side is open` : plot.area === null ? `Not all the way round. Missing: ${holes.map((h) => `${h.lacks.join(" and ")} in call ${numberOf(d, h.call)}`).join("; ") || "too few calls"}` : `${acres(plot.area).toFixed(3)} acres (${Math.round(plot.area).toLocaleString("en-US")} square feet)`);
  p.row("The deed states", d.acres === null ? "no area" : `${d.acresSaid || `${d.acres} acres`}${held !== null && plot.area ? ` (the drawing is ${more(acres(plot.area) / d.acres - 1)})` : ""}`);
  p.row("Closure", plot.gaps.length ? plot.gaps.length === 1 && plot.gaps[0].feet !== null ? `Can't be checked: call ${numberOf(d, plot.gaps[0].call)} has no figures we can read. The hole is ${ft(plot.gaps[0].feet)}.` : `Can't be checked: ${count(plot.gaps.length, "call")} can't be drawn.` : plot.off ? (plot.untested ? `Not tested. ${c.more}` : c.title.includes(", if ") ? `${c.title}. ${plot.off.ratio === null ? "Ends at the beginning" : `Ends ${ft(plot.off.feet)} from the beginning`}` : plot.off.ratio === null ? "Ends at the beginning" : `Ends ${ft(plot.off.feet)} from the beginning, ${ratio(plot.off.ratio)}`) : "Can't be checked");
  if (plot.crosses) p.row("Look at", "The lines cross each other");
}
function calls(p: Paper, d: Deed) {
  p.table(["Call", "As read", "Feet", "To", "Along"], [34, 186, 50, 124], d.calls.map((c) => [String(numberOf(d, c.id)), `${sayCall(c)}${c.tie ? " (runs to the beginning, not part of the boundary)" : ""}`, c.distance.length ? feet(c.distance).toFixed(2) : c.curve?.chord.length ? feet(c.curve.chord).toFixed(2) : "", c.to, c.along]));
  const checked = d.calls.flatMap((c) => c.edits.filter((e) => e.why === CHECKED).map((e) => `Call ${numberOf(d, c.id)} was checked by ${e.by}${e.on ? ` on ${long(e.on)}` : ""}. It was read right.`)), changed = d.calls.filter((c) => c.edits.some((e) => e.why !== CHECKED)), notes = d.calls.flatMap((c) => c.notes.map((n) => `Call ${numberOf(d, c.id)}: ${n}`));
  if (changed.length) { p.write("Changed by a person", { bold: true, gap: 2 }); for (const c of changed) for (const e of c.edits) if (e.why !== CHECKED) p.write(`Call ${numberOf(d, c.id)} was: ${e.was}. Changed by ${e.by}${e.on ? ` on ${long(e.on)}` : ""}.${e.why ? ` ${e.why}` : ""}`, { size: 9.5, gap: 3 }); }
  for (const n of [...checked, ...d.notes, ...notes]) p.write(n, { size: 9.5, color: soft, gap: 3 });
}
function pairPages(p: Paper, d: Doc, n: Neighbor, x: Pairing, scene: Scene) {
  p.head(`${d.ours.name} and ${n.name}`); p.write(headline(d, n, x), { bold: true, size: 11.5 });
  const s = stateOf(x), k = x.clash; if (x.unsure.length) { p.write(s === "part" ? "This is why:" : "This is not settled either:", { gap: 2 }); for (const w of x.unsure) p.write(w); } if (thinWords(x)) p.write(thinWords(x)); if (s === "hole" || s === "apart" || !k) return;
  p.row("Lined up at", `${x.A!.corners[x.fit!.a].says || "a corner"} (${d.ours.name}) with ${x.B!.corners[x.fit!.b].says || "a corner"} (${n.name})${x.fit!.turn ? `, the neighbor's bearings turned ${sayBend(x.fit!.turn)}` : ""}`);
  p.row("Lined up by", n.join ? `${n.join.by}${n.join.on ? `, ${long(n.join.on)}` : ""}` : "Suggested by the program. No person has confirmed it yet."); p.row("Tolerance", ft(x.tolerance));
  if (x.turned !== null) p.write(`Every shared line is turned by the same angle, ${sayBend(x.turned)}. The two deeds may count their bearings from a different north.`);
  const pieces = [...k.overlaps, ...k.gaps]; if (pieces.length) drawing(p, scene, boxOf(pieces.flatMap((q) => q.ring), 0.18), 230);
  // On the same side, the land is claimed twice as a whole and not line by line.
  p.table(["Our call", "Neighbor's call", "Directions apart", "Lengths apart", ...(x.same ? [] : ["Claimed twice", "Left out"])], [72, 82, 96, 76, 84], k.pairs.map((q) => [callList(callsBehind(d.ours, x.A!, q.a).numbers), callList(callsBehind(n, x.B!, q.b).numbers), sayBend(q.bend).replace(/^the same bearing$/, "none"), ft(Math.abs(q.longer)), ...(x.same ? [] : [q.overlap ? land(q.overlap) : "none", q.gap ? land(q.gap) : "none"])]));
  if (!x.same && k.elsewhere > 1) p.write(`${land(k.elsewhere)} of the overlap lies away from the shared lines.`);
  if (s === "agree" || s === "part") return decision(p, n);
  const b = blame(d, n, x); p.write("Where it comes from", { bold: true, gap: 2 }); for (const q of b) p.write(q.text); if (!b.length) p.write("No single pair of calls differs by more than the tolerance. Small differences add up along the line.");
  if (x.same) return decision(p, n, headline(d, n, x));
  const c = causesOf(d, n, x); p.write("Possible causes", { bold: true, gap: 2 });
  p.write(`We changed one figure, letter or unit at a time, ${c.tried.toLocaleString("en-US")} ways in all, and kept every change that makes the shared corners meet and the overlap and gap go away. ${c.found.length ? `${count(c.found.length, "change")} did. Each one is a possible cause, not a finding of error.` : noCause}`);
  for (const f of c.found) { const t = sayCause(d, n, f), done = n.checks[keyOf(f)]; p.tick(`${t.title}.`, `${t.how} ${t.closure}${done ? ` Checked by ${done.by}${done.on ? ` on ${long(done.on)}` : ""}: ${say(checkWords, done.result).replace("I looked: ", "")}.${done.note ? ` ${done.note}` : ""}` : " Not checked against the record yet."}`); }
  decision(p, n, headline(d, n, x));
}
function decision(p: Paper, n: Neighbor, now?: string) {
  p.need(60); p.write("Decision", { bold: true, gap: 2 }); const f = n.finding;
  if (!f) return p.write(now ? "Nobody has decided yet." : "No decision recorded.");
  p.write(`${say(findings, f.what)}. ${f.reason}`); p.write(`Decided by ${f.by}${f.on ? ` on ${long(f.on)}` : ""}.`, { color: soft }); if (now && f.at && !stillSays(f.at, now)) p.write(`The figures changed after this decision. It was made when the report said: ${f.at}`, { color: pink });
}
async function report(d: Doc, today: string, office: string) {
  const { tracts, pairs, cross, ours } = layout(d), scene = sceneOf(tracts, pairs.map((x) => x.clash), cross), p = await Paper.start(`${d.name}. Made with DeedPlot for ${office}, ${long(today)}. Not a survey.`, { title: `Boundary report: ${d.name}` });
  p.title("Boundary report", `${d.name}${d.place && `, ${d.place}`}`);
  p.row("Prepared for", d.client); p.row("Job number", d.ref); p.row("Date", long(today)); p.row("Deeds read", deedsOf(d).map((x) => `${x.name}${x.source ? ` (${x.source})` : ""}`).join("; "));
  p.head("What the deeds show"); if (!d.neighbors.length) p.write(`${d.ours.name} on its own. No neighbor's deed has been added.`);
  d.neighbors.forEach((n, i) => { p.write(`${d.ours.name} and ${n.name}`, { bold: true, gap: 1 }); p.write(headline(d, n, pairs[i])); if (pairs[i].unsure.length) p.write(`${stateOf(pairs[i]) === "part" ? "Why" : "Not settled either"}: ${pairs[i].unsure.join(" ")}`, { size: 9.5 }); });
  if (cross.length) { p.write("Between the neighbors", { bold: true, gap: 1 }); for (const c of cross) p.write(c.text); }
  drawing(p, scene, scene.box, 330); const left = d.neighbors.filter((_, i) => !scene.tracts[i + 1]).map((n) => n.name); if (left.length) p.write(`Not on this drawing, because it can't be placed yet: ${left.join(", ")}.`, { size: 9.5 });
  p.write(limits, { size: 9.5, color: soft });
  d.neighbors.forEach((n, i) => pairPages(p, d, n, pairs[i], sceneOf([tracts[0], tracts[i + 1]], [pairs[i].clash])));
  for (const [i, x] of deedsOf(d).entries()) { p.head(`${x.name}: closure and calls`); figures(p, x, i ? pairs[i - 1].theirs : ours); p.y -= 6; calls(p, x); }
  if (d.notes) { p.head("Notes"); p.write(d.notes); }
  p.head("Reviewed by"); p.write("I have read the deeds, looked at the possible causes and made the decisions above."); p.row("Name", d.surveyor); p.row("License number", d.license); p.sign("Signature and seal");
  return p.pdf.save();
}
async function onePlot(d: Doc, x: Deed, today: string, office: string) {
  const drawn = draw(x), scene = sceneOf([{ deed: x, drawn, pose: { turn: 0, dx: 0, dy: 0 } }], []), p = await Paper.start(`${x.name}. Made with DeedPlot for ${office}, ${long(today)}. Not a survey.`, { title: `Deed plot: ${x.name}` });
  p.title(x.name, `${d.name}${d.place && `, ${d.place}`}`); drawing(p, scene, scene.box, 360); figures(p, x, drawn); p.head("Calls"); calls(p, x);
  const c = closersOf(x); if (c.length) { p.head("If the deed doesn't close"); p.write(`${count(c.length, "single change")} would bring the last line back to the beginning. Each is a possible cause, not a finding of error.`); for (const f of c.slice(0, 40)) p.tick(`Call ${numberOf(x, f.call)}: ${f.slip.to} instead of ${f.slip.from}. It would end ${ft(f.closesAfter)} from the beginning.`); if (c.length > 40) p.write(`And ${c.length - 40} more.`); }
  p.write(limits, { size: 9.5, color: soft }); return p.pdf.save();
}
const fileName = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 60) || "job";
export async function print(what: Print, d: Doc, today: string, office: string, deed?: string): Promise<{ data: Uint8Array | string; name: string; type: string }> {
  const n = fileName(d.name), enc = new TextEncoder();
  if (what === "dxf") return { data: enc.encode(dxf(d)), name: `${n}.dxf`, type: "application/dxf" };
  if (what === "csv") return { data: enc.encode(csv(d)), name: `${n}-calls.csv`, type: "text/csv; charset=utf-8" };
  if (what === "plot") { const x = deedsOf(d).find((y) => y.id === deed) ?? d.ours; return { data: await onePlot(d, x, today, office), name: `${fileName(x.name)}-plot.pdf`, type: "application/pdf" }; }
  return { data: await report(d, today, office), name: `${n}-report.pdf`, type: "application/pdf" };
}
