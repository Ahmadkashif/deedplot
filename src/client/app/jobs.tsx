"use client";
import Link from "next/link";
import { useId, useState } from "react";
export type Row = { id: string; name: string; place: string; ref: string; closed: boolean; closes: string; deeds: { name: string; says: string; state: string }[]; unread: number; shapes: { d: string; kind: "ours" | "theirs" | "both" | "none" }[] };
export function JobList({ rows }: { rows: Row[] }) {
  const [find, setFind] = useState(""), [closed, setClosed] = useState(false), id = useId(), n = rows.filter((r) => r.closed).length, q = find.trim().toLowerCase();
  const shown = rows.filter((r) => r.closed === closed && `${r.name} ${r.place} ${r.ref} ${r.deeds.map((x) => x.name).join(" ")}`.toLowerCase().includes(q));
  return (
    <>
      {(rows.length > 5 || n > 0) && <div className="row find">{rows.length > 5 && <span className="row"><label htmlFor={id}>Find a job</label><input id={id} type="search" value={find} onChange={(e) => setFind(e.target.value)} /></span>}{n > 0 && <button type="button" className="linklike" aria-pressed={closed} onClick={() => setClosed(!closed)}>{closed ? "Show open jobs" : `Show ${n} closed`}</button>}</div>}
      <ul className="jobs">{shown.map((r) => (
        <li key={r.id}><svg viewBox="0 0 120 84" aria-hidden="true">{r.shapes.map((s, i) => <path key={i} className={s.kind} d={s.d} />)}</svg>
          <div><h2><Link href={`/app/jobs/${r.id}`}>{r.name}</Link></h2><p className="small soft">{[r.place, r.ref].filter(Boolean).join(", ")}</p><p className="small">{r.closes}</p></div>
          <ul>{r.deeds.map((x, i) => <li key={i} className={x.state}><b>{x.name}</b> {x.says}</li>)}{!r.closed && !r.deeds.length && <li>No neighbor&apos;s deed yet</li>}{r.unread > 0 && <li><Link className="mark none" href={`/app/jobs/${r.id}?tab=report`}>{r.unread} new message{r.unread > 1 && "s"}</Link></li>}</ul></li>))}
        {!shown.length && <li><p>{find ? "No job matches that." : closed ? "No closed jobs." : "Every job is closed."}</p></li>}</ul>
    </>
  );
}
