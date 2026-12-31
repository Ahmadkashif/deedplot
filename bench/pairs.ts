/** Made-up neighbors with one known slip. Everything comes from a seed, so each run gives the same deeds. */
import { azimuth, type Call, changes, feet, fromAzimuth, heading, len, type P, plot, readDeed, sayBearing, signed, step } from "../src/engine/index.ts";

export const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const say = (b: ReturnType<typeof fromAzimuth>) => ("due" in b ? sayBearing(b) : `${b.ns === "N" ? "North" : "South"} ${b.d} degrees ${b.m.padStart(2, "0")} minutes ${b.ew === "E" ? "East" : "West"}`);
export type Made = { ours: string; theirs: string; /** The shared corners: places in each deed's own order. */ corners: [number, number][]; slip: null | { call: string; from: string; to: string; kind: string }; feet: number };
/** `named`: how often a corner's own mark, such as an oak, is written in both deeds. `loose`: the neighbor's land was measured by someone else, with a chain and a compass of their own: north is off by up to 4 degrees, each bearing by about a quarter degree and each length by about 1 in 300. */
export function made(seed: number, { slip = true, named = 0.6, loose = false } = {}): Made {
  const r = dice(seed), pick = <T,>(l: T[]) => l[Math.floor(r() * l.length)], n = 2 + Math.floor(r() * 3), base = r() * 360, line: P[] = [[0, 0]];
  for (let i = 0; i < n; i++) line.push(step(line.at(-1)!, base + (r() - 0.5) * 50, 120 + r() * 480));
  const depth = () => 250 + r() * 450, west: P[] = [step(line.at(-1)!, base - 90 + (r() - 0.5) * 30, depth())], east: P[] = [step(line.at(-1)!, base + 90 + (r() - 0.5) * 30, depth())];
  west.push(step(line[0], base - 90 + (r() - 0.5) * 30, depth())); east.push(step(line[0], base + 90 + (r() - 0.5) * 30, depth()));
  const bend = (l: P[], side: number) => { if (r() < 0.6) { const m: P = [(l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2]; l.splice(1, 0, step(m, base + side * 90, 20 + r() * 60)); } };
  bend(west, -1); bend(east, 1);
  const oak = ["an old oak", "a stone", "a hickory", "an iron pin", "a pine stump", "a set stone", "a poplar"], marks = line.map(() => pick(oak)), plainMark = ["an iron pin", "a stake", "a point", "a corner"];
  const ringA = [...line, ...west], ringB = [...line, ...east];
  const north = loose ? (r() - 0.5) * 8 : 0;
  const deed = (ring: P[], mine: boolean, unit: "feet" | "poles", other: string) => {
    const from = Math.floor(r() * ring.length), dir = r() < 0.5 ? 1 : -1, order = ring.map((_, i) => ((from + dir * i) % ring.length + ring.length) % ring.length);
    const name = (i: number) => (i < line.length ? (mine || r() < named ? marks[i] : pick(plainMark)) : pick(plainMark));
    const calls = order.map((i, k) => { const j = order[(k + 1) % order.length], p = ring[i], q = ring[j], off = loose && !mine, b = fromAzimuth(heading(p, q) + (off ? north + (r() - 0.5) : 0), unit === "feet" ? 60 : 900), d = len(p, q) * (off ? 1 + (r() - 0.5) / 75 : 1) / (unit === "feet" ? 1 : 16.5), shared = i < line.length && j < line.length && Math.abs(i - j) === 1; return `thence ${shared && r() < 0.7 ? `with the line of ${other} ` : ""}${say(b)} ${d.toFixed(1)} ${unit} to ${k === order.length - 1 ? "the beginning" : name(j)}`; });
    return { text: `BEGINNING at ${name(order[0])}; ${calls.join("; ")}.`, order };
  };
  const unit = r() < 0.75 ? "feet" : "poles", A = deed(ringA, true, "feet", "Tract Two"), B = deed(ringB, false, unit, "Tract One"), corners = line.map((_, i) => [A.order.indexOf(i), B.order.indexOf(i)] as [number, number]);
  const plainB = { ours: A.text, theirs: B.text, corners, slip: null, feet: 0 };
  if (!slip) return plainB;
  // One slip in a shared line of the neighbor's deed, big enough to matter and small enough to pass at a glance.
  const read = readDeed(B.text), shared = read.calls.filter((_, k) => { const i = B.order[k], j = B.order[(k + 1) % B.order.length]; return i < line.length && j < line.length && Math.abs(i - j) === 1; });
  for (let tries = 0; tries < 60; tries++) {
    const c = pick(shared), ch = pick(changes(c)), v = (x: Call): P => step([0, 0], azimuth(x.bearing!), feet(x.distance)), d = len(v(c), v(ch.call));
    if (d < 8 || d > 0.35 * feet(c.distance) || !["digit", "swap"].includes(ch.slip.kind)) continue;
    const calls = read.calls.map((x) => (x === c ? ch.call : x)), p = plot(calls); if (p.crosses) continue;
    const text = `BEGINNING at ${read.start}; ${calls.map((x, k) => `thence ${x.along ? `with ${x.along} ` : ""}${say(x.bearing as ReturnType<typeof fromAzimuth>)} ${x.distance[0].n} ${unit} to ${k === calls.length - 1 ? "the beginning" : x.to}`).join("; ")}.`;
    return { ours: A.text, theirs: text, corners, slip: { call: c.id, from: ch.slip.to, to: ch.slip.from, kind: ch.slip.kind }, feet: d };
  }
  return plainB;
}
export const cwise = (r: P[]) => signed(r) < 0;
