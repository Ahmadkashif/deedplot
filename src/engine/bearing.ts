/** A quadrant bearing as the deed gives it. The figures stay text, so that a misread digit can be tried. */
export type Bearing = { ns: "N" | "S"; ew: "E" | "W"; d: string; m: string; s: string } | { due: "N" | "S" | "E" | "W" };
const dues = { N: 0, E: 90, S: 180, W: 270 } as const;
export const angle = (b: { d: string; m: string; s: string }) => Number(b.d || 0) + Number(b.m || 0) / 60 + Number(b.s || 0) / 3600;
/** Degrees clockwise from north. */
export function azimuth(b: Bearing): number {
  if ("due" in b) return dues[b.due];
  const a = angle(b);
  return (b.ns === "N" ? (b.ew === "E" ? a : 360 - a) : b.ew === "E" ? 180 - a : 180 + a) % 360;
}
export const legal = (b: Bearing) => "due" in b || (angle(b) <= 90 && Number(b.m || 0) < 60 && Number(b.s || 0) < 60);
export function sayBearing(b: Bearing): string {
  if ("due" in b) return { N: "North", S: "South", E: "East", W: "West" }[b.due];
  return `${b.ns} ${b.d}°${b.m || b.s ? ` ${b.m || "0"}'` : ""}${b.s ? ` ${b.s}"` : ""} ${b.ew}`;
}
/** Writes any direction as a quadrant bearing, to the nearest `step` seconds. */
export function fromAzimuth(az: number, step = 1): Bearing {
  const a = ((az % 360) + 360) % 360, ns = a <= 90 || a >= 270 ? "N" : "S", ew = a <= 180 ? "E" : "W";
  const t = Math.round((ns === "N" ? Math.min(a, 360 - a) : Math.abs(180 - a)) * 3600 / step) * step;
  if (t === 0) return { due: ns };
  if (t === 324000) return { due: ew };
  return { ns, ew, d: String(Math.floor(t / 3600)), m: String(Math.floor(t / 60) % 60), s: String(t % 60) };
}
/** The smaller angle between two directions, 0 to 180. */
export const apart = (a: number, b: number) => { const x = Math.abs(a - b) % 360; return x > 180 ? 360 - x : x; };
/** From a to b, clockwise positive, -180 to 180. */
export const turnTo = (a: number, b: number) => ((b - a + 540) % 360) - 180;
export const sayAngle = (deg: number) => { const t = Math.round(Math.abs(deg) * 3600), d = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60; return [d && `${d}°`, m && `${m}'`, s && `${s}"`].filter(Boolean).join(" ") || "0°"; };
