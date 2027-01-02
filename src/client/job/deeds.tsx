"use client";
import { useMemo, useState } from "react";
import { acres, curveNote, withSlip } from "@/engine";
import { CHECKED, type Deed, type Doc, type DocCall, deedsOf, type Neighbor, readOne, toDeed } from "@/product/doc";
import { acresOf, closersOf, closing, draw, ft, land, numberOf, sayCall } from "@/product/look";
import { count, long } from "@/product/words";
import { newId } from "../bits";
import { Pick, Text } from "../fields";
import type { Hot } from "../plat";
import { blank, DeedInput, keep, only } from "./deed-input";
import type { Change } from "./save";

export type Part = { d: Doc; change: Change; me: string; /** The day in the workspace. It is saved with what people decide. */ today: string; hot: Hot; pick: (h: Hot) => void };
/** Changes one deed and leaves every other object as it was, so only what changed is drawn again. */
export const withDeed = (d: Doc, id: string, f: (x: Deed) => Deed): Doc => (d.ours.id === id ? { ...d, ours: f(d.ours) } : { ...d, neighbors: d.neighbors.map((n) => (n.id === id ? { ...n, ...f(n) } : n)) });
export function edited(c: DocCall, now: Partial<DocCall>, by: string, why: string, on: string): DocCall { return { ...c, ...now, edits: [...c.edits.slice(-39), { was: sayCall(c), by, why, on }] }; }

