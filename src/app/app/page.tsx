import type { Metadata } from "next";
import Link from "next/link";
import { JobList, type Row } from "@/client/app/jobs";
import { layout } from "@/product/export";
import { listJobs, unread } from "@/product/jobs";
import { ft, headline, ratio, stateOf } from "@/product/look";
import { sceneOf } from "@/product/scene";
import { count } from "@/product/words";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Jobs" };
export default async function Page() {
  const ws = await pageWorkspace(), news = unread(ws.id);
  const rows = listJobs(ws.data).map(({ id, name, closed, doc: d }): Row => {
    // A closed job only shows its name, so a long history doesn't slow the list.
    const base = { id, name, closed, place: d.place, ref: d.ref, unread: news.get(id) ?? 0 };
    if (closed) return { ...base, closes: "Closed", deeds: [], shapes: [] };
    const { ours, pairs, tracts } = layout(d), s = sceneOf(tracts, pairs.map((p) => p.clash)), k = Math.min(112 / Math.max(1, s.box.x1 - s.box.x0), 76 / Math.max(1, s.box.y1 - s.box.y0)), at = ([x, y]: readonly [number, number]) => `${(60 + (x - (s.box.x0 + s.box.x1) / 2) * k).toFixed(1)} ${(42 - (y - (s.box.y0 + s.box.y1) / 2) * k).toFixed(1)}`;
    const shapes = [...s.pieces.map((p) => ({ d: `M${p.ring.map(at).join("L")}Z`, kind: p.kind === "overlap" ? "both" as const : "none" as const })), ...[...s.sides].reverse().map((x) => ({ d: `M${x.pts.map(at).join("L")}`, kind: x.tract ? "theirs" as const : "ours" as const }))];
    const off = ours.plot.off, closes = ours.holes.length ? `${count(ours.holes.length, "call")} can't be drawn in ${d.ours.name}` : !off ? "No calls yet" : off.ratio === null || off.feet < 0.01 ? `${d.ours.name} closes` : `${d.ours.name} ends ${ft(off.feet)} from its beginning, ${ratio(off.ratio)}`;
    return { ...base, closes, shapes, deeds: d.neighbors.map((n, i) => ({ name: n.name, says: `${headline(d, n, pairs[i])}${n.finding ? " Decided." : ""}`, state: stateOf(pairs[i]) })) };
  });
  return (
    <>
      <div className="job-top"><h1>Jobs</h1><Link className="button" href="/app/new">Start a job</Link></div>
      {rows.length ? <JobList rows={rows} /> : <div className="first"><h2>Plot your first deed</h2><p>Paste the words of a deed, type them, or read them from a scan. You see it drawn at once, with how far it is from closing. Then add the neighbor&apos;s deed to see where the two disagree.</p><p><Link className="button" href="/app/new">Start a job</Link></p></div>}
    </>
  );
}
