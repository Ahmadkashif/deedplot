/** node bench/run.ts [first seed] [how many]. The seeds in the README were never used while the engine was being written. */
import { clashOf, closers, fits, misreads, plot, readDeed, ringUp, suggestedFor } from "../src/engine/index.ts";
import { made } from "./pairs.ts";

const first = Number(process.argv[2] ?? 200_001), many = Number(process.argv[3] ?? 1000), names = { ours: "Tract One", theirs: "Tract Two" }, pct = (a: number, b: number) => `${a} of ${b} (${(100 * a / b).toFixed(1)}%)`, mid = (l: number[]) => l.toSorted((a, b) => a - b)[l.length >> 1];
for (const named of [0.6, 0]) {
  let n = 0, lined = 0, longest = 0, alarms = 0, clean = 0, found = 0, top = 0, only = 0, aloneOnly = 0, alone = 0; const calls: number[] = [], callsAlone: number[] = [];
  for (let seed = first; seed < first + many; seed++) {
    for (const slip of [true, false]) {
      const m = made(seed, { slip, named }); if (slip && !m.slip) continue;
      const a = readDeed(m.ours), b = readDeed(m.theirs), A = ringUp(a, plot(a.calls), false)!, B = ringUp(b, plot(b.calls), true)!, all = fits(A, B, names), T = all[0] ? suggestedFor(A, B, all[0].pairs) : 0.5;
      const right = (x: { a: number; b: number; turn: number }) => !x.turn && m.corners.some(([p, q]) => A.corners[x.a].n % a.calls.length === p && B.corners[x.b].n % b.calls.length === q);
      if (!slip) { clean++; if (all[0] && !clashOf(A, B, all[0], T).agree) alarms++; continue; }
      n++; if (all[0] && right(all[0])) lined++;
      // The simple way to line two deeds up: match the longest line that has the same length in both.
      let best = { off: Infinity, a: 0, b: 0 }; A.lines.forEach((l, i) => B.lines.forEach((k, j) => { const d = (x: typeof l) => Math.hypot(x.side.to[0] - x.side.from[0], x.side.to[1] - x.side.from[1]), off = Math.abs(d(l) - d(k)); if (l.side.open !== "closing" && k.side.open !== "closing" && off < best.off) best = { off, a: i, b: j }; })); if (right({ ...best, turn: 0 })) longest++;
      const s = all[0] ? misreads(a, b, all[0], T).found : [], hit = (x: { call: string; slip: { to: string } }) => x.call === m.slip!.call && x.slip.to === m.slip!.to, i = s.findIndex((x) => x.deed === "theirs" && hit(x)), different = new Set(s.map((x) => x.deed + x.call)).size; if (i >= 0) found++; if (i === 0) top++; if (i >= 0 && different === 1) only++; calls.push(different);
      const c = closers(b, T); if (c.some(hit)) alone++; const da = new Set(c.map((x) => x.call)).size; if (c.some(hit) && da === 1) aloneOnly++; callsAlone.push(da);
    }
  }
  console.log(`\n${n} pairs with one slip; the neighbor's deed repeats our name for a corner ${named * 100}% of the time`);
  console.log(`  lined up right, first suggestion        ${pct(lined, n)}\n  same, by the closest matching length    ${pct(longest, n)}`);
  console.log(`  true slip among the possible causes     ${pct(found, n)}; listed first ${pct(top, n)}; the only call named ${pct(only, n)}; calls named, middle case ${mid(calls)}, most ${Math.max(...calls)}`);
  console.log(`  same, from the neighbor's closure alone  ${pct(alone, n)}; the only call named ${pct(aloneOnly, n)}; calls named, middle case ${mid(callsAlone)}, most ${Math.max(...callsAlone)}`);
  console.log(`  ${clean} pairs with no slip: false alarms  ${pct(alarms, clean)}`);
}
// Harder: two surveys made apart, so no figure matches exactly.
for (const named of [0.6, 0]) {
  let n = 0, one = 0, any = 0, longest = 0;
  for (let seed = first; seed < first + many; seed++) {
    const m = made(seed, { slip: false, named, loose: true }), a = readDeed(m.ours), b = readDeed(m.theirs), A = ringUp(a, plot(a.calls), false), B = ringUp(b, plot(b.calls), true); if (!A || !B) continue;
    n++; const right = (x: { a: number; b: number }) => m.corners.some(([p, q]) => A.corners[x.a].n % a.calls.length === p && B.corners[x.b].n % b.calls.length === q), all = fits(A, B, names); if (all[0] && right(all[0])) one++; if (all.some(right)) any++;
    let best = { off: Infinity, a: 0, b: 0 }; A.lines.forEach((l, i) => B.lines.forEach((k, j) => { const d = (x: typeof l) => Math.hypot(x.side.to[0] - x.side.from[0], x.side.to[1] - x.side.from[1]), off = Math.abs(d(l) - d(k)); if (l.side.open !== "closing" && k.side.open !== "closing" && off < best.off) best = { off, a: i, b: j }; })); if (right(best)) longest++;
  }
  console.log(`\n${n} pairs surveyed apart; the neighbor's deed repeats our name for a corner ${named * 100}% of the time\n  lined up right, first suggestion        ${pct(one, n)}; among the suggestions ${pct(any, n)}\n  same, by the closest matching length    ${pct(longest, n)}`);
}
