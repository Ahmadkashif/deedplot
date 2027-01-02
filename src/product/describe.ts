/** Says in words what changed between two versions of a job. */
import { CHECKED, type Deed, type Doc, type Neighbor, START } from "./doc.ts";
import { numberOf, sayCall } from "./look.ts";
import { findings, say } from "./words.ts";

const text = (s: string) => (s ? `"${s.length > 60 ? `${s.slice(0, 60)}...` : s}"` : "blank");
const corner = (d: Deed, id: string) => (id === START ? "the beginning" : `the end of call ${numberOf(d, id)}`);
export function describe(a: Doc, b: Doc): string[] {
  const out: string[] = [], set = (what: string, x: string, y: string) => { if (x !== y) out.push(`${what} changed from ${text(x)} to ${text(y)}`); };
  for (const [k, l] of [["name", "Name of the job"], ["place", "Place"], ["client", "Client"], ["ref", "Job number"], ["surveyor", "Surveyor"], ["license", "License number"], ["notes", "Notes"]] as const) set(l, a[k], b[k]);
  deed(a.ours, b.ours, out);
  const old = new Map(a.neighbors.map((n) => [n.id, n]));
  for (const n of b.neighbors) { const o = old.get(n.id); if (!o) out.push(`Added ${n.name}`); else { deed(o, n, out); pair(o, n, b, out); } }
  for (const n of a.neighbors) if (!b.neighbors.some((x) => x.id === n.id)) out.push(`Removed ${n.name}`);
  return out;
}
function deed(o: Deed, n: Deed, out: string[]) {
  if (JSON.stringify(o) === JSON.stringify(n)) return;
  const was = out.length;
  if (o.name !== n.name) out.push(`${o.name} is now called ${n.name}`);
  if (o.source !== n.source) out.push(`${n.name}, where it is recorded, changed from ${text(o.source)} to ${text(n.source)}`);
  if (o.file !== n.file) out.push(n.file ? `Attached a scan to ${n.name}` : `Took the scan off ${n.name}`);
  if (o.text !== n.text) { out.push(`Read the words of ${n.name} again: ${n.calls.length} calls`); return; }
  if (o.start !== n.start) out.push(`${n.name}, the beginning, changed from ${text(o.start)} to ${text(n.start)}`);
  if (o.acres !== n.acres) out.push(`${n.name}, the acres the deed states, changed from ${o.acres ?? "blank"} to ${n.acres ?? "blank"}`);
  for (const c of n.calls) {
    const p = o.calls.find((x) => x.id === c.id), at = `${n.name}, call ${numberOf(n, c.id)},`;
    if (!p) { out.push(`Added call ${numberOf(n, c.id)} to ${n.name}: ${sayCall(c)}`); continue; }
    const why = c.edits.length > p.edits.length && c.edits.at(-1)!.why ? `. Reason: ${c.edits.at(-1)!.why}` : "";
    if (c.edits.length > p.edits.length && c.edits.at(-1)!.why === CHECKED) { out.push(`${at} was checked by ${c.edits.at(-1)!.by}. We read it right`); continue; }
    if (sayCall(p) !== sayCall(c)) out.push(`${at} changed from ${sayCall(p)} to ${sayCall(c)}${why}`);
    if (p.to !== c.to) out.push(`${at} the corner changed from ${text(p.to)} to ${text(c.to)}`);
    if (p.along !== c.along) out.push(`${at} the line it follows changed from ${text(p.along)} to ${text(c.along)}`);
    if (p.tie !== c.tie) out.push(`${at} ${c.tie ? "now runs to the beginning and is not part of the boundary" : "is now part of the boundary"}`);
  }
  for (const c of o.calls) if (!n.calls.some((x) => x.id === c.id)) out.push(`Removed call ${numberOf(o, c.id)} from ${n.name}: ${sayCall(c)}`);
  if (out.length === was && (o.calls.map((c) => c.id).join() !== n.calls.map((c) => c.id).join())) out.push(`Changed the order of the calls in ${n.name}`);
  const flat = (d: Deed) => JSON.stringify([d.calls, d.closes, d.notes]); if (out.length === was && flat(o) !== flat(n)) out.push(`Changed ${n.name}`);
}
function pair(o: Neighbor, n: Neighbor, d: Doc, out: string[]) {
  if (JSON.stringify(o.join) !== JSON.stringify(n.join)) out.push(n.join ? `${n.join.by} lined up ${n.name} with ${corner(n, n.join.b)} on ${corner(d.ours, n.join.a)} of ${d.ours.name}${n.join.turn ? `, turned ${n.join.turn.toFixed(4)} degrees` : ""}` : `${n.name} goes back to the suggested position`);
  if (o.tolerance !== n.tolerance) out.push(`${n.name}, the tolerance, is now ${n.tolerance === null ? "the suggested one" : `${n.tolerance} feet`}`);
  if (JSON.stringify(o.finding) !== JSON.stringify(n.finding)) out.push(n.finding ? `${n.finding.by} decided on ${n.name}: ${say(findings, n.finding.what)}. ${n.finding.reason}` : `Took back the decision on ${n.name}`);
  for (const [k, c] of Object.entries(n.checks)) if (JSON.stringify(o.checks[k]) !== JSON.stringify(c)) out.push(`${c.by} checked a possible cause on ${n.name}: ${c.result === "same" ? "the record says the same as here" : "the record says something else"}${c.note && `. ${c.note}`}`);
  for (const k of Object.keys(o.checks)) if (!n.checks[k]) out.push(`Took back a check on ${n.name}`);
}
