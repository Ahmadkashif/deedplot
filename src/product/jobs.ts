/** Jobs, always inside one workspace. */
import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import type { Scoped } from "../server/scoped.ts";
import type { Workspace } from "../server/workspace.ts";
import { describe } from "./describe.ts";
import { deedsOf, type Doc, readDoc, tidy } from "./doc.ts";
import { assertCanDelete } from "./finished.ts";

export type JobRow = { id: string; name: string; closed: number; version: number; doc: string; finished_at: string | null; created_at: string; updated_at: string };
export type Job = Omit<JobRow, "doc" | "closed"> & { doc: Doc; closed: boolean };
type Before = { id: string; number: number; doc: string; what: string; user_name: string; created_at: string };
export type Message = { id: string; text: string; read_at: string | null; created_at: string };
/** With `on`, the day it came, where the workspace is. */
export type DatedMessage = Message & { on: string };

export const open = (r: JobRow): Job => ({ id: r.id, name: r.name, version: r.version, created_at: r.created_at, updated_at: r.updated_at, finished_at: r.finished_at, closed: !!r.closed, doc: readDoc(JSON.parse(r.doc)) });
const columns = (doc: Doc) => ({ name: doc.name, doc: JSON.stringify(doc) });
const NAME = "That job", STALE = "Someone else changed this job while you had it open. Reload to see their change, then make yours again.";

export const addJob = (data: Scoped, doc: Doc) => open(data.insert<JobRow>("job", columns(tidy(doc))));
export const getJob = (data: Scoped, id: string) => open(data.get<JobRow>("job", id, NAME));
export const listJobs = (data: Scoped) => data.list<JobRow>("job", { desc: true, limit: 5000 }).map(open);

/** Saves a change if nobody else changed the job first, and keeps the version before it. */
export function saveJob(ws: Workspace, id: string, version: number, given: Doc): Job {
  return db().transaction(() => {
    const old = getJob(ws.data, id), doc = tidy(given);
    if (old.version !== version) throw new Oops(409, STALE, "stale");
    const what = describe(old.doc, doc);
    if (!what.length) return old;
    ws.data.insert("job_before", { job_id: id, number: old.version, doc: JSON.stringify(old.doc), what: what.join(". "), user_name: ws.userName });
    // The history of a job that was closed is kept whole, because it still holds the scans that were taken off.
    if (!old.finished_at) db().prepare("delete from job_before where workspace_id = ? and job_id = ? and number <= ?").run(ws.id, id, old.version - 200);
    const now = open(ws.data.update<JobRow>("job", id, { ...columns(doc), version: old.version + 1 }, NAME));
    ws.record("job.changed", now.name, undefined, what.join(". "));
    return now;
  }).immediate();
}
export const changesTo = (ws: Workspace, id: string) =>
  db().prepare("select id, number, what, user_name, created_at from job_before where workspace_id = ? and job_id = ? order by number desc limit 200").all(ws.id, id) as Omit<Before, "doc">[];

/** Puts the job back to how it was before its last change. Undoing again goes one step further back. */
export function undo(ws: Workspace, id: string, version: number): Job {
  return db().transaction(() => {
    const now = getJob(ws.data, id);
    if (now.version !== version) throw new Oops(409, STALE, "stale");
    const last = db().prepare("select * from job_before where workspace_id = ? and job_id = ? order by number desc limit 1").get(ws.id, id) as Before | undefined;
    if (!last) throw new Oops(400, "There is nothing to undo.");
    const doc = readDoc(JSON.parse(last.doc)), scans = deedsOf(doc).map((d) => d.file);
    if (deedsOf(now.doc).some((d) => d.file && !scans.includes(d.file))) assertCanDelete(ws, now, `${now.name} was closed, and Undo would take a scan off it.`, "undo that change");
    ws.data.remove("job_before", last.id);
    const back = open(ws.data.update<JobRow>("job", id, { ...columns(doc), version: now.version + 1 }, NAME));
    ws.record("job.undone", back.name, last.what);
    return back;
  }).immediate();
}
export const messagesOf = (workspaceId: string, jobId: string) =>
  db().prepare("select id, text, read_at, created_at from job_message where workspace_id = ? and job_id = ? order by created_at desc limit 100").all(workspaceId, jobId) as Message[];
/** How many messages nobody has marked as read yet, for each job. */
export const unread = (workspaceId: string) => new Map((db().prepare("select job_id, count(*) n from job_message where workspace_id = ? and read_at is null group by job_id").all(workspaceId) as { job_id: string; n: number }[]).map((r) => [r.job_id, r.n]));