export function Deeds({ d, change, me, today, hot, pick, at, setAt }: Part & { at: number; setAt: (n: number) => void }) {
  const all = deedsOf(d), i = Math.min(at, all.length - 1), x = all[i], [again, setAgain] = useState(false), [asking, setAsking] = useState(false), drawn = useMemo(() => draw(x), [x]), close = useMemo(() => closersOf(x), [x]), { plot, holes } = drawn, shut = closing(x, drawn), held = acresOf(plot);
  const set = (f: (x: Deed) => Deed) => change((q) => withDeed(q, x.id, f)), open = hot?.tract === i ? hot.call : null;
  const add = (after: number) => { const id = `n${newId()}`; set((q) => ({ ...q, calls: [...q.calls.slice(0, after), { id, kind: "line", bearing: null, distance: [], curve: null, to: "", along: "", words: "", tie: false, notes: [], by: "", edits: [] } as DocCall, ...q.calls.slice(after)] })); pick({ tract: i, call: id }); };
  return (
    <>
      {all.length > 1 && <Pick label="Deed" value={x.id} options={all.map((q) => [q.id, q.name] as const)} onChange={(v) => { setAt(all.findIndex((q) => q.id === v)); setAgain(false); setAsking(false); pick(null); }} />}
      <section className="closure" aria-labelledby="closes"><h2 id="closes">{shut.title}</h2>
        <dl className="facts">
          {shut.fact && <div><dt>Closure</dt><dd>{shut.fact}</dd></div>}{held !== null && <div><dt>Drawn</dt><dd>{held.toFixed(3)} acres</dd></div>}<div><dt>The deed says</dt><dd>{x.acres === null ? "no area" : x.acresSaid || `${x.acres} acres`}</dd></div><div><dt>Way round</dt><dd>{ft(plot.perimeter)}</dd></div>
        </dl>
        {shut.more && <p>{shut.more}</p>}{plot.gaps.length > 0 && <p>We give no acres while a side is open.</p>}
        {plot.gaps.map((g) => <p key={g.call}><button type="button" className="linklike" onClick={() => pick({ tract: i, call: g.call })}>Call {numberOf(x, g.call)}</button> is missing its {holes.find((h) => h.call === g.call)?.lacks.join(" and ")}.{g.feet !== null && ` The other lines leave a hole of ${ft(g.feet)} there. We draw it as a dashed line and don't fill it in.`}</p>)}
        {plot.crosses && <p>The lines cross each other. Look for a call that was read wrong.</p>}{x.notes.map((n) => <p key={n}>{n}</p>)}
        {held !== null && !!plot.area && x.acres !== null && x.acres > 0 && Math.abs(acres(plot.area) / x.acres - 1) > 0.03 && <p>The drawing holds {land(Math.abs(plot.area - x.acres * 43560))} {acres(plot.area) > x.acres ? "more" : "less"} than the deed says.</p>}
        {close.length > 0 && <details><summary>{count(close.length, "single change")} would close it</summary><p>Each one is a possible cause, not a finding of error. Check it against the record.</p><ul className="dots">{close.slice(0, 40).map((c) => <li key={`${c.call}${c.slip.to}`}><button type="button" className="linklike" onClick={() => pick({ tract: i, call: c.call })}>Call {numberOf(x, c.call)}</button>: {c.slip.to} instead of {c.slip.from}. It would end {ft(c.closesAfter)} from the beginning.{withSlip(x.calls, { ...c, also: null }) === null && " It no longer fits the call."}</li>)}</ul>{close.length > 40 && <p>And {close.length - 40} more.</p>}</details>}
        {plot.off && plot.off.feet > 1 && close.length === 0 && <p>No single misread figure would close it.</p>}
      </section>
      <section aria-labelledby="calls"><h2 id="calls">Calls</h2>
        <p className="small soft">Begins at {x.start || "a point we could not read"}.</p>
        <ol className="calls">{x.calls.map((c, k) => { const on = open === c.id, lacks = holes.find((h) => h.call === c.id), bad = curveNote(c); return (
          <li key={c.id} className={on ? "on" : ""}><button type="button" className="call-line" aria-expanded={on} onClick={() => pick(on ? null : { tract: i, call: c.id })}><b>{k + 1}</b><span>{sayCall(c)}{c.to && c.kind !== "close" && <small>to {c.to}</small>}</span><span className="marks">{lacks && <span className="mark both">Can&apos;t draw</span>}{(c.notes.length > 0 || bad) && !lacks && <span className="mark none">Look</span>}{c.tie && <span className="mark">Lead-in</span>}{c.edits.length > 0 && <span className="mark">{c.edits.every((e) => e.why === CHECKED) ? "Checked" : "Changed"}</span>}</span></button>
            {on && <CallEditor key={c.id} c={c} me={me} today={today} bad={bad} set={(f) => set((q) => ({ ...q, calls: q.calls.map((y) => (y.id === c.id ? f(y) : y)) }))} add={() => add(k + 1)} remove={() => { set((q) => ({ ...q, calls: q.calls.filter((y) => y.id !== c.id) })); pick(null); }} />}</li>); })}</ol>
        <button type="button" className="quiet" onClick={() => add(x.calls.length)}>Add a call at the end</button>
      </section>
      <section aria-labelledby="about"><h2 id="about">About this deed</h2><div className="grid"><Text label="Name of the tract" value={x.name} max={80} read={(s) => s || null} wrong="Give the tract a name." onChange={(name) => set((q) => ({ ...q, name }))} /><Text label="Where it is recorded" value={x.source} max={160} onChange={(source) => set((q) => ({ ...q, source }))} /><Text label="Begins at" value={x.start} max={600} onChange={(start) => set((q) => ({ ...q, start }))} /><Text label="Acres the deed states" value={x.acres === null ? "" : String(Math.round(x.acres * 1e4) / 1e4)} max={12} wrong="Use a number, such as 8.96." read={(s) => (s === "" ? "" : /^\d+(\.\d+)?$/.test(s.replace(/,/g, "")) ? String(Number(s.replace(/,/g, ""))) : null)} onChange={(v) => set((q) => ({ ...q, acres: v === "" ? null : Number(v), acresSaid: "" }))} /></div>
        {x.file && <p><a href={`/api/files/${x.file}`} target="_blank" rel="noreferrer">Open the scan</a></p>}
        {x.text && <details><summary>The words of the deed</summary><p className="deed said">{x.text}</p></details>}
        <div className="row"><button type="button" className="quiet" aria-expanded={again} onClick={() => setAgain(!again)}>{x.text ? "Read other words" : "Add the words"}</button>{i > 0 && (asking ? <span className="row" role="group" aria-label={`Remove ${x.name}?`}>Remove {x.name} from this job? <button type="button" className="quiet" onClick={() => { change((q) => ({ ...q, neighbors: q.neighbors.filter((n) => n.id !== x.id) })); setAt(0); setAsking(false); pick(null); }}>Yes, remove it</button><button type="button" className="quiet" autoFocus onClick={() => setAsking(false)}>Keep it</button></span> : <button type="button" className="quiet" onClick={() => setAsking(true)}>Remove this deed</button>)}</div>
        {again && <Again x={x} set={set} done={() => { setAgain(false); pick(null); }} />}
      </section>
    </>
  );
}
function Again({ x, set, done }: { x: Deed; set: (f: (q: Deed) => Deed) => void; done: () => void }) {
  const [v, setV] = useState({ ...blank(x.name), text: x.text }), [tract, setTract] = useState(0), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const go = async () => { setBusy(true); setError(""); try { const file = (await keep(v.scan)) ?? x.file, text = only(v.text, tract); if (!text) throw new Error("Add the words of the deed first."); set((q) => ({ ...q, ...toDeed(q.id, q.name, text, { source: q.source, file }) })); done(); } catch (e) { setError((e as Error).message); setBusy(false); } };
  return <div className="add"><DeedInput value={v} onChange={setV} tract={tract} onTract={setTract} named={false} />{x.calls.some((c) => c.edits.length) && <p>This reads every call again, so the changes made by hand go away. Undo brings them back.</p>}<p role="alert">{error}</p><button type="button" className="button" disabled={busy} onClick={() => void go()}>Read these words</button></div>;
}
function CallEditor({ c, me, today, bad, set, add, remove }: { c: DocCall; me: string; today: string; bad: string | null; set: (f: (c: DocCall) => DocCall) => void; add: () => void; remove: () => void }) {
  const said = c.kind === "close" || c.bearing || c.distance.length || c.curve ? sayCall(c).replace(/bearing missing, |, distance missing/g, "") : "", [text, setText] = useState(said), [why, setWhy] = useState(""), [by, setBy] = useState(me), [error, setError] = useState("");
  const save = () => { const now = readOne(text); if (!now) return setError('We can\'t read that as one call. Try "N 12° 30\' E 210 feet", or "curve to the left, radius 300 feet, arc 120 feet, chord N 20 E 119 feet".'); if (!by.trim()) return setError("Say who changed it."); setError(""); set((q) => edited(q, now, by.trim(), why.trim(), today)); setWhy(""); };
  return (
    <div className="editor">
      {c.words && <p className="deed said">{c.words}</p>}{c.notes.map((n) => <p key={n} className="small">{n}</p>)}{bad && <p className="small">{bad}</p>}
      {c.notes.length > 0 && c.bearing && c.distance.length > 0 && text === said && <button type="button" className="quiet" onClick={() => { if (!by.trim()) return setError("Say who looked."); set((q) => ({ ...edited(q, {}, by.trim(), CHECKED, today), notes: [] })); }}>I looked at the deed, and this is right</button>}
      <form onSubmit={(e) => { e.preventDefault(); save(); }}><div className="field"><label htmlFor={`say-${c.id}`}>Bearing and distance</label><input id={`say-${c.id}`} type="text" autoComplete="off" value={text} maxLength={300} aria-invalid={!!error || undefined} aria-describedby={`err-${c.id}`} onChange={(e) => setText(e.target.value)} /></div>
        {text !== said && <div className="grid"><div className="field"><label htmlFor={`why-${c.id}`}>Why</label><input id={`why-${c.id}`} type="text" value={why} maxLength={500} placeholder="The record says 21, not 12" onChange={(e) => setWhy(e.target.value)} /></div><div className="field"><label htmlFor={`by-${c.id}`}>Your name</label><input id={`by-${c.id}`} type="text" value={by} maxLength={100} onChange={(e) => setBy(e.target.value)} /></div></div>}
        <p role="alert" id={`err-${c.id}`}>{error}</p>{text !== said && <button type="submit" className="button">Save this call</button>}</form>
      <div className="grid"><Text label="Runs to" value={c.to} max={600} onChange={(to) => set((q) => ({ ...q, to }))} place="an iron pin" /><Text label="Along" value={c.along} max={600} onChange={(along) => set((q) => ({ ...q, along }))} place="the line of the Creek Tract" /></div>
      <label className="tick"><input type="checkbox" checked={c.tie} onChange={(e) => { const tie = e.target.checked; set((q) => ({ ...q, tie })); }} />It leads to the beginning and is not part of the boundary</label>
      {c.edits.map((e, k) => <p key={k} className="small soft">{e.why === CHECKED ? `Checked by ${e.by}${e.on && ` on ${long(e.on)}`}. We read it right.` : <>Was {e.was}. Changed by {e.by}{e.on && ` on ${long(e.on)}`}.{e.why && ` ${e.why}`}</>}</p>)}
      <div className="row"><button type="button" className="quiet" onClick={add}>Add a call after this</button><button type="button" className="quiet" onClick={remove}>Remove this call</button></div>
    </div>
  );
}
export type { Neighbor };
