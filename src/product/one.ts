import { readDeed } from "../engine/index.ts";
import type { DocCall } from "./doc.ts";

/** "n 12 30 15 e" and "N12d30m15sE", as people type them. In a pasted deed the same spaces could be a lost mark, so only a typed call gets this. */
const shorthand = (t: string) => t.replace(/^([ns]) ?(\d{1,2})(?:[ -]+| ?d ?)([0-5]?\d)(?!\d)(?: ?m\b| ?m(?=\d))?(?:[ -]*([0-5]?\d(?:\.\d+)?) ?s?)? ?([ew])\b/i, (_, a, d, m, s, b) => `${a} ${d}° ${m}' ${s ? `${s}" ` : ""}${b}`.toUpperCase());

/** One call as a person types it, such as "N 12 E 210 feet". Null when it doesn't read as exactly one call. */
export function readOne(text: string): Pick<DocCall, "kind" | "bearing" | "distance" | "curve" | "notes"> | null {
  const t = shorthand(text.trim().replace(/^thence\b,?\s*/i, "")); if (!t) return null;
  const r = readDeed(`Beginning at a point; thence ${t}`), c = r.calls[0]; if (r.calls.length !== 1) return null;
  return c.kind === "close" || c.bearing || c.distance.length || c.curve ? { kind: c.kind, bearing: c.bearing, distance: c.distance, curve: c.curve, notes: c.notes } : null;
}
