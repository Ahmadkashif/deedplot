/** Everything in one job, and the checks on what a browser may send. */
import { z } from "zod";
import { START } from "./start.ts";
import { type Call, type Reading, readDeed, type Unit, units } from "../engine/index.ts";

const id = z.string().regex(/^[\w-]{1,40}$/);
const words = (max: number) => z.string().trim().max(max).default("");
const num = z.string().regex(/^(\d{1,7}(\.\d{0,8})?|\.\d{1,8})$/);
const Part = z.object({ n: num, unit: z.enum(Object.keys(units) as [Unit, ...Unit[]]) });
const Angle = z.object({ d: num, m: z.union([z.literal(""), num]), s: z.union([z.literal(""), num]) });
const Bearing = z.union([z.object({ ns: z.enum(["N", "S"]), ew: z.enum(["E", "W"]), ...Angle.shape }), z.object({ due: z.enum(["N", "S", "E", "W"]) })]);
const Parts = z.array(Part).max(6).default([]);
/** What we write down when a person looked at a call that we marked and found our reading right. */
export const CHECKED = "Checked against the deed. We read it right.";
/** The most calls in one deed. */
export const MOST = 300;
export const DocCall = z.object({
  id, kind: z.enum(["line", "curve", "close"]), bearing: Bearing.nullable().default(null), distance: Parts,
  curve: z.object({ side: z.enum(["left", "right", ""]), radius: Parts, arc: Parts, delta: Angle.nullable(), chord: Parts, tangent: z.boolean() }).nullable().default(null),
  to: words(600), along: words(600), words: z.string().max(4000).default(""), tie: z.boolean().default(false), notes: z.array(z.string().max(600)).max(12).default([]), by: words(100),
  /** What the call said before a person changed it, who did it and why. */
  edits: z.array(z.object({ was: z.string().max(1200), by: z.string().trim().min(1, "Say who changed it").max(100), why: words(500), on: z.string().max(10).default("") })).max(40).default([]),
});
export type DocCall = z.infer<typeof DocCall> & Call;
const deed = {
  id, name: z.string().trim().min(1, "Give the tract a name").max(80),
  /** Book and page, or the instrument number. */
  source: words(160), file: z.string().max(64).nullable().default(null),
  text: z.string().max(30_000).default(""), start: words(600), calls: z.array(DocCall).max(MOST).default([]),
  acres: z.number().min(0).max(10_000_000).nullable().default(null), acresSaid: words(200), closes: z.boolean().default(false), notes: z.array(z.string().max(600)).max(12).default([]),
};
export const Deed = z.object(deed);
export { START };
export { readOne } from "./one.ts";
export const Join = z.object({ a: id, b: id, turn: z.number().min(-180).max(180), by: z.string().trim().min(1, "Say who lined them up").max(100), on: z.string().max(10).default("") });
export const Finding = z.object({ what: z.enum(["ours", "theirs", "changed", "field", "none"]), reason: z.string().trim().min(1, "Say why").max(2000), by: z.string().trim().min(1, "Say who decided").max(100), on: z.string().max(10).default(""), /** What the drawing showed when they decided. */ at: words(400) });
export const Neighbor = z.object({
  ...deed, join: Join.nullable().default(null), tolerance: z.number().min(0.01).max(100).nullable().default(null), finding: Finding.nullable().default(null),
  /** What a person found when they looked at a possible cause. */
  checks: z.record(z.string().max(300), z.object({ result: z.enum(["same", "misread"]), note: words(500), by: z.string().trim().min(1, "Say who checked").max(100), on: z.string().max(10).default("") })).default({}),
});
export const Doc = z.object({
  name: z.string().trim().min(1, "Name the job").max(120), place: words(120), client: words(120), ref: words(60), surveyor: words(120), license: words(60), notes: words(4000),
  ours: Deed, neighbors: z.array(Neighbor).max(12).default([]),
});
type Fix<T extends { calls: unknown }> = Omit<T, "calls"> & { calls: DocCall[] };
export type Deed = Fix<z.infer<typeof Deed>>;
export type Neighbor = Fix<z.infer<typeof Neighbor>>;
export type Doc = Omit<z.infer<typeof Doc>, "ours" | "neighbors"> & { ours: Deed; neighbors: Neighbor[] };

/** Reads the words of a deed into a tract. */
export function toDeed(id: string, name: string, text: string, more: Partial<Deed> = {}): Deed {
  const r: Reading = readDeed(text), cut = r.calls.length > MOST;
  if (cut) r.notes.unshift(`This deed has ${r.calls.length} calls. We only keep the first ${MOST}, so this is not the whole deed.`);
  return { id, name, source: "", file: null, ...more, text, start: r.start.slice(0, 600), calls: r.calls.slice(0, MOST).map((c) => ({ ...c, words: c.words.slice(0, 4000), to: c.to.slice(0, 600), along: c.along.slice(0, 600), edits: [] })), acres: r.acres, acresSaid: r.acresSaid.slice(0, 200), closes: r.closes && !cut, notes: r.notes.slice(0, 12) };
}
export const toNeighbor = (d: Deed): Neighbor => ({ ...d, join: null, tolerance: null, finding: null, checks: {} });

/** Takes out anything that points at a call that is gone. */
export function tidy(d: Doc): Doc {
  const once = <T extends { id: string }>(l: T[]) => { const s = new Set<string>(); return l.filter((x) => !s.has(x.id) && s.add(x.id)); };
  const clean = <T extends Deed>(x: T): T => ({ ...x, calls: once(x.calls) }), ours = clean(d.ours), has = (x: Deed, corner: string) => corner === START || x.calls.some((c) => c.id === corner && !c.tie);
  return { ...d, ours, neighbors: once(d.neighbors).filter((n) => n.id !== ours.id).map(clean).map((n) => ({ ...n, join: n.join && has(ours, n.join.a) && has(n, n.join.b) ? n.join : null })) };
}
export const readDoc = (given: unknown): Doc => tidy(Doc.parse(given) as Doc);
export const NewJob = z.object({ name: Doc.shape.name, place: Doc.shape.place, tract: Deed.shape.name, source: Deed.shape.source, text: z.string().trim().max(30_000).default(""), file: z.string().max(64).nullable().default(null) });
export const deedsOf = (d: Doc): Deed[] => [d.ours, ...d.neighbors];
