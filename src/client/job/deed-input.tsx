"use client";
import { useDeferredValue, useId, useMemo, useState } from "react";
import { tracts } from "@/engine";
import { type Deed, toDeed } from "@/product/doc";
import { acresOf, closing, draw, ft, numberOf } from "@/product/look";
import { sceneOf } from "@/product/scene";
import { count } from "@/product/words";
import { Text } from "../fields";
import { Plat } from "../plat";
import { send } from "../send";
import { wordsIn } from "./scan";

export type Given = { name: string; source: string; text: string; scan: File | null };
export const blank = (name = ""): Given => ({ name, source: "", text: "", scan: null });
/** The words to read: one tract, even when the paper holds more. */
export const only = (text: string, n: number) => { const all = tracts(text); return all.length > 1 ? all[Math.min(n, all.length - 1)] : text.trim(); };
/** Keeps the scan with the job, and gives back its id. */
export async function keep(scan: File | null): Promise<string | null> { if (!scan) return null; const f = new FormData(); f.set("file", scan); return (await send<{ file: { id: string } }>("/api/files", f)).file.id; }

/** Type, paste or scan one deed, and see at once what was read. */
export function DeedInput({ value, onChange, tract, onTract, named = true }: { value: Given; onChange: (v: Given) => void; tract: number; onTract: (n: number) => void; named?: boolean }) {
  const id = useId(), [busy, setBusy] = useState<{ say: string; share: number | null } | null>(null), [error, setError] = useState(""), [note, setNote] = useState("");
  const slow = useDeferredValue(value.text), all = useMemo(() => tracts(slow), [slow]), set = (x: Partial<Given>) => onChange({ ...value, ...x });
  const load = async (file: File | undefined) => {
    if (!file) return; setError(""); setNote(""); setBusy({ say: "Opening the file", share: null });
    try {
      const r = await wordsIn(file, (say, share) => setBusy({ say, share })); if (!r.text.trim()) throw new Error("We found no words in that file. Type or paste the deed instead.");
      onTract(0); set({ text: r.text.slice(0, 30_000), scan: file.type === "text/plain" ? null : file });
      setNote(`${r.from === "scan" ? "Read from the picture. Check every number against the deed, because a scan is easy to misread." : "The words came straight from the file."}${r.left ? ` Only the first ${r.pages} pages were read.` : ""}`);
    } catch (e) { setError((e as Error).message); } finally { setBusy(null); }
  };
  return (
    <div className="deed-input">
      <div className="stack">
        {named && <div className="grid"><Text label="Name of the tract" value={value.name} max={80} onChange={(name) => set({ name })} place="Hill Tract" /><Text label="Where it is recorded" value={value.source} max={160} onChange={(source) => set({ source })} hint="Book and page, or leave it blank." /></div>}
        <div className="field"><label htmlFor={`${id}-t`}>The words of the deed</label><textarea id={`${id}-t`} className="deed" rows={10} maxLength={30000} value={value.text} onChange={(e) => { onTract(0); set({ text: e.target.value }); }} aria-describedby={`${id}-h`} placeholder="BEGINNING at an iron pin; thence North 84 degrees East 180 feet to a stone; thence ..." /><small id={`${id}-h`}>From &ldquo;Beginning at&rdquo; to the end. Start each call with &ldquo;thence&rdquo;.</small></div>
        <div className="field"><label htmlFor={`${id}-f`}>Or read a scan or PDF</label><input id={`${id}-f`} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt" disabled={!!busy} onChange={(e) => { void load(e.target.files?.[0]); }} /><small>It is read here in your browser. Handwriting can&apos;t be read.</small></div>
        {busy && <p role="status">{busy.say}{busy.share !== null && `, ${Math.round(busy.share * 100)}%`}</p>}<p role="alert">{error}</p><p role="status">{note}</p>
        {value.scan && <p className="small">{value.scan.name} will be kept with this job. <button type="button" className="linklike" onClick={() => set({ scan: null })}>Don&apos;t keep it</button></p>}
        {all.length > 1 && <fieldset className="field"><legend>This text holds {all.length} tracts. Which one?</legend>{all.slice(0, 20).map((t, i) => <label key={i} className="tick"><input type="radio" name={`${id}-which`} checked={tract === i} onChange={() => onTract(i)} /><span>{i + 1}. {t.slice(0, 90)}...</span></label>)}</fieldset>}
      </div>
      <Seen text={only(slow, tract)} />
    </div>
  );
}
function Seen({ text }: { text: string }) {
  const seen = useMemo(() => { if (text.length < 12) return null; const deed = toDeed("x", "", text), drawn = draw(deed); return { deed, drawn, scene: sceneOf([{ deed, drawn, pose: null }], []) }; }, [text]);
  if (!seen) return <div className="seen empty-seen"><p>The drawing appears here as you add the words.</p></div>;
  const { deed, drawn, scene } = seen;
  return <div className="seen">{scene.sides.length > 0 && <Plat scene={{ ...scene, tracts: [] }} label={`${count(deed.calls.length, "call")} drawn from the words`} tools={false} pad={34} />}<p role="status">{deed.calls.length ? `${count(deed.calls.length, "call")} found. ${sumUp(deed)}` : deed.notes[0] ?? "We found no calls."}</p>{drawn.holes.length > 0 && <ul className="dots small">{drawn.holes.slice(0, 8).map((h) => <li key={h.call}>Call {numberOf(deed, h.call)}: we could not read the {h.lacks.join(" and ")}. You can fix it after you add the deed.</li>)}</ul>}</div>;
}
/** How one deed closes, in a line. */
export function sumUp(d: Deed): string {
  const { plot, holes } = draw(d);
  if (holes.length || !plot.off) return holes.length === 1 && plot.gaps[0]?.feet != null ? `Call ${numberOf(d, holes[0].call)} can't be drawn. It leaves a hole of ${ft(plot.gaps[0].feet)}.` : `${count(holes.length, "call")} can't be drawn yet.`;
  const c = closing(d, { plot, holes }), held = acresOf(plot);
  return `${c.title === "It closes" ? "It ends at the beginning" : c.title.startsWith("It ends") ? `${c.title}, ${c.fact}` : plot.untested ? "The last call gives no figures, so nothing tests if it closes. The drawing ends at the beginning" : c.title}${held === null ? "." : `, and holds ${held.toFixed(2)} acres.`}`;
}
