"use client";
import { useState } from "react";
import type { Job } from "@/product/jobs";
import { Text } from "../fields";
import { blank, DeedInput, keep, only } from "../job/deed-input";
import { send } from "../send";
/** Starts a job from the first deed. */
export function NewJobForm() {
  const [v, setV] = useState(blank()), [tract, setTract] = useState(0), [name, setName] = useState(""), [where, setWhere] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const go = async () => {
    setBusy(true); setError("");
    try { if (!v.name.trim()) throw new Error("Give the tract a name, such as Hill Tract."); const text = only(v.text, tract); if (!text) throw new Error("Add the words of the deed first."); const file = await keep(v.scan), { job } = await send<{ job: Job }>("/api/jobs", { name: name.trim() || v.name.trim(), place: where, tract: v.name.trim(), source: v.source, text, file }); window.location.assign(`/app/jobs/${job.id}?tab=deeds`); } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return <><DeedInput value={v} onChange={setV} tract={tract} onTract={setTract} /><div className="grid new-more"><Text label="Name of the job" value={name} onChange={setName} hint="Leave it blank to use the name of the tract." /><Text label="County or town" value={where} onChange={setWhere} /></div><p role="alert">{error}</p><button type="button" className="button" disabled={busy} onClick={() => void go()}>Plot this deed</button></>;
}
