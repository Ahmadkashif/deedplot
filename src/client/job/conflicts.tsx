"use client";
import { type FormEvent, useEffect, useId, useMemo, useState } from "react";
import { type Candidate, sayBend, tolerances, withSlip } from "@/engine";
import { type Doc, type DocCall, type Neighbor, START, toDeed, toNeighbor } from "@/product/doc";
import { blame, callsBehind, causesOf, cornerId, ft, headline, keyOf, land, noCause, numberOf, type Over, type Pairing, sayCause, stateOf, stillSays, thinWords } from "@/product/look";
import { boxOf } from "@/product/scene";
import { checkWords, count, findings, long, say } from "@/product/words";
import { newId } from "../bits";
import { Pick, Text } from "../fields";
import { blank, DeedInput, keep, only } from "./deed-input";
import { edited, type Part, withDeed } from "./deeds";
import type { Change } from "./save";
import type { Hot } from "../plat";

export type Focus = { box: ReturnType<typeof boxOf>; key: string } | null;
const near = "Zoom to it";
export function Conflicts({ d, change, me, today, hot, pick, pairs, cross, at, setAt, shown, show, zoom, toDeeds }: Part & { pairs: Pairing[]; cross: Over[]; at: number; setAt: (n: number) => void; shown: Candidate | null; show: (c: Candidate | null) => void; zoom: (f: Focus) => void; toDeeds: (deed: number) => void }) {
  const [adding, setAdding] = useState(false), i = Math.min(at, d.neighbors.length - 1), n = d.neighbors[i], p = pairs[i];
  if (!n || adding) return <AddNeighbor d={d} change={change} first={!n} done={(k) => { setAdding(false); if (k !== null) setAt(k); }} />;
  return (
    <>
      <div className="pickers">{d.neighbors.length > 1 && <Pick label="Neighbor" value={n.id} options={d.neighbors.map((q) => [q.id, q.name] as const)} onChange={(v) => { setAt(d.neighbors.findIndex((q) => q.id === v)); show(null); pick(null); }} />}{d.neighbors.length < 12 && <button type="button" className="quiet" onClick={() => setAdding(true)}>Add a neighbor&apos;s deed</button>}</div>
      {cross.filter((c) => c.i === i || c.j === i).map((c) => <section key={`${c.i} ${c.j}`} className="verdict clash"><h2>{c.text}</h2><p>Each of them fits {d.ours.name}, but placed there they lie over each other.</p><button type="button" className="quiet" onClick={() => zoom({ box: boxOf(c.pieces.flatMap((q) => q.ring)), key: `${c.i}${c.j}${Date.now()}` })}>{near}</button></section>)}
      <One key={n.id} {...{ d, change, me, today, hot, pick, n, p, i, shown, show, zoom, toDeeds }} />
    </>
  );
}
function AddNeighbor({ d, change, first, done }: { d: Doc; change: Change; first: boolean; done: (k: number | null) => void }) {
  const [v, setV] = useState(blank()), [tract, setTract] = useState(0), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const go = async () => { setBusy(true); setError(""); try { const text = only(v.text, tract); if (!v.name.trim()) throw new Error("Give the neighbor's tract a name."); if (!text) throw new Error("Add the words of the deed first."); const file = await keep(v.scan), id = `n${newId()}`; change((q) => ({ ...q, neighbors: [...q.neighbors, toNeighbor(toDeed(id, v.name.trim(), text, { source: v.source, file }))] })); done(d.neighbors.length); } catch (e) { setError((e as Error).message); setBusy(false); } };
  return <section aria-labelledby="next-deed"><h2 id="next-deed">{first ? "Add the neighbor's deed" : "Another neighbor's deed"}</h2><p>We line it up with {d.ours.name} from the corners and lines both deeds name.</p><DeedInput value={v} onChange={setV} tract={tract} onTract={setTract} /><p role="alert">{error}</p><div className="row"><button type="button" className="button" disabled={busy} onClick={() => void go()}>Line up the two deeds</button>{!first && <button type="button" className="quiet" onClick={() => done(null)}>Cancel</button>}</div></section>;
}
type OneProps = Part & { n: Neighbor; p: Pairing; i: number; shown: Candidate | null; show: (c: Candidate | null) => void; zoom: (f: Focus) => void; toDeeds: (deed: number) => void };
function One({ d, change, me, today, pick, n, p, i, shown, show, zoom, toDeeds }: OneProps) {
  const s = stateOf(p), k = p.clash, words = headline(d, n, p), why = blame(d, n, p), set = (f: (x: Neighbor) => Neighbor) => change((q) => ({ ...q, neighbors: q.neighbors.map((x) => (x.id === n.id ? f(x) : x)) }));
  const pieces = k ? [...k.overlaps, ...k.gaps] : [], chip = (tract: number, m: number) => { const D = tract ? n : d.ours, c = D.calls[m - 1]; return <button key={`${tract}${m}`} type="button" className={`chip ${tract ? "theirs" : "ours"}`} onClick={() => pick({ tract, call: c.id })}>{tract ? "Their" : "Our"} call {m}</button>; };
  return (
    <>
      <section className={`verdict ${s}`} aria-live="polite"><h2>{words}</h2>
        {s === "hole" && <button type="button" className="quiet" onClick={() => toDeeds(!p.A ? 0 : i + 1)}>See which call is missing</button>}
        {p.unsure.length > 0 && <div className="unsure"><p>{s === "part" ? "This is why:" : "This is not settled either:"}</p><ul className="dots">{p.unsure.map((w) => <li key={w}>{w}</li>)}</ul></div>}
        {pieces.length > 0 && <button type="button" className="quiet" onClick={() => zoom({ box: boxOf(pieces.flatMap((q) => q.ring)), key: `${n.id}${Date.now()}` })}>{near}</button>}
        {why.map((w, j) => <div key={j} className="why"><p>{w.text}</p><p className="row">{w.calls.ours.map((m) => chip(0, m))}{w.calls.theirs.map((m) => chip(i + 1, m))}</p>{(w.overlap > 0 || w.gap > 0) && why.length > 1 && <p className="small">On that line: {[w.overlap > 0 && `${land(w.overlap)} claimed twice`, w.gap > 0 && `${land(w.gap)} left out`].filter(Boolean).join(", ")}.</p>}</div>)}
        {k && (s === "clash" || s === "stops") && !why.length && <p>No single pair of calls differs by more than {ft(p.tolerance)}. Small differences add up along the line.</p>}
        {thinWords(p) && <p>{thinWords(p)}</p>}
        {k && !p.same && k.elsewhere > 1 && <p>{land(k.elsewhere)} of the overlap lies away from the lines they share.</p>}
        {p.turned !== null && <p>Every shared line is turned by the same angle, {sayBend(p.turned)}. The two deeds may count their bearings from a different north. <button type="button" className="linklike" onClick={() => set((x) => ({ ...x, join: { a: cornerOf(p, 0), b: cornerOf(p, 1), turn: -p.turned!, by: me, on: today } }))}>Turn the neighbor&apos;s deed to match</button></p>}
      </section>
      {(s === "clash" || s === "stops") && !p.same && <Causes {...{ d, n, p, i, me, today, set, change, shown, show, pick }} />}
      <LineUp {...{ d, n, p, me, today, set }} />
      {k && <section aria-labelledby="lines"><h2 id="lines">The lines they share</h2><div className="scroll" tabIndex={0} role="region" aria-labelledby="lines"><table className="table"><thead><tr><th>Ours</th><th>Theirs</th><th>Directions apart</th><th>Lengths apart</th></tr></thead><tbody>{k.pairs.map((q, j) => <tr key={j} className={q.differs ? "stop-row" : ""}><td>{callsBehind(d.ours, p.A!, q.a).numbers.map((m) => <button key={m} type="button" className="linklike" onClick={() => pick({ tract: 0, call: d.ours.calls[m - 1].id })}>Call {m}</button>)}</td><td>{callsBehind(n, p.B!, q.b).numbers.map((m) => <button key={m} type="button" className="linklike" onClick={() => pick({ tract: i + 1, call: n.calls[m - 1].id })}>Call {m}</button>)}</td><td>{sayBend(q.bend).replace(/^the same bearing$/, "none")}</td><td>{ft(Math.abs(q.longer))}</td></tr>)}</tbody></table></div>
        <Pick label="How close counts as the same place" value={n.tolerance === null ? "" : String(n.tolerance)} options={[["", `${ft(p.startTolerance)}, from how finely the deeds were written`] as const, ...[...new Set([...tolerances, ...(n.tolerance ? [n.tolerance] : [])])].sort((a, b) => a - b).map((t) => [String(t), ft(t)] as const)]} onChange={(v) => set((x) => ({ ...x, tolerance: v ? Number(v) : null }))} /></section>}
      {k && <Decision {...{ n, me, today, set, words }} />}
    </>
  );
}
const cornerOf = (p: Pairing, side: 0 | 1) => (side ? cornerId(p.theirs.plot, p.B!.corners[p.fit!.b].n) : cornerId(oursPlot(p), p.A!.corners[p.fit!.a].n));
/** Our own sides again, from the ring, in the order of the deed. */
const oursPlot = (p: Pairing) => { const A = p.A!, first = A.corners.findIndex((c) => c.n === 0), m = A.lines.length, sides = Array.from({ length: m }, (_, j) => (A.lines[0].back ? A.lines[(first - 1 - j + 2 * m) % m] : A.lines[(first + j) % m]).side); return { sides } as Pairing["theirs"]["plot"]; };

