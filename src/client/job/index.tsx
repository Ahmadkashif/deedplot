"use client";
import { type KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type Candidate, place, plot, type Pose, ringUp, withSlip } from "@/engine";
import type { Deed, Doc, Neighbor } from "@/product/doc";
import type { DatedMessage, Job } from "@/product/jobs";
import { draw, type Drawn, lineUp, overNeighbors, type Pairing, poses, sayCall, stateOf } from "@/product/look";
import { type Scene, sceneOf, type SceneSide } from "@/product/scene";
import { count, limits, long } from "@/product/words";
import { Do, ShareLink } from "../account-forms";
import { Text } from "../fields";
import { type Hot, Key, Plat } from "../plat";
import { send } from "../send";
import { Conflicts, type Focus } from "./conflicts";
import { Deeds } from "./deeds";
import { useJob } from "./save";

const tabs = [["conflicts", "Conflicts"], ["deeds", "Deeds"], ["report", "Report"], ["changes", "Changes"]] as const;
export type Tab = (typeof tabs)[number][0];
type Item = { id: string; what: string; user_name: string; created_at: string };
type Link = { url: string; until: string; opened: string | null } | null;

/** Lines every neighbor up, and works again only on the deeds that changed. */
function useLayout(d: Doc) {
  const held = useRef<{ ours: Deed; drawn: Drawn; pairs: Map<Neighbor, Pairing> } | null>(null);
  return useMemo(() => {
    const was = held.current?.ours === d.ours ? held.current : null, drawn = was?.drawn ?? draw(d.ours), pairs = new Map(d.neighbors.map((n) => [n, was?.pairs.get(n) ?? lineUp(d, n, drawn)]));
    held.current = { ours: d.ours, drawn, pairs }; const list = d.neighbors.map((n) => pairs.get(n)!), at = poses(d, list), cross = overNeighbors(d, list);
    const tracts = [{ deed: d.ours as Deed, drawn, pose: { turn: 0, dx: 0, dy: 0 } as Pose | null }, ...d.neighbors.map((n, i) => ({ deed: n as Deed, drawn: list[i].theirs, pose: at[i] }))];
    return { pairs: list, cross, tracts, scene: sceneOf(tracts, list.map((p) => p.clash), cross) };
  }, [d]);
}
/** The deed as it would be drawn if one possible cause were put right, held at the corner both deeds share. */
function ghostOf(d: Doc, n: Neighbor, p: Pairing, c: Candidate, pose: Pose | null): Scene | null {
  const D = c.deed === "ours" ? d.ours : n, calls = withSlip(D.calls, c); if (!calls || !p.fit || !p.A || !p.B || !pose) return null;
  const ours = c.deed === "ours", was = ours ? p.A : p.B, k = ours ? p.fit.a : p.fit.b, now = ringUp({ start: D.start, calls }, plot(calls), !ours); if (!now) return null;
  const mine: Pose = ours ? { turn: 0, dx: 0, dy: 0 } : pose, held = place(mine, was.corners[k].at), at = now.corners.find((q) => q.n === was.corners[k].n)?.at; if (!at) return null; const [x, y] = place({ ...mine, dx: 0, dy: 0 }, at);
  const next = { ...D, calls: calls as Deed["calls"] }; return sceneOf([{ deed: next, drawn: draw(next), pose: { turn: mine.turn, dx: held[0] - x, dy: held[1] - y } }], []);
}
export function JobScreen({ job, link, messages, today, zone, start, me, ask }: { job: Job; link: Link; messages: DatedMessage[]; /** The day in the workspace */ today: string; /** Its time zone */ zone: string; start: Tab; me: string; /** Whom to ask when this person can't delete the job */ ask: string | null }) {
  const f = useJob(job), d = f.doc, [tab, setTab] = useState<Tab>(start), [hot, setHot] = useState<Hot>(null), [at, setAt] = useState(0), [deed, setDeed] = useState(0), [shown, show] = useState<Candidate | null>(null), [focus, zoom] = useState<Focus>(null), [read, setRead] = useState(false), [changes, setChanges] = useState<Item[] | "failed" | null>(null);
  const { pairs, cross, tracts, scene } = useLayout(d), i = Math.min(at, d.neighbors.length - 1), n = d.neighbors[i], tie = scene.sides.some((s) => s.open);
  const ghost = useMemo(() => (shown && n && pairs[i] ? ghostOf(d, n, pairs[i], shown, tracts[i + 1].pose) : null), [shown, n, pairs, i, d, tracts]);
  const go = (t: Tab) => { setTab(t); window.history.replaceState(null, "", `?tab=${t}`); };
  const keys = (e: KeyboardEvent) => { const k = tabs.findIndex(([t]) => t === tab), m = e.key === "ArrowRight" ? k + 1 : e.key === "ArrowLeft" ? k - 1 : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : null; if (m === null) return; e.preventDefault(); const t = tabs[(m + tabs.length) % tabs.length][0]; go(t); document.getElementById(`tab-${t}`)?.focus(); };
  const toDeeds = (k: number) => { setDeed(k); go("deeds"); };
  // A line picked on the drawing opens its call, in the deed it belongs to.
  const pickLine = useCallback((h: Hot) => { setHot(h); if (h) { setDeed(h.tract); setTab((t) => { if (t !== "conflicts") window.history.replaceState(null, "", "?tab=deeds"); return t === "conflicts" ? t : "deeds"; }); } }, []);
  const says = useCallback((s: SceneSide) => { const c = (s.tract ? d.neighbors[s.tract - 1] : d.ours)?.calls.find((x) => x.id === s.call); return c ? `${s.n}. ${c.kind === "close" ? "To the beginning" : sayCall(c)}` : ""; }, [d]);
  const bad = shown && n && !pairs[i]?.clash ? null : shown; useEffect(() => { if (shown && !ghost) show(null); }, [shown, ghost]);
  useEffect(() => { if (tab !== "changes") return; let off = false; void (async () => { await f.flush(); const out: { changes: Item[] } | null = await fetch(`/api/jobs/${job.id}/changes`).then((r) => (r.ok ? r.json() : null)).catch(() => null); if (!off) setChanges(out?.changes ?? "failed"); })(); return () => { off = true; }; }, [tab, job.id, f.flush, f.doc]);
  const fresh = read ? 0 : messages.filter((m) => !m.read_at).length, off = d.neighbors.filter((_, k) => !scene.tracts[k + 1]), clashes = pairs.filter((p) => ["clash", "stops"].includes(stateOf(p))).length + cross.length, one = hot && (hot.tract ? d.neighbors[hot.tract - 1] : d.ours), call = one?.calls.find((c) => c.id === hot?.call);
  return (
    <>
      <div className="job-top"><div><h1>{d.name}</h1><p className="soft">{[d.place, d.ref, job.closed && "Closed"].filter(Boolean).join(", ")}</p></div><div className="row"><span role="status">{f.state === "saving" ? "Saving" : f.state === "saved" ? "Saved" : ""}</span><button type="button" className="quiet" onClick={() => { show(null); void f.undo(); }}>Undo</button></div></div>
      {f.error && <p role="alert">{f.error} {f.state === "error" && <button type="button" className="linklike" onClick={() => void f.flush()}>Try saving again</button>}</p>}
      <div className="job">
        <div className="table-top">
          {scene.sides.length ? <Plat scene={scene} label={`${[d.ours, ...d.neighbors].map((x) => x.name).join(" and ")}, drawn from the deeds`} hot={hot} onPick={pickLine} focus={focus} ghost={ghost} says={says} /> : <div className="nothing"><p>There is nothing to draw yet. Add the words of the deed.</p><button type="button" className="button" onClick={() => toDeeds(0)}>Add the words</button></div>}
          {scene.sides.length > 0 && <Key ghost={!!ghost && !!bad} open={tie} />}
          {call && one && <p className="picked"><b>{one.name}, call {one.calls.indexOf(call) + 1}:</b> {sayCall(call)}{call.to && call.kind !== "close" && ` to ${call.to}`}. {tab !== "deeds" && <button type="button" className="linklike" onClick={() => toDeeds(hot!.tract)}>Open this call</button>}</p>}
          {off.length > 0 && <p className="small">Not on the drawing yet: {off.map((x) => x.name).join(", ")}.</p>}
        </div>
        <div className="side-panel">
          <div className="tabs" role="tablist" aria-label="This job" onKeyDown={keys}>{tabs.map(([t, name]) => <button key={t} id={`tab-${t}`} role="tab" type="button" aria-selected={tab === t} aria-controls="tab-panel" tabIndex={tab === t ? 0 : -1} onClick={() => go(t)}>{name}{t === "conflicts" && clashes > 0 && ` (${clashes})`}{t === "report" && fresh > 0 && ` (${fresh} new)`}</button>)}</div>
          <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={-1}>
            {tab === "conflicts" && <Conflicts {...{ d, change: f.change, me, today, hot, pick: setHot, pairs, cross, at, setAt, shown, show, zoom, toDeeds }} />}
            {tab === "deeds" && <Deeds {...{ d, change: f.change, me, today, hot, pick: setHot, at: deed, setAt: setDeed }} />}
            {/* Kept on the page while hidden, so a link just made is still there on the way back. */}
            <div hidden={tab !== "report"}><Report {...{ d, id: job.id, flush: f.flush, change: f.change, pairs }} />
              <section aria-labelledby="send"><h2 id="send">Send a link</h2><p>The page shows the drawing, the calls and your decisions, and has a box to write back. It leaves out your notes and the scans.</p><ShareLink kind="job" id={job.id} link={link} /><p className="small soft">Anyone with the link can open it until you switch it off.</p>
                <h3>Messages</h3>{messages.length === 0 && <p>None yet.</p>}<ul className="changes">{messages.map((m) => <li key={m.id}><p className="said">{m.text}</p><small className="soft">{long(m.on)}</small></li>)}</ul>{fresh > 0 && <button type="button" className="quiet" onClick={async () => { await send(`/api/jobs/${job.id}/read`); setRead(true); }}>Mark as read</button>}</section></div>
            {tab === "changes" && <><p>Every change to this job. &ldquo;Undo&rdquo; at the top takes back the newest one, then the one before it.</p>{changes === "failed" && <p role="alert">The list did not load. Open this tab again to try once more.</p>}<ul className="changes">{Array.isArray(changes) && changes.map((h) => <li key={h.id}><p className="said">{h.what}</p><small className="soft">{h.user_name}, {new Date(h.created_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: zone })}</small></li>)}</ul>{changes?.length === 0 && <p>No changes yet.</p>}
              <section aria-labelledby="done"><h2 id="done">Finished with this job?</h2><p>Close it to move it off your list. Nothing is lost, and it no longer counts toward your plan.</p><div className="row"><Do path={`/api/jobs/${job.id}`} method="PATCH" body={{ closed: !job.closed }} then="/app">{job.closed ? "Open it again" : "Close this job"}</Do>{!ask && <Do path={`/api/jobs/${job.id}`} method="DELETE" confirm={`Delete ${d.name}, with its deeds and scans? This can't be undone.`} then="/app">Delete</Do>}</div>{ask && <p className="small soft">This job was closed. {ask}</p>}</section></>}
          </div>
        </div>
      </div>
      <p className="limits small soft">{limits}</p>
    </>
  );
}
function Report({ d, id, flush, change, pairs }: { d: Doc; id: string; flush: () => Promise<boolean>; change: (f: (d: Doc) => Doc) => void; pairs: Pairing[] }) {
  const [busy, setBusy] = useState(""), [error, setError] = useState(""), [said, setSaid] = useState(""), set = (x: Partial<Doc>) => change((q) => ({ ...q, ...x }));
  const run = async (what: string, deed?: string) => {
    setBusy(what + (deed ?? "")); setError(""); setSaid("");
    try {
      if (!(await flush())) throw new Error("Your last change is not saved yet, so nothing was made. Try again.");
      const res = await fetch(`/api/jobs/${id}/print`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ what, deed }) });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "That did not work. Try again.");
      const name = decodeURIComponent(/filename\*=UTF-8''([^;]+)/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "deedplot.pdf"), url = URL.createObjectURL(await res.blob()), el = document.createElement("a");
      el.href = url; el.download = name; el.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000); setSaid(`Saved ${name} to your downloads.`);
    } catch (e) { setError((e as Error).message); } finally { setBusy(""); }
  };
  const waiting = pairs.filter((p, k) => p.clash && !d.neighbors[k].join).length, open = pairs.filter((p, k) => ["clash", "stops"].includes(stateOf(p)) && !d.neighbors[k].finding).length;
  const row = (what: string, name: string, about: string, deed?: string) => <li key={what + (deed ?? "")}><div><h3>{name}</h3><p>{about}</p></div><button type="button" className="quiet" disabled={!!busy} onClick={() => void run(what, deed)}>{busy === what + (deed ?? "") ? "Making it" : "Download"}<span className="hidden"> {name}</span></button></li>;
  return (
    <>
      <section aria-labelledby="papers"><h2 id="papers">Take it with you</h2>{(waiting > 0 || open > 0) && <p>{[waiting > 0 && `${count(waiting, "position")} not confirmed`, open > 0 && `${count(open, "conflict")} with no decision`].filter(Boolean).join(", ")}. The report says so.</p>}<p role="alert">{error}</p><p role="status">{said}</p>
        <ul className="papers">{row("report", "Boundary report", "Every conflict, all possible causes, your decisions and the calls, as a PDF to sign.")}{[d.ours, ...d.neighbors].map((x) => row("plot", `Plot of ${x.name}`, "One deed drawn to scale, with its closure and calls.", x.id))}{row("dxf", "Drawing for CAD", "A DXF file in feet, with a layer for each deed, the overlap and the gap.")}{row("csv", "Calls for a spreadsheet", "Every call of every deed as a CSV file.")}</ul></section>
      <section aria-labelledby="facts"><h2 id="facts">On the report</h2><div className="grid"><Text label="Name of the job" value={d.name} max={120} read={(s) => s || null} wrong="Name the job." onChange={(name) => set({ name })} /><Text label="Place" value={d.place} onChange={(place) => set({ place })} /><Text label="Prepared for" value={d.client} onChange={(client) => set({ client })} /><Text label="Job number" value={d.ref} max={60} onChange={(ref) => set({ ref })} /><Text label="Surveyor or attorney" value={d.surveyor} onChange={(surveyor) => set({ surveyor })} /><Text label="License number" value={d.license} max={60} onChange={(license) => set({ license })} /></div><Text label="Notes" area value={d.notes} max={4000} onChange={(notes) => set({ notes })} hint="These print at the end of the report." /></section>
    </>
  );
}
