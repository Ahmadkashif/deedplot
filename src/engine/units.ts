/** Lengths found in American deeds, in feet. */
export type Unit = "ft" | "in" | "yd" | "rod" | "chain" | "link" | "vara" | "mile" | "m";
export const units: Record<Unit, { feet: number; one: string; many: string; say: string }> = {
  ft: { feet: 1, one: "foot", many: "feet", say: "feet" },
  in: { feet: 1 / 12, one: "inch", many: "inches", say: "inches" },
  yd: { feet: 3, one: "yard", many: "yards", say: "yards" },
  rod: { feet: 16.5, one: "rod", many: "rods", say: "rods, poles or perches" },
  chain: { feet: 66, one: "chain", many: "chains", say: "chains (66 feet)" },
  link: { feet: 0.66, one: "link", many: "links", say: "links" },
  vara: { feet: 100 / 36, one: "vara", many: "varas", say: "Texas varas (33 1/3 inches)" },
  mile: { feet: 5280, one: "mile", many: "miles", say: "miles" },
  m: { feet: 1 / 0.3048, one: "meter", many: "meters", say: "meters" },
};
/** How each unit is written. Order matters: the longer word first. */
export const unitWords: [RegExp, Unit][] = [
  [/^(?:feet|foot|ft\b\.?|')/i, "ft"], [/^(?:inches|inch|in\.(?=[\s,;)]|$)|")/i, "in"], [/^(?:yards?|yds?\b\.?)/i, "yd"],
  [/^(?:rods?|rds?\b\.?|poles?|pos?\.|perches|perch|per\.|ps?\.(?=[\s,;]))/i, "rod"], [/^(?:chains?|chs?\b\.?)/i, "chain"], [/^(?:links?|lks?\b\.?)/i, "link"],
  [/^(?:varas?|vrs?\b\.?|vs\b\.?)/i, "vara"], [/^(?:miles?|mi\b\.?)/i, "mile"], [/^(?:meters?|metres?|m\b\.?)/i, "m"],
];
export const ACRE = 43560;
export type Part = { n: string; unit: Unit };
/** "2 chains 34 links" in feet. */
export const feet = (parts: Part[]) => parts.reduce((s, p) => s + Number(p.n) * units[p.unit].feet, 0);
export const sayParts = (parts: Part[]) => parts.map((p) => `${p.n} ${Number(p.n) === 1 ? units[p.unit].one : units[p.unit].many}`).join(" ");