function Causes({ d, n, p, i, me, today, set, change, shown, show, pick }: { d: Doc; n: Neighbor; p: Pairing; i: number; me: string; today: string; set: (f: (x: Neighbor) => Neighbor) => void; change: Change; shown: Candidate | null; show: (c: Candidate | null) => void; pick: (h: Hot) => void }) {
  // Some two thousand changes are tried, so the page shows first and the answer follows.
  const [r, setR] = useState<ReturnType<typeof causesOf> | null>(null), [open, setOpen] = useState<string | null>(null);
  useEffect(() => { setR(null); const t = setTimeout(() => setR(causesOf(d, n, p)), 30); return () => clearTimeout(t); }, [d, n, p]);
  const found = r ? new Set(r.found.map(keyOf)) : null, old = found ? Object.entries(n.checks).filter(([k]) => !found.has(k)) : [];
  return (
    <section aria-labelledby="causes"><h2 id="causes">Possible causes</h2>
      {!r ? <p role="status">Trying one change at a time</p> : <><p>{r.found.length ? `We changed one figure, letter or unit at a time, ${r.tried.toLocaleString("en-US")} ways in all. ${r.found.length === 1 ? "One change makes" : `${r.found.length} changes each make`} the shared line meet. Any of them is only a possible cause until someone checks the record.` : `We changed one figure, letter or unit at a time, ${r.tried.toLocaleString("en-US")} ways in all. ${noCause}`}</p>
        <ol className="causes">{r.found.map((c) => { const key = keyOf(c), t = sayCause(d, n, c), done = n.checks[key], on = !!shown && keyOf(shown) === key, D = c.deed === "ours" ? d.ours : n; return (
          <li key={key} className={on ? "on" : ""}><h3>{t.title}</h3><p>{t.how} {t.closure}</p>
            {done && <p><span className={`mark ${done.result === "same" ? "" : "ok"}`}>Checked</span> {say(checkWords, done.result).replace("I looked: t", "T")}. {done.note} <span className="soft small">{done.by}{done.on && `, ${long(done.on)}`}</span></p>}
            <div className="row"><button type="button" className="quiet" aria-pressed={on} onClick={() => { show(on ? null : c); pick(on ? null : { tract: c.deed === "ours" ? 0 : i + 1, call: c.call }); }}>{on ? "Hide it" : "Show it on the drawing"}</button><button type="button" className="quiet" aria-expanded={open === key} onClick={() => setOpen(open === key ? null : key)}>{done ? "Change what you found" : "Record what the deed says"}</button>{done && <button type="button" className="linklike" onClick={() => set((x) => { const { [key]: _, ...rest } = x.checks; return { ...x, checks: rest }; })}>Take it back</button>}</div>
            {open === key && <CheckForm c={c} me={me} name={D.name} number={numberOf(D, c.call)} words={D.calls.find((q) => q.id === c.call)?.words ?? ""} save={(v, fix) => { change((q) => {
              const noted = { ...q, neighbors: q.neighbors.map((x) => (x.id === n.id ? { ...x, checks: { ...x.checks, [key]: { ...v, on: today } } } : x)) }; if (!fix) return noted;
              return withDeed(noted, D.id, (x) => { const now = withSlip(x.calls, c); return now ? { ...x, calls: x.calls.map((y, j) => (now[j] === y ? y : edited(y, { bearing: now[j].bearing, distance: now[j].distance, curve: now[j].curve } as Partial<DocCall>, v.by, v.note || "The record says something else", today))) } : x; });
            }); setOpen(null); show(null); }} />}</li>); })}</ol></>}
      {old.length > 0 && <details><summary>{count(old.length, "check")} on causes that no longer fit</summary><ul className="dots">{old.map(([k, v]) => { const [who, call, ...to] = k.split(":"), D = who === "ours" ? d.ours : n, num = numberOf(D, call.split("+")[0]); return <li key={k}>{D.name}{num > 0 && `, call ${num}`}, {to.join(":")}: {say(checkWords, v.result).replace("I looked: ", "")}. {v.note} <span className="soft">{v.by}</span></li>; })}</ul></details>}
    </section>
  );
}
function CheckForm({ c, me, name, number, words, save }: { c: Candidate; me: string; name: string; number: number; words: string; save: (v: { result: "same" | "misread"; note: string; by: string }, fix: boolean) => void }) {
  const id = useId(), [result, setResult] = useState<"same" | "misread" | "">(""), [fix, setFix] = useState(true), [error, setError] = useState("");
  const go = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget), by = String(f.get("by")).trim(); if (!result) return setError("Choose what the record says."); if (!by) return setError("Say who looked."); save({ result, note: String(f.get("note")).trim(), by }, result === "misread" && fix); };
  return <form className="add" onSubmit={go}>{words && <p className="deed said">{words}</p>}<fieldset className="field"><legend>What does the recorded deed say in call {number} of {name}?</legend>{checkWords.map(([v, t]) => <label key={v} className="tick"><input type="radio" name="result" checked={result === v} onChange={() => setResult(v)} />{v === "same" ? `${c.slip.from}, as it is here` : `${c.slip.to}. It was read or copied wrong`}<span className="hidden">{t}</span></label>)}</fieldset>
    {result === "misread" && <label className="tick"><input type="checkbox" checked={fix} onChange={(e) => setFix(e.target.checked)} />Change the call in this job too</label>}
    <div className="grid"><div className="field"><label htmlFor={`${id}-n`}>Where you looked</label><input id={`${id}-n`} name="note" type="text" maxLength={500} placeholder="The recorded copy, page 88" /></div><div className="field"><label htmlFor={`${id}-b`}>Your name</label><input id={`${id}-b`} name="by" type="text" maxLength={100} defaultValue={me} /></div></div><p role="alert">{error}</p><button type="submit" className="button">Save what I found</button></form>;
}
function LineUp({ d, n, p, me, today, set }: { d: Doc; n: Neighbor; p: Pairing; me: string; today: string; set: (f: (x: Neighbor) => Neighbor) => void }) {
  const ours = useMemo(() => corners(d.ours), [d.ours]), theirs = useMemo(() => corners(n), [n]), [by, setBy] = useState(n.join?.by || me), a0 = p.A && p.fit ? cornerOf(p, 0) : START, b0 = p.B && p.fit ? cornerOf(p, 1) : START, [a, setA] = useState(a0), [b, setB] = useState(b0), [turn, setTurn] = useState(String(p.fit?.turn ?? 0)), [error, setError] = useState("");
  useEffect(() => { setA(a0); setB(b0); setTurn(String(Math.round((p.fit?.turn ?? 0) * 1e4) / 1e4)); }, [a0, b0, p.fit?.turn]);
  if (!p.A || !p.B) return null;
  const join = (x: string, y: string, t: number) => { if (!by.trim()) return setError("Say who lined them up."); setError(""); set((q) => ({ ...q, join: { a: x, b: y, turn: t, by: by.trim(), on: today } })); };
  const others = p.suggestions.filter((f) => !(p.fit && f.a === p.fit.a && f.b === p.fit.b && f.turn === p.fit.turn)).slice(0, 4), name = (R: NonNullable<Pairing["A"]>, k: number) => R.corners[k].says || "an unnamed corner", used = p.fit && !p.confirmed ? p.fit : null;
  return (
    <section aria-labelledby="line-up"><h2 id="line-up">How we lined them up</h2>
      {p.fit ? <><p>We put {name(p.B, p.fit.b)} of {n.name} on {name(p.A, p.fit.a)} of {d.ours.name}{p.fit.turn ? `, and turned the neighbor's bearings ${sayBend(p.fit.turn)}` : ""}.</p>{p.fit.why.length > 0 && <ul className="dots small">{p.fit.why.map((w) => <li key={w}>{w}</li>)}</ul>}</> : <p>We found no corner in common. Choose it below.</p>}
      {p.confirmed && n.join ? <p><span className="mark ok">Confirmed</span> by {n.join.by}{n.join.on && `, ${long(n.join.on)}`} <button type="button" className="linklike" onClick={() => set((q) => ({ ...q, join: null }))}>Go back to the suggestion</button></p> : used && <p>Nobody has confirmed this yet.</p>}
      {used && <div className="row"><button type="button" className="button" onClick={() => join(a0, b0, used.turn)}>Yes, that is the same corner</button></div>}
      <details><summary>Choose another position</summary>
        {others.length > 0 && <><p>These could also fit:</p><ul className="dots">{others.map((f) => <li key={`${f.a} ${f.b} ${f.turn}`}><button type="button" className="linklike" onClick={() => join(cornerId(oursPlot(p), p.A!.corners[f.a].n), cornerId(p.theirs.plot, p.B!.corners[f.b].n), f.turn)}>{name(p.B!, f.b)} on {name(p.A!, f.a)}</button>{f.turn !== 0 && `, turned ${sayBend(f.turn)}`}</li>)}</ul></>}
        <div className="grid"><Pick label={`Corner of ${d.ours.name}`} value={a} options={ours} onChange={setA} /><Pick label={`The same corner of ${n.name}`} value={b} options={theirs} onChange={setB} /><Text label="Turn the neighbor, in degrees" value={turn} max={10} hint="Clockwise. Use a minus sign for the other way." wrong="Use a number from -180 to 180." read={(s) => { const v = Number(s || 0); return Number.isFinite(v) && Math.abs(v) <= 180 ? String(v) : null; }} onChange={setTurn} /><Text label="Your name" value={by} max={100} onChange={setBy} /></div><p role="alert">{error}</p><button type="button" className="quiet" onClick={() => join(a, b, Number(turn))}>Put them there</button></details>
    </section>
  );
}
const corners = (x: { calls: DocCall[]; start: string }) => [[START, `The beginning${x.start ? `: ${x.start.slice(0, 60)}` : ""}`] as const, ...x.calls.filter((c) => !c.tie && c.kind !== "close").map((c) => [c.id, `End of call ${numberOf(x as never, c.id)}${c.to ? `: ${c.to.slice(0, 60)}` : ""}`] as const)];
function Decision({ n, me, today, set, words }: { n: Neighbor; me: string; today: string; set: (f: (x: Neighbor) => Neighbor) => void; words: string }) {
  const id = useId(), f = n.finding, [open, setOpen] = useState(false), [error, setError] = useState("");
  const go = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const v = new FormData(e.currentTarget), what = String(v.get("what")), reason = String(v.get("reason")).trim(), by = String(v.get("by")).trim(); if (!what) return setError("Choose a decision."); if (!reason) return setError("Say why."); if (!by) return setError("Say who decided."); setError(""); setOpen(false); set((x) => ({ ...x, finding: { what: what as "ours", reason, by, on: today, at: words.slice(0, 400) } })); };
  return (
    <section aria-labelledby="decide"><h2 id="decide">Decision</h2>
      {f ? <><p><b>{say(findings, f.what)}.</b> {f.reason}</p><p className="small soft">{f.by}{f.on && `, ${long(f.on)}`}</p>{f.at && !stillSays(f.at, words) && <p className="warn">The figures changed after this decision. It was made when this page said: {f.at}</p>}</> : <p>Which line holds is for the surveyor or attorney to decide. We only show what the deeds say.</p>}
      {!open ? <div className="row"><button type="button" className="quiet" onClick={() => setOpen(true)}>{f ? "Change the decision" : "Write down the decision"}</button>{f && <button type="button" className="linklike" onClick={() => set((x) => ({ ...x, finding: null }))}>Take it back</button>}</div>
        : <form className="add" onSubmit={go}><div className="field"><label htmlFor={`${id}-w`}>Decision</label><select id={`${id}-w`} name="what" defaultValue={f?.what ?? ""}><option value="">Choose</option>{findings.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div><div className="field"><label htmlFor={`${id}-r`}>Why</label><textarea id={`${id}-r`} name="reason" maxLength={2000} defaultValue={f?.reason} placeholder="The oak was found on the ground, and both deeds call for it." /></div><div className="field"><label htmlFor={`${id}-b`}>Your name</label><input id={`${id}-b`} name="by" type="text" maxLength={100} defaultValue={f?.by || me} /></div><p role="alert">{error}</p><div className="row"><button type="submit" className="button">Save the decision</button><button type="button" className="quiet" onClick={() => setOpen(false)}>Cancel</button></div></form>}
    </section>
  );
}
